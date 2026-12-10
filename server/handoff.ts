/**
 * Grove — hand-off (CLAUDE.md §3.1 "Hand-off", §7.3, §10).
 *
 *  · handoffRouter — the student opens a hand-off: a *dry run* (a built-in agent reads the spec and asks
 *    what it would have to guess) or a *real agent* (a token-scoped channel a coding agent uses to read
 *    the spec and post questions).
 *  · agentRouter — that channel. Token in the path, no cookie. It can read the compiled spec, post
 *    questions, and read the student's answers. Nothing else.
 *
 * Invariant 3: everything served here is compiled from ink on the living line (compileSpec) — never
 * pencil, erased marks or cut branches. Invariant 6: questions land on the sheet; this module never
 * drafts an answer.
 */
import { Router, json } from 'express';
import type { Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './db';
import { appendEvents, loadState, GroveError } from './events';
import { requireUser, assertCanRead, assertCanWrite } from './auth';
import { claudeAvailable, claudeJson } from './claude';
import { compileSpec, specMarkdown, specHash } from '../shared/spec';
import { dryRunQuestions } from '../shared/dryrun';
import { newId } from '../shared/ids';
import { projectDef } from '../shared/stages';
import { cardsInView, inkInView, kids, openQuestions } from '../shared/view';
import type {
  Card, GroveEvent, GroveEventBody, HandoffInfo, HandoffResponse, NewCard, Spec, SpecLine, StageId, TreeState,
} from '../shared/types';

db.exec(`CREATE TABLE IF NOT EXISTS handoffs (
  id TEXT PRIMARY KEY,
  treeId TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  target TEXT NOT NULL,
  agentName TEXT,
  specHash TEXT NOT NULL,
  createdAt TEXT NOT NULL
)`);
db.exec('CREATE INDEX IF NOT EXISTS handoffs_tree ON handoffs (treeId, createdAt)');

type HandoffRow = {
  id: string; treeId: string; token: string; target: 'dryrun' | 'agent';
  agentName: string | null; specHash: string; createdAt: string;
};

const MAX_QUESTIONS_PER_DRY_RUN = 5;
const MAX_QUESTIONS_PER_HANDOFF = 30;
const MAX_QUESTION_CHARS = 600;
const MAX_AGENT_NAME_CHARS = 40;
const DRY_RUN_AGENT = 'Dry-run agent';
const MCP_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), 'mcp', 'grove-mcp.ts');

const DRY_RUN_SYSTEM =
  'You are a coding agent about to build this spec. You may not guess. List at most five questions you would ' +
  'need answered before you could build it without asking anything else, most blocking first. Each question ' +
  'concerns one line of the spec; give its cardId when there is one. ' +
  // Questions that can be answered (CLAUDE.md §4.7): one thing at a time, about one named thing, in one sentence.
  'Each is a single question — never two joined by "and" — that names the thing it is about, quoting the line where there is one, ' +
  'and that the author could answer in one sentence. Where you need two things about one line (a language and a signature, ' +
  'a name and the order of its arguments), those are two questions: ask the more blocking one and keep the other for the next run. ' +
  'When there are only two or three likely answers, offer them all in the ' +
  'question and favour none ("Is this a web app, a phone app, or both?"). Otherwise do not suggest answers — and never offer one ' +
  'answer to be confirmed ("…: [0, 1]?", "…: return both at once?"): a question that can be answered "yes" has given the answer ' +
  'away, and working it out is the author\'s job, not yours.';

const DRY_RUN_SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          cardId: { anyOf: [{ type: 'string' }, { type: 'null' }] },
        },
        required: ['text', 'cardId'],
        additionalProperties: false,
      },
    },
  },
  required: ['questions'],
  additionalProperties: false,
} as const;

// ───────────────────────── helpers ─────────────────────────
function baseUrl(): string {
  return `http://localhost:${process.env.GROVE_PORT ?? 4747}`;
}

/** "a command-line tool" — what kind of thing the spec describes, for sentences addressed to an agent. */
function whatItIs(treeId: string): string {
  const name = projectDef(loadState(treeId).project).name;
  return name.charAt(0).toLowerCase() + name.slice(1);
}

