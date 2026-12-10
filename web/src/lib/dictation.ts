import { useEffect, useRef, useState } from 'react';
import { useGrove } from './store';

/**
 * Speaking is writing (CLAUDE.md §3.2 item 25): a microphone for a line. What is heard is handed to the line
 * as text, and from there it is the student's own writing — no model, no pencil, nothing of the agent's.
 *
 * The words come from the browser's own speech recognition (the Web Speech API). Where a browser has none,
 * `supported` is false and no mic is offered. Grove receives the text and nothing else: no audio is kept or sent
 * by Grove (what the browser itself does with the audio is the browser's — CLAUDE.md §10).
 *
 * A browser ends a session of listening on its own — Chrome after a few seconds in which nobody spoke, and
 * again every minute or so. That is not the student letting go of the mic, so `createListener` starts the next
 * session itself and the button stays pressed, until it is pressed again, another line takes the mic, the line
 * leaves the page, or a minute has passed in which nothing was heard. When the browser cannot listen at all —
 * the microphone is blocked, there is none, it has no speech service — the mic lets go and says why, once.
 *
 * Words reach the line as they are heard. A browser reports a phrase while it is still being said — the words
 * so far, which it may yet put right — and again when it has finished it. Both go to the line: the unfinished
 * phrase is shown at once and replaced as it grows, so the student sees that they are being heard. Finishing can
 * take a browser many seconds (with other voices in the room it may not come at all), so nothing waits for it:
 * whenever the listening ends — the mic pressed off, the session over — what the line shows of an unfinished
 * phrase is the phrase. (Until 9 Dec 2026 only finished phrases reached the line. Tried with Chrome's own
 * recogniser, a sentence took nine seconds to arrive and one said just before the mic was pressed off never did.)
 */
export type Recognition = {
  start(): void; stop(): void; abort(): void;
  onresult: ((e: unknown) => void) | null; onend: (() => void) | null; onerror: ((e: unknown) => void) | null;
  continuous: boolean; interimResults: boolean; lang: string;
};
/** A browser reports the finished phrases of the session first, then the pieces of the one still being said. */
type Heard = { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string } | undefined> & { isFinal: boolean }> };

