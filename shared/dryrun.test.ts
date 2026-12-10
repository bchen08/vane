import { describe, expect, it } from 'vitest';
import { dryRunQuestions } from './dryrun';
import type { Spec, SpecFeature, SpecLine, SpecScreen, SpecUse, WireEl } from './types';

const line = (cardId: string, text: string): SpecLine => ({ cardId, text, tick: false, reworded: false });
const el = (id: string, type: WireEl['type'], label: string): WireEl => ({ id, type, label });
const feature = (id: string, n: number, title: string, doneWhen: string[], screenIds: string[] = []): SpecFeature => ({
  id, n, title: line(id, title), doneWhen: doneWhen.map((d, i) => line(`${id}_d${i}`, d)), screenIds, useIds: [],
});
const screen = (id: string, name: string, els: WireEl[], shows: string[], isStart = false): SpecScreen => ({
  id, name: line(id, name), wire: { device: 'phone', els }, shows, isStart,
});

function emptySpec(over: Partial<Spec> = {}): Spec {
  return {
    treeId: 't_1', title: 'Chore wheel', slug: 'chore-wheel', project: 'app',
    problem: [], people: [], observations: [], today: [], signals: [],
    approach: [], tradeoffs: [], features: [], outOfScope: [], screens: [], uses: [],
    data: [], rules: [], clarifications: [], openQuestions: [], dropped: [],
    inkCount: 0, tickCount: 0,
    ...over,
  };
}

/** A spec an agent could build without asking anything. */
function solidSpec(over: Partial<Spec> = {}): Spec {
  return emptySpec({
    problem: [line('c_p', 'Maya never knows whose turn it is to take the bins out.')],
    people: [line('c_who', 'Maya, second-year, shares a flat with three others')],
    approach: [line('c_a', 'A small web app the whole flat opens from one link')],
    features: [
      feature('c_f1', 1, 'See whose turn it is', ['The start screen shows one name next to each chore'], ['c_s1']),
      feature('c_f2', 2, 'Mark a chore as finished', ['After tapping Finished the chore shows a check and the next name'], ['c_s1']),
      feature('c_f3', 3, 'Add a chore', ['A new chore appears in the list within 1 second'], ['c_s2']),
    ],
    screens: [
      screen('c_s1', 'This week', [el('e1', 'heading', 'This week'), el('e2', 'list', 'Chores'), el('e3', 'button', 'Finished')], ['c_f1', 'c_f2'], true),
      screen('c_s2', 'New chore', [el('e4', 'heading', 'New chore'), el('e5', 'input', 'Chore name'), el('e6', 'button', 'Add')], ['c_f3']),
    ],
    data: [line('c_d', 'Chores, and who did each one last, saved in the browser on this device')],
    rules: [
      line('c_r1', 'Web app only; plain React, no backend'),
      line('c_r2', 'When there are no chores yet the list says “Nothing here yet — add your first chore”'),
    ],
    ...over,
  });
}

/** The same spec once the student has answered these questions on the sheet, each with the same reply. */
function answer(spec: Spec, qs: { text: string }[], reply = 'Settled on the sheet in my own words'): Spec {
  const n = spec.clarifications.length;
  return {
    ...spec,
    clarifications: [
      ...spec.clarifications,
      ...qs.map((q, i) => ({ q: line(`q${n + i}`, q.text), a: line(`a${n + i}`, reply), askedBy: 'Dry-run agent' })),
    ],
  };
}
/** Every question the agent would ever ask of a spec: ask, answer all of it, ask again — until it has nothing left. */
function everyQuestion(spec: Spec): string[] {
  const out: string[] = [];
  let now = spec;
  for (let round = 0; round < 12; round++) {
    const qs = dryRunQuestions(now);
    if (qs.length === 0) break;
    out.push(...qs.map((q) => q.text));
    now = answer(now, qs);
  }
  return out;
}
/** A question that can be answered (CLAUDE.md §4.7): one question, never two joined by "and". */
function expectAnswerable(text: string): void {
  expect(text.split('?').length - 1, text).toBe(1);
  expect(text, text).not.toMatch(/ and what| and how| — and /i);
  expect(text, text).not.toMatch(/^Before I build/);
}

