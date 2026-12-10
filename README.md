# Vane

Your students already design software with AI. Vane shows you the decisions.

A student grows a software idea, page by page, into a spec a coding agent can build. The AI helps, but
everything it adds arrives in **pencil**; nothing counts until the student **inks** it, and inked AI marks keep a
margin tick for good — a tick that says what the AI agent did: sketched from their features, asked a question, or
gave one starting idea they asked for. What a student types or says into a line is their own, in ink, with no tick. Alternatives are **ways**: grown side by side on the page,
cut with a reason and kept on the tree. Six stages, each with pass/fail checks that double as the rubric. A stuck
student gets the first words of a sentence, an example or a pencilled start from the page instead of another tab,
and the record shows which help they took. The instructor grades from the
**process view** and can mark how the student explained their own sheet in person.

This is the local v1: everything runs on your machine, including a mock LMS that launches Vane over LTI 1.3.

## Run it

```bash
npm install
```

```bash
npm start
```

Then open <http://localhost:4747/lms> — "Schoolhouse", the local LMS — and pick a person:

- **Prof. Imani Okafor** → the roster (the whole class in one table, each with a miniature tree), then any
  student's process view.
- **A student** → their sheet. Farah hasn't started, so she gets a blank one.
  Ana is the careful one, Ben leaned on the agent (his record shows it), Chidi is mid-way with a regraft,
  Dara did everything by hand, Eli has barely begun.

### Try it first: the practice sheet

The quickest way to see everything work is the last assignment in the course, **Practice sheet — Whose turn is it
to water the plants?** It is a small app with the problem already chosen (four flatmates, eleven houseplants, nobody
knows whose turn it is), and its brief is a walk of six things to try, one per page: say a line with the mic, ask
the agent to poke holes, open "Stuck?" and take a start, grow a second way and cut one, name a screen and have the
rest sketched, run the dry run and answer the coding agent. It takes about fifteen minutes.

Pick any student but Ana and open it from Schoolhouse: the sheet is blank apart from the two marks that came with
the assignment. Ana's sheet on it is finished and handed in — eight marks said aloud and each of the agent's moves
on its record — so signing in as Prof. Okafor shows what a walked sheet looks like to the instructor.

The first start seeds a demo course with five student histories of very different quality, and a second
assignment — a fixed brief for a command-line tool — with two histories on it: Ana's, and Ben's, who got stuck,
went up the ladder of help, inked two starting ideas with his reasons, handed in with a note about help outside
Vane, and has been asked two defence questions.
A third assignment is a single coding problem — two numbers in a list that add up to a target, the kind of
question set in an algorithms course or a coding interview. The problem, who needs the answer and the limits come
printed on the sheet; the student works a small case by hand, grows two or three ways to solve it and says what
each costs, lists the steps of the one they keep, and writes the cases to try it on — what each should give back
and the mistake each would catch. Dara's sheet on it is handed in and almost all her own; Chidi took the method
from a starting idea, gave thin reasons and has been asked to defend it; Eli is mid-way.
A fourth assignment is the same problem by name — Two Sum, LeetCode problem 1, with LeetCode's own limits — and
is there to show ideas being grown on the page. Five sheets: Ana's three ways through the lenses (Simplest ·
Faster · Less memory), two cut with reasons; Ben's, where a way he cut comes back ("my reason for cutting this was
wrong") and the way he had kept is cut instead; Chidi's two versions of one idea; Eli's, where the simplest way is
kept on purpose; Dara's, mid-way, with three ways still standing. Farah has no sheet on it: sign in as her and do
the assignment yourself, then sign in as Prof. Okafor to see it beside the others.
A fifth is the practice sheet above.
If your database was seeded before any of that existed, stop the server and run `npx tsx server/seed.ts`:
it adds what is missing and leaves every existing assignment and sheet alone.
`npm run reset` wipes and re-seeds (stop the server first, then start it again). `npm run dev` runs Vite (5173) + the API (4747) with reload. `npm test` runs the unit tests.

### The agent (AI)

