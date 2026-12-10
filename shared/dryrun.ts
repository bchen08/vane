/**
 * The offline "dry-run agent". It reads ONLY the compiled spec — which is ink on the living line and
 * nothing else (CLAUDE.md §1.3) — and returns the questions a careful coding agent would have to ask
 * before building. Deterministic rules; no AI. It asks; it never suggests an answer to adopt (§1.6).
 *
 * What an agent would have to guess depends on what is being built (CLAUDE.md §4.6): an app's
 * questions are about screens, accounts and what is remembered; a command-line tool's about how it
 * is installed and what a command prints and exits with; a library's about what a call returns or
 * raises; a job's about what starts a run and what happens when it stops half-way; a change to
 * existing code's about what may be touched and what must keep working; a coding problem's about the
 * function's language and signature, what comes back when there is no answer, whether the input may
 * be changed, how fast it must be, and which case tries each step.
 *
 * Every question it asks can be answered (CLAUDE.md §4.7): one question — never two joined by "and" —
 * about one named thing, answerable in a sentence; where the answer is one of a few known things, the
 * question lists them. What used to be asked in one breath is two questions here, the more blocking one
 * first; the second waits until the first has been answered (`Candidate.after`).
 */
import type { ProjectType, Spec, SpecFeature, SpecLine, SpecUse } from './types';
import { projectDef } from './stages';

export interface DryRunQuestion { text: string; aboutCardId?: string }

const MAX_QUESTIONS = 5;
/** First pass takes at most this many questions per rule, so one rule cannot crowd out the rest. */
const PER_RULE_FIRST_PASS = 2;

interface Candidate {
  rule: string;
  text: string;
  aboutCardId?: string;
  /** Key nouns of the card the question is about; a clarification must mention all of them to count. */
  subject?: string[];
  /** A clarification whose question or answer matches this has already settled the matter. */
  answeredBy?: RegExp;
  /**
   * The quoted text the question is about, normalised. A clarification must carry it word for word to
   * count — for a quoted line that may hold no key words at all (a case such as “[3, 3] and 6”).
   */
  mention?: string;
  /**
   * The text of the question this one follows. Two things that used to be asked in one breath are two
   * candidates: the second is held back for as long as the first is still waiting for its answer.
   */
  after?: string;
}

// ───────────────────────── words ─────────────────────────
const STOP = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'your', 'all', 'any', 'can', 'has', 'have', 'had', 'was', 'were',
  'with', 'that', 'this', 'what', 'when', 'where', 'which', 'who', 'whom', 'how', 'does', 'did', 'will', 'would',
  'should', 'could', 'from', 'into', 'onto', 'their', 'there', 'them', 'they', 'then', 'than', 'its', 'it', 'is',
  'someone', 'something', 'anyone', 'people', 'person', 'before', 'after', 'build', 'exactly', 'here', 'only',
  'need', 'needs', 'use', 'our', 'out', 'one', 'own', 'each', 'every', 'app', 'able', 'let', 'lets', 'also', 'just',
]);

function stem(w: string): string {
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

/** Key words of a sentence: lower-cased, stop words dropped, lightly stemmed. */
function keyWords(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.toLowerCase().split(/[^a-z0-9]+/)) {
    if (raw.length < 3 || STOP.has(raw)) continue;
    const w = stem(raw);
    if (!out.includes(w)) out.push(w);
  }
  return out;
}

function normalise(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function clip(text: string, max = 70): string {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}

function quote(text: string, max = 70): string {
  return `“${clip(text, max)}”`;
}

// ───────────────────────── rule vocabulary ─────────────────────────
const VAGUE = /\b(fast|faster|quick|quickly|easy|easily|simple|simply|nice|nicely|good|great|intuitive|intuitively|user[- ]friendly|friendly|seamless|seamlessly|smooth|smoothly|clean|modern|better|properly|correctly|efficient|efficiently|responsive|robust|pretty|beautiful|reliable|reliably|convenient|soon|well|fine|okay|ok)\b/i;
const NUMBER = /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|twice|once|zero|none|half|every|each|all)\b/i;
const OBSERVABLE = /\b(see|sees|seen|show|shows|shown|appear|appears|display|displays|displayed|listed|lists|open|opens|opened|saved|saves|sent|sends|receive|receives|received|get|gets|visible|marked|ticked|checked|turns|changes|changed|updates|updated|added|removed|deleted|moves|moved|plays|download|downloads|reads|says|message|within|still there|comes back|stays|can)\b/i;
const EMPTY_STATE = /\b(empty|first[- ]time|first[- ]run|first visit|nothing (here|yet|to show)|no \w+( \w+)? yet|blank|get started|add your first)\b/i;
const PLATFORM = /\b(web|website|browser|ios|android|iphone|ipad|phone app|mobile|desktop|laptop|react|vue|svelte|next\.?js|node|python|django|flask|rails|swift|kotlin|flutter|pwa|html|typescript|javascript|sqlite|postgres|firebase|supabase|stack|framework|native|chromebook)\b/i;
const GROUP = /\b(students|roommates|housemates|flatmates|teachers|parents|users|friends|classmates|teammates|families|kids|children|customers|members|players|employees|coworkers|colleagues|neighbors|neighbours|drivers|volunteers|clubs|teams|groups|tenants|commuters|runners|shoppers|freshmen|tutors)\b/i;