describe('dryRunQuestions', () => {
  it('asks nothing of a spec that leaves nothing to guess', () => {
    expect(dryRunQuestions(solidSpec())).toEqual([]);
  });

  it('never returns more than five, and is deterministic', () => {
    const spec = emptySpec({
      problem: [line('c_p', 'Roommates argue about chores.')],
      features: [
        feature('c_f1', 1, 'Share a list', ['It is easy']),
        feature('c_f2', 2, 'Remind people', ['Works well']),
        feature('c_f3', 3, 'Pay for supplies', []),
        feature('c_f4', 4, 'Log in', ['It is fast']),
      ],
      screens: [screen('c_s1', 'Home', [el('e1', 'list', 'Chores'), el('e2', 'input', 'Add')], [])],
    });
    const a = dryRunQuestions(spec);
    expect(a.length).toBe(5);
    expect(dryRunQuestions(spec)).toEqual(a);
    expect(new Set(a.map((q) => q.text)).size).toBe(a.length);
  });

  it('asks what the app remembers first when no data card exists — and where it is kept only once that is answered', () => {
    const spec = solidSpec({ data: [] });
    const qs = dryRunQuestions(spec);
    expect(qs).toEqual([{ text: 'What does the app need to remember between visits?' }]);
    // answered without saying where: that is the next question
    expect(dryRunQuestions(answer(spec, qs, 'The chores and whose turn each one is'))).toEqual([
      { text: 'Where does the app keep what it remembers — on this device only, or in an account?' },
    ]);
    // answered in full the first time: nothing more to ask
    expect(dryRunQuestions(answer(spec, qs, 'The chores and whose turn each one is, saved in the browser'))).toEqual([]);
  });

  it('asks about the platform when no rule settles it, and about the stack afterwards', () => {
    const spec = solidSpec({
      approach: [line('c_a', 'A shared rota the flat keeps together')],
      rules: [line('c_r2', 'When there are no chores yet the list says “Nothing here yet”')],
      features: solidSpec().features.map((f) => ({ ...f })),
    });
    const qs = dryRunQuestions(spec);
    expect(qs.map((q) => q.text)).toEqual(['Is this a web app, a phone app, or both?']);
    expect(dryRunQuestions(answer(spec, qs, 'It opens on a laptop')).map((q) => q.text)).toEqual(['Must I use a particular stack, or may I choose?']);
    expect(dryRunQuestions(answer(spec, qs, 'It opens on a laptop, and the stack is up to you'))).toEqual([]);
  });

  it('pins a vague “done when” to its feature and quotes the vague word', () => {
    const base = solidSpec();
    const qs = dryRunQuestions(solidSpec({
      features: [feature('c_f1', 1, 'See whose turn it is', ['It loads fast'], ['c_s1']), ...base.features.slice(1)],
    }));
    expect(qs).toHaveLength(1);
    expect(qs[0].aboutCardId).toBe('c_f1');
    expect(qs[0].text).toBe('“See whose turn it is” is done when “It loads fast”. How fast is “fast”?');
    // a vague word that is not about time is asked what would be checked for it
    const easy = dryRunQuestions(solidSpec({
      features: [feature('c_f1', 1, 'See whose turn it is', ['It is easy to read'], ['c_s1']), ...base.features.slice(1)],
    }));
    expect(easy.map((q) => q.text)).toEqual(['“See whose turn it is” is done when “It is easy to read”. What would I check for “easy”?']);
  });

  it('asks how it will know a feature is done when there is no “done when” or no observable outcome', () => {
    const base = solidSpec();
    const none = dryRunQuestions(solidSpec({ features: [feature('c_f1', 1, 'See whose turn it is', [], ['c_s1']), ...base.features.slice(1)] }));
    expect(none[0].text).toBe('What would I check to know “See whose turn it is” is done?');
    const fuzzy = dryRunQuestions(solidSpec({ features: [feature('c_f1', 1, 'See whose turn it is', ['It works'], ['c_s1']), ...base.features.slice(1)] }));
    expect(fuzzy[0].text).toBe('“See whose turn it is” is done when “It works”. What would I check — something someone sees, or a number it reaches?');
    expect(fuzzy[0].aboutCardId).toBe('c_f1');
  });

  it('asks where a feature happens when no screen shows it', () => {
    const base = solidSpec();
    const qs = dryRunQuestions(solidSpec({
      features: [...base.features.slice(0, 2), feature('c_f3', 3, 'Add a chore', ['A new chore appears in the list within 1 second'])],
      screens: [base.screens[0], { ...base.screens[1], shows: [] }],
    }));
    expect(qs).toEqual([{ text: 'Where does someone do “Add a chore”? No screen shows it.', aboutCardId: 'c_f3' }]);
  });

  it('asks which screen opens first when none is marked as the start', () => {
    const base = solidSpec();
    const qs = dryRunQuestions(solidSpec({ screens: base.screens.map((s) => ({ ...s, isStart: false })) }));
    expect(qs.map((q) => q.text)).toEqual(['Which screen opens first?']);
  });

  it('asks about the empty state of a list, and about an input with no button', () => {
    const base = solidSpec();
    const list = dryRunQuestions(solidSpec({ rules: [base.rules[0]] }));
    expect(list).toHaveLength(1);
    expect(list[0].aboutCardId).toBe('c_s1');
    expect(list[0].text).toBe('What does the list “Chores” on “This week” show when there is nothing in it yet?');

    const noButton = dryRunQuestions(solidSpec({
      screens: [base.screens[0], screen('c_s2', 'New chore', [el('e4', 'heading', 'New chore'), el('e5', 'input', 'Chore name')], ['c_f3'])],
    }));
    expect(noButton).toHaveLength(1);
    expect(noButton[0].aboutCardId).toBe('c_s2');
    expect(noButton[0].text).toBe('“New chore” has a field (“Chore name”) but no button. How does someone send what they typed?');
    // what the screen shows before anything is entered is its own question, asked afterwards — and only
    // where no line of the spec already says what an empty screen shows
    const bare = solidSpec({
      rules: [base.rules[0]],
      screens: [
        screen('c_s1', 'This week', [el('e1', 'heading', 'This week'), el('e3', 'button', 'Finished')], ['c_f1', 'c_f2'], true),
        screen('c_s2', 'New chore', [el('e4', 'heading', 'New chore'), el('e5', 'input', 'Chore name')], ['c_f3']),
      ],
    });
    const first = dryRunQuestions(bare);
    expect(first.map((q) => q.text)).toEqual(['“New chore” has a field (“Chore name”) but no button. How does someone send what they typed?']);
    expect(dryRunQuestions(answer(bare, first, 'Pressing Enter on the New chore screen'))).toEqual([
      { text: 'What does “New chore” show before anything has been entered?', aboutCardId: 'c_s2' },
    ]);
  });

  it('asks a targeted question for sharing, sign-in and reminders that no rule or data card addresses', () => {
    const base = solidSpec();
    const spec = solidSpec({
      features: [
        ...base.features,
        feature('c_f4', 4, 'Share a list', ['The other person sees the same list after opening it'], ['c_s1']),
        feature('c_f5', 5, 'Remind whoever is late', ['A reminder is sent after 2 days'], ['c_s1']),
      ],
    });
    const qs = dryRunQuestions(spec);
    const share = qs.find((q) => q.aboutCardId === 'c_f4');
    expect(share?.text).toBe('Who can see what is shared in “Share a list” — anyone with the link, or only people you invite?');
    expect(qs.find((q) => q.aboutCardId === 'c_f5')?.text)
      .toBe('How does “Remind whoever is late” reach someone — a notification on the phone, an email, a text, or only inside the app?');
    // "after 2 days" already says when it is sent, so that is never asked
    expect(everyQuestion(spec).join('\n')).not.toMatch(/When exactly/);

    const settled = dryRunQuestions({
      ...spec,
      rules: [...spec.rules, line('c_r3', 'Anyone with the link can see a shared list'), line('c_r4', 'Reminders arrive by email only')],
    });
    expect(settled).toEqual([]);
  });

  it('asks who exactly when the problem names a group and there is no person', () => {
    const qs = dryRunQuestions(solidSpec({ problem: [line('c_p', 'Roommates never know whose turn it is.')], people: [] }));
    expect(qs).toHaveLength(1);
    expect(qs[0].aboutCardId).toBe('c_p');
    expect(qs[0].text).toBe('Which one person among “roommates” is this for?');
  });

  it('what a feature quietly implies is asked one thing at a time: the second half waits for the first', () => {
    const base = solidSpec();
    const spec = solidSpec({
      features: [
        ...base.features,
        feature('c_f4', 4, 'Pay for supplies', ['The amount shows as paid for everyone'], ['c_s1']),
        feature('c_f5', 5, 'Remind whoever is late', ['A reminder shows as sent'], ['c_s1']),
      ],
    });
    const first = dryRunQuestions(spec);
    expect(first).toEqual([
      { text: 'Does “Pay for supplies” move real money, or only keep track of who owes what?', aboutCardId: 'c_f4' },
      { text: 'How does “Remind whoever is late” reach someone — a notification on the phone, an email, a text, or only inside the app?', aboutCardId: 'c_f5' },
    ]);
    // an answer that leaves the second half open: it is asked next, about the same feature
    const half = answer(answer(spec, [first[0]], 'Real money'), [first[1]], 'By email');
    expect(dryRunQuestions(half)).toEqual([
      { text: 'Which service moves the money for “Pay for supplies”?', aboutCardId: 'c_f4' },
      { text: 'When exactly is the message for “Remind whoever is late” sent?', aboutCardId: 'c_f5' },
    ]);
    // an answer that already covers it: nothing more is asked
    const whole = answer(answer(spec, [first[0]], 'It only keeps track of who owes what'), [first[1]], 'By email, sent the morning after a chore is due');
    expect(dryRunQuestions(whole)).toEqual([]);
    // an answer about one feature is not an answer about the other, though both are about the same sheet
    expect(dryRunQuestions(answer(spec, [first[1]], 'By email, the morning after')).map((q) => q.aboutCardId)).toEqual(['c_f4']);
  });

  it('every question it could ever ask of an app is one question, about one thing', () => {
    const base = solidSpec();
    const messy = emptySpec({
      problem: [line('c_p', 'Roommates argue about chores.')],
      features: [
        feature('c_f1', 1, 'Share a list', ['It is easy']),
        feature('c_f2', 2, 'Remind people', ['Works well']),
        feature('c_f3', 3, 'Pay for supplies', []),
        feature('c_f4', 4, 'Log in', ['It is fast']),
        feature('c_f5', 5, 'Sync across devices offline', ['It works']),
        feature('c_f6', 6, 'Scan a receipt near me', ['Shown soon']),
      ],
      screens: [
        screen('c_s1', 'Home', [el('e1', 'list', 'Chores'), el('e2', 'input', 'Add')], []),
        screen('c_s2', 'History', [el('e3', 'list', 'Done'), el('e4', 'button', 'Back')], []),
      ],
    });
    const fixtures = [
      messy, emptySpec(), solidSpec({ data: [] }),
      solidSpec({ rules: [], approach: [], screens: base.screens.map((s) => ({ ...s, isStart: true })) }),
      solidSpec({ problem: [line('c_p', 'Roommates never know whose turn it is.')], people: [] }),
    ];
    let asked = 0;
    for (const spec of fixtures) {
      for (const text of everyQuestion(spec)) {
        expectAnswerable(text);
        asked++;
      }
      // however many rounds it takes, it runs out of questions
      expect(everyQuestion(spec).length).toBeLessThan(60);
    }
    expect(asked).toBeGreaterThan(30);
    // and all the second halves do get asked in the end
    const all = everyQuestion(messy).join('\n');
    for (const then of [
      'Where does the app keep what it remembers', 'Must I use a particular stack', 'Which service moves the money', 'When exactly is the message',
      'How soon must others see a change', 'are offline changes', 'Where are the pictures', 'What does “Home” show before anything has been entered',
      'doing when it goes wrong',
    ]) expect(all, then).toContain(then);
  });

  it('skips questions the student has already answered on the sheet', () => {
    const spec = solidSpec({ data: [], screens: solidSpec().screens.map((s) => ({ ...s, isStart: false })) });
    const before = dryRunQuestions(spec);
    expect(before.map((q) => q.text)).toEqual([
      'What does the app need to remember between visits?',
      'Which screen opens first?',
    ]);
    const after = dryRunQuestions({
      ...spec,
      clarifications: [
        { q: line('c_q1', before[0].text), a: line('c_a1', 'Only the chores and whose turn; on this device.'), askedBy: 'Dry-run agent' },
        { q: line('c_q2', 'What is the first screen people land on?'), a: line('c_a2', 'This week.'), askedBy: 'Coding agent' },
      ],
    });
    expect(after).toEqual([]);
  });

  it('does not treat an answer about one feature as an answer about another', () => {
    const base = solidSpec();
    const spec = solidSpec({
      features: [
        base.features[0],
        feature('c_f2', 2, 'Mark a chore as finished', ['After tapping Finished the chore shows a check']),
        feature('c_f3', 3, 'Add a chore', ['A new chore appears in the list within 1 second']),
      ],
      screens: [{ ...base.screens[0], shows: ['c_f1'] }, { ...base.screens[1], shows: [] }],
      clarifications: [
        { q: line('c_q1', 'Where does someone do “Add a chore”? No screen shows it.'), a: line('c_a1', 'On the New chore screen.'), askedBy: 'Dry-run agent' },
      ],
    });
    expect(dryRunQuestions(spec)).toEqual([
      { text: 'Where does someone do “Mark a chore as finished”? No screen shows it.', aboutCardId: 'c_f2' },
    ]);
  });
});

