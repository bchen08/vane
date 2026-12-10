/**
 * The Claude module against a stand-in API over HTTP (CLAUDE.md §9). Nothing here reaches Anthropic: the SDK is
 * pointed at a local server that answers the three calls Grove makes — "do you know this model?" (the check at
 * start-up), a message asked for as JSON (the skeptic, the sketcher) and a message streamed as text (the starter).
 *
 * Pinned: a key the API refuses is no key — found at start-up, said plainly, and no ask is wasted on it;
 * a working key in `.env` takes over from a refused one in the environment; a key refused mid-run is noticed;
 * an API that cannot be reached leaves Claude on; and what Grove sends is what the API documents.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

type Seen = { method: string; path: string; key: string; beta: string; body: Record<string, unknown> | null };
const api = {
  seen: [] as Seen[],
  /** Keys the stand-in accepts. */
  good: new Set(['good-key']),
  /** Models it knows. */
  models: new Set(['claude-opus-5-5', 'claude-haiku-5-5']),
  /** Answer a message that carries `fallbacks` with 400, as a platform without that beta would. */
  refuseFallbacks: false,
  /** What a JSON message says, and what a streamed one says piece by piece. */
  json: '{"questions":[]}',
  pieces: ['Keep one list ', 'on the fridge door.'],
};
let server: Server;
let base = '';

const error = (res: ServerResponse, status: number, type: string, message: string): void => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ type: 'error', error: { type, message } }));
};
const message = (model: string, text: string) => ({
  id: 'msg_test', type: 'message', role: 'assistant', model, content: [{ type: 'text', text }],
  stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 },
});