function infoOf(row: HandoffRow): HandoffInfo {
  const base = baseUrl();
  const specUrl = `${base}/agent/${row.token}/spec`;
  const questionsUrl = `${base}/agent/${row.token}/questions`;
  const answersUrl = `${base}/agent/${row.token}/answers`;
  const mcpConfig = JSON.stringify({
    mcpServers: {
      grove: {
        type: 'stdio',
        command: 'npx',
        args: ['tsx', MCP_PATH],
        env: { GROVE_URL: base, GROVE_TOKEN: row.token },
      },
    },
  }, null, 2);
  const agentsMd = [
    '# AGENTS.md',
    '',
    `The spec describes ${whatItIs(row.treeId)}. Build only what the spec says. If anything is ambiguous, do not guess: ask through Grove ` +
      `(MCP tool grove_ask_question, or curl POST ${questionsUrl} with {"question":"…"}), ` +
      `then check ${answersUrl} and continue once answered. Read the spec at ${specUrl}.`,
    '',
  ].join('\n');
  return { id: row.id, token: row.token, target: row.target, specUrl, questionsUrl, answersUrl, mcpConfig, agentsMd };
}

function fail(res: Response, e: unknown): void {
  if (e instanceof GroveError) {
    res.status(e.status).json({ error: e.message });
    return;
  }
  console.error('[handoff]', e);
  res.status(500).json({ error: 'Something went wrong on the server.' });
}

