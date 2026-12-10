/**
 * Grove — Claude, via the official SDK. Two call shapes:
 *   claudeJson — system + user → a JSON object matching a schema (the skeptic, the sketcher);
 *   claudeText — system + user → a short piece of plain text, streamed as it is written (the starter).
 * Both return null on ANY failure (no key, refusal, truncation, timeout, API error, bad JSON, empty answer);
 * the caller falls back to the offline pencil engine. Neither ever throws.
 *
 * A key the API turns away is no key. `checkClaude` asks once, when the server starts, whether the API knows
 * the key and the models — a question that costs nothing — and says what it found; from then on
 * `claudeAvailable` and `claudeStatus` tell the truth, so a key that has expired is not a silent fall back to
 * the offline agent on every ask. The same is noticed if a key is refused later, mid-run.
 */
import Anthropic from '@anthropic-ai/sdk';
import { fileEnv } from './env';

const DEFAULT_MODEL = 'claude-opus-5-5';
const TIMEOUT_MS = 40_000;
/** The starter has a time budget — first words inside two seconds — so it runs on the small, fast model. */
const DEFAULT_START_MODEL = 'claude-haiku-5-5';
const START_TIMEOUT_MS = 20_000;
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';
/** The question asked at start-up is small and must never hold the server up. */
const CHECK_TIMEOUT_MS = 8_000;

const mainModel = (): string => process.env.GROVE_MODEL || DEFAULT_MODEL;
const startModel = (): string => process.env.GROVE_START_MODEL || DEFAULT_START_MODEL;

let client: Anthropic | null = null;
function getClient(): Anthropic {
  // Zero-arg: the SDK resolves ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN from the environment.
  if (!client) client = new Anthropic();
  return client;
}

/** Why the API turned the key away, once it has. While this is set the offline agent answers. */
let refused: string | null = null;
/**
 * The key written in `.env`, when the environment holds a different one (a key exported in a shell profile
 * wins over the file — and may be the stale one). It is tried once, if the environment's key is refused.
 */
let spare: string | null =
  fileEnv.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY && fileEnv.ANTHROPIC_API_KEY !== process.env.ANTHROPIC_API_KEY
    ? fileEnv.ANTHROPIC_API_KEY
    : null;

const hasKey = (): boolean => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

export function claudeAvailable(): boolean {
  return hasKey() && process.env.GROVE_AI !== 'offline' && refused === null;
}

/** Why the offline agent is the one answering: no key is set, AI was set to offline, or the API refused the key. */
export type OfflineWhy = 'no-key' | 'off' | 'refused';
export interface ClaudeStatus { engine: 'claude' | 'offline'; why?: OfflineWhy }

/** Which engine answers a student who asks now — and, when it is the offline one, why. */
export function claudeStatus(): ClaudeStatus {
  if (process.env.GROVE_AI === 'offline') return { engine: 'offline', why: 'off' };
  if (!hasKey()) return { engine: 'offline', why: 'no-key' };
  if (refused !== null) return { engine: 'offline', why: 'refused' };
  return { engine: 'claude' };
}

/**
 * The API said no to the key itself (401). If `.env` holds another, that one is used from here on and Claude
 * stays on; otherwise Claude is off until the server is started again with a key that works.
 */
function keyRefused(): void {
  if (spare) {
    log('the API refused the key in the environment; using the one in .env instead');
    client = new Anthropic({ apiKey: spare });
    spare = null;
    return;
  }
  if (refused === null) {
    refused = 'the API refused the key (401)';
    log('the API refused the key (401): the offline agent answers until the server is started with a key that works');
  }
}

type Known = 'yes' | 'refused' | 'no-model' | 'unknown';
async function knows(model: string): Promise<{ known: Known; detail?: string }> {
  try {
    await getClient().models.retrieve(model, undefined, { timeout: CHECK_TIMEOUT_MS, maxRetries: 0 });
    return { known: 'yes' };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { known: 'refused' };
    if (e instanceof Anthropic.NotFoundError) return { known: 'no-model' };
    return { known: 'unknown', detail: describe(e, { timeoutMs: CHECK_TIMEOUT_MS }) };
  }
}

/**
 * Asked once when the server starts: does the API know this key, and these two models? Answers with the
 * line to print. Only a refusal of the key turns Claude off; a network failure or a timeout leaves it on, to be
 * tried when a student asks (and the offline agent answers whenever Claude cannot). Never throws.
 */
