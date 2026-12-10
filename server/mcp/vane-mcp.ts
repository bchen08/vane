/**
 * Vane MCP server — the agent channel as three tools, over stdio.
 *
 *   VANE_URL=http://localhost:4747 VANE_TOKEN=<hand-off token> npx tsx server/mcp/vane-mcp.ts
 *
 * A coding agent (Claude Code, Cursor, Kiro, Codex …) can read the spec, ask the student a question
 * (it lands on their sheet), and check for answers. That is all the token allows (CLAUDE.md §10).
 *
 * stdout belongs to the MCP transport. Everything else is logged to stderr.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const VANE_URL = (process.env.VANE_URL ?? '').trim().replace(/\/+$/, '');
const VANE_TOKEN = (process.env.VANE_TOKEN ?? '').trim();

if (!VANE_URL || !VANE_TOKEN) {
  console.error(
    'vane-mcp: VANE_URL and VANE_TOKEN must both be set.\n' +
    '  Open a hand-off to a real agent in Vane (stage 6) and copy the .mcp.json it gives you, e.g.\n' +
    '  VANE_URL=http://localhost:4747 VANE_TOKEN=<token> npx tsx server/mcp/vane-mcp.ts',
  );
  process.exit(1);
}

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean };
const say = (text: string): ToolResult => ({ content: [{ type: 'text', text }] });
const sayError = (text: string): ToolResult => ({ content: [{ type: 'text', text }], isError: true });

const channel = (leaf: 'spec' | 'questions' | 'answers') => `${VANE_URL}/agent/${encodeURIComponent(VANE_TOKEN)}/${leaf}`;

/** Call the Vane agent channel. Never throws: returns the body, or a plain sentence saying what went wrong. */
async function call(leaf: 'spec' | 'questions' | 'answers', init?: RequestInit): Promise<{ ok: true; body: string } | { ok: false; why: string }> {
  let res: Response;
  try {
    res = await fetch(channel(leaf), { ...init, signal: AbortSignal.timeout(15_000) });
  } catch (e) {
    return { ok: false, why: `Could not reach Vane at ${VANE_URL} (${e instanceof Error ? e.message : String(e)}). Is it running?` };
  }
  const body = await res.text().catch(() => '');
  if (!res.ok) {
    let message = body;
    try { message = (JSON.parse(body) as { error?: string }).error ?? body; } catch { /* not JSON */ }
    return { ok: false, why: `Vane said no (${res.status}): ${message || res.statusText}` };
  }
  return { ok: true, body };
}

const server = new McpServer(
  { name: 'vane', version: '1.0.0' },
  {
    instructions:
      'Vane holds the spec a student wrote for you to build. Build only what the spec says. If anything is ' +
      'ambiguous, do not guess: ask with vane_ask_question, then call vane_check_answers and continue once ' +
      'the student has answered.',
  },
);

server.registerTool(
  'vane_read_spec',
  {
    title: 'Read the spec',
    description: 'Read the current spec (Markdown), compiled from what the student has committed to. Read it before building, and again after questions are answered.',
    annotations: { readOnlyHint: true },
  },
  async () => {
    const r = await call('spec');
    return r.ok ? say(r.body) : sayError(r.why);
  },
);

server.registerTool(
  'vane_ask_question',
  {
    title: 'Ask the student a question',
    description: 'Ask the student one clarifying question. It lands on their sheet for them to answer. Use this instead of guessing whenever the spec is ambiguous or silent. One question per call.',
    inputSchema: {
      question: z.string().min(1).max(600).describe('One question, in plain words, that the student can answer in a sentence or two.'),
      about: z.string().max(80).optional().describe('The id of the spec card the question is about, when you know it.'),
    },
  },
  async ({ question, about }) => {
    const payload: { question: string; about?: string } = { question: question.trim() };
    if (about && about.trim()) payload.about = about.trim();
    const r = await call('questions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!r.ok) return sayError(r.why);
    let id = '';
    try { id = String((JSON.parse(r.body) as { id?: string }).id ?? ''); } catch { /* fall through */ }
    return say(`Question sent to the student (id ${id || 'unknown'}). Call vane_check_answers to see when it is answered; do not guess in the meantime.`);
  },
);

server.registerTool(
  'vane_check_answers',
  {
    title: 'Check for answers',
    description: 'List the questions agents have asked about this spec: those the student has answered (with the answer) and those still open.',
    annotations: { readOnlyHint: true },
  },
  async () => {
    const r = await call('answers');
    if (!r.ok) return sayError(r.why);
    let data: { answered?: { id: string; question: string; answer: string }[]; open?: { id: string; question: string }[] };
    try { data = JSON.parse(r.body); } catch { return sayError('Vane sent back something that was not JSON.'); }
    const answered = data.answered ?? [];
    const open = data.open ?? [];
    const lines: string[] = [];
    lines.push(`Answered (${answered.length}):`);
    if (answered.length === 0) lines.push('  (none yet)');
    for (const a of answered) lines.push(`  [${a.id}] Q: ${a.question}`, `      A: ${a.answer}`);
    lines.push('', `Still open (${open.length}):`);
    if (open.length === 0) lines.push('  (none)');
    for (const o of open) lines.push(`  [${o.id}] Q: ${o.question}`);
    if (open.length > 0) lines.push('', 'Do not guess the open ones. Work on something they do not block, or check again later.');
    return say(lines.join('\n'));
  },
);

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`vane-mcp: connected over stdio; talking to ${VANE_URL}`);
}

main().catch((e) => {
  console.error('vane-mcp: could not start:', e);
  process.exit(1);
});