function normalise(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function clean(text: unknown, max: number): string {
  return typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

/** Every line of the compiled spec that has a card behind it — the only lines an agent may point at. */
function specLines(spec: Spec): { cardId: string; text: string }[] {
  const out: { cardId: string; text: string }[] = [];
  const add = (l: SpecLine | undefined) => { if (l && l.cardId) out.push({ cardId: l.cardId, text: l.text }); };
  for (const group of [spec.problem, spec.people, spec.observations, spec.today, spec.signals, spec.approach, spec.tradeoffs]) {
    (group ?? []).forEach(add);
  }
  for (const f of spec.features ?? []) { add(f.title); (f.doneWhen ?? []).forEach(add); }
  (spec.outOfScope ?? []).forEach(add);
  for (const s of spec.screens ?? []) add(s.name);
  // Projects without screens: each command, call, step or place, with its examples and what goes wrong.
  for (const u of spec.uses ?? []) { add(u.name); (u.examples ?? []).forEach(add); (u.guards ?? []).forEach(add); }
  (spec.data ?? []).forEach(add);
  (spec.rules ?? []).forEach(add);
  return out;
}

/**
 * An agent's question as a card for the sheet. It sits on the stage of the mark it is about (else
 * stage 6) and is pinned to that mark only when the mark is ink and in the living line's view.
 */
function questionCard(state: TreeState, o: { text: string; about?: string; agentName: string; handoffId: string }): NewCard {
  const about: Card | undefined = o.about ? state.cards[o.about] : undefined;
  const pinned = !!about && about.state === 'ink' && inkInView(state, state.tip).some((c) => c.id === about.id);
  const stage: StageId = about?.stage ?? 6;
  const card: NewCard = {
    id: newId('c_'), kind: 'question', stage, text: o.text,
    qSource: 'agent', agentName: o.agentName, handoffId: o.handoffId,
  };
  if (pinned && about) card.parentId = about.id;
  return card;
}

/** How many of the questions still waiting for an answer the dry-run agent is reminded of. */
const WAITING_MAX = 20;

/**
 * What the dry-run agent asks: Claude when there is a key, the deterministic agent otherwise.
 * `waiting` is what a coding agent has already asked on this sheet and nobody has answered yet: a model shown
 * only the spec asks the same things again in other words, and they land on the sheet twice.
 */
async function dryRun(spec: Spec, waiting: string[] = []): Promise<{ text: string; aboutCardId?: string }[]> {
  let found: { text: string; aboutCardId?: string }[] = [];
  let nothingMore = false;
  if (claudeAvailable()) {
    try {
      const lines = specLines(spec);
      const known = new Set(lines.map((l) => l.cardId));
      const name = projectDef(spec.project).name;
      const what = name.charAt(0).toLowerCase() + name.slice(1);
      const got = await claudeJson<{ questions: { text: string; cardId: string | null }[] }>({
        system: DRY_RUN_SYSTEM,
        user: `This is a spec for ${what}.\n\n${specMarkdown(spec)}\n\nThe lines of this spec, with their cardIds, as JSON:\n${JSON.stringify(lines, null, 1)}` +
          (waiting.length
            ? `\n\nQuestions already asked of the author and still waiting for an answer, as JSON:\n${JSON.stringify(waiting.slice(-WAITING_MAX), null, 1)}\n` +
              'Do not ask any of these again, in the same words or in others. Ask only what is still missing beside them; if nothing is, return no questions.'
            : ''),
        schema: DRY_RUN_SCHEMA,
        maxTokens: 1200,
      });
      // It read the spec beside questions still waiting and had none to add: that is an answer, not a failure.
      nothingMore = waiting.length > 0 && Array.isArray(got?.questions) && got.questions.length === 0;
      for (const q of got?.questions ?? []) {
        const text = clean(q?.text, MAX_QUESTION_CHARS);
        if (!text) continue;
        const aboutCardId = typeof q.cardId === 'string' && known.has(q.cardId) ? q.cardId : undefined;
        found.push(aboutCardId ? { text, aboutCardId } : { text });
      }
    } catch (e) {
      console.error('[handoff] dry run fell back to the offline agent:', e);
      found = [];
      nothingMore = false;
    }
  }
  if (found.length === 0 && !nothingMore) found = dryRunQuestions(spec);
  return found.slice(0, MAX_QUESTIONS_PER_DRY_RUN);
}

// ───────────────────────── student side ─────────────────────────
export const handoffRouter: Router = Router();

handoffRouter.post('/api/trees/:id/handoff', requireUser, json({ limit: '50kb' }), async (req: Request, res: Response) => {
  try {
    const treeId = String(req.params.id);
    assertCanWrite(req, treeId);
    const body = (req.body ?? {}) as { target?: unknown; agentName?: unknown };
    const target = body.target;
    if (target !== 'dryrun' && target !== 'agent') {
      throw new GroveError(400, 'Choose a dry run or a real coding agent.');
    }
    const agentName = clean(body.agentName, MAX_AGENT_NAME_CHARS) || undefined;

    const before = loadState(treeId);
    const spec = compileSpec(before);
    const hash = specHash(spec);
    const row: HandoffRow = {
      id: newId('h_'), treeId, token: randomBytes(16).toString('hex'), target,
      agentName: agentName ?? null, specHash: hash, createdAt: new Date().toISOString(),
    };

    const opened: GroveEventBody = { type: 'handoff.opened', handoffId: row.id, target, specHash: hash };
    if (agentName) opened.agentName = agentName;
    // Record first: if the tree is handed in (or anything else is wrong) no token is minted.
    const events: GroveEvent[] = appendEvents(treeId, 'system', [opened]);
    db.prepare('INSERT INTO handoffs (id, treeId, token, target, agentName, specHash, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(row.id, row.treeId, row.token, row.target, row.agentName, row.specHash, row.createdAt);

    if (target === 'dryrun') {
      const waiting = openQuestions(before, before.tip).filter((c) => c.qSource === 'agent').map((c) => c.text);
      const asked = await dryRun(spec, waiting);
      // The sheet may have moved while the agent was reading; look again before writing on it.
      const state = loadState(treeId);
      const onSheet = new Set(
        cardsInView(state, state.tip).filter((c) => c.kind === 'question').map((c) => normalise(c.text)),
      );
      const bodies: GroveEventBody[] = [];
      for (const q of asked) {
        const key = normalise(q.text);
        if (!key || onSheet.has(key)) continue;
        onSheet.add(key);
        bodies.push({
          type: 'agent.asked',
          handoffId: row.id,
          card: questionCard(state, { text: q.text, about: q.aboutCardId, agentName: DRY_RUN_AGENT, handoffId: row.id }),
        });
      }
      if (bodies.length > 0) events.push(...appendEvents(treeId, 'agent', bodies));
    }

    const out: HandoffResponse = { events, handoff: infoOf(row) };
    res.json(out);
  } catch (e) {
    fail(res, e);
  }
});

handoffRouter.get('/api/trees/:id/handoffs', requireUser, (req: Request, res: Response) => {
  try {
    const treeId = String(req.params.id);
    const tree = assertCanRead(req, treeId);
    const rows = db.prepare('SELECT * FROM handoffs WHERE treeId = ? ORDER BY createdAt DESC, rowid DESC').all(treeId) as unknown as HandoffRow[];
    // The token is the student's line to their agent. An instructor may see that a hand-off happened,
    // never the token itself — otherwise they could post "agent" questions onto the student's record.
    const owner = tree.studentId === (req as Request & { user?: { id: string } }).user?.id;
    const redacted = (r: HandoffRow): HandoffInfo => ({ id: r.id, token: '', target: r.target, specUrl: '', questionsUrl: '', answersUrl: '', mcpConfig: '', agentsMd: '' });
    res.json({ handoffs: rows.map(owner ? infoOf : redacted) });
  } catch (e) {
    fail(res, e);
  }
});

// ───────────────────────── agent side (token in the path; no cookie) ─────────────────────────
export const agentRouter: Router = Router();

/** Resolve the path token, or answer 404 and return null. Every agent response is uncacheable. */
function handoffFor(req: Request, res: Response): HandoffRow | null {
  res.setHeader('Cache-Control', 'no-store');
  const token = String(req.params.token ?? '');
  const row = /^[0-9a-f]{32}$/.test(token)
    ? (db.prepare('SELECT * FROM handoffs WHERE token = ?').get(token) as unknown as HandoffRow | undefined)
    : undefined;
  if (!row) {
    res.status(404).json({ error: 'Unknown hand-off token.' });
    return null;
  }
  return row;
}

agentRouter.get('/agent/:token/spec', (req: Request, res: Response) => {
  try {
    const row = handoffFor(req, res);
    if (!row) return;
    // Ink on the living line only — compileSpec guarantees it. Nothing else from state goes out.
    const spec = compileSpec(loadState(row.treeId));
    const title = (spec.title || 'Untitled idea').replace(/-{2,}/g, '—').replace(/[\r\n]+/g, ' ');
    const header = [
      `<!-- Grove spec: ${title} -->`,
      `<!-- spec hash: ${specHash(spec)} -->`,
      '<!-- compiled from ink only -->',
    ].join('\n');
    res.type('text/markdown; charset=utf-8').send(`${header}\n\n${specMarkdown(spec)}`);
  } catch (e) {
    fail(res, e);
  }
});

agentRouter.post('/agent/:token/questions', json({ limit: '50kb' }), (req: Request, res: Response) => {
  try {
    const row = handoffFor(req, res);
    if (!row) return;
    const body = (req.body ?? {}) as { question?: unknown; about?: unknown; agent?: unknown };
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    if (question.length < 1 || question.length > MAX_QUESTION_CHARS) {
      throw new GroveError(400, `Send {"question": "…"} — one question, 1 to ${MAX_QUESTION_CHARS} characters.`);
    }
    if (body.about !== undefined && body.about !== null && typeof body.about !== 'string') {
      throw new GroveError(400, '"about" must be a card id from the spec.');
    }
    if (body.agent !== undefined && body.agent !== null && (typeof body.agent !== 'string' || body.agent.trim().length > MAX_AGENT_NAME_CHARS)) {
      throw new GroveError(400, `"agent" must be a name of at most ${MAX_AGENT_NAME_CHARS} characters.`);
    }

    const state = loadState(row.treeId);
    if (state.submitted) {
      throw new GroveError(409, 'This tree has been handed in. It is read-only, so questions can no longer be asked.');
    }
    const already = Object.values(state.cards).filter((c) => c.kind === 'question' && c.qSource === 'agent' && c.handoffId === row.id).length;
    if (already >= MAX_QUESTIONS_PER_HANDOFF) {
      throw new GroveError(429, `This hand-off has reached its limit of ${MAX_QUESTIONS_PER_HANDOFF} questions.`);
    }

    const agentName = (typeof body.agent === 'string' && body.agent.trim()) || row.agentName || 'Coding agent';
    const card = questionCard(state, {
      text: question,
      about: typeof body.about === 'string' ? body.about.trim() : undefined,
      agentName,
      handoffId: row.id,
    });
    try {
      appendEvents(row.treeId, 'agent', [{ type: 'agent.asked', handoffId: row.id, card }]);
    } catch (e) {
      // The shared validator refused it — in practice, the tree was handed in a moment ago.
      if (e instanceof GroveError && e.status !== 404) throw new GroveError(409, e.message);
      throw e;
    }
    res.json({ id: card.id });
  } catch (e) {
    fail(res, e);
  }
});

agentRouter.get('/agent/:token/answers', (req: Request, res: Response) => {
  try {
    const row = handoffFor(req, res);
    if (!row) return;
    const state = loadState(row.treeId);
    // Only ink on the living line reaches the agent — the same rule as the spec.
    const ink = inkInView(state, state.tip);
    const inView = new Set(ink.map((c) => c.id));
    const answered: { id: string; question: string; answer: string }[] = [];
    const open: { id: string; question: string }[] = [];
    const questions = ink
      .filter((c) => c.kind === 'question' && c.qSource === 'agent')
      .sort((a, b) => a.createdSeq - b.createdSeq);
    for (const q of questions) {
      const answers = kids(state, q.id, ['ink'])
        .filter((c) => c.kind === 'answer' && inView.has(c.id))
        .sort((a, b) => (a.inkedSeq ?? a.createdSeq) - (b.inkedSeq ?? b.createdSeq));
      const latest = answers[answers.length - 1];
      if (latest) answered.push({ id: q.id, question: q.text, answer: latest.text });
      else open.push({ id: q.id, question: q.text });
    }
    res.json({ answered, open });
  } catch (e) {
    fail(res, e);
  }
});

/** Anything else under a token path: say so plainly rather than falling through to the web app. */
agentRouter.all('/agent/:token/{*rest}', (req: Request, res: Response) => {
  const row = handoffFor(req, res);
  if (!row) return;
  res.status(404).json({ error: 'The agent channel has three addresses: GET …/spec, POST …/questions, GET …/answers.' });
});