export async function checkClaude(): Promise<string> {
  const offline = 'The agent: the built-in offline agent';
  if (process.env.GROVE_AI === 'offline') return `${offline} (GROVE_AI=offline).`;
  if (!hasKey()) return `${offline} — no ANTHROPIC_API_KEY is set. Put one in .env, or in the environment, to use Claude.`;
  try {
    const model = mainModel();
    const start = startModel();
    let main = await knows(model);
    if (main.known === 'refused' && spare) {
      keyRefused();
      main = await knows(model);
    }
    if (main.known === 'refused') {
      keyRefused();
      return `${offline} — Anthropic refused ANTHROPIC_API_KEY (401: the key is wrong, expired or revoked). Put a working key in .env and start again.`;
    }
    const starter = start === model ? main : await knows(start);
    const notes: string[] = [];
    if (main.known === 'no-model') notes.push(`the API does not know the model “${model}” (check GROVE_MODEL), so the offline agent pokes holes and sketches`);
    if (starter.known === 'no-model' && start !== model) notes.push(`the API does not know the model “${start}” (check GROVE_START_MODEL), so the offline agent gives starting ideas`);
    const unchecked = main.known === 'unknown' ? main.detail : starter.known === 'unknown' ? starter.detail : undefined;
    if (unchecked) notes.push(`not checked (${unchecked}); the offline agent answers whenever Claude cannot`);
    const names = start === model ? model : `${model}; starting ideas on ${start}`;
    return `The agent: Claude (${names})${notes.length ? ` — ${notes.join('; ')}` : ''}.`;
  } catch (e) {
    return `The agent: Claude, not checked (${e instanceof Error ? e.message : String(e)}).`;
  }
}

function log(line: string): void {
  process.stderr.write(`[grove:claude] ${line}\n`);
}

function describe(e: unknown, o: { timeoutMs?: number; modelVar?: string } = {}): string {
  // Typed SDK errors, most specific first.
  if (e instanceof Anthropic.APIUserAbortError) return 'the request was cancelled';
  if (e instanceof Anthropic.APIConnectionTimeoutError) return `timed out after ${o.timeoutMs ?? TIMEOUT_MS} ms`;
  if (e instanceof Anthropic.APIConnectionError) return `connection error: ${e.message}`;
  if (e instanceof Anthropic.AuthenticationError) return 'authentication failed (check ANTHROPIC_API_KEY)';
  if (e instanceof Anthropic.PermissionDeniedError) return `permission denied: ${e.message}`;
  if (e instanceof Anthropic.NotFoundError) return `not found (check ${o.modelVar ?? 'GROVE_MODEL'}): ${e.message}`;
  if (e instanceof Anthropic.RateLimitError) return 'rate limited';
  if (e instanceof Anthropic.BadRequestError) return `bad request: ${e.message}`;
  if (e instanceof Anthropic.APIError) return `API error ${e.status}: ${e.message}`;
  if (e instanceof SyntaxError) return `response was not valid JSON: ${e.message}`;
  return e instanceof Error ? e.message : String(e);
}

/**
 * Ask Claude for one JSON object matching `schema` (a JSON Schema with additionalProperties:false and
 * required arrays). Thinking is adaptive by default on this model; depth is set with effort only — low unless
 * the move says otherwise (a case sketched for a coding problem has to be checked against the given rules, and
 * at low effort it is not: `effort: 'medium'` there).
 */
