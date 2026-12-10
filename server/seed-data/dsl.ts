/**
 * Seed DSL — a tiny scripting layer for writing believable student histories.
 * Every mark goes through the real event path (plantTree + appendEvents) with a simulated
 * clock, so chains verify and the process view / replay have honest timestamps.
 */
import type {
  Actor, AiRole, CardKind, DefenceOutcome, GroveEventBody, NewCard, StageId, TreeState, Wire, WireElType,
} from '../../shared/types';
import { defencePrompts } from '../../shared/ledger';
import { apply, replay } from '../../shared/reducer';
import { compileSpec, specHash } from '../../shared/spec';
import { hasOwn } from '../../shared/view';
import { appendEvents, loadEvents, plantTree } from '../events';
import { updateTreeRow } from '../db';

export type ElSpec = [WireElType, string];
export type PencilOpts = { parent?: string; wire?: Wire; shows?: string[]; isStart?: boolean; stage?: StageId };
export type Draft = [kind: CardKind, text: string, opts?: PencilOpts];
export type CardPatch = { text?: string; wire?: Wire; shows?: string[]; isStart?: boolean; pasted?: boolean };

/** Build a phone wireframe from [type, label] pairs. */
export function wire(els: ElSpec[], device: Wire['device'] = 'phone'): Wire {
  return { device, els: els.map(([type, label], i) => ({ id: `e${i + 1}`, type, label })) };
}

/** `days` days before today at the given local hour. */
export function ago(days: number, hour: number, minute = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d;
}
export function hoursAgo(h: number): Date {
  return new Date(Date.now() - h * 3_600_000);
}