interface Topic {
  key: string; trigger: RegExp; addressed: RegExp;
  /** The question, about the feature whose quoted title is `q`. */
  ask: (q: string) => string;
  /** What was once the second half of that question: asked afterwards, unless a line or an answer already settles it. */
  then?: { ask: (q: string) => string; settled: RegExp };
}
/** Things a feature can quietly imply. Each needs a rule or a data card before an agent can build it. */
const TOPICS: Topic[] = [
  {
    key: 'accounts',
    trigger: /\b(log ?in|logs? in|sign ?in|signs? in|sign ?up|account|accounts|profile|profiles|password|register|username)\b/i,
    addressed: /\b(log ?in|sign ?in|sign ?up|account|accounts|password|auth\w*|sso|google|email|no accounts?)\b/i,
    ask: (q) => `How do people sign in for ${q} — email, a school account, or no accounts?`,
  },
  {
    key: 'payments',
    trigger: /\b(pay|pays|paid|payment|payments|checkout|purchase|purchases|buy|buys|subscription|subscriptions|venmo|charge|charges|refund|refunds)\b/i,
    addressed: /\b(pay\w*|money|stripe|venmo|paypal|charge\w*|refund\w*|free)\b/i,
    ask: (q) => `Does ${q} move real money, or only keep track of who owes what?`,
    then: {
      ask: (q) => `Which service moves the money for ${q}?`,
      settled: /\b(stripe|venmo|paypal|square|apple pay|google pay|bank|cards?|cash|no (?:real )?money|not real|none|nothing|keeps? track|(?:only|just) tracks?|tracking)\b/i,
    },
  },
  {
    key: 'sharing',
    trigger: /\b(share|shares|shared|sharing|invite|invites|invited|collaborate|collaborates|collaboration|together|public|publicly)\b/i,
    addressed: /\b(shar\w+|invit\w+|link|visib\w+|private|public|permission\w*|who can see)\b/i,
    ask: (q) => `Who can see what is shared in ${q} — anyone with the link, or only people you invite?`,
  },
  {
    key: 'sync',
    trigger: /\b(sync|syncs|synced|syncing|real[- ]?time|live updates?|across devices|every device|both devices|at the same time)\b/i,
    addressed: /\b(sync\w*|real[- ]?time|conflict\w*|wins|devices)\b/i,
    ask: (q) => `In ${q}, when two people change the same thing at once, whose change wins?`,
    then: {
      ask: (q) => `How soon must others see a change in ${q} — at once, or on the next refresh?`,
      settled: /\b(instant\w*|immediate\w*|at once|straight away|right away|real[- ]?time|live|seconds?|minutes?|refresh\w*|reload\w*|next time|when they open)\b/i,
    },
  },
  {
    key: 'offline',
    trigger: /\b(offline|no (signal|internet|connection|wifi|wi-fi)|without (internet|signal|a connection|wifi|wi-fi))\b/i,
    addressed: /\b(offline|connection|internet|signal)\b/i,
    ask: (q) => `What in ${q} has to work with no connection?`,
    then: {
      ask: (q) => `When the connection returns, are offline changes in ${q} sent, merged or dropped?`,
      settled: /\b(sent|sends?|sync\w*|upload\w*|merge\w*|queue\w*|kept|lost|dropped|discard\w*|overwrit\w*)\b/i,
    },
  },
  {
    key: 'notifications',
    trigger: /\b(notify|notifies|notified|notification|notifications|remind|reminds|reminded|reminder|reminders|alert|alerts|nudge|nudges|push)\b/i,
    addressed: /\b(notif\w*|remind\w*|email|sms|text message|push|alert\w*)\b/i,
    ask: (q) => `How does ${q} reach someone — a notification on the phone, an email, a text, or only inside the app?`,
    then: {
      ask: (q) => `When exactly is the message for ${q} sent?`,
      settled: /\b(sent (?:at|after|before|when|on|every|as soon)|after \w+ (?:minutes?|hours?|days?|weeks?)|\d+ ?(?:minutes?|hours?|days?|weeks?)|at \d|every (?:day|morning|evening|week|hour)|the (?:day|night|morning|evening|week) (?:before|after)|as soon as|immediately|straight away)\b/i,
    },
  },
  {
    key: 'location',
    trigger: /\b(location|locations|map|maps|nearby|near me|gps|distance|address|addresses)\b/i,
    addressed: /\b(location\w*|gps|map\w*|address\w*)\b/i,
    ask: (q) => `Where does the location in ${q} come from — the device, or something the person types in?`,
  },
  {
    key: 'camera',
    trigger: /\b(camera|photo|photos|picture|pictures|scan|scans|scanned|scanning|qr|barcode|barcodes)\b/i,
    addressed: /\b(camera|photo\w*|picture\w*|image\w*|upload\w*|scan\w*)\b/i,
    ask: (q) => `Does the picture in ${q} come from the camera, the photo library, or both?`,
    then: {
      ask: (q) => `Where are the pictures from ${q} kept — on the device, or on a server?`,
      settled: /\b(devices?|phones?|server|cloud|storage|bucket|s3|database|local\w*|in the browser|accounts?|not kept|nowhere|never (?:kept|stored|saved))\b/i,
    },
  },
];

// ───────────────────────── the agent ─────────────────────────
function texts(lines: SpecLine[]): string {
  return lines.map((l) => l.text).join('\n');
}

/** A stack named, or left to the agent to choose. */
const STACK = /\b(react|vue|svelte|next\.?js|node|python|django|flask|rails|swift|kotlin|flutter|html|typescript|javascript|sqlite|postgres|firebase|supabase|stack|framework|your choice|you (?:may |can )?choose|up to you|anything you like|whatever)\b/i;
/** How what was typed gets sent: a button, a key, or by itself. */
const SENT = /\b(buttons?|press\w*|tap\w*|click\w*|enter|return key|submit\w*|sends?|sent|automatic\w*|as (?:they|you) type|on its own)\b/i;

