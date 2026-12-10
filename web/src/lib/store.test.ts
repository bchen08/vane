/**
 * A turned page keeps what was typed on it (CLAUDE.md §3.2 item 24).
 * What is in a line becomes a mark *before* the page is taken away — and before the tip moves, because a
 * written mark goes to the way the tip is on. These tests drive the store against a stand-in server and
 * read the order of what was sent, and which way each mark landed on.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Assignment, CardKind, GroveEvent, GroveEventBody, NewCard, StageId, TreeResponse } from '../../../shared/types';
import { defaultSettings } from '../../../shared/checks';
import { cardsInView } from '../../../shared/view';

/** The stand-in server: one tree's log, what was asked of it in order, and how long a save takes. */
const server = vi.hoisted(() => ({
  events: [] as unknown[],
  asked: [] as string[],
  saveMs: 0,
}));

vi.mock('./api', () => ({
  apiLines: async () => undefined,
  api: async (path: string, init?: { method?: string; body?: unknown }) => {
    const log = server.events as GroveEvent[];
    if (path === '/api/trees/t1' && !init?.body) {
      server.asked.push('read');
      const res: TreeResponse = {
        meta: { id: 't1', assignmentId: 'a', studentId: 's', studentName: 'Sam', title: 'Sheet', createdAt: log[0].at, eventCount: log.length, headHash: log[log.length - 1].hash },
        assignment: { id: 'a', courseId: 'c', courseTitle: 'Course', title: 'Project', brief: '', settings: defaultSettings(), maxPoints: 100 } as Assignment,
        events: [...log],
        canWrite: true,
      };
      return res;
    }
    if (path === '/api/trees/t1/events') {
      const bodies = (init?.body as { bodies: GroveEventBody[] }).bodies;
      if (server.saveMs) await new Promise((r) => setTimeout(r, server.saveMs));
      server.asked.push(bodies.map((b) => b.type).join('+'));
      const added = bodies.map((body) => envelope(log.length + 1 + bodies.indexOf(body), body));
      log.push(...added);
      return { events: added };
    }
    throw new Error(`unexpected request: ${path}`);
  },
}));

function envelope(seq: number, body: GroveEventBody): GroveEvent {
  return {
    treeId: 't1', seq, at: new Date(Date.UTC(2026, 0, 1, 9, 0, seq)).toISOString(), actor: 'student', body,
    prev: seq === 1 ? '' : `h${seq - 1}`, hash: `h${seq}`,
  };
}

const { saved, useGrove } = await import('./store');
const { keepDraft, saveDrafts } = await import('./drafts');

const grove = () => useGrove.getState();
const tree = () => grove().state!;
const markSaying = (text: string) => Object.values(tree().cards).find((c) => c.text === text);

/** A line on the page with something typed in it — what WriteLine keeps with `keepDraft`. */
let off: (() => void)[] = [];
function typed(stage: StageId, kind: CardKind, text: string, extra: Partial<NewCard> = {}) {
  const line = { text };
  off.push(keepDraft(() => {
    if (!line.text) return;
    const said = line.text;
    line.text = '';
    void grove().write({ stage, kind, text: said, ...extra });
  }));
  return line;
}

beforeEach(async () => {
  await saved();
  server.events = [envelope(1, { type: 'tree.planted', title: 'Sheet', trunkId: 'trunk' })];
  server.asked = [];
  server.saveMs = 0;
  await grove().loadTree('t1');
  useGrove.setState({ stage: 1, viewBranchId: null, error: null });
  server.asked = [];
});

afterEach(() => {
  for (const f of off) f();
  off = [];
});

/** Two ways forking at the Approaches page, each with its approach; the tip is on the second. */
async function twoWays() {
  grove().goStage(3);
  await grove().write({ stage: 3, kind: 'approach', text: 'A shared calendar' });
  await grove().fork(3, 'Simpler', 'First way');
  await grove().write({ stage: 3, kind: 'approach', text: 'A paper list on the door' });
  await saved();
  server.asked = [];
  const [first, simpler] = Object.values(tree().branches).filter((b) => b.fromStage === 3);
  expect(tree().tip).toBe(simpler.id);
  return { first: first.id, simpler: simpler.id };
}

