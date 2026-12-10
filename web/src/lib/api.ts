const JSON_HEADERS = { 'Content-Type': 'application/json', Accept: 'application/json' };
const UNREACHABLE = "Grove can't reach its server just now.";

/** The sentence a failed answer carries: the server's own when it sent one. */
function failure(res: Response, text: string): ApiError {
  let data: unknown = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = null; }
  }
  const msg = (data && typeof data === 'object' && typeof (data as { error?: unknown }).error === 'string')
    ? (data as { error: string }).error
    : (res.statusText || `Request failed (${res.status})`);
  return new ApiError(msg, res.status);
}

/** Tiny JSON fetch wrapper. Throws Error(message) on any non-2xx, using the server's sentence when it sent one. */
export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const hasBody = init?.body !== undefined;
  let res: Response;
  try {
    res = await fetch(path, {
      method: init?.method ?? (hasBody ? 'POST' : 'GET'),
      credentials: 'same-origin',
      headers: hasBody ? JSON_HEADERS : { Accept: 'application/json' },
      body: hasBody ? JSON.stringify(init!.body) : undefined,
    });
  } catch {
    throw new ApiError(UNREACHABLE, 0);
  }
  const text = await res.text();
  if (!res.ok) throw failure(res, text);
  let data: unknown = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = null; }
  }
  return data as T;
}

/**
 * POST a JSON body and read the answer as newline-delimited JSON, one value per line, as it arrives.
 * A non-2xx answer (sent before any stream starts) is an ordinary JSON error and is thrown exactly as `api()` would.
 * Lines that are not JSON are skipped. Resolves when the stream ends.
 */
export async function apiLines<T>(path: string, body: unknown, onLine: (line: T) => void): Promise<void> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson, application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(UNREACHABLE, 0);
  }
  if (!res.ok) throw failure(res, await res.text().catch(() => ''));

  const take = (raw: string) => {
    const line = raw.trim();
    if (!line) return;
    let value: unknown;
    try { value = JSON.parse(line); } catch { return; }
    onLine(value as T);
  };

  const reader = res.body?.getReader();
  if (!reader) {
    // no streaming body in this browser: take the whole answer at once
    for (const raw of (await res.text()).split('\n')) take(raw);
    return;
  }
  const decoder = new TextDecoder();
  let rest = '';
  for (;;) {
    let chunk: Awaited<ReturnType<typeof reader.read>>;
    try {
      chunk = await reader.read();
    } catch {
      throw new ApiError('The answer stopped before it finished. Try again.', 0);
    }
    if (chunk.done) break;
    rest += decoder.decode(chunk.value, { stream: true });
    let cut = rest.indexOf('\n');
    while (cut >= 0) {
      take(rest.slice(0, cut));
      rest = rest.slice(cut + 1);
      cut = rest.indexOf('\n');
    }
  }
  rest += decoder.decode();
  take(rest);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}