/** Nothing to build yet. One question, answerable in a sentence: the first thing, not the whole list. */
const NO_FEATURES: Candidate = {
  rule: 'features',
  text: 'What is the first thing someone can do with this?',
  answeredBy: /\bfeatures?\b/i,
};

/** The problem names a group and the sheet names no person: which one of them, then what they are doing when it goes wrong. */
function whoCandidates(spec: Spec): Candidate[] {
  if ((spec.people ?? []).length > 0) return [];
  for (const p of spec.problem ?? []) {
    const group = GROUP.exec(p.text);
    if (!group) continue;
    const said = `“${group[0].toLowerCase()}”`;
    const which = `Which one person among ${said} is this for?`;
    return [
      { rule: 'who', text: which, aboutCardId: p.cardId, answeredBy: /\b(who exactly|which one person|who is (this|it) for)\b/i },
      {
        rule: 'who', text: `What is one of the ${said} doing when it goes wrong?`, aboutCardId: p.cardId,
        answeredBy: /\b(doing when|when it goes wrong)\b/i, after: which,
      },
    ];
  }
  return [];
}

function candidates(spec: Spec): Candidate[] {
  const project: ProjectType = spec.project ?? 'app';
  if (project !== 'app') return candidatesOffApp(spec, project);
  const out: Candidate[] = [];
  const features = spec.features ?? [];
  const screens = spec.screens ?? [];
  const rulesAndData = texts([...(spec.rules ?? []), ...(spec.data ?? [])]);

  // 0 · nothing to build yet
  if (features.length === 0) out.push(NO_FEATURES);

  // 1 · what the app remembers, then where it is kept
  if ((spec.data ?? []).length === 0) {
    const what = 'What does the app need to remember between visits?';
    out.push({
      rule: 'data',
      text: what,
      answeredBy: /\b(remember\w*|between visits|stored|storage|saved|persist\w*)\b/i,
    });
    out.push({
      rule: 'data',
      text: 'Where does the app keep what it remembers — on this device only, or in an account?',
      answeredBy: /\b(this device|on the device|on (?:their|the|your) (?:phone|device|computer)|in the browser|local\w*|accounts?|server|cloud|database|backend)\b/i,
      after: what,
    });
  }

  // 2 · platform, then stack
  if (!PLATFORM.test(texts([...(spec.rules ?? []), ...(spec.approach ?? [])]))) {
    const where = 'Is this a web app, a phone app, or both?';
    out.push({ rule: 'platform', text: where, answeredBy: PLATFORM });
    out.push({ rule: 'platform', text: 'Must I use a particular stack, or may I choose?', answeredBy: STACK, after: where });
  }

  // 3 · things features imply that no rule or data card settles
  for (const topic of TOPICS) {
    if (topic.addressed.test(rulesAndData) || topic.trigger.test(rulesAndData)) continue;
    const f = features.find((x) => topic.trigger.test(`${x.title.text}\n${texts(x.doneWhen)}`));
    if (!f) continue;
    const q = quote(f.title.text);
    const first = topic.ask(q);
    out.push({ rule: `topic.${topic.key}`, text: first, aboutCardId: f.id, answeredBy: topic.addressed });
    // the second half, unless the feature's own "done when" already says it
    if (topic.then && !topic.then.settled.test(texts(f.doneWhen))) {
      out.push({
        rule: `topic.${topic.key}`, text: topic.then.ask(q), aboutCardId: f.id,
        subject: keyWords(f.title.text), answeredBy: topic.then.settled, after: first,
      });
    }
  }

  // 4 · "done when" that cannot be checked
  out.push(...doneCandidates(features));

  // 5 · features nobody can reach
  for (const f of features) {
    const shown = f.screenIds.length > 0 || screens.some((s) => s.shows.includes(f.id));
    if (shown) continue;
    out.push({
      rule: 'no-screen',
      text: `Where does someone do ${quote(f.title.text)}? No screen shows it.`,
      aboutCardId: f.id,
      subject: keyWords(f.title.text),
    });
  }

  // 6 · which screen opens first
  const starts = screens.filter((s) => s.isStart);
  if (screens.length > 0 && starts.length !== 1) {
    out.push({
      rule: 'start',
      text: starts.length === 0
        ? 'Which screen opens first?'
        : `Which screen opens first? ${starts.length} are marked as the start.`,
      aboutCardId: starts.length === 0 ? undefined : starts[0].id,
      answeredBy: /\b(opens? first|first screen|start(ing)? screen|home screen|which screen)\b/i,
    });
  }

  // 7 · empty / first-run states
  const everything = [
    rulesAndData,
    texts(features.flatMap((f) => [f.title, ...f.doneWhen])),
    screens.flatMap((s) => s.wire.els.map((e) => e.label)).join('\n'),
  ].join('\n');
  const emptyMentioned = EMPTY_STATE.test(everything);
  for (const s of screens) {
    const els = s.wire?.els ?? [];
    const input = els.find((e) => e.type === 'input');
    const list = els.find((e) => e.type === 'list');
    const hasButton = els.some((e) => e.type === 'button');
    const subject = keyWords(s.name.text);
    if (input && !hasButton) {
      const send = `${quote(s.name.text)} has a field${input.label ? ` (${quote(input.label, 40)})` : ''} but no button. How does someone send what they typed?`;
      out.push({ rule: 'empty', text: send, aboutCardId: s.id, subject, answeredBy: SENT });
      if (!emptyMentioned) {
        out.push({
          rule: 'empty',
          text: `What does ${quote(s.name.text)} show before anything has been entered?`,
          aboutCardId: s.id, subject, answeredBy: EMPTY_STATE, after: send,
        });
      }
    } else if (list && !emptyMentioned) {
      out.push({
        rule: 'empty',
        text: `What does the list${list.label ? ` ${quote(list.label, 40)}` : ''} on ${quote(s.name.text)} show when there is nothing in it yet?`,
        aboutCardId: s.id,
        subject,
        answeredBy: EMPTY_STATE,
      });
    }
  }

  // 8 · a group, but no person
  out.push(...whoCandidates(spec));

  return out;
}

