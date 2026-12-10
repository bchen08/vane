import { describe, expect, it } from 'vitest';
import type { Actor, GroveEvent, GroveEventBody, NewCard, ProjectType, StageId, TreeState, Wire } from './types';
import { replay, validate } from './reducer';
import { cardsInView } from './view';
import { screenNameFor, skepticOffline, sketchOffline, useTextFor } from './offline';

/** Build a tree by replaying events — the same way the app does. */
function grow(steps: (GroveEventBody | [Actor, GroveEventBody])[], project?: ProjectType, title = 'Plant minder'): TreeState {
  const bodies: [Actor, GroveEventBody][] = [['system', { type: 'tree.planted', title, trunkId: 'b_trunk', ...(project ? { project } : {}) }]];
  for (const s of steps) bodies.push(Array.isArray(s) ? s : ['student', s]);
  const events: GroveEvent[] = bodies.map(([actor, body], i) => ({
    treeId: 't_test', seq: i + 1, at: new Date(Date.UTC(2026, 11, 5, 12, 0, i)).toISOString(), actor, body,
    prev: i === 0 ? '' : `h${i}`, hash: `h${i + 1}`,
  }));
  return replay(events);
}
const ink = (id: string, stage: StageId, kind: NewCard['kind'], text: string, extra: Partial<NewCard> = {}): GroveEventBody => ({
  type: 'card.written', card: { id, stage, kind, text, ...extra },
});

// There is no offline scribe any more. What a student says is written by the student — the mic on a line is a
// second keyboard (CLAUDE.md §3.2) — so the offline engine has two moves left: it asks, and it sketches.
describe('the offline agent', () => {
  it('has no move that writes down what a student says', async () => {
    const offline = await import('./offline');
    expect(Object.keys(offline).filter((k) => /scribe/i.test(k))).toEqual([]);
  });
});