export async function claudeJson<T>(o: { system: string; user: string; schema: object; maxTokens?: number; effort?: 'low' | 'medium' | 'high' }): Promise<T | null> {
  if (!claudeAvailable()) return null;
  try {
    const anthropic = getClient();
    const model = mainModel();
    const base = {
      model,
      max_tokens: o.maxTokens ?? 4000,
      system: o.system,
      messages: [{ role: 'user' as const, content: o.user }],
      output_config: {
        effort: o.effort ?? ('low' as const),
        format: { type: 'json_schema' as const, schema: o.schema as { [key: string]: unknown } },
      },
    };
    const options = { timeout: TIMEOUT_MS, maxRetries: 1 };

    let res: { stop_reason: string | null; content: Array<{ type: string; text?: string }> };
    try {
      // Server-side refusal fallback: a declined request is re-run on Anthropic's recommended model in the same call.
      res = await anthropic.beta.messages.create({ ...base, betas: [FALLBACK_BETA], fallbacks: 'default' }, options);
    } catch (e) {
      // A model or platform that does not accept `fallbacks` answers 400 — ask once more without it.
      if (!(e instanceof Anthropic.BadRequestError)) throw e;
      res = await anthropic.messages.create(base, options);
    }

    if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens') {
      log(`${model} stopped with ${res.stop_reason}; using the offline engine`);
      return null;
    }
    if (res.stop_reason !== 'end_turn') {
      log(`${model} stopped with ${res.stop_reason ?? 'no stop reason'}; using the offline engine`);
      return null;
    }
    const text = res.content
      .filter((b) => b.type === 'text' && typeof b.text === 'string')
      .map((b) => b.text as string)
      .join('');
    if (!text.trim()) {
      log(`${model} returned no text; using the offline engine`);
      return null;
    }
    const parsed: unknown = JSON.parse(text);
    if (parsed === null || typeof parsed !== 'object') {
      log(`${model} returned JSON that is not an object; using the offline engine`);
      return null;
    }
    return parsed as T;
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) keyRefused();
    log(`${describe(e)}; using the offline engine`);
    return null;
  }
}

/**
 * Ask Claude for a short piece of plain text and stream it: `onDelta` is called with each piece of text as it
 * arrives, and the whole text is returned once the answer is complete. Used by the starter (CLAUDE.md §9),
 * so the model is `GROVE_START_MODEL` (default `claude-haiku-5-5`) unless one is named.
 *
 * Null on any failure, refusal or empty answer — also when `signal` is aborted (the asker went away).
 * Text may already have reached `onDelta` by then; the caller decides what to do about it.
 */
export async function claudeText(o: {
  system: string;
  user: string;
  maxTokens?: number;
  model?: string;
  onDelta?: (text: string) => void;
  signal?: AbortSignal;
}): Promise<string | null> {
  if (!claudeAvailable()) return null;
  const model = o.model ?? startModel();
  try {
    const anthropic = getClient();
    const base = {
      model,
      max_tokens: o.maxTokens ?? 400,
      system: o.system,
      messages: [{ role: 'user' as const, content: o.user }],
      output_config: { effort: 'low' as const },
    };
    const options = { timeout: START_TIMEOUT_MS, maxRetries: 0, ...(o.signal ? { signal: o.signal } : {}) };
    const onDelta = o.onDelta;
    const ask = (params: Anthropic.MessageStreamParams): Promise<Anthropic.Message> => {
      const stream = anthropic.messages.stream(params, options);
      if (onDelta) {
        stream.on('text', (delta) => {
          // A listener that throws must not take the stream down with it.
          try { onDelta(delta); } catch { /* the consumer's problem, not the model's */ }
        });
      }
      return stream.finalMessage();
    };

    let message: Anthropic.Message;
    try {
      // One or two sentences against the clock: no thinking, where the model lets it be turned off.
      message = await ask({ ...base, thinking: { type: 'disabled' } });
    } catch (e) {
      // A model that cannot turn thinking off answers 400 before any text — ask once more and let it think,
      // with room for the thinking as well as the answer.
      if (!(e instanceof Anthropic.BadRequestError)) throw e;
      message = await ask({ ...base, max_tokens: Math.max(base.max_tokens, 2000) });
    }

    // A truncated answer is still text (the caller keeps one or two sentences of it); anything else is not an answer.
    if (message.stop_reason !== 'end_turn' && message.stop_reason !== 'stop_sequence' && message.stop_reason !== 'max_tokens') {
      log(`${model} stopped with ${message.stop_reason ?? 'no stop reason'}; using the offline starter`);
      return null;
    }
    let text = '';
    for (const block of message.content) {
      if (block.type === 'text') text += block.text;
    }
    if (!text.trim()) {
      log(`${model} returned no text; using the offline starter`);
      return null;
    }
    return text;
  } catch (e) {
    if (o.signal?.aborted) return null; // nobody is waiting for it any more
    if (e instanceof Anthropic.AuthenticationError) keyRefused();
    log(`${describe(e, { timeoutMs: START_TIMEOUT_MS, modelVar: 'GROVE_START_MODEL' })}; using the offline starter`);
    return null;
  }
}
