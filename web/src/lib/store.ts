import { HELPER } from '../../../shared/names';
import { create } from 'zustand';
import type {
  AiRequestBody, AiResponse, AppendResponse, Assignment, CardKind, GroveEvent, GroveEventBody, HelpRequestBody, HelpResponse,
  MeResponse, NewCard, StageId, StartChunk, StartRequestBody, TreeMeta, TreeResponse, TreeState, Wire,
} from '../../../shared/types';
import { apply, emptyTree, replay, validate } from '../../../shared/reducer';
import { isLeaf, leafUnder, pathTo } from '../../../shared/view';
import { newId } from '../../../shared/ids';
import { api, apiLines } from './api';
import { saveDrafts } from './drafts';

export type CardPatch = { text?: string; wire?: Wire; shows?: string[]; isStart?: boolean; pasted?: boolean };

export interface GroveStore {
  me: MeResponse | null;
  meta: TreeMeta | null;
  assignment: Assignment | null;
  events: GroveEvent[];
  state: TreeState | null;
  canWrite: boolean;
  stage: StageId;
  busy: { ai: boolean; saving: boolean };
  error: string | null;
  /** UI-only: a cut branch being read; null = the tip */
  viewBranchId: string | null;

  loadMe(): Promise<MeResponse>;
  loadTree(treeId: string): Promise<void>;
  act(bodies: GroveEventBody | GroveEventBody[]): Promise<void>;
  ingest(events: GroveEvent[]): void;
  askAi(r: Omit<AiRequestBody, 'leafId'>): Promise<AiResponse>;
  /** Rungs 1 and 2 of the ladder of help: records the ask, answers with the questions or the example. Throws like askAi. */
  askHelp(stage: StageId, kind: CardKind, rung: 1 | 2): Promise<HelpResponse>;
  /**
   * Rung 3: one starting idea. `onDelta` gets the idea piece by piece as it is written; when it is done its
   * events (the pencilled mark among them) are ingested. Throws like askAi.
   */
  askStart(stage: StageId, kind: CardKind, onDelta: (text: string) => void): Promise<{ engine: 'claude' | 'offline'; message?: string }>;
  goStage(stage: StageId): void;
  viewBranch(id: string | null): void;
  write(card: Omit<NewCard, 'id'> & { id?: string }): Promise<string>;
  /** `reason` is the sentence a starting idea is inked with ("Why are you taking this?"); ignored on any other mark. */
  ink(cardId: string, holdMs?: number, reason?: string): Promise<void>;
  erase(cardId: string): Promise<void>;
  edit(cardId: string, patch: CardPatch): Promise<void>;
  fork(atStage: StageId, name: string, splitName?: string): Promise<void>;
  prune(branchId: string, reason: string): Promise<void>;
  regraft(branchId: string, reason: string): Promise<void>;
  moveTip(branchId: string): Promise<void>;
}

/*
 * The log the server has confirmed, and the batches still on their way.
 * `events` in the store is always confirmed + provisional envelopes for the pending batches,
 * and `state` is always replay(events) — the same reducer the server runs.
 */
let confirmed: GroveEvent[] = [];
let pending: { key: number; at: string; bodies: GroveEventBody[] }[] = [];
let queue: Promise<void> = Promise.resolve();
let batchKey = 0;
let currentTreeId = '';

function provisional(treeId: string): GroveEvent[] {
  let seq = confirmed.length ? confirmed[confirmed.length - 1].seq : 0;
  const out: GroveEvent[] = [];
  for (const p of pending) {
    for (const body of p.bodies) {
      out.push({ treeId, seq: ++seq, at: p.at, actor: 'student', body, prev: 'pending', hash: 'pending' });
    }
  }
  return out;
}

function rebuild(treeId: string): { events: GroveEvent[]; state: TreeState } {
  const events = [...confirmed, ...provisional(treeId)];
  let state: TreeState;
  try {
    state = events.length ? replay(events) : emptyTree(treeId);
  } catch {
    // a provisional event the reducer cannot take: fall back to what the server confirmed
    pending = [];
    state = confirmed.length ? replay(confirmed) : emptyTree(treeId);
    return { events: [...confirmed], state };
  }
  return { events, state };
}

function mergeConfirmed(incoming: GroveEvent[]) {
  if (!incoming.length) return;
  const bySeq = new Map<number, GroveEvent>();
  for (const e of confirmed) bySeq.set(e.seq, e);
  for (const e of incoming) bySeq.set(e.seq, e);
  confirmed = [...bySeq.values()].sort((a, b) => a.seq - b.seq);
}

/** Resolves once everything written so far has reached the server (or been refused). Read after it, never beside it. */
export function saved(): Promise<void> {
  return queue.catch(() => undefined);
}

function sentence(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Something went wrong.';
}