With `ANTHROPIC_API_KEY` set, the agent — the AI that drafts in pencil when a student asks — uses Claude. Without
it — or with `VANE_AI=offline` — a deterministic built-in agent does the same jobs (poke holes, sketch screens, give
a starting idea), so nothing is blocked. `VANE_MODEL` overrides the model; `VANE_START_MODEL` overrides the
smaller, faster model that writes starting ideas.

Put the key in your shell, or in a file called `.env` beside `package.json` (it is git-ignored):

```
ANTHROPIC_API_KEY=sk-ant-…
```

The environment wins over the file — except that a key Anthropic refuses gives way to a different one in `.env`.
When the server starts it asks Anthropic whether the key and the models are good and prints one line saying which
agent will answer, and why:

```
The agent: Claude (claude-opus-5-5; starting ideas on claude-haiku-5-5).
The agent: the built-in offline agent — Anthropic refused ANTHROPIC_API_KEY (401: the key is wrong, expired or revoked). Put a working key in .env and start again.
```

On the sheet, the title of the Agent panel says the same in its tooltip when the built-in agent is answering.

### Speaking

Every line has a mic at its end. Press it, speak, and the words land in the line as text; Enter inks them — the
student's own mark, exactly as if typed, with no tick. It is not an AI move and works with the agent turned off.
The words come from the browser's own speech recognition, so it needs Chrome, Edge or Safari and the microphone
allowed for the page (the browser asks the first time). The mic keeps listening between phrases and lets go by
itself after a minute in which nothing was heard. If the browser cannot listen — the microphone is blocked, there
is none, or it has no speech service, as in some browser panes built into other apps — the page says so in one
line. Firefox has no speech recognition, and there no mic is shown.

### Ways: grow, compare, cut

Answering a list of questions until a spec falls out is something coding tools already do. What Vane adds is
on every page, beside the heading: **Another way**. One click on a lens — Simpler, Bolder, Opposite, Nothing new —
or a name of your own grows an alternative, and the page lays the alternatives out side by side. Work on any of
them; cut one with the shears and a word on why; a cut way stays on the page, struck through, and can be
regrafted. On the Approaches page the second column is there before anyone asks: write one approach and the
place for the next sits beside it, lenses and all. The Approaches check wants at least two ways considered and
one left standing, with reasons — and the instructor's replay shows the same columns, cut ones with their reasons.

### When a student is stuck

At the end of every empty line there is a small "Stuck?". It opens three things, in any order:

- **Openers** — up to three ways to begin the sentence ("Every time …, ", "It is worst for "). Tap one and it is in
  the line; the student finishes it. No idea is given.
- **Example** — one worked example of that kind of mark, about a different project.
- **Start** — one pencilled idea for their own project. It is inked only with a sentence saying why,
  and that reason stays beside the tick.

The first two are the worksheet, not the AI: they work with the agent turned off. The third follows the AI limits
(off on the first two pages by default) and is never offered for what the student must notice themselves.
Each ask is recorded; the record and the roster say how often each was used. The agent starts a line —
it never writes the cost, the "done when", the example or an answer.

The same rule holds for every question Vane asks — the skeptic's and the dry-run coding agent's: one question,
about one named thing, answerable in a sentence.

### The defence

The process view writes three to five questions from the student's own record — starting ideas first. Ask them
in person and mark each one: explained it, explained it with help, could not explain it. The marks join the
tamper-evident record and the student sees them. In "Set up the assignment" you can give the defence points
(none by default) and switch the rubric to a preset that weights follow-through — costs, "done when", examples —
over counting marks.

### Fixed briefs and projects that are not apps

Open an assignment as the instructor and choose "Set up the assignment".

- **What comes with the assignment.** Give the problem, the people, a required approach, required features or
  rules. They are printed on every sheet started from then on: locked, on every branch, part of the spec, and
  never counted as the student's decisions. A check your marks settle on their own is set aside and carries no
  points; what stays the student's is what each given thing costs, when it is done, the Sketch page and the
  agent's questions.