describe('skepticOffline', () => {
  it('asks about a category person and a vague word — questions only, pinned to the card', () => {
    const s = grow([
      ink('c_1', 1, 'person', 'Students who share a flat'),
      ink('c_2', 1, 'observation', 'Watering should be easy but nobody does it'),
      ink('c_3', 1, 'person', 'My roommate Dana, who travels for debate'),
    ]);
    const out = skepticOffline(s, s.tip, 1);
    expect(out.length).toBeGreaterThan(0);
    expect(out.length).toBeLessThanOrEqual(3);
    for (const q of out) {
      expect(q.kind).toBe('question');
      expect(q.qSource).toBe('skeptic');
      expect(q.stage).toBe(1);
      expect(q.text.endsWith('?')).toBe(true);
    }
    expect(out.find((q) => q.parentId === 'c_1')?.text).toBe('Who is one real person among “Students who share a flat”?');
    expect(out.find((q) => q.parentId === 'c_2')?.text).toBe('What would you measure to show “easy” in “Watering should be easy but nobody does it”?');
    expect(out.some((q) => q.parentId === 'c_3')).toBe(false);
  });

  it('never repeats a question already on the sheet', () => {
    const base = [ink('c_f', 4, 'feature', 'Add a plant')];
    const s1 = grow(base);
    const first = skepticOffline(s1, s1.tip, 4);
    expect(first).toHaveLength(1);
    expect(first[0].text).toBe('How would you know “Add a plant” is finished?');
    expect(first[0].parentId).toBe('c_f');
    const s2 = grow([...base, ['ai', { type: 'card.pencilled', card: first[0], role: 'skeptic' }]]);
    expect(skepticOffline(s2, s2.tip, 4)).toEqual([]);
  });

  it('stage 3 asks what an approach makes harder; stage 6 asks what the app remembers', () => {
    const s = grow([
      ink('c_a', 3, 'approach', 'A shared calendar'),
      ink('c_r', 6, 'rule', 'A plant must have a name'),
    ]);
    expect(skepticOffline(s, s.tip, 3)[0].text).toBe('What does “A shared calendar” make harder?');
    expect(skepticOffline(s, s.tip, 6).map((q) => q.text)).toContain('What does the app have to remember between visits?');
    expect(skepticOffline({} as TreeState, 'nope', 2)).toEqual([]);
  });

  it('stage 4 asks whether a done-when is observable; stage 5 asks about the empty screen', () => {
    const wire: Wire = { device: 'phone', els: [
      { id: 'w1', type: 'heading', label: 'Plants' }, { id: 'w2', type: 'list', label: 'Plants' }, { id: 'w3', type: 'button', label: 'Add' },
    ] };
    const s = grow([
      ink('c_f', 4, 'feature', 'Add a plant'),
      ink('c_d', 4, 'done', 'It works well', { parentId: 'c_f' }),
      ink('c_s', 5, 'screen', 'Plants', { wire, shows: ['c_f'] }),
    ]);
    expect(skepticOffline(s, s.tip, 4).map((q) => q.text)).toContain('How would someone check “It works well”?');
    expect(skepticOffline(s, s.tip, 5)[0].text).toBe('What does “Plants” show before there is anything to show?');
  });

  it('a vague word is asked about in the mark it was written in: who, how many, how fast, what to measure', () => {
    const s = grow([
      ink('c_1', 2, 'problem', 'Everyone forgets whose turn it is'),
      ink('c_2', 2, 'today', 'Some of us write it on a sticky note, etc'),
      ink('c_3', 2, 'signal', 'Finding out is quick'),
    ]);
    expect(skepticOffline(s, s.tip, 2).map((q) => [q.text, q.parentId])).toEqual([
      ['Who exactly is “everyone” in “Everyone forgets whose turn it is”?', 'c_1'],
      ['How many is “some” in “Some of us write it on a sticky note, etc”?', 'c_2'],
      ['Is “quick” in “Finding out is quick” seconds, minutes or hours?', 'c_3'],
    ]);
    const etc = grow([ink('c_4', 2, 'today', 'Sticky notes, group chats, etc')]);
    expect(skepticOffline(etc, etc.tip, 2).map((q) => q.text)).toEqual(['What does “etc” stand for in “Sticky notes, group chats, etc”?']);
  });

  it('on a plain first or second page it still has one thing to ask — one question, about one mark, never twice', () => {
    // Careful sentences trip none of the other probes: no category person, no vague word.
    const steps: (GroveEventBody | [Actor, GroveEventBody])[] = [
      ['instructor', { type: 'card.given', card: { id: 'g_who', stage: 1, kind: 'person', text: 'Four flatmates who share one flat and the eleven houseplants in it.' } }],
      ink('o1', 1, 'observation', 'The fern in the hall was watered twice on Sunday'),
      ink('o2', 1, 'observation', 'The plants on the bathroom shelf go dry every week'),
      ink('td', 2, 'today', 'Whoever notices a drooping plant waters it'),
      ink('s1', 2, 'signal', 'No plant goes without water for longer than its gap'),
      ink('s2', 2, 'signal', 'People stop asking in the group chat'),
    ];
    const s = grow(steps);
    const first = skepticOffline(s, s.tip, 1);
    expect(first.map((q) => [q.text, q.parentId, q.kind, q.qSource])).toEqual([
      ['How many times have you seen “The fern in the hall was watered twice on Sunday”?', 'o1', 'question', 'skeptic'],
    ]);
    expect(validate(s, { type: 'card.pencilled', card: first[0], role: 'skeptic' }, 'ai')).toBeNull();
    // asked once: the mark that already says how often is left alone, so the page has nothing more
    const again = grow([...steps, ['ai', { type: 'card.pencilled', card: first[0], role: 'skeptic' }]]);
    expect(skepticOffline(again, again.tip, 1)).toEqual([]);

    // page two: one at a time — how they cope today, then the signal that names nothing to count
    const second = skepticOffline(s, s.tip, 2);
    expect(second.map((q) => [q.text, q.parentId])).toEqual([['What goes wrong with “Whoever notices a drooping plant waters it”?', 'td']]);
    const more = grow([...steps, ['ai', { type: 'card.pencilled', card: second[0], role: 'skeptic' }]]);
    expect(skepticOffline(more, more.tip, 2).map((q) => [q.text, q.parentId])).toEqual([['What would you count to show “People stop asking in the group chat”?', 's2']]);
  });

  it('the plain question waits its turn: a page with a sharper gap is asked about that, and later pages never get one', () => {
    const s = grow([
      ink('o1', 1, 'observation', 'The fern in the hall was watered twice on Sunday'),
      ink('o2', 1, 'observation', 'Watering should be easy but nobody does it'),
      ink('ap', 3, 'approach', 'A shared calendar'),
      ink('tr', 3, 'tradeoff', 'Somebody has to keep it up to date', { parentId: 'ap' }),
    ]);
    expect(skepticOffline(s, s.tip, 1).map((q) => q.text)).toEqual(['What would you measure to show “easy” in “Watering should be easy but nobody does it”?']);
    expect(skepticOffline(s, s.tip, 3)).toEqual([]);
    // on a coding problem a thing noticed is about the input, and the case worked by hand is not second-guessed
    const p = grow([
      ink('o1', 1, 'observation', 'The same number can be in the list twice'),
      ink('td', 2, 'today', '2 + 7 is 9, so positions 0 and 1'),
    ], 'problem');
    expect(skepticOffline(p, p.tip, 1).map((q) => q.text)).toEqual(['What input would show “The same number can be in the list twice”?']);
    expect(skepticOffline(p, p.tip, 2)).toEqual([]);
  });

  it('on a Sketch page that holds uses, each probe is one question in the project\'s words', () => {
    const page = (project: ProjectType, use: string) => {
      const s = grow([
        ink('f1', 4, 'feature', 'See whose turn it is tonight'), ink('d1', 4, 'done', 'One name is shown', { parentId: 'f1' }),
        ink('f2', 4, 'feature', 'Swap a turn'), ink('d2', 4, 'done', 'Both names change places within 1 second', { parentId: 'f2' }),
        ink('u1', 5, 'use', use, { shows: ['f1'] }),
      ], project, 'Rota');
      return skepticOffline(s, s.tip, 5).map((q) => [q.text, q.parentId]);
    };
    expect(page('cli', 'rota tonight')).toEqual([
      ['What comes back when someone runs “rota tonight”?', 'u1'],
      // nothing on the page says what happens when it goes wrong: asked of the first command, by name
      ['What does “rota tonight” do when it is given something it does not expect?', undefined],
      ['Which command does someone run for “Swap a turn”?', undefined],
    ]);
    expect(page('library', 'whoseTurn(date)')).toEqual([
      ['What comes back from one call to “whoseTurn(date)”?', 'u1'],
      ['Which call gives a caller “Swap a turn”?', undefined],
    ]);
    expect(page('data', 'Load the rota sheet')).toEqual([
      ['What comes out of “Load the rota sheet”?', 'u1'],
      ['When “Load the rota sheet” goes wrong, does the run stop, skip it or start again?', undefined],
      ['Which step does “Swap a turn” happen in?', undefined],
    ]);
    expect(page('extension', 'server/routes/rota.ts')).toEqual([
      ['What exactly changes in “server/routes/rota.ts”?', 'u1'],
      ['What already works in “server/routes/rota.ts” that this must not break?', undefined],
      ['Where in the existing code does “Swap a turn” land?', undefined],
    ]);
    // a library asks every call how it fails: once the example is there, that is the next question about it
    const lib = grow([
      ink('f1', 4, 'feature', 'See whose turn it is tonight'), ink('d1', 4, 'done', 'One name is shown', { parentId: 'f1' }),
      ink('u1', 5, 'use', 'whoseTurn(date)', { shows: ['f1'] }), ink('x1', 5, 'example', 'whoseTurn("2026-12-05") returns "Sam"', { parentId: 'u1' }),
    ], 'library', 'Rota');
    expect(skepticOffline(lib, lib.tip, 5).map((q) => [q.text, q.parentId])).toEqual([['How does a caller find out “whoseTurn(date)” failed?', 'u1']]);
  });

  // CLAUDE.md §4.7, "Questions that can be answered": one question at a time, about one named thing.
  it('every question it asks, on every project and every page, is a single question about one quoted mark', () => {
    const wire: Wire = { device: 'phone', els: [{ id: 'w1', type: 'heading', label: 'Tonight' }, { id: 'w2', type: 'list', label: 'Names' }, { id: 'w3', type: 'button', label: 'Swap' }] };
    const sheet = (project: ProjectType): GroveEventBody[] => [
      ink('pe1', 1, 'person', 'Students who share a flat'), ink('pe2', 1, 'person', 'Everyone'),
      ink('ob1', 1, 'observation', 'Finding out whose turn it is should be easy'), ink('ob2', 1, 'observation', 'Some nights nobody does it, etc'),
      ink('pr', 2, 'problem', 'Users never know whose turn it is'), ink('to', 2, 'today', 'Some people keep a list'),
      ink('si1', 2, 'signal', 'It is faster to find out'), ink('si2', 2, 'signal', 'It is simpler and better'),
      ink('ap1', 3, 'approach', 'One shared page everybody can open'), ink('ap2', 3, 'approach', 'A quick text every evening'),
      ink('f1', 4, 'feature', 'See whose turn it is tonight'), ink('d1', 4, 'done', 'It feels right', { parentId: 'f1' }),
      ink('f2', 4, 'feature', 'Swap a turn easily'), ink('f3', 4, 'feature', 'Remind whoever is on'),
      ink('cu', 4, 'cut', 'Payments, rewards, etc'),
      ...(project === 'app'
        ? [ink('sc1', 5, 'screen', 'Tonight', { wire, shows: ['f1'] }), ink('sc2', 5, 'screen', 'Swap', { wire, shows: [] })]
        : [ink('u1', 5, 'use', 'rota tonight', { shows: ['f1'] }), ink('u2', 5, 'use', 'rota swap <name>', { shows: [] }), ink('x2', 5, 'example', 'rota swap Sam prints “Sam is on tonight”', { parentId: 'u2' })]),
      ink('ru', 6, 'rule', 'It must be fast for everyone'),
    ];
    let asked = 0;
    for (const project of ['app', 'cli', 'library', 'data', 'extension', 'problem'] as ProjectType[]) {
      for (const stage of [1, 2, 3, 4, 5, 6] as StageId[]) {
        // ask, pencil what was asked, ask again — until the skeptic has nothing new for this page
        const steps: (GroveEventBody | [Actor, GroveEventBody])[] = sheet(project);
        for (let round = 0; round < 8; round++) {
          const s = grow(steps, project, 'Rota');
          const out = skepticOffline(s, s.tip, stage);
          if (out.length === 0) break;
          expect(out.length).toBeLessThanOrEqual(3);
          for (const q of out) {
            const where = `${project} · page ${stage} · ${q.text}`;
            expect(q.text.endsWith('?'), where).toBe(true);
            expect(q.text.split('?').length - 1, where).toBe(1);
            expect(q.text, where).not.toMatch(/ and what| and how| — and |, and /i);
            expect(q.text, where).not.toMatch(/^Can you |^Could /);
            // short: fourteen words at most, counting a quoted mark as one
            expect(q.text.replace(/“[^”]*”/g, 'Q').split(/\s+/).length, where).toBeLessThanOrEqual(14);
            // about one thing on the page: a mark is quoted — except where the gap is that nothing is there to quote
            if (!/remember between visits|read, write or have to keep|keep while it runs/.test(q.text)) expect(q.text, where).toMatch(/“[^”]+”/);
            expect(validate(s, { type: 'card.pencilled', card: q, role: 'skeptic' }, 'ai'), where).toBeNull();
            steps.push(['ai', { type: 'card.pencilled', card: q, role: 'skeptic' }]);
            asked++;
          }
        }
      }
    }
    expect(asked).toBeGreaterThan(60);
  });
});