const KIND_STAGE: Partial<Record<CardKind, StageId>> = {
  observation: 1, person: 1, problem: 2, today: 2, signal: 2, approach: 3, tradeoff: 3,
  feature: 4, done: 4, cut: 4, screen: 5, use: 5, example: 5, guard: 5, data: 6, rule: 6,
};

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export class Script {
  readonly treeId: string;
  private readonly prefix: string;
  private state: TreeState;
  private t: number;                 // simulated clock, ms
  private n = 0;                     // id counter
  private rng: number;
  private handoffId: string | null = null;
  private agentName = 'Dry-run agent';

  /**
   * Plant a tree through the real path and return a script positioned at `start`. On an assignment with a
   * fixed brief the given marks are already on the sheet when this returns (plantTree writes them).
   */
  static plant(assignmentId: string, studentId: string, prefix: string, start: Date, title?: string): Script {
    const at = new Date(Math.min(start.getTime(), Date.now())).toISOString();
    const row = plantTree(assignmentId, studentId, title, { at });
    return new Script(row.id, prefix, new Date(at));
  }

  constructor(treeId: string, prefix: string, start: Date) {
    this.treeId = treeId;
    this.prefix = prefix;
    this.t = start.getTime();
    this.rng = hashStr(prefix) || 1;
    this.state = replay(loadEvents(treeId));
  }

  // ── clock ──
  private rand(): number {           // mulberry32 — deterministic per student
    let x = (this.rng += 0x6d2b79f5);
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  }
  wait(minutes: number): this { this.t += minutes * 60_000; return this; }
  /** Next session: `days` calendar days later at `hour` local time. */
  nextDay(hour: number, days = 1): this {
    const d = new Date(this.t);
    d.setDate(d.getDate() + days);
    d.setHours(hour, Math.floor(this.rand() * 45), Math.floor(this.rand() * 60), 0);
    this.t = Math.max(this.t, d.getTime());
    return this;
  }
  /** Jump forward to an absolute time (never backwards). */
  jump(to: Date): this { this.t = Math.max(this.t, to.getTime()); return this; }
  get now(): Date { return new Date(this.t); }
  get tree(): TreeState { return this.state; }

  private id(kind: string): string { this.n += 1; return `${this.prefix}-${kind}${this.n}`; }
  private typingGap(text: string): number {
    return Math.min(240, 24 + text.length * 0.45 + this.rand() * 50);
  }
  /** Saying a line takes less time than typing it. */
  private speakingGap(text: string): number {
    return Math.min(120, 10 + text.length * 0.16 + this.rand() * 25);
  }

  private emit(actor: Actor, body: GroveEventBody, gapSec?: number): string {
    const gap = gapSec ?? 20 + this.rand() * 220;
    // `at` never decreases and never passes the real clock
    this.t = Math.max(this.t, Math.min(this.t + Math.round(gap * 1000), Date.now()));
    const at = new Date(this.t).toISOString();
    let out;
    try {
      out = appendEvents(this.treeId, actor, [body], { at });
    } catch (err) {
      const detail = 'card' in body ? ` ${(body as { card: NewCard }).card.kind} "${(body as { card: NewCard }).card.text.slice(0, 40)}"` : '';
      throw new Error(`[seed ${this.prefix}] ${body.type}${detail} rejected: ${(err as Error).message}`);
    }
    for (const e of out) this.state = apply(this.state, e);
    return at;
  }

  // ── the student ──
  stage(n: StageId): this { this.emit('student', { type: 'stage.entered', stage: n }, 20 + this.rand() * 40); return this; }

  title(text: string): this {
    this.emit('student', { type: 'tree.titled', title: text });
    updateTreeRow(this.treeId, { title: text });
    return this;
  }

  private stageFor(kind: CardKind, parent?: string, stage?: StageId): StageId {
    return stage ?? KIND_STAGE[kind] ?? (parent ? this.state.cards[parent]?.stage : undefined) ?? this.state.stageAt;
  }

  write(kind: CardKind, text: string, o: { stage?: StageId; parent?: string; pasted?: boolean } = {}): string {
    const id = this.id('c');
    const card: NewCard = { id, stage: this.stageFor(kind, o.parent, o.stage), kind, text };
    if (o.parent) card.parentId = o.parent;
    if (o.pasted) card.pasted = true;
    if (kind === 'question') card.qSource = 'student';
    this.emit('student', { type: 'card.written', card }, o.pasted ? 20 + this.rand() * 15 : this.typingGap(text));
    return id;
  }

  /**
   * A mark said aloud on its line instead of typed (the mic is a second keyboard). It is written exactly as
   * `write` writes one — by the student, in ink, their own — with `spoken` noted, the way the page notes it.
   */
  say(kind: CardKind, text: string, o: { stage?: StageId; parent?: string } = {}): string {
    const id = this.id('c');
    const card: NewCard = { id, stage: this.stageFor(kind, o.parent, o.stage), kind, text, spoken: true };
    if (o.parent) card.parentId = o.parent;
    if (kind === 'question') card.qSource = 'student';
    this.emit('student', { type: 'card.written', card }, this.speakingGap(text));
    return id;
  }

  screen(name: string, els: ElSpec[], shows: string[], o: { isStart?: boolean } = {}): string {
    const id = this.id('c');
    const card: NewCard = { id, stage: 5, kind: 'screen', text: name, wire: wire(els), shows };
    if (o.isStart) card.isStart = true;
    this.emit('student', { type: 'card.written', card }, 90 + this.rand() * 150);
    return id;
  }

  /**
   * A command, call, step or place on the Sketch page of a project without screens (CLAUDE.md §4.6).
   * Its examples and "goes wrong when" lines are written under it: `write('example' | 'guard', text, { parent })`.
   */
  use(text: string, shows: string[], o: { isStart?: boolean } = {}): string {
    const id = this.id('c');
    const card: NewCard = { id, stage: 5, kind: 'use', text, shows };
    if (o.isStart) card.isStart = true;
    this.emit('student', { type: 'card.written', card }, 40 + this.typingGap(text));
    return id;
  }

  ink(cardId: string, holdMs?: number, gapSec?: number): this {
    this.emit('student', { type: 'card.inked', cardId, holdMs: holdMs ?? Math.round(700 + this.rand() * 900) }, gapSec);
    return this;
  }
  erase(cardId: string, gapSec?: number): this { this.emit('student', { type: 'card.erased', cardId }, gapSec); return this; }
  edit(cardId: string, patch: CardPatch): this {
    this.emit('student', { type: 'card.edited', cardId, ...patch }, patch.text ? this.typingGap(patch.text) : undefined);
    return this;
  }

  /**
   * Hold to ink a starting idea. The student says why they are taking it, and the sentence stays beside the
   * tick (CLAUDE.md §4.7) — the reducer refuses a start inked without one.
   */
  take(cardId: string, reason: string, holdMs?: number): this {
    this.emit('student', { type: 'card.inked', cardId, holdMs: holdMs ?? Math.round(700 + this.rand() * 900), reason }, this.typingGap(reason));
    return this;
  }

  // ── the ladder of help (CLAUDE.md §4.7) ──
  /** A line is a top-level kind on its own page. `hadOwn` is read off the page, as the server reads it. */
  private line(kind: CardKind): { stage: StageId; hadOwn: boolean } {
    const stage = KIND_STAGE[kind];
    if (!stage) throw new Error(`[seed ${this.prefix}] "${kind}" is not a line on a page`);
    return { stage, hadOwn: hasOwn(this.state, this.state.tip, stage, kind) };
  }

  /**
   * "Stuck?" on a line: the page hands over its openers (rung 1) or shows a worked example about a different
   * project (rung 2). Nothing they show is a mark; only the ask is recorded, by the student, as server/help.ts does.
   */
  stuck(kind: CardKind, rung: 1 | 2 = 1): this {
    const { stage, hadOwn } = this.line(kind);
    this.emit('student', { type: 'help.asked', stage, kind, rung, hadOwn }, rung === 1 ? 30 + this.rand() * 80 : 25 + this.rand() * 45);
    return this;
  }

  /**
   * Rung 3, "Give me a start": the pencil's one starting idea, written as server/help.ts writes it — the ask,
   * what was asked of the pencil and the one pencilled card, all as the pencil and at one moment. Nothing is
   * gated (a start does not wait for `stuck(kind)`), and each ask gives one idea. `from` is the mark the idea grew from.
   */
  start(kind: CardKind, text: string, from?: string): string {
    const { stage, hadOwn } = this.line(kind);
    this.emit('ai', { type: 'help.asked', stage, kind, rung: 3, hadOwn }, 35 + this.rand() * 70);
    const requestId = this.id('r');
    this.emit('ai', { type: 'ai.asked', requestId, role: 'starter', stage, produced: 1, engine: 'claude' }, 0);
    const id = this.id('c');
    const card: NewCard = { id, stage, kind, text, hadOwn };
    if (from) card.fromId = from;
    this.emit('ai', { type: 'card.pencilled', card, role: 'starter', requestId }, 0);
    return id;
  }

  // ── the pencil ──
  /**
   * One ask of the agent producing several pencil marks: ai.asked → card.pencilled… all as actor 'ai'.
   * The skeptic and the sketcher only — what a student says aloud is their own writing (`say`), not the agent's.
   */
  pencils(role: Exclude<AiRole, 'scribe'>, drafts: Draft[]): string[] {
    const stage = drafts[0]?.[2]?.stage ?? this.state.stageAt;
    const requestId = this.id('r');
    this.emit('ai', { type: 'ai.asked', requestId, role, stage, produced: drafts.length, engine: 'claude' }, 20 + this.rand() * 60);
    const ids: string[] = [];
    for (const [kind, text, o = {}] of drafts) {
      const id = this.id('c');
      // '#0' refers to the first draft of this same request (e.g. a done-when under a pencilled feature)
      const parent = o.parent?.startsWith('#') ? ids[Number(o.parent.slice(1))] : o.parent;
      const card: NewCard = { id, stage: this.stageFor(kind, parent, o.stage ?? (KIND_STAGE[kind] ? undefined : stage)), kind, text };
      if (parent) card.parentId = parent;
      if (o.wire) card.wire = o.wire;
      if (o.shows) card.shows = o.shows;
      if (o.isStart) card.isStart = true;
      if (kind === 'question') card.qSource = 'skeptic';
      this.emit('ai', { type: 'card.pencilled', card, role, requestId }, 1);
      ids.push(id);
    }
    return ids;
  }
  pencil(role: Exclude<AiRole, 'scribe'>, kind: CardKind, text: string, o: PencilOpts = {}): string {
    return this.pencils(role, [[kind, text, o]])[0];
  }

  // ── the tree ──
  /** "Try this another way" at a stage. Returns the new branch id; the split-off original is `branch(splitName)`. */
  fork(atStage: StageId, name: string, splitName: string): string {
    const newBranchId = this.id('b');
    const splitBranchId = this.id('b');
    this.emit('student', { type: 'branch.forked', leafId: this.state.tip, atStage, newBranchId, name, splitBranchId, splitName });
    return newBranchId;
  }
  /** Look a branch up by its name. */
  branch(name: string): string {
    const b = Object.values(this.state.branches).find((x) => x.name === name);
    if (!b) throw new Error(`[seed ${this.prefix}] no branch named "${name}"`);
    return b.id;
  }
  tip(branchId: string): this { this.emit('student', { type: 'tip.moved', branchId }, 20 + this.rand() * 30); return this; }
  prune(branchId: string, reason: string): this {
    this.emit('student', { type: 'branch.pruned', branchId, reason }, this.typingGap(reason));
    return this;
  }
  regraft(branchId: string, reason: string): this {
    this.emit('student', { type: 'branch.regrafted', branchId, reason }, this.typingGap(reason));
    return this;
  }

  // ── hand-off ──
  handoff(target: 'dryrun' | 'agent' = 'dryrun', agentName?: string): this {
    this.handoffId = this.id('h');
    this.agentName = agentName ?? (target === 'dryrun' ? 'Dry-run agent' : 'Coding agent');
    const body: GroveEventBody = { type: 'handoff.opened', handoffId: this.handoffId, target, specHash: specHash(compileSpec(this.state)) };
    if (agentName) body.agentName = agentName;
    this.emit('system', body);
    return this;
  }
  /** The agent's question lands on the sheet already in ink (aiRole 'agent', no tick). */
  agentAsks(text: string, aboutId?: string): string {
    if (!this.handoffId) throw new Error(`[seed ${this.prefix}] agentAsks before handoff`);
    const id = this.id('c');
    // same placement as server/handoff.ts: the question sits on the stage of the mark it is about (else stage 6)
    const stage: StageId = (aboutId ? this.state.cards[aboutId]?.stage : undefined) ?? 6;
    const card: NewCard = { id, stage, kind: 'question', text, qSource: 'agent', agentName: this.agentName, handoffId: this.handoffId };
    if (aboutId) card.parentId = aboutId;
    this.emit('agent', { type: 'agent.asked', card, handoffId: this.handoffId }, 2 + this.rand() * 5);
    return id;
  }

  // ── hand in ──
  submit(note?: string): this {
    const body: GroveEventBody = { type: 'tree.submitted' };
    if (note) body.note = note;
    const at = this.emit('student', body, 40 + this.rand() * 90);
    updateTreeRow(this.treeId, { submittedAt: at });
    return this;
  }

  // ── the defence (CLAUDE.md §4.8) ──
  /** The questions the ledger writes from this sheet as it stands: what the instructor asks in person. */
  defencePrompts(): string[] {
    return defencePrompts(this.state, loadEvents(this.treeId));
  }
  /** The instructor marks how one prompt went. The one step the record takes on a sheet that has been handed in. */
  defence(prompt: string, outcome: DefenceOutcome, note?: string): this {
    const body: GroveEventBody = { type: 'defence.recorded', prompt, outcome };
    if (note) body.note = note;
    this.emit('instructor', body, 70 + this.rand() * 140);
    return this;
  }
}