// ───────────────────────── a coding problem (CLAUDE.md §4.6) ─────────────────────────
// One function that answers a stated problem. A feature is a step, a use is a case, an example is what the
// case should give. The dry-run agent asks what it would have to guess before writing the function — and only that.
const step = (id: string, n: number, title: string, doneWhen: string[], useIds: string[]): SpecFeature => ({
  id, n, title: line(id, title), doneWhen: doneWhen.map((d, i) => line(`${id}_d${i}`, d)), screenIds: [], useIds,
});
const tryCase = (id: string, name: string, shows: string[], gives: string[] = [], catches: string[] = []): SpecUse => ({
  id, name: line(id, name), shows, isStart: false,
  examples: gives.map((t, i) => line(`${id}_x${i}`, t)), guards: catches.map((t, i) => line(`${id}_g${i}`, t)),
});

// One question each. Where two things used to be asked in one breath, the second waits for the first.
const LANGUAGE = 'Which language should this be written in?';
const SIGNATURE = 'What is the function’s exact signature — name, parameters, return type?';
const NO_ANSWER = 'What should it return when no answer exists?';
const OUT_OF_LIMITS = 'What should it do with input outside the stated limits?';
const IN_PLACE = 'May it change the input in place, or must the input be left as it was?';
const FAST = 'How fast does it have to be?';
const MEMORY = 'How much memory may it use?';