describe('sketchOffline', () => {
  it('returns nothing without ink features', () => {
    const s = grow([ink('c_o', 1, 'observation', 'Plants die in exam week')]);
    expect(sketchOffline(s, s.tip)).toEqual([]);
  });

  it('sketches up to two screens for features no screen shows yet', () => {
    const s = grow([
      ink('c_f1', 4, 'feature', 'Add a plant with a photo'),
      ink('c_f2', 4, 'feature', 'See a list of all my plants'),
      ink('c_f3', 4, 'feature', 'Get a reminder on watering day'),
    ]);
    const out = sketchOffline(s, s.tip);
    expect(out).toHaveLength(2);
    expect(out.map((c) => c.text)).toEqual(['Add plant', 'See list']);
    expect(out.map((c) => c.shows)).toEqual([['c_f1'], ['c_f2']]);
    for (const c of out) {
      expect(c.kind).toBe('screen');
      expect(c.stage).toBe(5);
      const els = c.wire!.els;
      expect(c.wire!.device).toBe('phone');
      expect(els[0]).toMatchObject({ type: 'heading', label: c.text });
      expect(els.length).toBeGreaterThanOrEqual(3);
      expect(els.length).toBeLessThanOrEqual(10);
      expect(['button', 'tabs']).toContain(els[els.length - 1].type);
      expect(new Set(els.map((e) => e.id)).size).toBe(els.length);
    }
    const types = out[0].wire!.els.map((e) => e.type);
    expect(types).toContain('image');
    expect(types).toContain('input');
    expect(out[1].wire!.els.map((e) => e.type)).toContain('list');
  });

  it('skips features a screen already shows, pencil or ink', () => {
    const base = [ink('c_f1', 4, 'feature', 'Add a plant'), ink('c_f2', 4, 'feature', 'Search for a plant by name')];
    const s1 = grow(base);
    const first = sketchOffline(s1, s1.tip);
    expect(first).toHaveLength(2);
    const s2 = grow([...base, ['ai', { type: 'card.pencilled', card: first[0], role: 'sketcher' }]]);
    expect(cardsInView(s2, s2.tip, { stage: 5 })).toHaveLength(1);
    const second = sketchOffline(s2, s2.tip);
    expect(second).toHaveLength(1);
    expect(second[0].shows).toEqual(['c_f2']);
    expect(second[0].wire!.els.some((e) => e.type === 'input' && e.label === 'Search')).toBe(true);
  });

  it('derives a short screen name from a feature', () => {
    expect(screenNameFor('Add an item')).toBe('Add item');
    expect(screenNameFor('Users can search for plants by name.')).toBe('Search plants');
    expect(screenNameFor('It should be easy to see all my plants')).toBe('See plants');
  });
});