// ───────────────────────── projects other than an app ─────────────────────────
const LANGUAGE = /\b(python|node(?:\.?js)?|typescript|javascript|deno|golang|go (?:language|module|binary|program)|rust|ruby|bash|shell script|powershell|java|kotlin|dotnet|csharp|php|perl|elixir|pip|pipx|npm|npx|pnpm|homebrew|cargo|single binary|executable)\b/i;
const IMPORTED = /\b(import\w*|require\w*|package|module|pip install|npm install|crate|gem|dependency|sdk|endpoint|http|rest|url)\b/i;
const INPUT = /\b(arguments?|args?|flags?|options?|stdin|standard input|piped?|files?|paths?|folders?|director(?:y|ies)|env(?:ironment)?|config\w*|prompts?)\b/i;
const KEPT = /\b(stateless|state|between calls|cach\w+|sessions?|connections?|persist\w*|in memory|keeps?|stores?|saved?)\b/i;
const TRIGGER = /\b(schedul\w+|cron|nightly|daily|hourly|weekly|every (?:day|night|hour|week|morning|monday)|on demand|manual\w*|by hand|trigger\w*|when (?:a|the) (?:new )?file|on upload|button|someone runs)\b/i;
const HALFWAY = /\b(retr(?:y|ies)|re-?runs?|resum\w+|roll(?:s|ed)? ?back|idempotent|half-?way|partial\w*|start(?:s)? (?:again|over)|pick(?:s)? up where|skips?)\b/i;
const FORMAT = /\b(csv|tsv|json|xml|ya?ml|xlsx?|excel|spreadsheets?|google sheets?|parquet|sql|sqlite|postgres|database|tables?|api|bucket|s3|folder|directory|text files?|pdfs?|logs?)\b/i;
const TOUCH = /\b(only (?:change|touch|edit)|do(?:es)? not (?:change|touch|edit)|don'?t (?:change|touch|edit)|leave\b.*\balone|must not (?:change|touch|edit)|off[- ]limits|may (?:change|touch|edit)|can (?:change|touch|edit))\b/i;
const TESTS = /\b(tests?|test suite|npm test|pytest|vitest|jest|make test|cargo test|go test|ci)\b/i;
/** How a command-line tool gets onto someone's machine and is started. */
const INSTALL = /\b(pip|pipx|npm|npx|pnpm|yarn|homebrew|brew|cargo|go install|single binary|executable|binary|install\w*|download\w*|clone\w*|runs? (?:with|from|as))\b/i;
/** Whether a command-line tool keeps anything from one run to the next. */
const KEPT_BETWEEN_RUNS = new RegExp(`${KEPT.source}|\\b(?:between runs|remembers?|history|kept|stored)\\b`, 'i');
/** Where a job's inputs come from, and — separately — what format they are in. */
const SOURCE = /\b(files?|folders?|director(?:y|ies)|database|sql|sqlite|postgres|tables?|api|bucket|s3|google sheets?|spreadsheets?|uploads?|uploaded|email|drive|urls?|http\w*|server|forms?|exports?|downloads?)\b/i;
const FILE_FORMAT = /\b(csv|tsv|json|xml|ya?ml|xlsx?|excel|spreadsheets?|google sheets?|parquet|sql|text files?|plain text|pdfs?|logs?)\b/i;
/** Which files are off-limits — said outright, or by naming the only ones that may change. */
const LEFT_ALONE = /\b(leave\b.*\balone|left alone|do(?:es)? not (?:change|touch|edit)|don'?t (?:change|touch|edit)|must not (?:change|touch|edit)|off[- ]limits|only|nothing else|everything else|no other|the rest)\b/i;
/** Vague words whose honest answer is a length of time. */
const SPEED = /^(?:fast|faster|quick|quickly)$/;

/** The done-when rule is the same on every project: a feature needs something an agent can check. */
/**
 * `observable: false` — on a coding problem a "done when" is an invariant of a step ("the map holds only
 * earlier positions"), not something a person sees or a number reached, so that last test is not applied.
 */
function doneCandidates(features: SpecFeature[], o: { observable?: boolean } = {}): Candidate[] {
  const out: Candidate[] = [];
  for (const f of features) {
    const subject = keyWords(f.title.text);
    const q = quote(f.title.text);
    if (f.doneWhen.length === 0) {
      out.push({
        rule: 'done',
        text: `What would I check to know ${q} is done?`,
        aboutCardId: f.id, subject, answeredBy: /\b(done|finished|check)\b/i,
      });
      continue;
    }
    for (const d of f.doneWhen) {
      const vague = VAGUE.exec(d.text);
      if (vague && !/\d/.test(d.text)) {
        const w = vague[0].toLowerCase();
        const ask = w === 'soon' ? 'How soon is “soon”?' : SPEED.test(w) ? `How fast is “${w}”?` : `What would I check for “${w}”?`;
        out.push({
          rule: 'done',
          text: `${q} is done when ${quote(d.text)}. ${ask}`,
          aboutCardId: f.id, subject,
          answeredBy: new RegExp(`\\b${w.replace(/[^a-z]/g, '.')}\\b`, 'i'),
        });
        break;
      }
      if (o.observable !== false && !vague && !NUMBER.test(d.text) && !OBSERVABLE.test(d.text)) {
        out.push({
          rule: 'done',
          text: `${q} is done when ${quote(d.text)}. What would I check — something someone sees, or a number it reaches?`,
          aboutCardId: f.id, subject,
        });
        break;
      }
    }
  }
  return out;
}

/**
 * A command-line tool, a library, a job or a change to existing code. Same order as an app's
 * questions — what cannot be built at all first, then the ground it stands on, then each feature,
 * then each use — but every question is about that kind of project. It asks only what no line of
 * the spec already answers. (A coding problem has questions of its own: `candidatesProblem`.)
 */
function candidatesOffApp(spec: Spec, project: Exclude<ProjectType, 'app'>): Candidate[] {
  if (project === 'problem') return candidatesProblem(spec);
  const out: Candidate[] = [];
  const sketch = projectDef(project).sketch;
  const { one, many } = sketch;
  const features = spec.features ?? [];
  const uses: SpecUse[] = spec.uses ?? [];
  const ground = texts([...(spec.rules ?? []), ...(spec.data ?? []), ...(spec.approach ?? [])]);
  const useText = texts(uses.flatMap((u) => [u.name, ...u.examples, ...u.guards]));
  const guards = uses.flatMap((u) => u.guards);

  // 0 · nothing to build yet
  if (features.length === 0) out.push(NO_FEATURES);

  // 1 · the ground it stands on — one thing at a time; what was a second half waits for the first
  if (project === 'cli') {
    if (!LANGUAGE.test(ground)) {
      const language = 'Which language should this be written in?';
      out.push({ rule: 'platform', text: language, answeredBy: LANGUAGE });
      if (!INSTALL.test(ground)) {
        out.push({ rule: 'platform', text: 'How does someone install and run it?', answeredBy: INSTALL, after: language });
      }
    }
    if (!INPUT.test(`${ground}\n${useText}`)) {
      const input = 'Where does its input come from — arguments, a file, or standard input?';
      out.push({ rule: 'data', text: input, answeredBy: INPUT });
      if ((spec.data ?? []).length === 0 && !KEPT.test(ground)) {
        out.push({ rule: 'data', text: 'Does it keep anything between runs?', answeredBy: KEPT_BETWEEN_RUNS, after: input });
      }
    }
  } else if (project === 'library') {
    if (!LANGUAGE.test(ground) && !IMPORTED.test(ground)) {
      const language = 'Which language is this library for?';
      out.push({ rule: 'platform', text: language, answeredBy: new RegExp(`${LANGUAGE.source}|${IMPORTED.source}`, 'i') });
      out.push({ rule: 'platform', text: 'How does someone import it?', answeredBy: IMPORTED, after: language });
    }
    if ((spec.data ?? []).length === 0 && !KEPT.test(ground)) {
      out.push({
        rule: 'data',
        text: 'Does anything have to be kept between calls, or does each call stand on its own?',
        answeredBy: KEPT,
      });
    }
  } else if (project === 'data') {
    if (!FORMAT.test(`${ground}\n${useText}`)) {
      const source = 'Where do the inputs come from — a file, a database, or another service?';
      out.push({ rule: 'data', text: source, answeredBy: SOURCE });
      out.push({
        rule: 'data', text: 'What format are the inputs in — CSV, JSON, a spreadsheet, or something else?',
        answeredBy: FILE_FORMAT, after: source,
      });
    }
    if (guards.length === 0 && !HALFWAY.test(ground)) {
      out.push({
        rule: 'halfway',
        text: 'When a run fails half-way, does it start again, pick up where it stopped, or undo what it did?',
        answeredBy: HALFWAY,
      });
    }
  } else {
    if (!TOUCH.test(ground)) {
      const may = 'Which files may I change?';
      out.push({ rule: 'platform', text: may, answeredBy: TOUCH });
      out.push({ rule: 'platform', text: 'Which files must I leave alone?', answeredBy: LEFT_ALONE, after: may });
    }
    if (!TESTS.test(`${ground}\n${useText}`)) {
      out.push({ rule: 'tests', text: 'How do I run the existing tests?', answeredBy: TESTS });
    }
    if (guards.length === 0) {
      out.push({
        rule: 'guard',
        text: 'What must keep working after this change?',
        answeredBy: /\b(keep working|still works?|must not break|not break|unchanged|as before)\b/i,
      });
    }
  }

  // 2 · "done when" that cannot be checked
  out.push(...doneCandidates(features));

  // 3 · features nothing covers
  for (const f of features) {
    const covered = (f.useIds ?? []).length > 0 || uses.some((u) => u.shows.includes(f.id));
    if (covered) continue;
    out.push({
      rule: 'no-use',
      text: project === 'cli' ? `Which ${one} does someone run for ${quote(f.title.text)}? No ${one} covers it.`
        : project === 'library' ? `Which ${one} gives a caller ${quote(f.title.text)}? No ${one} covers it.`
        : project === 'data' ? `Which ${one} does ${quote(f.title.text)} happen in? No ${one} covers it.`
        : `Where in the existing code does ${quote(f.title.text)} go? No ${one} is named for it.`,
      aboutCardId: f.id,
      subject: keyWords(f.title.text),
    });
  }

  // 4 · where it starts
  if (sketch.hasStart) {
    const starts = uses.filter((u) => u.isStart);
    if (project === 'data') {
      if (starts.length !== 1 && !TRIGGER.test(ground)) {
        out.push({
          rule: 'start',
          text: starts.length === 0
            ? 'What starts a run — a person, a schedule, or something arriving? No step is marked as where a run starts.'
            : `Where does a run start? ${starts.length} steps are marked as where it starts.`,
          aboutCardId: starts.length === 0 ? undefined : starts[0].id,
          answeredBy: TRIGGER,
        });
      }
    } else if (uses.length > 0 && starts.length !== 1) {
      out.push({
        rule: 'start',
        text: starts.length === 0
          ? `Which ${one} does someone run first?`
          : `Which ${one} does someone run first? ${starts.length} ${many} are marked as the first.`,
        aboutCardId: starts.length === 0 ? undefined : starts[0].id,
        answeredBy: /\b(runs? first|first (?:command|one|thing)|start(?:s|ing)? with)\b/i,
      });
    }
  }

  // 5 · what each use does when it goes wrong (unless a rule already says it for all of them)
  const failure = project === 'cli'
    ? /\b(exit(?:s|ed)? (?:code|with|status)|exit code|non-?zero|stderr)\b/i
    : /\b(rais\w+|throws?|thrown|returns? (?:null|none|an error|undefined|false)|exceptions?|error codes?)\b/i;
  if ((project === 'cli' || project === 'library') && !failure.test(ground)) {
    for (const u of uses) {
      if (u.guards.length > 0) continue;
      const q = quote(u.name.text);
      const about = { rule: 'fail', aboutCardId: u.id, subject: keyWords(u.name.text) };
      if (project === 'library') {
        out.push({ ...about, text: `What does ${q} return or raise when it fails?`, answeredBy: failure });
        continue;
      }
      // a command: what it prints when it works (unless an example already shows it), then its exit code
      // when it fails, then what it prints then — three questions, one at a time
      let before: string | undefined;
      const ask = (text: string, answeredBy: RegExp): void => {
        out.push(before ? { ...about, text, answeredBy, after: before } : { ...about, text, answeredBy });
        before = text;
      };
      if (u.examples.length === 0) ask(`What does ${q} print when it works?`, /\b(when it works|on success|prints?|outputs?|shows?)\b/i);
      ask(`What exit code does ${q} give when it fails?`, failure);
      ask(`What does ${q} print when it fails?`, /\b(error messages?|messages?|stderr|says)\b/i);
    }
  }

  // 6 · a group, but no person
  out.push(...whoCandidates(spec));

  return out;
}

// ───────────────────────── a coding problem ─────────────────────────
/** A language named plainly enough to write in. A bare "node" is a word about trees and lists here, so it does not count. */
const PROBLEM_LANGUAGE = /\b(?:python|typescript|javascript|node\.?js|deno|golang|rust|ruby|java|kotlin|c\+\+|c#|csharp|dotnet|php|perl|elixir|scala|haskell|ocaml)(?![a-z])|\b(?:in|use|uses|using|with) (?:c|go|r|swift)\b(?![+#])/i;
/** The function is named: `def two_sum(`, `twoSum(nums, target)`, "the function is called …". O(n) and log(n) are not names. */
const SIGNATURE = /\b(?:def|function|func|fn|fun)\s+[A-Za-z_]\w*\s*\(|\b(?!(?:log|ln|lg|sqrt|min|max|abs|len|floor|ceil)\()[A-Za-z_]\w+\(|\bsignature\b|\b(?:function|method)(?: is| should be| must be)? (?:named|called)\b/i;
/** A line that says the awkward input cannot happen: "exactly one pair is a right answer", "the list is never empty". */
const CANNOT_HAPPEN = /\bexactly one\b[^.\n]*\b(?:answers?|solutions?|pairs?|match(?:es)?|results?|right|valid)\b|\b(?:always|guaranteed|guarantees?|promised?)\b[^.\n]*\b(?:an answer|a solution|one (?:right )?(?:answer|solution|pair|match)|exists?|valid|within (?:the )?(?:limits?|range|bounds)|in range|at least one)\b|\bassum\w+\b[^.\n]*\b(?:valid|within|in range|non-?empty|not empty|exists?)\b|\bthere (?:is|will be) always\b|\bcan(?:not|'t|’t) happen\b|\b(?:is|are|will be) never (?:empty|missing|invalid|negative)\b/i;
const NOTHING = '(?:no|none|nothing|empty|missing|not found|not (?:there|present|possible)|impossible|outside|invalid|out of range|too (?:big|large|long|small|many|few))';
const COMES_BACK = '(?:returns?|gives?|comes? back|answers?|prints?|rais\\w+|throws?|errors?|rejects?|refus\\w+)';
/** A line that says what comes back when there is nothing to find, or when the input is out of bounds. */
const WHEN_NONE = new RegExp(
  `\\b${COMES_BACK}\\b[^.\\n]*\\b(?:when|if|where|for|on)\\b[^.\\n]*\\b${NOTHING}\\b`
  + `|\\b(?:when|if|where|for|on)\\b[^.\\n]*\\b${NOTHING}\\b[^.\\n]*\\b${COMES_BACK}\\b`
  + '|\\b(?:rais\\w+|throws?|thrown|exceptions?)\\b', 'i');
/** A "not handling" line that puts the awkward input out of scope. */
const NOT_HANDLED = /\b(?:no (?:answer|solution|pair|match|result)|empty|invalid|outside|out of range|out of bounds|beyond|too (?:big|large|long|small|many|few)|negative|malformed|bad input|limits?)\b/i;
/** A case that tries the awkward input; with what it should give written under it, the question is answered. */
const NONE_CASE = /\b(?:no (?:answer|solution|pair|match|result|such|two|one|valid)|none|nothing|empty|missing|impossible|not found|not (?:there|present|possible)|invalid|outside|out of range|too (?:big|large|long|small|many|few))\b/i;
/** Whether the input may be changed is settled by a line about changing it, leaving it alone, or working on a copy. */
const IN_PLACE = /\bin[- ]place\b|\bmutat\w+|\b(?:modif\w+|chang\w+|alter\w*|overwrit\w+|sort\w*|reorder\w*|touch\w*)\b[^.\n]*\b(?:input|original|caller|argument|given (?:array|list|string))\b|\b(?:not|never) (?:be )?(?:changed|modified|touched|sorted|altered|reordered)\b|\b(?:unchanged|untouched|intact|read[- ]only|immutable)\b|\b(?:left|leaves?|stays?|kept) as (?:it|they) (?:was|were|is|are)\b|\b(?:a|its own|a sorted) copy\b|\bcopies\b/i;
/** A bound on time or memory: O(…), "one pass", "linear", "n log n", "under a second", "memory" … ("the second number" is not one). */
const BOUND = /\bO\s*\(|\b(?:one|a single|single|two) pass(?:es)?\b|\b(?:linear|quadratic|cubic|logarithmic|polynomial|exponential)\b|\bconstant (?:time|space|memory)\b|\bn\s*log\s*n\b|\blog\s*n\b|\bn\s*(?:\^|\*\*)\s*\d\b|\bn squared\b|\b(?:milli)?seconds\b|\b(?:\d[\d.,]*|one|under an?|within an?|per|half a)\s+(?:milli)?second\b|\b\d+\s*ms\b|\btime limit\b|\bmemory\b|\b(?:extra|constant|linear|no) space\b|\bbrute force\b/i;
const EXPECTED = /\b(?:c[oa]mes? back|gives?|returns?|expected|outputs?|answer)\b/i;
/** The two halves of a bound, for an answer that gives only one of them: how fast, and in how much memory. */
const TIME_BOUND = /\bO\s*\(|\b(?:one|a single|single|two) pass(?:es)?\b|\b(?:linear|quadratic|cubic|logarithmic|polynomial|exponential)\b|\bconstant time\b|\bn\s*log\s*n\b|\blog\s*n\b|\bn\s*(?:\^|\*\*)\s*\d\b|\bn squared\b|\b(?:milli)?seconds\b|\b(?:\d[\d.,]*|one|under an?|within an?|per|half a)\s+(?:milli)?second\b|\b\d+\s*ms\b|\btime limit\b|\bbrute force\b/i;
const MEMORY_BOUND = /\bmemory\b|\bspace\b|\bbytes?\b|\b\d+\s*[kmg]b\b/i;
/** A line or an answer about input that is out of bounds: what happens to it, or that it cannot happen. */
const OUT_OF_BOUNDS = /\b(?:outside|out of range|out of bounds|beyond|invalid|malformed|bad input|(?:within|inside|over|above|under|past) (?:the |its |those )?(?:stated )?limits?|always valid|too (?:big|large|long|small|many|few))\b/i;

/**
 * A coding problem: one function that answers a stated problem. What a coding agent would have to
 * guess before writing it — the language and the signature, what comes back when there is no answer,
 * whether the input may be changed, how fast it must be — then each step no case tries and each case
 * that does not say what should come back. Nothing about who it is for, and nothing about screens.
 * As everywhere else, it asks only what no line of the spec already answers.
 */
function candidatesProblem(spec: Spec): Candidate[] {
  const out: Candidate[] = [];
  const features = spec.features ?? [];
  const uses: SpecUse[] = spec.uses ?? [];
  const rules = spec.rules ?? [];
  const data = spec.data ?? [];
  const approach = spec.approach ?? [];
  const costs = spec.tradeoffs ?? [];
  const steps = features.flatMap((f) => [f.title, ...f.doneWhen]);
  // where a guarantee is stated: the problem, what was noticed about it, and the rules
  const promised = texts([...(spec.problem ?? []), ...(spec.observations ?? []), ...rules]);
  // every line that could say what to write it in or what to call it — not who needs it (a line about
  // "students in a Java course" does not say the answer is to be in Java)
  const everything = texts([
    ...(spec.problem ?? []), ...(spec.observations ?? []), ...(spec.today ?? []), ...(spec.signals ?? []),
    ...approach, ...costs, ...steps, ...(spec.outOfScope ?? []),
    ...uses.flatMap((u) => [u.name, ...u.examples, ...u.guards]), ...data, ...rules,
  ]);

  // 0 · nothing to build yet
  if (features.length === 0) {
    out.push({ rule: 'features', text: 'What is the first step of the solution?', answeredBy: /\bsteps?\b/i });
  }

  // 1 · the language, then the function's signature — each only when no line says it
  const whichLanguage = 'Which language should this be written in?';
  const language = PROBLEM_LANGUAGE.test(everything);
  if (!language) out.push({ rule: 'platform', text: whichLanguage, answeredBy: PROBLEM_LANGUAGE });
  if (!SIGNATURE.test(everything)) {
    const sig: Candidate = {
      rule: 'platform',
      text: 'What is the function’s exact signature — name, parameters, return type?',
      answeredBy: SIGNATURE,
    };
    out.push(language ? sig : { ...sig, after: whichLanguage });
  }

  // 2 · no answer, then an input outside the limits — unless a line says it cannot happen, says what comes
  //     back, leaves it out on purpose, or a case tries it and says what it should give
  const noneTried = uses.some((u) => u.examples.length > 0 && NONE_CASE.test(u.name.text));
  if (!CANNOT_HAPPEN.test(promised) && !WHEN_NONE.test(`${promised}\n${texts([...approach, ...steps])}`)
    && !NOT_HANDLED.test(texts(spec.outOfScope ?? [])) && !noneTried) {
    const none = 'What should it return when no answer exists?';
    out.push({ rule: 'fail', text: none, answeredBy: new RegExp(`${CANNOT_HAPPEN.source}|${WHEN_NONE.source}`, 'i') });
    out.push({
      rule: 'fail', text: 'What should it do with input outside the stated limits?',
      answeredBy: OUT_OF_BOUNDS, after: none,
    });
  }

  // 3 · may the input be changed
  if (!IN_PLACE.test(texts([...rules, ...data, ...approach, ...costs, ...steps, ...(spec.outOfScope ?? [])]))) {
    out.push({
      rule: 'in-place',
      text: 'May it change the input in place, or must the input be left as it was?',
      answeredBy: IN_PLACE,
    });
  }

  // 4 · how fast, then in how much memory
  if (!BOUND.test(texts([...rules, ...approach, ...costs, ...(spec.signals ?? []), ...data]))) {
    const fast = 'How fast does it have to be?';
    out.push({ rule: 'bound', text: fast, answeredBy: TIME_BOUND });
    out.push({ rule: 'bound', text: 'How much memory may it use?', answeredBy: MEMORY_BOUND, after: fast });
  }

  // 5 · a step with no "done when", or one that leans on a vague word
  out.push(...doneCandidates(features, { observable: false }));

  // 6 · steps no case tries
  for (const f of features) {
    const tried = (f.useIds ?? []).length > 0 || uses.some((u) => u.shows.includes(f.id));
    if (tried) continue;
    out.push({
      rule: 'no-use',
      text: `Which case tries ${quote(f.title.text)}? No case covers it.`,
      aboutCardId: f.id,
      subject: keyWords(f.title.text),
    });
  }

  // 7 · cases that do not say what should come back
  for (const u of uses) {
    if (u.examples.length > 0) continue;
    out.push({
      rule: 'example',
      text: `What should come back for ${quote(u.name.text)}?`,
      aboutCardId: u.id,
      mention: normalise(clip(u.name.text)),
      answeredBy: EXPECTED,
    });
  }

  return out;
}

/**
 * Has the student already answered this (or something close enough) on the sheet?
 * `asking` holds every question the agent has for this spec, normalised. The answer to another of its own
 * questions is not this one asked in other words — two of them may be about the same quoted mark — so there
 * only what the student wrote in reply can settle this one, never the wording of the question it was put under.
 */
function alreadyAnswered(c: Candidate, spec: Spec, asking: Set<string>): boolean {
  const mine = keyWords(c.text);
  const own = normalise(c.text);
  for (const cl of spec.clarifications ?? []) {
    const put = normalise(cl.q.text);
    if (put === own) return true;
    const another = asking.has(put);
    const qWords = keyWords(cl.q.text);
    const both = `${cl.q.text}\n${cl.a.text}`;
    const bothWords = keyWords(both);
    if (c.subject && c.subject.length > 0 && !c.subject.every((w) => bothWords.includes(w))) continue;
    if (c.mention && !` ${normalise(both)} `.includes(` ${c.mention} `)) continue;
    if (!another) {
      const shared = mine.filter((w) => qWords.includes(w)).length;
      const smaller = Math.min(mine.length, qWords.length);
      if (smaller > 0 && shared >= Math.min(3, mine.length) && shared / smaller >= 0.7) return true;
    }
    if (c.answeredBy && c.answeredBy.test(another ? cl.a.text : both)) return true;
  }
  return false;
}

/**
 * Up to five questions a careful coding agent would have to ask before building this spec,
 * most blocking first, each pinned (where it can be) to the card it concerns. Each is one question;
 * one that follows another is not asked until the first has its answer.
 */
export function dryRunQuestions(spec: Spec): DryRunQuestion[] {
  const all = candidates(spec);
  const asking = new Set(all.map((c) => normalise(c.text)));
  const seen = new Set<string>();
  const unanswered: Candidate[] = [];
  for (const c of all) {
    const key = normalise(c.text);
    if (seen.has(key)) continue;
    seen.add(key);
    if (alreadyAnswered(c, spec, asking)) continue;
    unanswered.push(c);
  }
  // one at a time: a question that follows another waits while that one is still unanswered
  const waiting = new Set(unanswered.map((c) => normalise(c.text)));
  const pool = unanswered.filter((c) => !c.after || !waiting.has(normalise(c.after)));

  // Most blocking first; a rule gets two slots before any rule gets a third.
  const perRule = new Map<string, number>();
  const first: Candidate[] = [];
  const rest: Candidate[] = [];
  for (const c of pool) {
    const family = c.rule.startsWith('topic.') ? 'topic' : c.rule;
    const n = perRule.get(family) ?? 0;
    perRule.set(family, n + 1);
    (n < PER_RULE_FIRST_PASS ? first : rest).push(c);
  }
  return [...first, ...rest].slice(0, MAX_QUESTIONS).map((c) => {
    const q: DryRunQuestion = { text: c.text };
    if (c.aboutCardId) q.aboutCardId = c.aboutCardId;
    return q;
  });
}