function speechCtor(): (new () => Recognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Can this browser turn speech into text? */
export function canDictate(): boolean {
  return speechCtor() !== null;
}

/** Why the browser could not listen. Anything else it reports (nobody spoke, the session was cut short) is no problem. */
export type MicProblem = 'blocked' | 'no-mic' | 'no-service' | 'language';

/** The browser's own word for what went wrong (SpeechRecognitionErrorEvent.error) → why the mic let go, if it is a reason to. */
export function micProblem(code: string): MicProblem | null {
  switch (code) {
    case 'not-allowed': return 'blocked';
    case 'audio-capture': return 'no-mic';
    case 'network': case 'service-not-allowed': return 'no-service';
    case 'language-not-supported': return 'language';
    default: return null;     // 'no-speech', 'aborted', anything new: not a reason to say anything
  }
}

/** One plain line for the page, said when the mic lets go because the browser could not listen. */
export const MIC_SENTENCES: Record<MicProblem, string> = {
  blocked: 'The microphone is blocked for this page. Allow it in your browser, then press the mic again.',
  'no-mic': 'No microphone was found. Check your sound settings, then press the mic again.',
  'no-service': 'This browser could not reach a speech service, so it cannot turn speech into text here. Type the line, or try Chrome, Edge or Safari.',
  language: 'This browser cannot turn speech into text in its language. Type the line instead.',
};

/** A minute in which nothing was heard: the mic lets go by itself rather than stay on in an empty room. */
export const QUIET_MS = 60_000;
/** A session that ends this soon after it began never really listened; three of those in a row and the mic lets go. */
const AT_ONCE_MS = 750;
const AT_ONCE_MOST = 3;

const tidy = (text: string): string => text.replace(/\s+/g, ' ').trim();
const join = (...parts: string[]): string => parts.filter(Boolean).join(' ');
const sameWord = (a: string, b: string): boolean => a.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') === b.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/**
 * A browser sometimes lets go of the start of the phrase it was reporting and carries on from its end:
 * "the plants on the balcony die every" becomes "die every summer" (Chrome's recogniser, 9 Dec 2026). The student
 * said the start and saw it in the line, so it is kept. This answers the start that was let go — '' when the
 * phrase has only gone on ("the plants" → "the plants on") or the browser has changed its mind about it
 * ("the first grade" → "the physical"), which is every other case: the new phrase must begin differently and
 * begin with at least the last two words of the old one.
 */
export function letGoOf(was: string, now: string): string {
  const a = tidy(was).split(' ');
  const b = tidy(now).split(' ');
  if (!a[0] || !b[0] || sameWord(a[0], b[0])) return '';
  for (let k = Math.min(a.length - 1, b.length); k >= 2; k--) {
    if (a.slice(-k).every((word, i) => sameWord(word, b[i]))) return a.slice(0, -k).join(' ');
  }
  return '';
}

/** One microphone at a time: a line that starts listening stops the one that was. */
let stopOther: (() => void) | null = null;

export interface Listener {
  toggle(): void;
  /** Stops listening. A phrase still being heard is finished as it stands, or as the browser finishes it on its way out. */
  stop(): void;
  /** Stops, and nothing more is heard: the line is leaving the page. */
  drop(): void;
  /**
   * The line was taken in hand while a phrase was still being heard — inked, cleared, typed into. The words it
   * shows are the line's now; the rest of that phrase is not waited for, and listening goes on afresh for the next.
   */
  cut(): void;
}

/**
 * The microphone of one line, apart from React so it can be tried against a stand-in recogniser.
 * `make` answers a new recogniser (null where the browser has none). `onHeard` is given the phrase being heard:
 * as far as it has got (`done` false — the next call replaces it), then finished (`done` true — it will not change).
 * `onListening` follows the button; `onProblem` is told why the browser could not listen.
 */
export function createListener(o: {
  make: () => Recognition | null;
  lang?: () => string;
  onHeard: (text: string, done: boolean) => void;
  onListening: (on: boolean) => void;
  onProblem?: (problem: MicProblem) => void;
  now?: () => number;
}): Listener {
  const now = o.now ?? (() => Date.now());
  let rec: Recognition | null = null;
  /** A session that was stopped and has not ended yet: the browser may still finish the phrase it was hearing. */
  let closing: Recognition | null = null;
  /** The unfinished phrase the line is showing, and the session it came from. */
  let showing: { from: Recognition; text: string } | null = null;
  /** When the student pressed the mic, or anything was last heard: what the quiet minute is counted from. */
  let lastSound = 0;
  let endedAtOnce = 0;

  const letGo = (): void => {
    rec = null;
    if (stopOther === stop) stopOther = null;
    o.onListening(false);
  };

  /** A session is over: the unfinished phrase the line shows from it is finished as it stands. */
  const settle = (r: Recognition): void => {
    if (showing?.from !== r) return;
    const { text } = showing;
    showing = null;
    o.onHeard(text, true);
  };

  const giveUp = (r: Recognition | null): void => {
    if (!r) return;
    try { r.abort(); } catch { /* already over */ }
  };

  function stop(): void {
    const r = rec;
    if (!r) return;
    letGo();
    closing = r;
    try { r.stop(); } catch { closing = null; settle(r); }
  }

  function drop(): void {
    const r = rec ?? closing;
    if (rec) letGo();
    closing = null;
    showing = null;
    giveUp(r);
  }

  function cut(): void {
    if (!showing) return;               // nothing is being heard: nothing to cut
    const { from } = showing;
    showing = null;
    if (from === closing) {             // the mic was already pressed off: what that session was finishing is not wanted now
      closing = null;
      giveUp(from);
    } else if (from === rec) {
      rec = null;                       // the old session reports to nobody now
      giveUp(from);
      listen(true);
    }
  }

  /** One session of listening. `again` — it follows another on the same press of the mic, unasked. */
  function listen(again: boolean): void {
    const r = o.make();
    if (!r) { if (again) letGo(); return; }
    const began = now();
    let fault = '';
    r.continuous = true; r.interimResults = true; r.lang = o.lang?.() || 'en-US';
    /** The unfinished phrase as the browser last reported it, and the start of it the browser has let go of since. */
    let raw = '';
    let head = '';
    r.onresult = (ev) => {
      if (rec !== r && closing !== r) return;
      const e = ev as Heard;
      // what has just been finished, and everything still being said (a browser reports all of that each time)
      let finished = false;
      let done = '';
      let sofar = '';
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        const said = res[0]?.transcript ?? '';             // a phrase the browser gave up on comes with no words at all
        if (!res.isFinal) sofar += said;
        else if (i >= e.resultIndex) { finished = true; done += said; }
      }
      done = tidy(done);
      sofar = tidy(sofar);
      if (done || sofar) { lastSound = now(); endedAtOnce = 0; }
      if (finished) {
        // the phrase is finished: as the browser has it — or, where it has nothing to say for it, as the line shows it
        const whole = done ? join(head, letGoOf(raw, done), done) : showing?.from === r ? showing.text : '';
        raw = '';
        head = '';
        if (showing?.from === r) showing = null;
        if (whole) o.onHeard(whole, true);
      }
      if (sofar) {
        head = join(head, letGoOf(raw, sofar));
        raw = sofar;
        const whole = join(head, sofar);
        showing = { from: r, text: whole };
        o.onHeard(whole, false);
      }
    };
    r.onerror = (ev) => {
      if (rec !== r) return;
      fault = String((ev as { error?: unknown } | null)?.error ?? '') || 'unknown';
    };
    r.onend = () => {
      if (closing === r) { closing = null; settle(r); }   // a stopped session is over: nothing more comes from it
      if (rec !== r) return;            // stopped by the student, or another line took the mic
      settle(r);
      const problem = micProblem(fault);
      if (problem) {
        letGo();
        // A browser that will not start listening again unasked (it wants a press each time) is not a blocked microphone.
        if (!(again && problem === 'blocked')) o.onProblem?.(problem);
        return;
      }
      endedAtOnce = now() - began < AT_ONCE_MS ? endedAtOnce + 1 : 0;
      // Cut short from outside, a minute of nothing, or a browser that ends as soon as it starts: the mic lets go.
      if (fault === 'aborted' || now() - lastSound >= QUIET_MS || endedAtOnce >= AT_ONCE_MOST) { letGo(); return; }
      listen(true);                     // the browser stopped; the student did not
    };
    rec = r;
    try {
      r.start();
    } catch {
      letGo();
      return;
    }
    if (!again) {
      stopOther = stop;
      o.onListening(true);
    }
  }

  function toggle(): void {
    if (rec) { stop(); return; }
    stopOther?.();
    // pressed on again before the last session had ended: one session to a line, and what it showed is finished
    const c = closing;
    if (c) { closing = null; settle(c); giveUp(c); }
    lastSound = now();
    endedAtOnce = 0;
    listen(false);
  }

  return { toggle, stop, drop, cut };
}

const isMicSentence = (text: string | null): boolean => !!text && Object.values(MIC_SENTENCES).includes(text);

/**
 * `toggle()` starts listening, or stops. `onHeard` is given the phrase being heard — as far as it has got, then
 * finished (see `createListener`). Listening goes on until it is stopped, another line takes the microphone, a
 * minute passes in which nothing is heard, or the line leaves the page. `cut()` is for a line taken in hand while
 * a phrase is still being heard. If the browser cannot listen, the page says why in its one line for refusals.
 */
export function useDictation(onHeard: (text: string, done: boolean) => void): {
  supported: boolean; listening: boolean; toggle: () => void; stop: () => void; drop: () => void; cut: () => void;
} {
  const [listening, setListening] = useState(false);
  const heard = useRef(onHeard);
  heard.current = onHeard;
  const mic = useRef<Listener | null>(null);
  if (!mic.current) {
    mic.current = createListener({
      make: () => { const Ctor = speechCtor(); return Ctor ? new Ctor() : null; },
      lang: () => navigator.language,
      onHeard: (text, done) => {
        // it works after all: a line about the microphone has nothing left to say
        if (isMicSentence(useGrove.getState().error)) useGrove.setState({ error: null });
        heard.current(text, done);
      },
      onListening: setListening,
      onProblem: (problem) => useGrove.setState({ error: MIC_SENTENCES[problem] }),
    });
  }
  const { toggle, stop, drop, cut } = mic.current;

  // the line left the page: the microphone goes with it, and nothing still on its way is waited for
  useEffect(() => () => { mic.current?.drop(); }, []);

  return { supported: canDictate(), listening, toggle, stop, drop, cut };
}