describe('a turned page keeps what was typed on it', () => {
  it('turning to another stage saves the line first, then turns', async () => {
    const line = typed(1, 'observation', 'The rota is always out of date');
    grove().goStage(2);
    expect(line.text).toBe('');
    // on the page at once, before the server has answered
    expect(markSaying('The rota is always out of date')).toMatchObject({ stage: 1, state: 'ink', origin: 'student', tick: false });
    expect(grove().stage).toBe(2);
    await saved();
    expect(server.asked).toEqual(['card.written', 'stage.entered']);
    expect(markSaying('The rota is always out of date')).toMatchObject({ stage: 1, state: 'ink', origin: 'student' });
  });

  it('every line on the page is saved, top of the page first', async () => {
    typed(1, 'observation', 'Nobody knows who has the key');
    typed(1, 'person', 'The four flatmates');
    grove().goStage(2);
    await saved();
    expect(server.asked).toEqual(['card.written', 'card.written', 'stage.entered']);
    const page = cardsInView(tree(), tree().tip, { stage: 1 }).map((c) => c.text);
    expect(page).toEqual(expect.arrayContaining(['Nobody knows who has the key', 'The four flatmates']));
  });

  it('staying on the page saves nothing: the line is still being written', async () => {
    const line = typed(1, 'observation', 'Half a sent');
    grove().goStage(1);
    grove().viewBranch(null);
    await saved();
    expect(line.text).toBe('Half a sent');
    expect(server.asked).toEqual([]);
  });

  it('an empty line makes no mark', async () => {
    typed(1, 'observation', '');
    grove().goStage(2);
    await saved();
    expect(server.asked).toEqual(['stage.entered']);
  });

  it('another way: what was typed stays on the way it was typed on, and the new way starts empty', async () => {
    grove().goStage(3);
    await saved();
    server.asked = [];
    typed(3, 'approach', 'A shared calendar');
    await grove().fork(3, 'Simpler', 'First way');
    expect(server.asked).toEqual(['card.written', 'branch.forked']);
    const mark = markSaying('A shared calendar')!;
    expect(mark.branchId).not.toBe(tree().tip);
    expect(tree().branches[mark.branchId].name).toBe('First way');
    expect(tree().branches[tree().tip].name).toBe('Simpler');
    expect(cardsInView(tree(), tree().tip, { stage: 3 })).toEqual([]);
  });

  it('moving to another way saves the line to the way being left', async () => {
    const { first, simpler } = await twoWays();
    const approach = markSaying('A paper list on the door')!;
    typed(3, 'tradeoff', 'It costs a walk to the door', { parentId: approach.id });
    await grove().moveTip(first);
    expect(server.asked).toEqual(['card.written', 'tip.moved']);
    expect(tree().tip).toBe(first);
    expect(markSaying('It costs a walk to the door')).toMatchObject({ branchId: simpler, parentId: approach.id, state: 'ink' });
  });

  it('cutting the way being worked on saves the line to it before the cut', async () => {
    const { first, simpler } = await twoWays();
    const approach = markSaying('A paper list on the door')!;
    typed(3, 'tradeoff', 'Nobody reads the door', { parentId: approach.id });
    await grove().prune(simpler, 'Nobody reads the door, so nobody would read this');
    expect(server.asked).toEqual(['card.written', 'branch.pruned']);
    expect(tree().tip).toBe(first);
    expect(tree().branches[simpler].status).toBe('pruned');
    expect(markSaying('Nobody reads the door')).toMatchObject({ branchId: simpler, state: 'ink' });
  });

  it('cutting another way leaves the page, and the line, as they are', async () => {
    const { first } = await twoWays();
    const line = typed(3, 'tradeoff', 'Still thinking');
    await grove().prune(first, 'A calendar is more than this flat needs');
    expect(line.text).toBe('Still thinking');
    expect(server.asked).toEqual(['branch.pruned']);
  });

  it('a cut that is refused turns no page, so nothing is saved', async () => {
    const { simpler } = await twoWays();
    const line = typed(3, 'tradeoff', 'Still thinking');
    await grove().prune(simpler, '   ');
    expect(grove().error).toBeTruthy();
    expect(line.text).toBe('Still thinking');
    expect(server.asked).toEqual([]);
    expect(tree().branches[simpler].status).toBe('living');
  });

  it('reading a cut branch saves the line to the living way first', async () => {
    const { first, simpler } = await twoWays();
    await grove().prune(first, 'A calendar is more than this flat needs');
    server.asked = [];
    const approach = markSaying('A paper list on the door')!;
    typed(3, 'tradeoff', 'It costs a pen', { parentId: approach.id });
    grove().viewBranch(first);
    await saved();
    expect(server.asked).toEqual(['card.written']);
    expect(grove().viewBranchId).toBe(first);
    expect(markSaying('It costs a pen')).toMatchObject({ branchId: simpler, state: 'ink' });
  });

  it('one line that cannot be saved does not stop the others', async () => {
    off.push(keepDraft(() => { throw new Error('this line broke'); }));
    typed(1, 'observation', 'The bins go out on the wrong day');
    expect(() => saveDrafts()).not.toThrow();
    await saved();
    expect(markSaying('The bins go out on the wrong day')).toBeTruthy();
  });

  it('a sheet opened again is read only after what was just saved has reached the server', async () => {
    server.saveMs = 20;
    typed(1, 'observation', 'The washing-up is never mine');
    grove().goStage(2);
    await grove().loadTree('t1');
    expect(server.asked).toEqual(['card.written', 'stage.entered', 'read']);
    expect(markSaying('The washing-up is never mine')).toMatchObject({ stage: 1, state: 'ink' });
    expect(tree().stageAt).toBe(2);
  });
});