- **What are they making?** An app with screens, a command-line tool, a library or API, a data or automation
  job, a change to existing code, or a coding problem. Everything but an app replaces screens on the Sketch page
  with commands, calls, steps or places in the code — each with examples and what happens when it goes wrong —
  and the dry-run agent asks the questions that kind of project raises.
- **A coding problem** is one function that answers a stated problem. Give the problem sentence, who needs the
  answer and the limits as marks, and put the full statement in the brief. The pages keep their names and their
  checks but ask in a problem-solver's words: a small case worked by hand, two ways to solve it and what each
  costs, the steps of the one chosen, and the cases to try it on. Vane does not run code: the cases are what
  the student says should come back, and they reach the coding agent as the tests to pass. A starting idea on the
  Approaches page can hand a student the method — it is recorded, flagged and asked about in the defence, and you
  can turn starts off for that page.

Both apply to sheets started after you save; a sheet already underway keeps what it started with.

### Handing the spec to a real coding agent

On the last stage choose "Hand it to a real agent". Vane gives you an `AGENTS.md` snippet, an `.mcp.json`
block and three URLs. The coding agent reads the spec (ink only), and anything it asks through `vane_ask_question`
lands on the student's sheet.

## Where things are

- `CLAUDE.md` — the living spec: invariants, features, domain model, events, checks, architecture, design language.
- `shared/` — pure logic (reducer, checks, ledger, spec compiler, exporters, the ladder of help). `server/` — API, mock LMS, LTI, AI, hand-off. `web/` — the interface (plain CSS and SVG; tokens in `web/src/styles/tokens.css`, primitives in `ui.css`).
- `scripts/smoke.mjs` — an end-to-end walk through the HTTP API (start a scratch server on another port first; the header of the file says how).

What has been verified, what has not, and the known limits are listed in `CLAUDE.md` §12. The short version:
everything runs and was exercised end to end with the built-in offline agent, and the Claude-backed agent was run
against the live API over HTTP on 9 Dec 2026 — every move, on an app, a command-line tool and a coding problem —
and its answers read against the spec's rules (it has not yet been watched in a browser with a student). The
server's first line says whether Claude is the one answering. Speaking was tried against a stand-in recogniser and
against Chrome with the microphone refused, not yet with a real voice.

## Environment

| Variable | Default | Meaning |
|---|---|---|
| `VANE_PORT` | `4747` | server port |
| `VANE_DB` | `data/vane.db` | SQLite file |
| `ANTHROPIC_API_KEY` | – | enables the Claude-backed agent (checked when the server starts) |
| `VANE_AI` | – | `offline` forces the offline agent |
| `VANE_MODEL` | `claude-opus-5-5` | model for the agent |
| `VANE_START_MODEL` | `claude-haiku-5-5` | model for starting ideas ("Start" under "Stuck?") |
| `VANE_DEV_LOGIN` | on | `0` disables `/api/dev/login` (sign-in without the LMS) |

Any of these can also go in `.env` beside `package.json`; what is set in the environment wins.

## Formerly Grove

Vane was called Grove until 10 Dec 2026. A checkout from before then needs three things to carry on where it left off:

- **The database.** The default file is now `data/vane.db`. Stop the server, then rename `data/grove.db`,
  `data/grove.db-wal` and `data/grove.db-shm` to `vane.*` together — all three, or the latest work is lost — or
  set `VANE_DB=data/grove.db`. Started without either, the server seeds a fresh demo in `data/vane.db`.
- **Variables.** Every `GROVE_*` variable is now `VANE_*`, in the shell and in `.env`. An old name is ignored.
- **Coding agents.** The MCP tools are `vane_read_spec`, `vane_ask_question` and `vane_check_answers`, and the
  channel reads `VANE_URL` and `VANE_TOKEN`: hand the spec off again for a fresh `.mcp.json`.

Everyone signed in is signed out once. Hand-ins made before the rename are stored in Schoolhouse as `grove-head:…`
and its gradebook no longer shows them as anchored; each sheet's own tamper check does not depend on that line.
