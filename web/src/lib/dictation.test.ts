/**
 * The microphone of a line against a stand-in recogniser that behaves as browsers do (CLAUDE.md §3.2 item 25, §8).
 * No browser and no sound here: the stand-in is told what a real recogniser would report — a phrase being said,
 * a phrase finished, nobody speaking, the session ending on its own, the microphone blocked — and what is pinned
 * is what the line and the page are told.
 */
import { describe, expect, it } from 'vitest';
import { MIC_SENTENCES, QUIET_MS, createListener, letGoOf, micProblem, type Recognition } from './dictation';

/** A recogniser as the Web Speech API gives one, driven by hand. */
class Stand implements Recognition {
  continuous = false; interimResults = false; lang = '';
  onresult: ((e: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  started = false; stopped = false; aborted = false;
  private finals: string[] = [];
  start(): void { this.started = true; }
  /**
   * As in a browser: stopping only stops the listening. The session is not over yet — the browser may still
   * finish the phrase it was hearing (`hear`), or hand over nothing more, and then reports the end (`end`).
   */
  stop(): void { this.stopped = true; }
  /** As in a browser: aborting gives up what was on its way, and the session ends with `aborted`. */
  abort(): void { this.aborted = true; this.fail('aborted'); }
  /** A phrase is finished. Finished phrases pile up over a session; `resultIndex` says where the new one is. */
  hear(transcript: string): void {
    if (this.aborted) return;
    this.finals.push(transcript);
    this.report([], this.finals.length - 1);
  }
  /**
   * A phrase is being said: the words so far, all of them each time — in one piece, or in the pieces a browser
   * splits them into (the part it is sure of, then the part still shifting). They come after the finished phrases.
   */
  hearing(...sofar: string[]): void {
    if (this.aborted) return;
    this.report(sofar, this.finals.length);
  }
  private report(sofar: string[], resultIndex: number): void {
    const results = [
      ...this.finals.map((t) => Object.assign([{ transcript: t }], { isFinal: true })),
      ...sofar.map((t) => Object.assign([{ transcript: t }], { isFinal: false })),
    ];
    this.onresult?.({ resultIndex, results });
  }
  /** The browser finishes a phrase with nothing to say for it: a result with empty words, or with none at all. */
  hearNothing(alternatives = true): void {
    if (this.aborted) return;
    const results = [
      ...this.finals.map((t) => Object.assign([{ transcript: t }], { isFinal: true })),
      Object.assign(alternatives ? [{ transcript: '' }] : [], { isFinal: true }),
    ];
    this.finals.push('');
    this.onresult?.({ resultIndex: results.length - 1, results });
  }
  /** The browser gives up on the session: an error (its own word for it), then the end. */
  fail(error: string): void { this.onerror?.({ error }); this.onend?.(); }
  /** The browser ends the session with nothing wrong. */
  end(): void { this.onend?.(); }
}

function rig(o: { none?: boolean } = {}) {
  const made: Stand[] = [];
  /** Finished phrases, in order. */
  const heard: string[] = [];
  /** Every report of a phrase still being said, in order. */
  const live: string[] = [];
  /** The phrase the line is showing unfinished, if any. */
  let sofar = '';
  const problems: string[] = [];
  const clock = { t: 1_000_000 };
  let listening = false;
  const mic = createListener({
    make: () => { if (o.none) return null; const s = new Stand(); made.push(s); return s; },
    lang: () => 'en-GB',
    onHeard: (t, done) => { if (done) { heard.push(t); sofar = ''; } else { live.push(t); sofar = t; } },
    onListening: (on) => { listening = on; },
    onProblem: (p) => problems.push(p),
    now: () => clock.t,
  });
  return {
    mic, made, heard, live, problems, clock,
    get listening() { return listening; },
    get last() { return made[made.length - 1]; },
    /** What a line would hold: the finished phrases, then the one still being said. */
    get line() { return [...heard, sofar].filter(Boolean).join(' / '); },
    /** The line is taken in hand: what it shows is its own now. */
    take() { if (sofar) { heard.push(sofar); sofar = ''; } mic.cut(); },
  };
}

describe('the mic on a line', () => {
  it('pressed: it listens, in the browser’s language, for words as they are said, and goes on after each phrase', () => {
    const r = rig();
    r.mic.toggle();
    expect(r.listening).toBe(true);
    expect(r.last).toMatchObject({ started: true, continuous: true, interimResults: true, lang: 'en-GB' });
    r.last.hear('  the bins go out on Tuesday ');
    r.last.hear('and nobody remembers');
    expect(r.heard).toEqual(['the bins go out on Tuesday', 'and nobody remembers']);
    expect(r.listening).toBe(true);
  });

  it('a phrase being said is in the line as far as it has got, and is replaced when the browser finishes it', () => {
    const r = rig();
    r.mic.toggle();
    r.last.hearing('the bins');
    expect(r.line).toBe('the bins');
    r.last.hearing('the bins go out');
    r.last.hearing('the bins go out on choose day');
    expect(r.line).toBe('the bins go out on choose day');
    expect(r.heard).toEqual([]);                         // nothing is finished yet
    r.last.hear('the bins go out on Tuesday');           // the browser puts a word right as it finishes
    expect(r.heard).toEqual(['the bins go out on Tuesday']);
    expect(r.line).toBe('the bins go out on Tuesday');
    r.last.hearing('and nobody');                        // the next phrase begins after the finished one
    expect(r.line).toBe('the bins go out on Tuesday / and nobody');
  });

  it('a browser that reports a phrase in pieces: the line is given all of them, each time', () => {
    const r = rig();
    r.mic.toggle();
    r.last.hear('first');
    r.last.hearing('the bins go out', ' on Tues');
    expect(r.live).toEqual(['the bins go out on Tues']);
    r.last.hearing('the bins go out on Tuesday', ' and');
    expect(r.live[1]).toBe('the bins go out on Tuesday and');
    expect(r.heard).toEqual(['first']);                  // an earlier finished phrase is not handed over again
  });

  it('as Chrome reports a sentence (9 Dec 2026): one piece, then a settled piece and a shifting one, put right as it goes', () => {
    const r = rig();
    r.mic.toggle();
    r.last.hearing('the');
    r.last.hearing('those');
    r.last.hearing('the first grade');
    r.last.hearing('the', ' first grade');
    r.last.hearing('the', ' plants on the Bal');
    r.last.hearing('the plants on', ' the balcony');
    expect(r.line).toBe('the plants on the balcony');
    r.last.hear('the plants on the balcony die every summer');
    expect(r.heard).toEqual(['the plants on the balcony die every summer']);
    expect(r.line).toBe('the plants on the balcony die every summer');
  });

  it('the browser lets go of the start of a phrase and carries on from its end: the line keeps the start', () => {
    const r = rig();
    r.mic.toggle();
    r.last.hearing('the plants on the balcony', ' die every');
    r.last.hearing('die every', ' summer');              // "the plants on the balcony" is gone from what it reports
    expect(r.line).toBe('the plants on the balcony die every summer');
    r.last.hearing('die every summer', ' and');
    expect(r.line).toBe('the plants on the balcony die every summer and');
    r.last.hear('die every summer and nobody minds');
    expect(r.heard).toEqual(['the plants on the balcony die every summer and nobody minds']);
    r.last.hearing('the next phrase');                   // …and the start is not carried into the phrase after
    expect(r.line).toBe('the plants on the balcony die every summer and nobody minds / the next phrase');
  });

  it('…and the same when it is the finished phrase that has lost its start', () => {
    const r = rig();
    r.mic.toggle();
    r.last.hearing('the plants on the balcony die every');
    r.last.hear('die every summer');
    expect(r.heard).toEqual(['the plants on the balcony die every summer']);
  });

  it('going on with a phrase, or changing its mind about it, is not letting go of its start', () => {
    expect(letGoOf('the plants on the balcony die every', 'die every summer')).toBe('the plants on the balcony');
    expect(letGoOf('The plants on the balcony, die every', 'Die every summer.')).toBe('The plants on the balcony,');
    expect(letGoOf('the plants', 'the plants on the balcony')).toBe('');            // gone on
    expect(letGoOf('the first grade', 'the physical religion')).toBe('');           // changed its mind
    expect(letGoOf('the physical religion the plants on the balcony', 'the physical League')).toBe('');
    expect(letGoOf('no no no', 'no no no no')).toBe('');                            // a word said over and over is not an overlap
    expect(letGoOf('a paper rota on the door', 'door to door')).toBe('');           // one word in common is not enough
    expect(letGoOf('the plants die', 'plants die every summer')).toBe('the');
    expect(letGoOf('', 'anything')).toBe('');
    expect(letGoOf('anything', '')).toBe('');
  });

  it('a phrase the browser finishes with nothing to say for it: what the line shows is the phrase', () => {
    for (const alternatives of [true, false]) {
      const r = rig();
      r.mic.toggle();
      r.last.hearing('half a sentence');
      r.last.hearNothing(alternatives);                  // empty words — or no words at all, which must not be an error
      expect(r.heard).toEqual(['half a sentence']);
      r.last.hearing('and the next');
      expect(r.line).toBe('half a sentence / and the next');
      expect(r.listening).toBe(true);
    }
  });

  it('pressed again: it stops listening and does not start again', () => {
    const r = rig();
    r.mic.toggle();
    const first = r.last;
    r.mic.toggle();
    expect(r.listening).toBe(false);
    expect(first.stopped).toBe(true);
    expect(first.aborted).toBe(false);                   // stopped, not thrown away: what was said still counts
    first.end();
    expect(r.listening).toBe(false);
    expect(r.made.length).toBe(1);                       // stopping is not a reason to start again
    expect(r.problems).toEqual([]);
  });

  it('pressed off mid-phrase, and the browser hands over nothing more: what the line shows is the phrase', () => {
    const r = rig();
    r.mic.toggle();
    const first = r.last;
    first.hear('the bins go out on Tuesday');
    first.hearing('and nobody remembers');
    r.mic.toggle();                                      // said, and pressed off at once
    expect(r.listening).toBe(false);
    expect(r.line).toBe('the bins go out on Tuesday / and nobody remembers');
    first.end();                                         // Chrome: the session ends, with no finished phrase
    expect(r.heard).toEqual(['the bins go out on Tuesday', 'and nobody remembers']);
    expect(r.listening).toBe(false);
    expect(r.made.length).toBe(1);
  });

  it('pressed off mid-phrase, and the browser finishes the phrase on its way out: that is the phrase, once', () => {
    const r = rig();
    r.mic.toggle();
    const first = r.last;
    first.hearing('and nobody remember');
    r.mic.toggle();
    first.hear('and nobody remembers');
    first.end();
    expect(r.heard).toEqual(['and nobody remembers']);
    expect(r.listening).toBe(false);                     // hearing it does not turn the mic back on
  });

  it('pressed off before anything of the phrase was shown: a phrase the browser still finishes lands all the same', () => {
    const r = rig();
    r.mic.toggle();
    const first = r.last;
    r.mic.toggle();
    first.hear('said just before the press');
    first.end();
    expect(r.heard).toEqual(['said just before the press']);
  });

  it('once a stopped session has ended, nothing more comes from it', () => {
    const r = rig();
    r.mic.toggle();
    const first = r.last;
    r.mic.toggle();
    first.end();
    first.hear('too late');
    first.hearing('much too late');
    expect(r.heard).toEqual([]);
    expect(r.live).toEqual([]);
  });

  it('a stopped session that fails on its way out says nothing, and what the line showed is still the phrase', () => {
    const r = rig();
    r.mic.toggle();
    const first = r.last;
    first.hearing('half a sentence');
    r.mic.toggle();
    first.fail('network');
    expect(r.problems).toEqual([]);
    expect(r.listening).toBe(false);
    expect(r.heard).toEqual(['half a sentence']);
  });

  it('pressed on again before the last session has ended: one session to a line — the old one is given up, what it showed stays', () => {
    const r = rig();
    r.mic.toggle();
    const first = r.last;
    first.hearing('said before the first press');
    r.mic.toggle();
    r.mic.toggle();
    expect(r.listening).toBe(true);
    expect(r.made.length).toBe(2);
    expect(first.aborted).toBe(true);
    expect(r.heard).toEqual(['said before the first press']);
    first.hear('said before the first press, again');    // nothing more is taken from the old one
    expect(r.listening).toBe(true);                      // and its ending does not let go of the new one
    r.last.hear('said after the second');
    expect(r.heard).toEqual(['said before the first press', 'said after the second']);
  });

  it('the line is taken in hand mid-phrase (Enter, a key): the rest of that phrase is not heard, and listening goes on afresh', () => {
    const r = rig();
    r.mic.toggle();
    const first = r.last;
    first.hearing('the bins go out');
    r.take();                                            // Enter: the line keeps "the bins go out" as its own
    expect(first.aborted).toBe(true);
    expect(r.listening).toBe(true);                      // still pressed
    expect(r.made.length).toBe(2);
    expect(r.last.started).toBe(true);
    first.hearing('the bins go out on Tuesday');         // the old session reports to nobody
    first.hear('the bins go out on Tuesday');
    expect(r.heard).toEqual(['the bins go out']);
    r.last.hear('and the next mark begins here');
    expect(r.heard).toEqual(['the bins go out', 'and the next mark begins here']);
    expect(r.problems).toEqual([]);
  });

  it('taken in hand between phrases: nothing is being heard, so nothing is cut and the session goes on', () => {
    const r = rig();
    r.mic.toggle();
    r.last.hear('a finished phrase');
    r.take();
    expect(r.made.length).toBe(1);
    expect(r.last.aborted).toBe(false);
    r.last.hear('the next');
    expect(r.heard).toEqual(['a finished phrase', 'the next']);
  });

  it('taken in hand just after the mic was pressed off mid-phrase: what that session was finishing is not wanted', () => {
    const r = rig();
    r.mic.toggle();
    const first = r.last;
    first.hearing('half a sentence');
    r.mic.toggle();
    r.take();                                            // Enter, before the session has ended
    expect(first.aborted).toBe(true);
    first.hear('half a sentence, finished');
    expect(r.heard).toEqual(['half a sentence']);        // once, as the line had it
    expect(r.listening).toBe(false);
    expect(r.made.length).toBe(1);                       // the mic was off: it stays off
  });

  it('the line leaves the page: the session is given up, and nothing more is heard', () => {
    const r = rig();
    r.mic.toggle();
    const first = r.last;
    first.hearing('said as the page turned');
    r.mic.drop();
    expect(r.listening).toBe(false);
    expect(first.aborted).toBe(true);
    first.hear('said as the page turned');
    expect(r.heard).toEqual([]);                         // the line saved what it showed before it left; nothing is added
    expect(r.problems).toEqual([]);
    expect(r.made.length).toBe(1);
  });

  it('the line leaves the page just after the mic was pressed off: what was still on its way is given up too', () => {
    const r = rig();
    r.mic.toggle();
    const first = r.last;
    r.mic.toggle();
    r.mic.drop();
    expect(first.aborted).toBe(true);
    first.hear('too late');
    expect(r.heard).toEqual([]);
  });

  it('a line that was never listening leaves the page: nothing happens', () => {
    const r = rig();
    r.mic.drop();
    r.mic.cut();
    expect(r.listening).toBe(false);
    expect(r.made.length).toBe(0);
  });

  it('nobody spoke for a few seconds and the browser ended the session: it goes on listening, still pressed', () => {
    const r = rig();
    r.mic.toggle();
    r.clock.t += 8_000;
    r.last.fail('no-speech');
    expect(r.listening).toBe(true);
    expect(r.made.length).toBe(2);
    expect(r.last.started).toBe(true);
    r.last.hear('now I know what to say');
    expect(r.heard).toEqual(['now I know what to say']);
    expect(r.problems).toEqual([]);
  });

  it('the browser ended a session with nothing wrong: the next begins, and the line is heard across both', () => {
    const r = rig();
    r.mic.toggle();
    r.last.hear('first sentence');
    r.clock.t += 50_000;
    r.last.end();
    r.last.hear('second sentence');
    expect(r.heard).toEqual(['first sentence', 'second sentence']);
    expect(r.listening).toBe(true);
  });

  it('the browser ended a session mid-phrase: what the line shows is the phrase, and the next session goes on from it', () => {
    const r = rig();
    r.mic.toggle();
    r.last.hearing('the bins go out');
    r.clock.t += 50_000;
    r.last.end();
    expect(r.heard).toEqual(['the bins go out']);
    expect(r.listening).toBe(true);
    expect(r.made.length).toBe(2);
    r.last.hearing('on Tuesday');
    expect(r.line).toBe('the bins go out / on Tuesday');
  });

  it('a minute in which nothing was heard: it lets go by itself', () => {
    const r = rig();
    r.mic.toggle();
    for (let i = 0; i < 7; i++) { r.clock.t += 8_000; r.last.fail('no-speech'); }
    expect(r.listening).toBe(true);                      // 56 seconds: still there
    r.clock.t += 8_000;
    r.last.fail('no-speech');
    expect(r.listening).toBe(false);
    expect(r.problems).toEqual([]);
    expect(QUIET_MS).toBe(60_000);
  });

  it('the quiet minute is counted from the last thing heard — a phrase still being said counts', () => {
    const r = rig();
    r.mic.toggle();
    r.clock.t += 55_000;
    r.last.hearing('still');
    r.clock.t += 55_000;
    r.last.fail('no-speech');
    expect(r.listening).toBe(true);
    expect(r.heard).toEqual(['still']);
  });

  it.each([
    ['not-allowed', 'blocked'],
    ['audio-capture', 'no-mic'],
    ['network', 'no-service'],
    ['service-not-allowed', 'no-service'],
    ['language-not-supported', 'language'],
  ])('the browser cannot listen (%s): it lets go and the page is told why, once', (code, problem) => {
    const r = rig();
    r.mic.toggle();
    r.last.fail(code);
    expect(r.listening).toBe(false);
    expect(r.problems).toEqual([problem]);
    expect(r.made.length).toBe(1);                       // and it does not try again by itself
    expect(MIC_SENTENCES[problem as keyof typeof MIC_SENTENCES]).toMatch(/\.$/);
  });

  it('pressed again after the browser could not listen: it tries again', () => {
    const r = rig();
    r.mic.toggle();
    r.last.fail('not-allowed');
    r.mic.toggle();
    expect(r.listening).toBe(true);
    r.last.hear('allowed now');
    expect(r.heard).toEqual(['allowed now']);
  });

  it('a browser that will not start again unasked is not a blocked microphone: it lets go and says nothing', () => {
    const r = rig();
    r.mic.toggle();
    r.last.hear('one sentence');
    r.clock.t += 5_000;
    r.last.end();
    r.last.fail('not-allowed');                          // the session it started by itself was turned away
    expect(r.listening).toBe(false);
    expect(r.problems).toEqual([]);
  });

  it('cut short from outside (another tab took the microphone): it lets go, says nothing, and keeps what the line showed', () => {
    const r = rig();
    r.mic.toggle();
    r.last.hearing('half a sentence');
    r.clock.t += 3_000;
    r.last.fail('aborted');
    expect(r.listening).toBe(false);
    expect(r.problems).toEqual([]);
    expect(r.made.length).toBe(1);
    expect(r.heard).toEqual(['half a sentence']);
  });

  it('a browser that ends every session the moment it starts is not asked for ever', () => {
    const r = rig();
    r.mic.toggle();
    for (let i = 0; i < 10 && r.listening; i++) r.last.end();
    expect(r.listening).toBe(false);
    expect(r.made.length).toBeLessThanOrEqual(3);
  });

  it('one microphone at a time: a second line that starts listening stops the first', () => {
    const a = rig();
    const b = rig();
    a.mic.toggle();
    a.last.hearing('said to the first line');
    b.mic.toggle();
    expect(a.listening).toBe(false);
    expect(b.listening).toBe(true);
    expect(a.last.stopped).toBe(true);
    a.last.fail('aborted');                              // a browser ends the older session when a newer one begins
    a.last.hear('said after it ended');
    expect(a.heard).toEqual(['said to the first line']); // what the first line showed is the first line's
    expect(a.problems).toEqual([]);
    expect(b.listening).toBe(true);                      // the first ending takes nothing from the second
    b.last.hear('said to the second');
    expect(b.heard).toEqual(['said to the second']);
    // and letting go of the second leaves the first alone
    b.mic.stop();
    expect(b.listening).toBe(false);
    a.mic.toggle();
    expect(a.listening).toBe(true);
    a.mic.stop();
  });

  it('a browser with no speech recognition: pressing does nothing', () => {
    const r = rig({ none: true });
    r.mic.toggle();
    expect(r.listening).toBe(false);
    expect(r.problems).toEqual([]);
  });

  it('only what stops the browser listening is a problem', () => {
    expect(micProblem('no-speech')).toBeNull();
    expect(micProblem('aborted')).toBeNull();
    expect(micProblem('something-new')).toBeNull();
  });
});