/** Two numbers that add up — every step tried, every case says what it should give, and nothing else settled. */
function twoSum(over: Partial<Spec> = {}): Spec {
  return emptySpec({
    title: 'Two numbers that add up', slug: 'two-numbers-that-add-up', project: 'problem',
    problem: [line('pr', 'Given a list of whole numbers and a target, find the positions of the two numbers that add up to the target')],
    people: [line('pe', 'Ana, who is revising for a first algorithms exam')],
    observations: [line('o1', 'The answer is two positions, not two values')],
    today: [line('to', 'With [2, 7, 11, 15] and 9: 2 wants 7, and 7 is at position 1, so 0 and 1')],
    signals: [line('si', 'It gives what I got by hand for every case')],
    approach: [line('ap', 'Walk the list, keeping each number already met and where it was')],
    features: [
      step('f1', 1, 'For each number, work out the number it wants', ['The wanted number is the target minus this one'], ['u1']),
      step('f2', 2, 'Look the wanted number up among those already met', ['A hit gives back the earlier position and this one'], ['u1', 'u2']),
      step('f3', 3, 'Keep this number and its position', ['Every number met so far can be looked up'], ['u2']),
    ],
    uses: [
      tryCase('u1', '[2, 7, 11, 15] and 9', ['f1', 'f2'], ['[0, 1]'], ['Giving back the values instead of the positions']),
      tryCase('u2', '[3, 3] and 6', ['f2', 'f3'], ['[0, 1]'], ['Using the same number twice']),
    ],
    ...over,
  });
}
/** The same sheet with every one of those questions settled by a rule. */
function settled(over: Partial<Spec> = {}): Spec {
  return twoSum({
    rules: [
      line('r1', 'Written in Python 3.12 as def two_sum(nums, target) -> list[int]'),
      line('r2', 'Exactly one pair is a right answer'),
      line('r3', 'The list must not be changed'),
      line('r4', 'One pass over the list'),
    ],
    ...over,
  });
}
const asked = (spec: Spec): string[] => dryRunQuestions(spec).map((q) => q.text);