// ───────────────────────── a coding problem (CLAUDE.md §4.6) ─────────────────────────
// The pages are the same six; what they hold is called something else: a case worked by hand, a cost in time
// and memory, steps, cases with what each should give and what it would catch. The offline agent follows.
describe('a coding problem', () => {
  const sheet = (more: (GroveEventBody | [Actor, GroveEventBody])[] = []) => grow([
    ink('pr', 2, 'problem', 'Given a list of whole numbers and a target, find the positions of the two numbers that add up to the target'),
    ink('ap', 3, 'approach', 'Walk the list once, keeping each number already met and where it was'),
    ink('f1', 4, 'feature', 'For each number, work out the number it wants'),
    ink('d1', 4, 'done', 'The wanted number is the target minus this one', { parentId: 'f1' }),
    ink('f2', 4, 'feature', 'Look the wanted number up among those already met'),
    ink('d2', 4, 'done', 'A hit gives back the two positions', { parentId: 'f2' }),
    ...more,
  ], 'problem', 'Two numbers that add up');

  it('the skeptic asks in the words of the page: who needs it answered, what a way costs, what it keeps while it runs', () => {
    const s = grow([
      ink('pe', 1, 'person', 'Students in a first algorithms course'),
      ink('ap', 3, 'approach', 'Walk the list once with a map'),
      ink('ru', 6, 'rule', 'The list has at most 10,000 numbers'),
    ], 'problem');
    expect(skepticOffline(s, s.tip, 1).map((q) => q.text)).toEqual(['Who is one real person among “Students in a first algorithms course” who needs this answered?']);
    expect(skepticOffline(s, s.tip, 3).map((q) => [q.text, q.parentId])).toEqual([['What does “Walk the list once with a map” cost in time and memory?', 'ap']]);
    expect(skepticOffline(s, s.tip, 6).map((q) => q.text)).toEqual(['What does it keep while it runs?']);
    // a "right when" that only says "fast" is asked how fast, with the few answers there are
    const fast = grow([ink('si', 2, 'signal', 'It is fast on a long list')], 'problem');
    expect(skepticOffline(fast, fast.tip, 2).map((q) => q.text)).toEqual(['Is “fast” in “It is fast on a long list” seconds, minutes or hours?']);
    for (const stage of [1, 3, 6] as StageId[]) {
      for (const q of skepticOffline(s, s.tip, stage)) {
        expect(q).toMatchObject({ kind: 'question', qSource: 'skeptic', stage });
        expect(q.text).not.toMatch(/the app|happens to|make harder|read, write/);
      }
    }
  });

  it('on the Sketch page the skeptic asks what a case should give, what it would catch, and which case tries a step', () => {
    const s = sheet([
      ink('u1', 5, 'use', '[2, 7, 11, 15] and 9', { shows: ['f1'] }),
      ink('u2', 5, 'use', '[3, 3] and 6', { shows: ['f1'] }),
      ink('x2', 5, 'example', '[0, 1]', { parentId: 'u2' }),
    ]);
    const out = skepticOffline(s, s.tip, 5);
    expect(out.map((q) => [q.text, q.parentId])).toEqual([
      ['What exactly should come back for “[2, 7, 11, 15] and 9”?', 'u1'],
      ['What mistake would “[3, 3] and 6” catch?', 'u2'],
      ['Which case tries “Look the wanted number up among those already…”?', undefined],
    ]);
    for (const q of out) expect(validate(s, { type: 'card.pencilled', card: q, role: 'skeptic' }, 'ai')).toBeNull();
    expect(out.map((q) => q.text).join(' ')).not.toMatch(/screen|feature|command/i);
  });

  it('the sketcher pencils a case for a step no case tries — a top-level line, and never what it should give or would catch', () => {
    const s = sheet();
    const out = sketchOffline(s, s.tip);
    expect(out.map((c) => [c.kind, c.text, c.shows])).toEqual([
      ['use', 'An input that makes “For each number, work out the number it wants” matter', ['f1']],
      ['use', 'An input that makes “Look the wanted number up among those already met” matter', ['f2']],
    ]);
    for (const c of out) {
      expect(c.parentId).toBeUndefined();
      expect(c.wire).toBeUndefined();
      expect(c.isStart).toBeUndefined();
      expect(validate(s, { type: 'card.pencilled', card: c, role: 'sketcher' }, 'ai')).toBeNull();
    }
    expect(useTextFor('problem', 'Two numbers that add up', 'Keep this number and its position.')).toBe('An input that makes “Keep this number and its position” matter');
    expect(useTextFor('problem', '', '')).toBe('An input to try it on');
    // a step a case already tries is left alone
    const tried = sheet([ink('u1', 5, 'use', '[2, 7, 11, 15] and 9', { shows: ['f1', 'f2'] })]);
    expect(sketchOffline(tried, tried.tip)).toEqual([]);
  });
});