function answer(req: IncomingMessage, res: ServerResponse, raw: string): void {
  const path = (req.url ?? '').split('?')[0];
  // this SDK sends the key as a bearer token; older ones sent `x-api-key`
  const key = String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '') || String(req.headers['x-api-key'] ?? '');
  const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  api.seen.push({ method: req.method ?? '', path, key, beta: String(req.headers['anthropic-beta'] ?? ''), body });
  if (!api.good.has(key)) return error(res, 401, 'authentication_error', 'invalid x-api-key');

  if (req.method === 'GET' && path.startsWith('/v1/models/')) {
    const id = decodeURIComponent(path.slice('/v1/models/'.length));
    if (!api.models.has(id)) return error(res, 404, 'not_found_error', `model: ${id}`);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ id, type: 'model', display_name: id, created_at: '2026-01-01T00:00:00Z' }));
    return;
  }
  if (req.method === 'POST' && path === '/v1/messages' && body) {
    const model = String(body.model);
    if (body.fallbacks !== undefined && api.refuseFallbacks) return error(res, 400, 'invalid_request_error', 'fallbacks: Extra inputs are not permitted');
    if (!body.stream) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(message(model, api.json)));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const send = (event: string, data: unknown): void => { res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); };
    send('message_start', { type: 'message_start', message: { ...message(model, ''), content: [], stop_reason: null } });
    send('content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
    for (const text of api.pieces) send('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } });
    send('content_block_stop', { type: 'content_block_stop', index: 0 });
    send('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 9 } });
    send('message_stop', { type: 'message_stop' });
    res.end();
    return;
  }
  error(res, 404, 'not_found_error', `nothing at ${req.method} ${path}`);
}

beforeAll(async () => {
  server = createServer((req, res) => {
    let raw = '';
    req.on('data', (c: Buffer) => { raw += c.toString(); });
    req.on('end', () => answer(req, res, raw));
  });
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => { await new Promise((resolve) => { server.close(resolve); }); });

const ENV = ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_BASE_URL', 'GROVE_AI', 'GROVE_MODEL', 'GROVE_START_MODEL'] as const;
const before = Object.fromEntries(ENV.map((k) => [k, process.env[k]]));
afterEach(() => {
  for (const k of ENV) { if (before[k] === undefined) delete process.env[k]; else process.env[k] = before[k]; }
  vi.doUnmock('./env');
  vi.restoreAllMocks();
});

/** A fresh copy of the module, as a server process starting with this environment (and this `.env`) would have. */
async function start(env: Partial<Record<(typeof ENV)[number], string>>, file: Record<string, string> = {}) {
  for (const k of ENV) delete process.env[k];
  process.env.ANTHROPIC_BASE_URL = base;
  Object.assign(process.env, env);
  api.seen = [];
  api.refuseFallbacks = false;
  api.json = '{"questions":[]}';
  vi.spyOn(process.stderr, 'write').mockImplementation(() => true);   // the module logs what it found; keep the test output quiet
  vi.resetModules();
  vi.doMock('./env', () => ({ fileEnv: file }));
  return import('./claude');
}
const SCHEMA = { type: 'object', properties: { questions: { type: 'array', items: { type: 'string' } } }, required: ['questions'], additionalProperties: false };

describe('which agent answers', () => {
  it('no key: the offline agent, and nothing is asked of the API', async () => {
    const c = await start({});
    expect(c.claudeAvailable()).toBe(false);
    expect(c.claudeStatus()).toEqual({ engine: 'offline', why: 'no-key' });
    expect(await c.checkClaude()).toMatch(/offline agent — no ANTHROPIC_API_KEY is set/);
    expect(await c.claudeJson({ system: 's', user: 'u', schema: SCHEMA })).toBeNull();
    expect(api.seen).toEqual([]);
  });

  it('GROVE_AI=offline: the offline agent even with a key, and nothing is asked', async () => {
    const c = await start({ ANTHROPIC_API_KEY: 'good-key', GROVE_AI: 'offline' });
    expect(c.claudeStatus()).toEqual({ engine: 'offline', why: 'off' });
    expect(await c.checkClaude()).toMatch(/GROVE_AI=offline/);
    expect(api.seen).toEqual([]);
  });

  it('a working key: Claude, with both models named', async () => {
    const c = await start({ ANTHROPIC_API_KEY: 'good-key' });
    expect(await c.checkClaude()).toBe('The agent: Claude (claude-opus-5-5; starting ideas on claude-haiku-5-5).');
    expect(c.claudeStatus()).toEqual({ engine: 'claude' });
    expect(api.seen.map((s) => `${s.method} ${s.path}`)).toEqual(['GET /v1/models/claude-opus-5-5', 'GET /v1/models/claude-haiku-5-5']);
  });

  it('a key the API refuses is no key: said at start-up, and no ask is spent on it afterwards', async () => {
    const c = await start({ ANTHROPIC_API_KEY: 'stale-key' });
    expect(c.claudeAvailable()).toBe(true);                       // not yet known
    const line = await c.checkClaude();
    expect(line).toMatch(/offline agent — Anthropic refused ANTHROPIC_API_KEY \(401/);
    expect(line).not.toContain('stale-key');
    expect(c.claudeAvailable()).toBe(false);
    expect(c.claudeStatus()).toEqual({ engine: 'offline', why: 'refused' });
    const asked = api.seen.length;
    expect(await c.claudeJson({ system: 's', user: 'u', schema: SCHEMA })).toBeNull();
    expect(await c.claudeText({ system: 's', user: 'u' })).toBeNull();
    expect(api.seen.length).toBe(asked);
  });

  it('a working key in .env takes over from a refused one in the environment', async () => {
    const c = await start({ ANTHROPIC_API_KEY: 'stale-key' }, { ANTHROPIC_API_KEY: 'good-key' });
    expect(await c.checkClaude()).toMatch(/^The agent: Claude \(/);
    expect(c.claudeStatus()).toEqual({ engine: 'claude' });
    expect(await c.claudeJson({ system: 's', user: 'u', schema: SCHEMA })).toEqual({ questions: [] });
    expect(api.seen.at(-1)).toMatchObject({ path: '/v1/messages', key: 'good-key' });
  });

  it('two refused keys: still the offline agent', async () => {
    const c = await start({ ANTHROPIC_API_KEY: 'stale-key' }, { ANTHROPIC_API_KEY: 'another-stale-key' });
    expect(await c.checkClaude()).toMatch(/Anthropic refused ANTHROPIC_API_KEY/);
    expect(c.claudeAvailable()).toBe(false);
  });

  it('a key refused later, mid-run, is noticed on the ask that met it', async () => {
    const c = await start({ ANTHROPIC_API_KEY: 'good-key' });
    await c.checkClaude();
    api.good.delete('good-key');
    try {
      expect(await c.claudeJson({ system: 's', user: 'u', schema: SCHEMA })).toBeNull();
      expect(c.claudeStatus()).toEqual({ engine: 'offline', why: 'refused' });
    } finally {
      api.good.add('good-key');
    }
  });

  it('a model the API does not know is named, and Claude stays on for the other', async () => {
    const c = await start({ ANTHROPIC_API_KEY: 'good-key', GROVE_MODEL: 'claude-typo' });
    const line = await c.checkClaude();
    expect(line).toMatch(/does not know the model “claude-typo” \(check GROVE_MODEL\)/);
    expect(c.claudeAvailable()).toBe(true);
  });

  it('an API that cannot be reached leaves Claude on, to be tried when someone asks', async () => {
    const c = await start({ ANTHROPIC_API_KEY: 'good-key', ANTHROPIC_BASE_URL: 'http://127.0.0.1:9' });
    const line = await c.checkClaude();
    expect(line).toMatch(/^The agent: Claude \(.*not checked/);
    expect(c.claudeAvailable()).toBe(true);
  });
});

describe('what is sent, and what comes back', () => {
  it('claudeJson: the main model at low effort, the answer held to the schema, the refusal fallback asked for', async () => {
    const c = await start({ ANTHROPIC_API_KEY: 'good-key' });
    api.json = '{"questions":["Is “soon” minutes, hours or days?"]}';
    expect(await c.claudeJson({ system: 'be brief', user: 'the page', schema: SCHEMA })).toEqual({ questions: ['Is “soon” minutes, hours or days?'] });
    const sent = api.seen.at(-1)!;
    expect(sent.path).toBe('/v1/messages');
    expect(sent.beta).toContain('server-side-fallback-2026-07-01');
    expect(sent.body).toMatchObject({
      model: 'claude-opus-5-5', system: 'be brief', messages: [{ role: 'user', content: 'the page' }], fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    });
    // nothing this model refuses: no thinking setting, no sampling settings, no prefill
    for (const k of ['thinking', 'temperature', 'top_p', 'top_k']) expect(sent.body).not.toHaveProperty(k);
  });

  it('claudeJson: where the fallback form is not accepted, it is asked once more without it', async () => {
    const c = await start({ ANTHROPIC_API_KEY: 'good-key' });
    api.refuseFallbacks = true;
    expect(await c.claudeJson({ system: 's', user: 'u', schema: SCHEMA })).toEqual({ questions: [] });
    const [first, second] = api.seen.slice(-2);
    expect(first.body).toHaveProperty('fallbacks');
    expect(second.body).not.toHaveProperty('fallbacks');
    expect(second.body).toMatchObject({ output_config: { format: { type: 'json_schema' } } });
  });

  it('claudeJson: an answer that is not JSON is no answer', async () => {
    const c = await start({ ANTHROPIC_API_KEY: 'good-key' });
    api.json = 'Sure! Here are some questions.';
    expect(await c.claudeJson({ system: 's', user: 'u', schema: SCHEMA })).toBeNull();
    expect(c.claudeAvailable()).toBe(true);
  });

  it('claudeText: the small model, streamed piece by piece, the whole text at the end', async () => {
    const c = await start({ ANTHROPIC_API_KEY: 'good-key' });
    const got: string[] = [];
    expect(await c.claudeText({ system: 's', user: 'u', onDelta: (t) => got.push(t) })).toBe('Keep one list on the fridge door.');
    expect(got.join('')).toBe('Keep one list on the fridge door.');
    expect(api.seen.at(-1)!.body).toMatchObject({ model: 'claude-haiku-5-5', stream: true, thinking: { type: 'disabled' }, output_config: { effort: 'low' } });
  });
});