describe('dryRunQuestions — a coding problem', () => {
  it('asks what it would have to guess before writing the function, most blocking first', () => {
    expect(dryRunQuestions(twoSum())).toEqual([
      { text: LANGUAGE }, { text: NO_ANSWER }, { text: IN_PLACE }, { text: FAST },
    ]);
    expect(dryRunQuestions(twoSum())).toEqual(dryRunQuestions(twoSum()));
    // answered, each makes room for the question that follows it
    const next = answer(twoSum(), dryRunQuestions(twoSum()));
    expect(dryRunQuestions(next)).toEqual([{ text: SIGNATURE }, { text: OUT_OF_LIMITS }, { text: MEMORY }]);
    expect(dryRunQuestions(answer(next, dryRunQuestions(next)))).toEqual([]);
  });

  it('asks nothing of a sheet that settles all of it', () => {
    expect(dryRunQuestions(settled())).toEqual([]);
  });

  it('never asks who exactly it is for, or about screens, accounts or what an app remembers', () => {
    const spec = twoSum({ problem: [line('pr', 'Students never know which two numbers add up to the target')], people: [] });
    const text = asked(spec).join('\n');
    expect(text).not.toMatch(/who exactly|screen|web app|phone app|remember between visits|sign in/i);
    expect(asked(spec)).toEqual([LANGUAGE, NO_ANSWER, IN_PLACE, FAST]);
  });

  it('the language and the signature: one at a time, the language first, and only the half that is missing', () => {
    const rest = settled().rules.slice(1);
    expect(asked(settled({ rules: rest }))).toEqual([LANGUAGE]);
    // the signature is asked once the language has its answer — unless that answer gave both
    expect(asked(answer(settled({ rules: rest }), [{ text: LANGUAGE }], 'Python 3.12'))).toEqual([SIGNATURE]);
    expect(asked(answer(settled({ rules: rest }), [{ text: LANGUAGE }], 'Python 3.12, as def two_sum(nums, target) -> list[int]'))).toEqual([]);
    expect(asked(settled({ rules: [...rest, line('r1', 'Written in Python 3.12')] }))).toEqual([SIGNATURE]);
    expect(asked(settled({ rules: [...rest, line('r1', 'The function is two_sum(nums, target) and gives back a list of two positions')] }))).toEqual([LANGUAGE]);
    // a case written as a call names the function
    const called = settled({ rules: rest, uses: [tryCase('u1', 'two_sum([2, 7, 11, 15], 9)', ['f1', 'f2', 'f3'], ['[0, 1]'])] });
    expect(asked(called)).toEqual([LANGUAGE]);
    // any line of the sheet may say it — here the problem sentence itself
    const inProblem = settled({ rules: rest, problem: [line('pr', 'Write a TypeScript function twoSum(nums: number[], target: number): number[] that finds the two positions')] });
    expect(asked(inProblem)).toEqual([]);
    // "node" is a word about trees here, O(n) and log(n) are not function names, and "the second number" is nothing at all
    const tree = settled({
      rules: rest,
      problem: [line('pr', 'Find the deepest node of a tree')],
      approach: [line('ap', 'Visit each node once, O(n), never worse than n log(n)')],
    });
    expect(asked(tree)).toEqual([LANGUAGE]);
    for (const lang of ['C++17', 'in C', 'Use Go 1.22', 'Java 21', 'C#', 'Rust', 'JavaScript', 'Kotlin']) {
      expect(asked(settled({ rules: [...rest, line('r1', `${lang}, def two_sum(nums, target)`)] })), lang).toEqual([]);
    }
    // who needs it answered is not what to write it in
    expect(asked(settled({ rules: rest, people: [line('pe', 'Students in a first Java course')] }))).toEqual([LANGUAGE]);
  });

  it('what comes back when there is no answer: skipped when a line says it cannot happen, says what comes back, leaves it out, or a case tries it', () => {
    const rest = settled().rules.filter((r) => r.cardId !== 'r2');
    const base = (over: Partial<Spec> = {}) => settled({ rules: rest, ...over });
    expect(asked(base())).toEqual([NO_ANSWER]);
    for (const rule of [
      'Exactly one pair is a right answer',
      'There is always exactly one pair that adds up',
      'Every list is guaranteed to hold an answer',
      'Give back an empty list when no pair adds up',
      'If nothing adds up, it raises ValueError',
      'When the list is empty it returns []',
    ]) expect(asked(base({ rules: [...rest, line('r2', rule)] })), rule).toEqual([]);
    // what was noticed about the problem counts as much as a rule
    expect(asked(base({ observations: [line('o2', 'Exactly one pair is a right answer, every time')] }))).toEqual([]);
    // a step that says what happens when nothing is found
    expect(asked(base({ features: [...twoSum().features, step('f4', 4, 'If no pair is found, give back an empty list', ['The list that comes back is empty'], ['u1'])] }))).toEqual([]);
    // left out on purpose
    expect(asked(base({ outOfScope: [line('cu', 'Empty lists, and lists with no pair that adds up')] }))).toEqual([]);
    // a case that tries it and says what it should give
    const none = tryCase('u3', 'A list with no pair that adds up: [1, 2] and 9', ['f2'], ['An empty list']);
    expect(asked(base({ uses: [...twoSum().uses, none] }))).toEqual([]);
    // the same case with nothing under it settles nothing — and is itself a question
    expect(asked(base({ uses: [...twoSum().uses, { ...none, examples: [] }] }))).toEqual([
      NO_ANSWER, 'What should come back for “A list with no pair that adds up: [1, 2] and 9”?',
    ]);
    // a rule about something else does not count
    expect(asked(base({ rules: [...rest, line('r2', 'It must always answer in under a second')] }))).toEqual([NO_ANSWER]);
    // answered on the sheet, it asks about input outside the limits next — unless the answer covered that too
    expect(asked(answer(base(), [{ text: NO_ANSWER }], 'An empty list'))).toEqual([OUT_OF_LIMITS]);
    expect(asked(answer(base(), [{ text: NO_ANSWER }], 'An empty list; input outside the limits raises ValueError'))).toEqual([]);
  });

  it('whether the input may be changed: skipped when a line says so either way', () => {
    const rest = settled().rules.filter((r) => r.cardId !== 'r3');
    const base = (over: Partial<Spec> = {}) => settled({ rules: rest, ...over });
    expect(asked(base())).toEqual([IN_PLACE]);
    for (const rule of ['The list must not be changed', 'It may sort the input', 'The input is read-only', 'Reorder the list in place if that helps', 'The original list is left as it was']) {
      expect(asked(base({ rules: [...rest, line('r3', rule)] })), rule).toEqual([]);
    }
    expect(asked(base({ approach: [line('ap', 'Sort a copy of the list, then walk inwards from both ends, n log n')] }))).toEqual([]);
    // sorting, with no word on whether the caller's list may be touched, is exactly what it has to ask about
    expect(asked(base({ approach: [line('ap', 'Sort the list, then walk inwards from both ends, n log n')] }))).toEqual([IN_PLACE]);
  });

  it('how fast and how much memory: skipped when a rule, the approach, a cost or a "right when" states a bound', () => {
    const rest = settled().rules.filter((r) => r.cardId !== 'r4');
    const base = (over: Partial<Spec> = {}) => settled({ rules: rest, ...over });
    expect(asked(base())).toEqual([FAST]);
    // answered on the sheet, it asks about memory next — unless the answer covered that too
    expect(asked(answer(base(), [{ text: FAST }], 'One pass over the list'))).toEqual([MEMORY]);
    expect(asked(answer(base(), [{ text: FAST }], 'One pass, and no more memory than the list itself'))).toEqual([]);
    expect(asked(base({ rules: [...rest, line('r4', 'O(n) time')] }))).toEqual([]);
    expect(asked(base({ rules: [...rest, line('r4', 'Linear in the length of the list')] }))).toEqual([]);
    expect(asked(base({ approach: [line('ap', 'One pass over the list with a map')] }))).toEqual([]);
    expect(asked(base({ tradeoffs: [line('tr', 'Extra memory for the map')] }))).toEqual([]);
    expect(asked(base({ tradeoffs: [line('tr', 'n log n because of the sort')] }))).toEqual([]);
    expect(asked(base({ signals: [line('si', 'A list of 100,000 numbers is answered in under a second')] }))).toEqual([]);
    // "the second number" is not a bound
    expect(asked(base({ approach: [line('ap', 'For each number, look for the second number among the rest')] }))).toEqual([FAST]);
  });

  it('asks which case tries a step no case covers, pinned to the step', () => {
    const base = settled();
    const spec = settled({
      features: [...base.features.slice(0, 2), step('f3', 3, 'Keep this number and its position', ['Every number met so far can be looked up'], [])],
      uses: base.uses.map((u) => ({ ...u, shows: u.shows.filter((id) => id !== 'f3') })),
    });
    expect(dryRunQuestions(spec)).toEqual([
      { text: 'Which case tries “Keep this number and its position”? No case covers it.', aboutCardId: 'f3' },
    ]);
    expect(dryRunQuestions(base)).toEqual([]);
  });

  it('asks what should come back for a case that does not say, pinned to the case', () => {
    const base = settled();
    const spec = settled({ uses: [base.uses[0], { ...base.uses[1], examples: [] }, tryCase('u3', '[1, 2] and 7', ['f1'])] });
    expect(dryRunQuestions(spec)).toEqual([
      { text: 'What should come back for “[3, 3] and 6”?', aboutCardId: 'u2' },
      { text: 'What should come back for “[1, 2] and 7”?', aboutCardId: 'u3' },
    ]);
    // answering one of them on the sheet does not answer the other: a case may be nothing but numbers
    const one: Spec = {
      ...spec,
      clarifications: [{ q: line('q1', 'What should come back for “[3, 3] and 6”?'), a: line('a1', '[0, 1]'), askedBy: 'Dry-run agent' }],
    };
    expect(dryRunQuestions(one)).toEqual([{ text: 'What should come back for “[1, 2] and 7”?', aboutCardId: 'u3' }]);
    // asked in other words about the same case, and answered: that counts too
    const own: Spec = {
      ...spec,
      clarifications: [{ q: line('q1', 'I never said what “[1, 2] and 7” gives'), a: line('a1', 'It gives back an empty list'), askedBy: 'you' }],
    };
    expect(dryRunQuestions(own)).toEqual([{ text: 'What should come back for “[3, 3] and 6”?', aboutCardId: 'u2' }]);
  });

  it('a "done when" nobody could check is still asked about, and a sheet with no steps is asked for them first', () => {
    const base = settled();
    const vague = settled({ features: [step('f1', 1, 'For each number, work out the number it wants', ['It works well'], ['u1']), ...base.features.slice(1)] });
    expect(dryRunQuestions(vague)).toHaveLength(1);
    expect(dryRunQuestions(vague)[0]).toMatchObject({ aboutCardId: 'f1' });
    expect(dryRunQuestions(vague)[0].text).toBe('“For each number, work out the number it wants” is done when “It works well”. What would I check for “well”?');
    const bare = twoSum({ features: [], uses: [] });
    expect(asked(bare)[0]).toBe('What is the first step of the solution?');
    expect(asked(bare).join('\n')).not.toMatch(/features/);
  });

  it('never more than five, and each disappears once it is answered on the sheet', () => {
    const thin = twoSum({
      features: twoSum().features.map((f) => ({ ...f, doneWhen: [], useIds: [] })),
      uses: twoSum().uses.map((u) => ({ ...u, shows: [], examples: [] })),
    });
    const first = dryRunQuestions(thin);
    expect(first).toHaveLength(5);
    expect(new Set(first.map((q) => q.text)).size).toBe(5);
    // answer what was asked, in the student's own words, and it asks the next things instead — until nothing is left
    let spec = thin;
    const seen = new Set<string>();
    for (let round = 0; round < 6; round++) {
      const qs = dryRunQuestions(spec);
      if (qs.length === 0) break;
      expect(qs.length).toBeLessThanOrEqual(5);
      for (const q of qs) {
        expect(seen.has(q.text), q.text).toBe(false);
        seen.add(q.text);
        expectAnswerable(q.text);
      }
      spec = answer(spec, qs);
    }
    expect(dryRunQuestions(spec)).toEqual([]);
    expect([...seen]).toEqual(expect.arrayContaining([LANGUAGE, SIGNATURE, NO_ANSWER, OUT_OF_LIMITS, IN_PLACE, FAST, MEMORY]));
    // three questions about each step and one about each case — an answer to one is never taken for an answer to another
    expect([...seen].filter((t) => /^What would I check to know /.test(t))).toHaveLength(3);
    expect([...seen].filter((t) => /^Which case tries /.test(t))).toHaveLength(3);
    expect([...seen].filter((t) => /^What should come back for /.test(t))).toHaveLength(2);
    expect(seen.size).toBe(15);
  });

  it('answered in other words by a clarification already on the sheet, it is not asked again', () => {
    const spec: Spec = {
      ...twoSum(),
      clarifications: [
        { q: line('q1', 'What do I write this in?'), a: line('a1', 'Python, def two_sum(nums, target)'), askedBy: 'Coding agent' },
        { q: line('q2', 'And if nothing adds up?'), a: line('a2', 'It raises ValueError'), askedBy: 'Coding agent' },
        { q: line('q3', 'Can I sort the list?'), a: line('a3', 'No, the input must be left untouched'), askedBy: 'Coding agent' },
        { q: line('q4', 'Any limit on time?'), a: line('a4', 'O(n) is what I am after'), askedBy: 'Coding agent' },
      ],
    };
    // the first half of each is settled; what follows it is still to be asked
    expect(asked(spec)).toEqual([OUT_OF_LIMITS, MEMORY]);
    const whole: Spec = {
      ...spec,
      clarifications: [
        ...spec.clarifications,
        { q: line('q5', 'What about a list longer than you said?'), a: line('a5', 'Every input is within the limits'), askedBy: 'Coding agent' },
        { q: line('q6', 'How much room may it take?'), a: line('a6', 'As much extra space as the list itself'), askedBy: 'Coding agent' },
      ],
    };
    expect(dryRunQuestions(whole)).toEqual([]);
  });
});

describe('dryRunQuestions — a step’s “done when” on a coding problem', () => {
  const invariant = 'A number is never looked up against itself: the map holds only earlier positions';
  const withStep = (doneWhen: string[]): Spec => settled({
    features: [
      step('f1', 1, 'Look the wanted number up among those already met', doneWhen, ['u1']),
    ],
    uses: [tryCase('u1', '[3, 3] and 6', ['f1'], ['[0, 1]'], ['Using the same number twice'])],
  });

  it('an invariant is a “done when”: it is never asked what someone would see', () => {
    expect(asked(withStep([invariant]))).toEqual([]);
    // the same line on any other project is still asked about — only a coding problem reads it as an invariant
    const onAnApp = dryRunQuestions({ ...withStep([invariant]), project: 'library' }).map((q) => q.text).join('\n');
    expect(onAnApp).toContain('something someone sees');
  });

  it('a step with no “done when” is still asked about', () => {
    expect(asked(withStep([]))).toEqual(['What would I check to know “Look the wanted number up among those already met” is done?']);
  });
});