/**
 * The leaf whose page is on screen: the cut branch being read, if there is one, otherwise the tip.
 * `reading` is that cut branch's id (null on the living line) — the sheet is read-only while it is set.
 */
export function leafOnScreen(s: Pick<GroveStore, 'state' | 'viewBranchId'>): { leafId: string; reading: string | null } | null {
  const state = s.state;
  if (!state) return null;
  const reading = s.viewBranchId && state.branches[s.viewBranchId] ? s.viewBranchId : null;
  if (!reading) return { leafId: state.tip, reading: null };
  return { leafId: isLeaf(state, reading) ? reading : leafUnder(state, reading), reading };
}

export const useGrove = create<GroveStore>((set, get) => {
  const sync = (extra?: Partial<GroveStore>) => {
    const r = rebuild(currentTreeId);
    set({ events: r.events, state: r.state, busy: { ...get().busy, saving: pending.length > 0 }, ...extra });
  };

  /**
   * A step that takes the page away (a fork, a cut, a move to another way): the lines on it are saved first —
   * a written mark goes to the way the tip is on, so they must be on the record before the tip moves.
   * Not when the step would be refused: then the page stays, and so does what is being typed.
   */
  const turnPage = (body: GroveEventBody) => {
    const s = get();
    if (!s.state || !s.canWrite) return;
    try { if (validate(s.state, body, 'student') === null) saveDrafts(); } catch { /* refused: nothing turns */ }
  };

  return {
    me: null,
    meta: null,
    assignment: null,
    events: [],
    state: null,
    canWrite: false,
    stage: 1,
    busy: { ai: false, saving: false },
    error: null,
    viewBranchId: null,

    async loadMe() {
      const me = await api<MeResponse>('/api/me');
      set((s) => ({ me, assignment: s.assignment ?? me.assignment }));
      return me;
    },

    async loadTree(treeId) {
      // what was written just before this (a turned page saves its lines) is on the server before it is read back
      await queue.catch(() => undefined);
      const r = await api<TreeResponse>(`/api/trees/${treeId}`);
      await queue.catch(() => undefined);
      currentTreeId = treeId;
      confirmed = [...r.events].sort((a, b) => a.seq - b.seq);
      pending = [];
      const built = rebuild(treeId);
      const sameTree = get().meta?.id === treeId;
      set({
        meta: r.meta,
        assignment: r.assignment,
        canWrite: r.canWrite,
        events: built.events,
        state: built.state,
        stage: sameTree ? get().stage : (built.state.stageAt ?? 1),
        viewBranchId: sameTree ? get().viewBranchId : null,
        error: null,
        busy: { ai: false, saving: false },
      });
    },

    act(bodies) {
      const list = Array.isArray(bodies) ? bodies : [bodies];
      const s0 = get();
      if (!s0.state || !s0.meta || list.length === 0) return Promise.resolve();
      if (!s0.canWrite) {
        set({ error: 'This tree is read-only.' });
        return Promise.resolve();
      }
      const treeId = s0.meta.id;

      // instant feedback: the same validation the server will run, body by body
      const at = new Date().toISOString();
      let probe: TreeState = s0.state;
      let seq = s0.events.length ? s0.events[s0.events.length - 1].seq : 0;
      for (const body of list) {
        let problem: string | null = null;
        try { problem = validate(probe, body, 'student'); } catch (e) { problem = sentence(e); }
        if (problem) {
          set({ error: problem });
          return Promise.resolve();
        }
        try {
          probe = apply(probe, { treeId, seq: ++seq, at, actor: 'student', body, prev: 'pending', hash: 'pending' });
        } catch (e) {
          set({ error: sentence(e) });
          return Promise.resolve();
        }
      }

      const batch = { key: ++batchKey, at, bodies: list };
      pending.push(batch);
      sync({ error: null });

      const run = async () => {
        if (currentTreeId !== treeId) { pending = pending.filter((p) => p !== batch); return; }
        try {
          const res = await api<AppendResponse>(`/api/trees/${treeId}/events`, { method: 'POST', body: { bodies: list } });
          pending = pending.filter((p) => p !== batch);
          mergeConfirmed(res.events);
          if (currentTreeId === treeId) {
            const last = confirmed[confirmed.length - 1];
            const meta = get().meta;
            sync(meta && last ? { meta: { ...meta, eventCount: confirmed.length, headHash: last.hash } } : undefined);
          }
        } catch (e) {
          // roll back this batch and everything queued behind it (they were built on top of it)
          pending = pending.filter((p) => p.key < batch.key);
          if (currentTreeId === treeId) sync({ error: sentence(e) });
        }
      };
      queue = queue.then(run, run);
      return queue;
    },

    ingest(events) {
      if (!events?.length) return;
      mergeConfirmed(events.filter((e) => !currentTreeId || e.treeId === currentTreeId));
      sync();
    },

    async askAi(r) {
      const s = get();
      if (!s.state || !s.meta) throw new Error('There is no sheet open.');
      const treeId = s.meta.id;
      set({ busy: { ...get().busy, ai: true } });
      try {
        await queue.catch(() => undefined);
        const leafId = get().state?.tip ?? s.state.tip;
        const res = await api<AiResponse>(`/api/trees/${treeId}/ai`, { method: 'POST', body: { ...r, leafId } });
        get().ingest(res.events ?? []);
        return res;
      } finally {
        set({ busy: { ...get().busy, ai: false } });
      }
    },

    async askHelp(stage, kind, rung) {
      const s = get();
      if (!s.state || !s.meta) throw new Error('There is no sheet open.');
      const treeId = s.meta.id;
      await queue.catch(() => undefined);
      const body: HelpRequestBody = { leafId: get().state?.tip ?? s.state.tip, stage, kind, rung };
      const res = await api<HelpResponse>(`/api/trees/${treeId}/help`, { method: 'POST', body });
      get().ingest(res.events ?? []);
      return res;
    },

    async askStart(stage, kind, onDelta) {
      const s = get();
      if (!s.state || !s.meta) throw new Error('There is no sheet open.');
      const treeId = s.meta.id;
      set({ busy: { ...get().busy, ai: true } });
      try {
        await queue.catch(() => undefined);
        const body: StartRequestBody = { leafId: get().state?.tip ?? s.state.tip, stage, kind };
        const end: { done: { engine: 'claude' | 'offline'; message?: string } | null; error: string | null } = { done: null, error: null };
        await apiLines<StartChunk>(`/api/trees/${treeId}/start`, body, (chunk) => {
          if (!chunk || typeof chunk !== 'object' || end.done || end.error !== null) return;
          if ('delta' in chunk) {
            if (typeof chunk.delta === 'string' && chunk.delta) onDelta(chunk.delta);
          } else if ('done' in chunk) {
            get().ingest(chunk.events ?? []);
            end.done = chunk.message ? { engine: chunk.engine, message: chunk.message } : { engine: chunk.engine };
          } else if ('error' in chunk) {
            end.error = typeof chunk.error === 'string' && chunk.error ? chunk.error : `${HELPER.The} could not answer. Try again.`;
          }
        });
        if (end.error !== null) throw new Error(end.error);
        if (!end.done) throw new Error(`${HELPER.The} stopped before it finished. Try again.`);
        return end.done;
      } finally {
        set({ busy: { ...get().busy, ai: false } });
      }
    },

    goStage(stage) {
      const s = get();
      // a turned page keeps what was typed on it: its lines become marks before the page changes
      if (stage !== s.stage) saveDrafts();
      set({ stage });
      if (s.canWrite && s.state && s.state.stageAt !== stage) void get().act({ type: 'stage.entered', stage });
    },

    viewBranch(id) {
      const s = get();
      if (leafOnScreen({ state: s.state, viewBranchId: id })?.leafId !== leafOnScreen(s)?.leafId) saveDrafts();
      set({ viewBranchId: id });
    },

    async write(card) {
      const id = card.id ?? newId('c_');
      await get().act({ type: 'card.written', card: { ...card, id } });
      return id;
    },

    ink(cardId, holdMs, reason) {
      const why = reason?.trim();
      return get().act({
        type: 'card.inked', cardId,
        ...(holdMs === undefined ? {} : { holdMs: Math.round(holdMs) }),
        ...(why ? { reason: why } : {}),
      });
    },

    erase(cardId) {
      return get().act({ type: 'card.erased', cardId });
    },

    edit(cardId, patch) {
      return get().act({ type: 'card.edited', cardId, ...patch });
    },

    fork(atStage, name, splitName = 'First way') {
      const s = get().state;
      if (!s) return Promise.resolve();
      const body: GroveEventBody = {
        type: 'branch.forked', leafId: s.tip, atStage, newBranchId: newId('b_'), name,
        splitBranchId: newId('b_'), splitName,
      };
      // what was typed stays on the way it was typed on — the new way starts empty
      turnPage(body);
      set({ viewBranchId: null });
      return get().act(body);
    },

    prune(branchId, reason) {
      const body: GroveEventBody = { type: 'branch.pruned', branchId, reason };
      // cutting the way being worked on moves the student to another one: what was typed on it is saved to it first
      const s = get().state;
      if (s && s.branches[s.tip] && pathTo(s, s.tip).some((b) => b.id === branchId)) turnPage(body);
      return get().act(body);
    },

    regraft(branchId, reason) {
      return get().act({ type: 'branch.regrafted', branchId, reason });
    },

    moveTip(branchId) {
      const body: GroveEventBody = { type: 'tip.moved', branchId };
      turnPage(body);
      set({ viewBranchId: null });
      return get().act(body);
    },
  };
});
