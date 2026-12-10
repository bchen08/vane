// End-to-end smoke test over HTTP. Usage:
//   GROVE_PORT=4799 GROVE_DB=/tmp/smoke.db GROVE_AI=offline npx tsx server/index.ts &
//   node scripts/smoke.mjs http://localhost:4799
// Walks a fresh student through all six stages by hand + offline agent, hands off, hands in,
// then grades as the instructor. Then a second walk on the seeded fixed brief (assignment a2, a
// command-line project): given marks, uses instead of screens, set-aside checks, the per-sheet maximum.
// Then a third walk, on the same fixed brief: the ladder of help (openers, a worked example,
// one pencilled start — any of them first, nothing gated), what the record says the agent did, the defence before and after hand-in, its
// points in the grade — and the seeded sheet that shows all of it (Ben's).
// Then a fourth walk, on the seeded coding problem (assignment a3, project type `problem`): the given problem
// and its limits, the page's own words, cases with what each should give and would catch instead of screens,
// the sheet out of 100 with its defence line — and the three seeded sheets (Dara's, Chidi's, Eli's).
// Then a fifth walk, on the seeded practice sheet (assignment a5): the small app that Grove is tried on — lines
// said aloud accepted as the student's own, each of the agent's three moves answering (the skeptic, a start from
// page two, the sketcher drawing screens), and the one finished sheet seeded on it (Ana's).
// Needs a freshly seeded database. Exits non-zero if anything failed.
const base = process.argv[2] ?? 'http://localhost:4747';
let cookie = '';
let failures = 0;

async function call(path, { method = 'GET', body, raw, noCookie } = {}) {
  const res = await fetch(base + path, {
    method,
    redirect: 'manual',
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie && !noCookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.getSetCookie?.() ?? [];
  for (const c of set) if (c.startsWith('grove_sid=')) cookie = c.split(';')[0];
  if (raw) return res;
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { _text: text }; }
  return { status: res.status, json };
}
function ok(name, cond, extra = '') {
  if (cond) console.log(`  ok   ${name}`);
  else { failures++; console.log(`  FAIL ${name} ${extra}`); }
}
const id = (p) => p + Math.random().toString(36).slice(2, 12);

console.log(`Grove smoke test → ${base}`);

// ── sign in as the not-yet-started student
const people = await call('/api/dev/people');
ok('dev people lists users', people.status === 200, JSON.stringify(people.json).slice(0, 200));
await call('/api/dev/login?user=u-farah', { raw: true });
const me = await call('/api/me');
ok('me: student with a tree', me.status === 200 && me.json.user?.role === 'student' && !!me.json.treeId, JSON.stringify(me.json).slice(0, 300));
const T = me.json.treeId;
const ev = (bodies) => call(`/api/trees/${T}/events`, { method: 'POST', body: { bodies } });
const tree = async () => (await call(`/api/trees/${T}`)).json;

let t = await tree();
ok('tree loads with tree.planted', t.events?.[0]?.body?.type === 'tree.planted', JSON.stringify(t).slice(0, 200));
const tip0 = t.events[0].body.trunkId;

// ── stage 1–2 by hand
const c = {};
const write = async (key, card) => { c[key] = id('c_'); const r = await ev([{ type: 'card.written', card: { id: c[key], ...card } }]); if (r.status !== 200) { failures++; console.log('  FAIL write', key, JSON.stringify(r.json)); } return c[key]; };
await ev([{ type: 'tree.titled', title: 'Bus bunching board' }]);
await write('o1', { stage: 1, kind: 'observation', text: 'Two 14 buses arrive together, then nothing for 25 minutes' });
await write('o2', { stage: 1, kind: 'observation', text: 'People at the stop keep refreshing three different apps' });
await write('o3', { stage: 1, kind: 'observation', text: 'The printed timetable is never right after 5pm' });
await write('p1', { stage: 1, kind: 'person', text: 'Mira, who has a 9am lab across town' });
await write('pr', { stage: 2, kind: 'problem', text: 'Riders cannot tell whether to wait or walk because arrival times are wrong in the evening' });
await write('td', { stage: 2, kind: 'today', text: 'They guess, or text a friend already on the bus' });
await write('sg', { stage: 2, kind: 'signal', text: 'Mira decides wait-or-walk in under 10 seconds' });

// ── offline agent: skeptic (needs own ink first → allowed now)
const sk = await call(`/api/trees/${T}/ai`, { method: 'POST', body: { role: 'skeptic', stage: 2, leafId: tip0 } });
ok('skeptic responds (offline ok)', sk.status === 200 && Array.isArray(sk.json.events), JSON.stringify(sk.json).slice(0, 300));
const pencilled = (sk.json.events ?? []).filter((e) => e.body.type === 'card.pencilled');
ok('everything the AI adds is pencil (actor ai)', pencilled.every((e) => e.actor === 'ai'));
if (pencilled[0]) {
  const r = await ev([{ type: 'card.inked', cardId: pencilled[0].body.card.id, holdMs: 700 }]);
  ok('student inks a pencil mark', r.status === 200, JSON.stringify(r.json));
}
// students cannot forge pencil or agent events
const forged = await ev([{ type: 'card.pencilled', role: 'skeptic', card: { id: id('c_'), stage: 1, kind: 'question', text: 'forged?' } }]);
ok('student cannot post card.pencilled', forged.status >= 400);

// speaking is writing: the agent no longer takes talk, and what is said on a line is the student's own mark
const sc = await call(`/api/trees/${T}/ai`, { method: 'POST', body: { role: 'scribe', stage: 3, leafId: tip0, talk: 'One way is a big board at the stop that shows minutes until the next bus. The downside is it needs hardware at every stop.' } });
ok('the agent no longer writes down what is said: say it on the line', sc.status === 400 && /Say it on the line/.test(sc.json.error ?? '') && !(sc.json.events ?? []).length, `status ${sc.status} ${JSON.stringify(sc.json).slice(0, 300)}`);
const SAID = 'The driver waves people on to the second bus when two come together';
const saidEv = await ev([{ type: 'card.written', card: { id: (c.said = id('c_')), stage: 1, kind: 'observation', text: SAID, spoken: true } }]);
ok('what is said on a line is written by the student', saidEv.status === 200 && saidEv.json.events?.length === 1 && saidEv.json.events[0].actor === 'student' && saidEv.json.events[0].body.type === 'card.written' && saidEv.json.events[0].body.card.spoken === true,
  `status ${saidEv.status} ${JSON.stringify(saidEv.json).slice(0, 300)}`);

// ── stage 3: two approaches, prune one
await write('a1', { stage: 3, kind: 'approach', text: 'A web page per stop that says wait or walk' });
// more pencil, left in pencil (the approach has no cost yet, so the skeptic asks for one): none of it may reach an agent
const sk3 = await call(`/api/trees/${T}/ai`, { method: 'POST', body: { role: 'skeptic', stage: 3, leafId: tip0 } });
const leftInPencil = [...pencilled.slice(1), ...(sk3.json.events ?? []).filter((e) => e.body.type === 'card.pencilled')].map((e) => e.body.card.text);
ok('the skeptic leaves a question in pencil', sk3.status === 200 && leftInPencil.length >= 1, `status ${sk3.status} ${JSON.stringify(sk3.json).slice(0, 300)}`);
await write('a1c', { stage: 3, kind: 'tradeoff', parentId: c.a1, text: 'Depends on the transit feed being right' });
const nb = id('b_'), sb = id('b_');
let r = await ev([{ type: 'branch.forked', leafId: tip0, atStage: 3, newBranchId: nb, name: 'Text-message bot', splitBranchId: sb, splitName: 'Stop page' }]);
ok('fork at stage 3', r.status === 200, JSON.stringify(r.json));
await write('a2', { stage: 3, kind: 'approach', text: 'Text the stop number to a bot and it replies wait or walk' });
await write('a2c', { stage: 3, kind: 'tradeoff', parentId: c.a2, text: 'SMS costs money per message' });
r = await ev([{ type: 'branch.pruned', branchId: nb, reason: '' }]);
ok('prune without a reason is refused', r.status >= 400);
r = await ev([{ type: 'branch.pruned', branchId: nb, reason: 'Per-message cost means it dies the day the grant ends, and Mira already has data.' }]);
ok('prune with a reason', r.status === 200, JSON.stringify(r.json));
t = await tree();

// ── stage 4–6
await write('f1', { stage: 4, kind: 'feature', text: 'See minutes until the next two buses at my stop' });
await write('f1d', { stage: 4, kind: 'done', parentId: c.f1, text: 'Opening the stop page shows two arrival times within 2 seconds' });
await write('f2', { stage: 4, kind: 'feature', text: 'A plain wait-or-walk verdict' });
await write('f2d', { stage: 4, kind: 'done', parentId: c.f2, text: 'Says WALK when the walk is shorter than the wait plus the ride' });
await write('f3', { stage: 4, kind: 'feature', text: 'Remember my usual stop' });
await write('f3d', { stage: 4, kind: 'done', parentId: c.f3, text: 'Second visit opens straight to the last stop viewed' });
await write('cut', { stage: 4, kind: 'cut', text: 'No trip planning across routes' });
// your view first, strictly this page: features on stage 4 do not unlock the sketcher
const early = await call(`/api/trees/${T}/ai`, { method: 'POST', body: { role: 'sketcher', stage: 5, leafId: sb } });
ok('sketcher waits for a screen of your own', early.status === 403, `status ${early.status} ${JSON.stringify(early.json).slice(0, 160)}`);
await write('s1', { stage: 5, kind: 'screen', text: 'Stop page', isStart: true, shows: [c.f1, c.f2, c.f3], wire: { device: 'phone', els: [{ id: 'e1', type: 'heading', label: 'Stop 4417' }, { id: 'e2', type: 'card', label: 'WALK — 9 min faster' }, { id: 'e3', type: 'list', label: 'Next buses' }, { id: 'e4', type: 'button', label: 'Change stop' }] } });
await write('d1', { stage: 6, kind: 'data', text: 'The last stop viewed, on this device only' });
await write('r1', { stage: 6, kind: 'rule', text: 'Web app, no sign-in' });

// ── dry-run hand-off; agent questions land; answer them
const ho = await call(`/api/trees/${T}/handoff`, { method: 'POST', body: { target: 'dryrun' } });
ok('dry-run hand-off', ho.status === 200 && !!ho.json.handoff?.token, JSON.stringify(ho.json).slice(0, 300));
const token = ho.json.handoff?.token;
const spec = await (await call(`/agent/${token}/spec`, { raw: true, noCookie: true })).text();
ok('agent can read spec with token', spec.includes('wait-or-walk') || spec.includes('Wait') || spec.length > 200, spec.slice(0, 200));
ok('pencil never reaches the agent', leftInPencil.length >= 1 && leftInPencil.every((p) => !spec.includes(p)) && !spec.includes('Text the stop number'), 'pencil or pruned text leaked into spec');
ok('what was said reaches the agent like anything typed', spec.includes(SAID), spec.slice(0, 400));
ok('a cut branch never reaches the agent', !spec.includes('Text-message bot') && !spec.includes('Per-message cost'), 'a cut branch name or reason leaked into the spec');
const q = await call(`/agent/${token}/questions`, { method: 'POST', noCookie: true, body: { question: 'Which transit feed should I read arrival times from?', agent: 'smoke-agent' } });
ok('agent question lands', q.status === 200 && !!q.json.id, JSON.stringify(q.json));
t = await tree();
const state = t.events.filter((e) => e.body.type === 'agent.asked').map((e) => e.body.card);
ok('agent.asked events on the tree', state.length >= 1);
r = await ev([{ type: 'card.erased', cardId: state[0].id }]);
ok('an agent question cannot be rubbed out', r.status >= 400, `status ${r.status}`);
r = await ev([{ type: 'card.edited', cardId: state[0].id, text: 'Is it fine?' }]);
ok('an agent question cannot be reworded', r.status >= 400, `status ${r.status}`);
r = await ev([{ type: 'card.written', card: { id: id('c_'), stage: 4, kind: 'question', text: 'forged?', qSource: 'skeptic' } }]);
ok('a student cannot sign a question as the skeptic', r.status >= 400, `status ${r.status}`);
// AI may not answer agent questions (no endpoint offers it); student answers all
for (const qc of state) {
  await write('ans_' + qc.id, { stage: qc.stage, kind: 'answer', parentId: qc.id, text: 'Use the city GTFS-realtime feed; if it is down, say so instead of guessing.' });
}
const mine = await call(`/api/trees/${T}/handoffs`);
ok('the student still sees their own agent token', mine.status === 200 && mine.json.handoffs?.some((h) => h.token === token), JSON.stringify(mine.json).slice(0, 120));
r = await ev([{ type: 'card.written', card: { id: id('c_'), stage: 1, kind: 'note', text: 'x'.repeat(4001) } }]);
ok('an over-long mark is refused', r.status >= 400, `status ${r.status}`);
const ans = await call(`/agent/${token}/answers`, { noCookie: true });
ok('agent sees answers', ans.status === 200 && (ans.json.answered?.length ?? 0) >= 1, JSON.stringify(ans.json).slice(0, 200));

// ── exports
for (const target of ['speckit', 'kiro', 'figma', 'markdown', 'record']) {
  const res = await call(`/api/trees/${T}/export/${target}`, { raw: true });
  const buf = Buffer.from(await res.arrayBuffer());
  ok(`export ${target} is a zip`, res.status === 200 && buf[0] === 0x50 && buf[1] === 0x4b, `status ${res.status}`);
  if (target === 'record') continue;   // the record is for people: it holds everything, pencil included
  // Everything a coding agent can read is ink on the living line: no pencil draft, no cut approach in the spec.
  const { unzipSync, strFromU8 } = await import('fflate');
  const files = unzipSync(new Uint8Array(buf));
  const names = Object.keys(files);
  const text = (n) => strFromU8(files[n]);
  ok(`export ${target} carries no pencil, and does not say which marks were spoken`, names.every((n) => leftInPencil.every((p) => !text(n).includes(p)) && !/"spoken"|said aloud/i.test(text(n))), 'a pencil draft, or how a mark was put in, leaked into an export');
  const specFiles = names.filter((n) => !/DECISIONS|provenance|AGENTS/i.test(n));
  ok(`export ${target} keeps the cut approach out of the spec`, specFiles.every((n) => !text(n).includes('Text the stop number')), 'a cut branch leaked into the spec');
  ok(`export ${target} ships the decision record`, names.some((n) => /DECISIONS\.md$/.test(n)) && names.some((n) => /grove-provenance\.json$/.test(n)), names.join(', '));
}

// ── verify + submit
let v = await call(`/api/trees/${T}/verify`);
ok('chain verifies', v.json.ok === true, JSON.stringify(v.json));
const sub = await call(`/api/trees/${T}/submit`, { method: 'POST', body: { note: 'smoke' } });
ok('hand in', sub.status === 200, JSON.stringify(sub.json).slice(0, 300));
r = await ev([{ type: 'tree.titled', title: 'after the fact' }]);
ok('read-only after hand-in', r.status >= 400);

// ── instructor
cookie = '';
await call('/api/dev/login?user=u-prof', { raw: true });
const me2 = await call('/api/me');
ok('me: instructor', me2.json.user?.role === 'instructor', JSON.stringify(me2.json).slice(0, 200));
const A = me2.json.assignment?.id;
const orch = await call(`/api/assignments/${A}/orchard`);
ok('orchard lists trees', orch.status === 200 && orch.json.rows?.length >= 1, JSON.stringify(orch.json).slice(0, 300));
const row = orch.json.rows?.find((x) => x.meta.id === T);
ok('orchard row has a summary sentence', !!row?.summary?.sentence, JSON.stringify(row?.summary));
console.log('       →', row?.summary?.sentence, `· checks ${row?.checksPassed}/${row?.checksTotal}`);
const seen = await call(`/api/trees/${T}/handoffs`);
ok('the instructor sees that a hand-off happened, never its token', seen.status === 200 && seen.json.handoffs?.length >= 1 && seen.json.handoffs.every((h) => !h.token && !h.specUrl && !h.mcpConfig), JSON.stringify(seen.json).slice(0, 200));
const gr = await call(`/api/trees/${T}/grade`, { method: 'POST', body: { overrides: {}, comment: 'Clear reasoning.', gradingSeconds: 95 } });
ok('grade saved', gr.status === 200 && typeof gr.json.grade?.score === 'number', JSON.stringify(gr.json).slice(0, 300));
console.log('       → score', gr.json.grade?.score, '/', gr.json.grade?.max, '· passback:', gr.json.grade?.passbackDetail);
v = await call(`/api/trees/${T}/verify`);
ok('chain still verifies after hand-in', v.json.ok === true, JSON.stringify(v.json));
const fb = await call('/api/feedback', { method: 'POST', body: { assignmentId: A, showedWhatNeeded: 'yes', caughtSomething: 'no', notes: 'smoke' } });
ok('pilot feedback saved', fb.status === 200, JSON.stringify(fb.json));

// ── the instructor limits the agent; the server holds the line (invariant 9)
const settings = me2.json.assignment?.settings;
const eliAsk = { role: 'skeptic', stage: 2 };
const asEli = async (fn) => { const keep = cookie; cookie = ''; await call('/api/dev/login?user=u-eli', { raw: true }); const out = await fn((await call('/api/me')).json.treeId); cookie = keep; return out; };
const tipOf = async (treeId) => { const tr = (await call(`/api/trees/${treeId}`)).json; let st = null; for (const e of tr.events) { if (e.body.type === 'tree.planted') st = e.body.trunkId; if (e.body.type === 'branch.forked') st = e.body.newBranchId; if (e.body.type === 'tip.moved') st = e.body.branchId; } return tr.meta?.tip ?? st; };
let put = await call(`/api/assignments/${A}/settings`, { method: 'PUT', body: { ...settings, ai: { ...settings.ai, enabled: false } } });
ok('instructor turns the agent off', put.status === 200, JSON.stringify(put.json).slice(0, 200));
let denied = await asEli(async (treeId) => call(`/api/trees/${treeId}/ai`, { method: 'POST', body: { ...eliAsk, leafId: await tipOf(treeId) } }));
ok('pencil off: the AI endpoint refuses', denied.status === 403, `status ${denied.status} ${JSON.stringify(denied.json).slice(0, 160)}`);
const byHand = await asEli(async (treeId) => call(`/api/trees/${treeId}/events`, { method: 'POST', body: { bodies: [{ type: 'card.written', card: { id: id('c_'), stage: 2, kind: 'today', text: 'They knock on a neighbour\'s door and ask' } }] } }));
ok('pencil off: the stage can still be done by hand', byHand.status === 200, JSON.stringify(byHand.json).slice(0, 160));
const byVoice = await asEli(async (treeId) => call(`/api/trees/${treeId}/events`, { method: 'POST', body: { bodies: [{ type: 'card.written', card: { id: id('c_'), stage: 2, kind: 'signal', text: 'Nobody on the street puts the wrong bin out two weeks running', spoken: true } }] } }));
ok('pencil off: …and by voice — speaking is the student writing, not the agent', byVoice.status === 200 && byVoice.json.events?.[0]?.actor === 'student' && byVoice.json.events[0].body.card.spoken === true, `status ${byVoice.status} ${JSON.stringify(byVoice.json).slice(0, 160)}`);
const stages = { ...settings.ai.stages, 2: { ...settings.ai.stages[2], skeptic: false } };
put = await call(`/api/assignments/${A}/settings`, { method: 'PUT', body: { ...settings, ai: { ...settings.ai, enabled: true, stages } } });
denied = await asEli(async (treeId) => call(`/api/trees/${treeId}/ai`, { method: 'POST', body: { ...eliAsk, leafId: await tipOf(treeId) } }));
ok('skeptic put away for one stage: refused there', put.status === 200 && denied.status === 403, `status ${denied.status}`);
ok('settings: a stage has three switches and none for dictation', put.status === 200 && Object.keys(put.json.assignment?.settings?.ai?.stages?.[2] ?? {}).sort().join() === 'skeptic,sketcher,starter', JSON.stringify(put.json.assignment?.settings?.ai?.stages?.[2]));
const allowed = await asEli(async (treeId) => call(`/api/trees/${treeId}/ai`, { method: 'POST', body: { role: 'skeptic', stage: 1, leafId: await tipOf(treeId) } }));
ok('…while the skeptic is still out on the page before', allowed.status === 200, `status ${allowed.status} ${JSON.stringify(allowed.json).slice(0, 160)}`);
put = await call(`/api/assignments/${A}/settings`, { method: 'PUT', body: settings });
ok('settings restored', put.status === 200);

// ── reopen: only the instructor can, and it is on the record
const reopened = await call(`/api/trees/${T}/reopen`, { method: 'POST', body: {} });
ok('instructor reopens the tree', reopened.status === 200, JSON.stringify(reopened.json).slice(0, 200));
const keepCookie = cookie; cookie = '';
await call('/api/dev/login?user=u-farah', { raw: true });
r = await ev([{ type: 'card.written', card: { id: id('c_'), stage: 6, kind: 'rule', text: 'Times are shown in the rider\'s own time zone' } }]);
ok('the student can write again after a reopen', r.status === 200, JSON.stringify(r.json).slice(0, 160));
r = await call(`/api/trees/${T}/reopen`, { method: 'POST', body: {} });
ok('a student cannot reopen a tree', r.status >= 400, `status ${r.status}`);
cookie = keepCookie;
v = await call(`/api/trees/${T}/verify`);
ok('chain verifies at the end', v.json.ok === true, JSON.stringify(v.json));

// ══ second walk: a fixed brief on a command-line project (given marks §4.5, project types §4.6) ══
console.log('\nA fixed brief on a command-line project (a2)');
cookie = '';
await call('/api/dev/login?user=u-farah&assignment=a2', { raw: true });
const meB = await call('/api/me');
const A2 = meB.json.assignment;
const givenB = A2?.settings?.given ?? [];
ok('a2: the student gets a sheet of its own for the fixed brief', meB.status === 200 && A2?.id === 'a2' && !!meB.json.treeId && meB.json.treeId !== T, JSON.stringify(meB.json).slice(0, 300));
ok('a2: /api/me carries the project type and the given marks', A2?.settings?.project === 'cli' && givenB.length >= 7, JSON.stringify(A2?.settings).slice(0, 300));
ok('a2: a sheet with a brief is out of less than 100', typeof A2?.maxPoints === 'number' && A2.maxPoints > 0 && A2.maxPoints < 100, `maxPoints ${A2?.maxPoints}`);
const TB = meB.json.treeId;
const evB = (bodies) => call(`/api/trees/${TB}/events`, { method: 'POST', body: { bodies } });
const aiB = (body) => call(`/api/trees/${TB}/ai`, { method: 'POST', body });
let tb = (await call(`/api/trees/${TB}`)).json;
const plantedB = tb.events?.[0];
ok('a2: tree.planted carries the project', plantedB?.body?.type === 'tree.planted' && plantedB.body.project === 'cli', JSON.stringify(plantedB?.body));
const givenEvents = (tb.events ?? []).filter((e) => e.body.type === 'card.given');
ok('a2: the sheet arrives with the given marks, written by the instructor, in the assignment\'s order',
  givenEvents.length > 0 && givenEvents.length === givenB.length
    && givenEvents.every((e, i) => e.actor === 'instructor' && e.body.card.id === givenB[i].id && e.body.card.kind === givenB[i].kind && e.body.card.text === givenB[i].text),
  JSON.stringify(givenEvents.map((e) => [e.actor, e.body.card?.id])).slice(0, 300));
ok('a2: the tree response carries the same settings', tb.assignment?.settings?.project === 'cli' && tb.assignment?.settings?.given?.length === givenB.length, JSON.stringify(tb.assignment?.settings).slice(0, 200));
const tipB = plantedB?.body?.trunkId;
const gProblem = givenB.find((g) => g.kind === 'problem');
const gApproach = givenB.find((g) => g.kind === 'approach');
const gFeatures = givenB.filter((g) => g.kind === 'feature');
ok('a2: the brief gives a problem, an approach and two features', !!gProblem && !!gApproach && gFeatures.length === 2, JSON.stringify(givenB.map((g) => g.kind)));

// the brief is locked, and nobody but the instructor's planting can give a mark
r = await evB([{ type: 'card.given', card: { id: id('c_'), stage: 2, kind: 'signal', text: 'A mark I gave myself' } }]);
ok('a2: a student cannot post card.given', r.status === 403, `status ${r.status} ${JSON.stringify(r.json)}`);
const LOCKED = /came with the assignment/i;
r = await evB([{ type: 'card.erased', cardId: gProblem?.id }]);
ok('a2: a given mark cannot be rubbed out', r.status === 400 && LOCKED.test(r.json.error ?? ''), `status ${r.status} ${JSON.stringify(r.json)}`);
r = await evB([{ type: 'card.edited', cardId: gProblem?.id, text: 'A problem I like better' }]);
ok('a2: a given mark cannot be reworded', r.status === 400 && LOCKED.test(r.json.error ?? ''), `status ${r.status} ${JSON.stringify(r.json)}`);
r = await evB([{ type: 'card.moved', cardId: gFeatures[0]?.id, order: 99 }]);
ok('a2: a given mark cannot be moved', r.status === 400 && LOCKED.test(r.json.error ?? ''), `status ${r.status} ${JSON.stringify(r.json)}`);

// your view first is strict: the brief is not the student's own thinking
let pb = await aiB({ role: 'skeptic', stage: 2, leafId: tipB });
ok('a2: a page holding only the brief does not bring out the agent', pb.status === 403, `status ${pb.status} ${JSON.stringify(pb.json).slice(0, 160)}`);

// what is under a given mark is the student's to write
const cb = {};
const inkB = [];
const writeB = async (key, card) => { cb[key] = id('c_'); const out = await evB([{ type: 'card.written', card: { id: cb[key], ...card } }]); if (out.status === 200) inkB.push(card.text); return out; };
r = await writeB('cost', { stage: 3, kind: 'tradeoff', parentId: gApproach?.id, text: 'Only reaches TAs who are at home in a terminal' });
ok('a2: a cost under the given approach is accepted', r.status === 200, JSON.stringify(r.json).slice(0, 200));
r = await writeB('d1', { stage: 4, kind: 'done', parentId: gFeatures[0]?.id, text: 'Straight after a swap, asking who is on gives the new name' });
ok('a2: a done-when under a given feature is accepted', r.status === 200, JSON.stringify(r.json).slice(0, 200));
r = await writeB('d2', { stage: 4, kind: 'done', parentId: gFeatures[1]?.id, text: 'It answers with the lab, the room and one name in under a second' });
ok('a2: …and under the other one', r.status === 200, JSON.stringify(r.json).slice(0, 200));

// the Sketch page holds commands, not screens
pb = await aiB({ role: 'sketcher', stage: 5, leafId: tipB });
ok('a2: the sketcher waits for a command of your own', pb.status === 403 && /command/.test(pb.json.error ?? ''), `status ${pb.status} ${JSON.stringify(pb.json).slice(0, 200)}`);
r = await writeB('scr', { stage: 5, kind: 'screen', text: 'Rota screen', isStart: true, shows: [gFeatures[1]?.id], wire: { device: 'desktop', els: [{ id: 'e1', type: 'heading', label: 'Rota' }, { id: 'e2', type: 'list', label: 'Labs' }, { id: 'e3', type: 'button', label: 'Swap' }] } });
ok('a2: a screen is refused on a sheet without screens', r.status === 400, `status ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
r = await writeB('u1', { stage: 5, kind: 'use', text: 'rota who LAB', isStart: true, shows: [gFeatures[1]?.id] });
ok('a2: a command is accepted', r.status === 200, JSON.stringify(r.json).slice(0, 200));
r = await writeB('x1', { stage: 5, kind: 'example', parentId: cb.u1, text: 'rota who thu-2pm prints: Thu 14:00, room B12, Farah Haddad' });
ok('a2: …with an example under it', r.status === 200, JSON.stringify(r.json).slice(0, 200));
r = await writeB('gd1', { stage: 5, kind: 'guard', parentId: cb.u1, text: 'A lab name it does not know prints the names it does know and changes nothing' });
ok('a2: …and what happens when it goes wrong', r.status === 200, JSON.stringify(r.json).slice(0, 200));
pb = await aiB({ role: 'sketcher', stage: 5, leafId: tipB });
const pencilUses = (pb.json.events ?? []).filter((e) => e.body.type === 'card.pencilled');
ok('a2: then the sketcher pencils a command — a use, nothing hung under it, no wireframe',
  pb.status === 200 && pencilUses.length >= 1 && pencilUses.every((e) => e.actor === 'ai' && e.body.card.kind === 'use' && !e.body.card.parentId && !e.body.card.wire),
  `status ${pb.status} ${JSON.stringify(pb.json).slice(0, 300)}`);
ok('a2: the agent never gives a mark and never writes in ink', (pb.json.events ?? []).every((e) => e.actor === 'ai' && ['ai.asked', 'card.pencilled'].includes(e.body.type)), JSON.stringify((pb.json.events ?? []).map((e) => [e.actor, e.body.type])));
pb = await aiB({ role: 'scribe', stage: 6, leafId: tipB, talk: 'It must always keep a zebra-striped backup of the rota file.' });
ok('a2: the agent takes no talk on this sheet either', pb.status === 400 && /Say it on the line/.test(pb.json.error ?? ''), `status ${pb.status} ${JSON.stringify(pb.json).slice(0, 300)}`);
const SAID_B = 'It must always keep a zebra-striped backup of the rota file';
r = await writeB('said', { stage: 6, kind: 'rule', text: SAID_B, spoken: true });
ok('a2: said on the line instead, it is the student\'s own rule', r.status === 200 && r.json.events?.[0]?.actor === 'student' && r.json.events[0].body.card.spoken === true, `status ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);

// hand-off: the brief reaches the agent because it is ink; pencil still does not
const hoB = await call(`/api/trees/${TB}/handoff`, { method: 'POST', body: { target: 'agent', agentName: 'smoke-agent' } });
ok('a2: hand-off to an agent', hoB.status === 200 && !!hoB.json.handoff?.token, JSON.stringify(hoB.json).slice(0, 300));
ok('a2: AGENTS.md says what kind of thing the spec describes', /command-line tool/.test(hoB.json.handoff?.agentsMd ?? ''), String(hoB.json.handoff?.agentsMd).slice(0, 200));
const specB = await (await call(`/agent/${hoB.json.handoff?.token}/spec`, { raw: true, noCookie: true })).text();
ok('a2: the agent spec carries the given problem and the command', !!gProblem && specB.includes(gProblem.text) && specB.includes('rota who LAB') && specB.includes('room B12'), specB.slice(0, 300));
const everyInkB = [...givenB.map((g) => g.text), ...inkB];
const pencilB = pencilUses.map((e) => e.body.card.text).filter((p) => !everyInkB.some((x) => x.includes(p)));
ok('a2: pencil never reaches the agent', pencilB.length >= 1 && pencilB.every((p) => !specB.includes(p)), `pencil: ${JSON.stringify(pencilB)}`);
ok('a2: what was said does — it is ink, and the student\'s', specB.includes(SAID_B), specB.slice(0, 400));
for (const target of ['speckit', 'kiro', 'figma', 'markdown', 'record']) {
  const res = await call(`/api/trees/${TB}/export/${target}`, { raw: true });
  const buf = Buffer.from(await res.arrayBuffer());
  let good = res.status === 200 && buf[0] === 0x50 && buf[1] === 0x4b;
  let why = `status ${res.status}`;
  if (good && target !== 'record') {   // the record is for people: it holds everything, pencil included
    const { unzipSync, strFromU8 } = await import('fflate');
    const files = unzipSync(new Uint8Array(buf));
    const texts = Object.keys(files).map((n) => strFromU8(files[n]));
    if (!texts.some((x) => !!gProblem && x.includes(gProblem.text))) { good = false; why = 'the given problem is missing from the export'; }
    if (texts.some((x) => pencilB.some((p) => x.includes(p)))) { good = false; why = 'a pencil draft leaked into the export'; }
  }
  ok(`a2: export ${target} works on a command-line project`, good, why);
}
v = await call(`/api/trees/${TB}/verify`);
ok('a2: chain verifies', v.json.ok === true, JSON.stringify(v.json));

// the instructor: set-aside checks, settings, and a grade out of what this sheet is out of
cookie = '';
await call('/api/dev/login?user=u-prof&assignment=a2', { raw: true });
const orchB = await call('/api/assignments/a2/orchard');
const rowB = orchB.json.rows?.find((x) => x.meta.id === TB);
ok('a2: the orchard leaves set-aside checks out of the count', orchB.status === 200 && !!rowB && rowB.checksTotal > 0 && rowB.checksTotal < 17 && rowB.checksPassed <= rowB.checksTotal, `checks ${rowB?.checksPassed}/${rowB?.checksTotal}`);
ok('a2: the orchard row says how many marks came with the assignment', rowB?.summary?.given === givenB.length, JSON.stringify(rowB?.summary).slice(0, 300));
ok('a2: given marks add no ink to the tree in the orchard', (rowB?.shape ?? []).reduce((n, b) => n + b.ink, 0) === inkB.length, `${JSON.stringify(rowB?.shape)} vs ${inkB.length} marks written`);
ok('a2: the seeded history on the fixed brief is in the orchard', orchB.json.rows?.some((x) => x.meta.studentId === 'u-ana' && x.summary?.given === givenB.length), JSON.stringify(orchB.json.rows?.map((x) => x.meta.studentId)));
console.log('       →', rowB?.summary?.sentence, `· checks ${rowB?.checksPassed}/${rowB?.checksTotal}`);
const setB = orchB.json.assignment?.settings;
const maxB = orchB.json.assignment?.maxPoints;
put = await call('/api/assignments/a2/settings', { method: 'PUT', body: { ...setB, project: 'spaceship' } });
ok('a2: an unknown kind of project is refused', put.status === 400 && /kind of project/.test(put.json.error ?? ''), `status ${put.status} ${JSON.stringify(put.json)}`);
put = await call('/api/assignments/a2/settings', { method: 'PUT', body: { ...setB, given: [...setB.given, { id: 'g-screen', stage: 5, kind: 'screen', text: 'A screen that comes with the brief' }] } });
ok('a2: a screen cannot be given with an assignment', put.status === 400 && !!put.json.error, `status ${put.status} ${JSON.stringify(put.json)}`);
put = await call('/api/assignments/a2/settings', { method: 'PUT', body: { ...setB, given: [{ id: 'g-lost', stage: 1, kind: 'feature', text: 'A feature on the wrong page' }] } });
ok('a2: a given mark on the wrong page is refused', put.status === 400 && !!put.json.error, `status ${put.status} ${JSON.stringify(put.json)}`);
put = await call('/api/assignments/a2/settings', { method: 'PUT', body: { ...setB, given: 'everything' } });
ok('a2: given marks that are not a list are refused', put.status === 400 && !!put.json.error, `status ${put.status} ${JSON.stringify(put.json)}`);
put = await call('/api/assignments/a2/settings', { method: 'PUT', body: { ...setB, given: [...setB.given, { id: 'g-data', stage: 6, kind: 'data', text: '  The rota file: one line per shift  ' }] } });
const savedB = put.json.assignment;
ok('a2: a well-formed brief is saved, trimmed', put.status === 200 && savedB?.settings?.given?.length === givenB.length + 1 && savedB.settings.given.at(-1).text === 'The rota file: one line per shift' && savedB.settings.project === 'cli', JSON.stringify(put.json).slice(0, 300));
ok('a2: …and giving that mark sets a check aside, so the assignment is out of less', savedB?.maxPoints === maxB - (setB.points['s6.data'] ?? 5), `maxPoints ${maxB} → ${savedB?.maxPoints}`);
tb = (await call(`/api/trees/${TB}`)).json;
ok('a2: a sheet already started keeps the brief it was planted with', (tb.events ?? []).filter((e) => e.body.type === 'card.given').length === givenB.length && tb.assignment?.settings?.given?.length === givenB.length + 1, `given on the sheet: ${(tb.events ?? []).filter((e) => e.body.type === 'card.given').length}`);
const grB = await call(`/api/trees/${TB}/grade`, { method: 'POST', body: { overrides: {}, comment: 'The costs are yours and they are real.', gradingSeconds: 60 } });
ok('a2: the grade is out of what this sheet is out of, not 100', grB.status === 200 && grB.json.grade?.max === maxB && grB.json.grade.max < 100 && grB.json.grade.score <= grB.json.grade.max, JSON.stringify(grB.json).slice(0, 300));
const grB2 = await call(`/api/trees/${TB}/grade`, { method: 'POST', body: { overrides: { 's2.problem': { pass: false }, 's3.one-standing': { pass: false } }, comment: '', gradingSeconds: 5 } });
ok('a2: overriding a set-aside check changes nothing', grB2.status === 200 && grB2.json.grade?.score === grB.json.grade?.score && grB2.json.grade?.max === grB.json.grade?.max, `${grB.json.grade?.score}/${grB.json.grade?.max} vs ${grB2.json.grade?.score}/${grB2.json.grade?.max}`);
console.log('       → score', grB.json.grade?.score, '/', grB.json.grade?.max);
put = await call('/api/assignments/a2/settings', { method: 'PUT', body: setB });
ok('a2: settings restored', put.status === 200 && put.json.assignment?.maxPoints === maxB && put.json.assignment?.settings?.given?.length === givenB.length, `status ${put.status} maxPoints ${put.json.assignment?.maxPoints}`);
const other = await call(`/api/trees/${T}`);
ok('a2: the instructor\'s session for one assignment does not reach the other', other.status === 403, `status ${other.status}`);
v = await call(`/api/trees/${TB}/verify`);
ok('a2: chain verifies at the end', v.json.ok === true, JSON.stringify(v.json));

// ══ third walk: the ladder of help and the defence (§4.7, §4.8), on the fixed brief ══
console.log('\nThe ladder of help and the defence (a2)');
const signIn = async (user) => { cookie = ''; await call(`/api/dev/login?user=${user}&assignment=a2`, { raw: true }); return cookie; };
const as = (who) => { cookie = who; };
const prof = await signIn('u-prof');
const dara = await signIn('u-dara');
const meC = await call('/api/me');
const TC = meC.json.treeId;
const setC = meC.json.assignment?.settings;
const maxC = meC.json.assignment?.maxPoints;
let tc = (await call(`/api/trees/${TC}`)).json;
const tipC = tc.events?.[0]?.body?.trunkId;
ok('ladder: a student who had not started gets a fresh sheet on the fixed brief', meC.status === 200 && meC.json.assignment?.id === 'a2' && !!TC && TC !== TB && tc.events?.[0]?.body?.type === 'tree.planted' && tc.canWrite === true, JSON.stringify(meC.json).slice(0, 200));
ok('ladder: the seeded brief has a defence line, starts put away on the first two pages, and the page\'s own help on',
  setC?.defencePoints === 20 && setC.ai?.stages?.[1]?.starter === false && setC.ai.stages[2].starter === false && setC.ai.stages[4].starter === true && setC.help?.questions === true && setC.help.examples === true,
  JSON.stringify({ defencePoints: setC?.defencePoints, help: setC?.help, stages: setC?.ai?.stages }).slice(0, 400));

const evC = (bodies) => call(`/api/trees/${TC}/events`, { method: 'POST', body: { bodies } });
const asked = { 1: 0, 2: 0, 3: 0 };   // what the record should count, rung by rung
const helpC = async (stage, kind, rung) => {
  const out = await call(`/api/trees/${TC}/help`, { method: 'POST', body: { leafId: tipC, stage, kind, rung } });
  if (out.status === 200) asked[rung] += 1;
  return out;
};
const askOf = (out) => (out.json.events ?? []).length === 1 && out.json.events[0].body.type === 'help.asked' ? { actor: out.json.events[0].actor, ...out.json.events[0].body } : {};
// A start answers as newline-delimited JSON once it has begun; a refusal before that is ordinary JSON.
const startC = async (stage, kind) => {
  const res = await call(`/api/trees/${TC}/start`, { method: 'POST', body: { leafId: tipC, stage, kind }, raw: true });
  const type = res.headers.get('content-type') ?? '';
  const text = await res.text();
  const parse = (line) => { try { return JSON.parse(line); } catch { return { _text: line }; } };
  if (!/ndjson/.test(type)) return { status: res.status, type, json: parse(text), chunks: [] };
  const chunks = text.split('\n').filter(Boolean).map(parse);
  if (chunks.at(-1)?.done) asked[3] += 1;
  return { status: res.status, type, json: {}, chunks };
};
const putC = (body) => call('/api/assignments/a2/settings', { method: 'PUT', body });
const unzip = async (treeId, target) => {
  const res = await call(`/api/trees/${treeId}/export/${target}`, { raw: true });
  const buf = Buffer.from(await res.arrayBuffer());
  if (res.status !== 200 || buf[0] !== 0x50 || buf[1] !== 0x4b) return {};
  const { unzipSync, strFromU8 } = await import('fflate');
  const files = unzipSync(new Uint8Array(buf));
  return Object.fromEntries(Object.keys(files).map((n) => [n, strFromU8(files[n])]));
};
const json = (text) => { try { return JSON.parse(text ?? ''); } catch { return {}; } };

// ── rungs 1 and 2: the worksheet answers, and only the ask is recorded
let hp = await helpC(4, 'feature', 1);
ok('ladder: rung 1 answers with openers — one to three, each the first words of a sentence and never a question, and nothing else',
  hp.status === 200 && Array.isArray(hp.json.openers) && hp.json.openers.length >= 1 && hp.json.openers.length <= 3
    && hp.json.openers.every((x) => typeof x === 'string' && x.trim().length > 0 && !x.trim().endsWith('?') && !/[.!]$/.test(x.trim()))
    && new Set(hp.json.openers).size === hp.json.openers.length && hp.json.questions === undefined && hp.json.example === undefined,
  `status ${hp.status} ${JSON.stringify(hp.json).slice(0, 300)}`);
let ask = askOf(hp);
ok('ladder: …and records help.asked for that line, by the student', ask.actor === 'student' && ask.stage === 4 && ask.kind === 'feature' && ask.rung === 1 && ask.hadOwn === false, JSON.stringify(hp.json.events).slice(0, 300));
hp = await helpC(4, 'feature', 2);
ok('ladder: rung 2 shows a worked example about a different project',
  hp.status === 200 && typeof hp.json.example?.text === 'string' && hp.json.example.text.length > 0 && hp.json.example.own === false && !/rota/i.test(hp.json.example.text) && hp.json.openers === undefined && hp.json.questions === undefined,
  `status ${hp.status} ${JSON.stringify(hp.json).slice(0, 300)}`);
ask = askOf(hp);
ok('ladder: …and records that ask too', ask.actor === 'student' && ask.kind === 'feature' && ask.rung === 2 && ask.hadOwn === false, JSON.stringify(hp.json.events).slice(0, 300));
tc = (await call(`/api/trees/${TC}`)).json;
ok('ladder: neither rung puts a mark on the sheet', (tc.events ?? []).every((e) => ['tree.planted', 'card.given', 'help.asked'].includes(e.body.type)) && tc.events.filter((e) => e.body.type === 'help.asked').length === 2, JSON.stringify((tc.events ?? []).map((e) => e.body.type)));

// ── nothing is gated: a start can be the first help asked for on a line
let st = await startC(4, 'cut');
const firstC = st.chunks.at(-1)?.events ?? [];
const start0 = firstC[2]?.body?.card ?? {};
tc = (await call(`/api/trees/${TC}`)).json;
ok('ladder: a start is given without asking the page first',
  st.status === 200 && /application\/x-ndjson/.test(st.type) && st.chunks.at(-1)?.done === true && firstC.map((e) => e.body.type).join() === 'help.asked,ai.asked,card.pencilled'
    && firstC[0].body.rung === 3 && firstC[0].body.kind === 'cut' && firstC[0].body.hadOwn === false && start0.kind === 'cut' && start0.hadOwn === false && !!start0.text
    && tc.events.filter((e) => e.body.type === 'help.asked' && e.body.kind === 'cut').map((e) => e.body.rung).join() === '3',
  `status ${st.status} ${JSON.stringify(st.chunks.length ? st.chunks.at(-1) : st.json).slice(0, 300)}`);

// ── the agent turned off for the assignment: the worksheet still helps, the agent does not
as(prof);
put = await putC({ ...setC, ai: { ...setC.ai, enabled: false } });
as(dara);
const offQ = await helpC(4, 'cut', 1);
const offX = await helpC(4, 'cut', 2);
ok('ladder: with the agent turned off, rungs 1 and 2 still work', put.status === 200 && put.json.assignment?.settings?.ai?.enabled === false && offQ.status === 200 && offQ.json.openers?.length >= 1 && offX.status === 200 && !!offX.json.example?.text,
  `settings ${put.status} · rung 1 ${offQ.status} · rung 2 ${offX.status} ${JSON.stringify(offX.json).slice(0, 160)}`);
st = await startC(4, 'feature');
ok('ladder: …but a start is the agent\'s, and is put away with it', st.status === 403 && /starts off/i.test(st.json.error ?? ''), `status ${st.status} ${JSON.stringify(st.json)}`);

// ── starts follow the stage: on where the instructor says, never for an observation
as(prof);
put = await putC({ ...setC, ai: { enabled: true, stages: { ...setC.ai.stages, 1: { ...setC.ai.stages[1], starter: true }, 4: { ...setC.ai.stages[4], starter: false } } } });
ok('settings: each stage\'s starter can be switched', put.status === 200 && put.json.assignment?.settings?.ai?.stages?.[1]?.starter === true && put.json.assignment.settings.ai.stages[4].starter === false && !('scribe' in put.json.assignment.settings.ai.stages[1]),
  `status ${put.status} ${JSON.stringify(put.json.assignment?.settings?.ai?.stages).slice(0, 300)}`);
as(dara);
hp = await helpC(1, 'observation', 1);
st = await startC(1, 'observation');
ok('ladder: a start is refused for an observation, even where starts are allowed', hp.status === 200 && st.status === 403 && /notice for you/i.test(st.json.error ?? ''), `rung 1 ${hp.status} · start ${st.status} ${JSON.stringify(st.json)}`);
st = await startC(4, 'feature');
ok('ladder: a start is refused when the stage\'s starter is off', st.status === 403 && /starts off/i.test(st.json.error ?? ''), `status ${st.status} ${JSON.stringify(st.json)}`);
as(prof);
put = await putC(setC);
as(dara);
hp = await helpC(2, 'signal', 1);
st = await startC(2, 'signal');
ok('ladder: …and on the Frame page starts stay away unless the instructor says otherwise', put.status === 200 && hp.status === 200 && st.status === 403 && /starts off/i.test(st.json.error ?? ''), `settings ${put.status} · rung 1 ${hp.status} · start ${st.status} ${JSON.stringify(st.json)}`);
tc = (await call(`/api/trees/${TC}`)).json;
ok('ladder: no refusal recorded a start', asked[3] === 1 && tc.events.filter((e) => e.body.type === 'help.asked' && e.body.rung === 3).length === 1, `asked ${JSON.stringify(asked)}`);

// ── rung 3: one idea, streamed, in pencil
st = await startC(4, 'feature');
const lastC = st.chunks.at(-1) ?? {};
const deltasC = st.chunks.filter((x) => typeof x.delta === 'string');
ok('ladder: a start streams newline-delimited JSON and ends in done',
  st.status === 200 && /application\/x-ndjson/.test(st.type) && deltasC.length >= 1 && st.chunks.slice(0, -1).every((x) => typeof x.delta === 'string') && lastC.done === true && lastC.engine === 'offline' && !lastC.message,
  `status ${st.status} ${st.type} ${JSON.stringify(st.chunks.length ? st.chunks.at(-1) : st.json).slice(0, 300)}`);
const startEvents = lastC.events ?? [];
ok('ladder: the start is one append by the agent — the ask, what was asked of it, one card',
  startEvents.map((e) => e.body.type).join() === 'help.asked,ai.asked,card.pencilled' && startEvents.every((e) => e.actor === 'ai')
    && startEvents[0].body.rung === 3 && startEvents[0].body.hadOwn === false && startEvents[1].body.role === 'starter' && startEvents[1].body.produced === 1,
  JSON.stringify(startEvents.map((e) => [e.actor, e.body.type])));
const start1 = startEvents[2]?.body?.card ?? {};
ok('ladder: the pencilled start carries hadOwn, stands on its own line, and is the text that was streamed',
  startEvents[2]?.body?.role === 'starter' && start1.kind === 'feature' && start1.stage === 4 && start1.hadOwn === false && !start1.parentId
    && typeof start1.text === 'string' && start1.text.length > 0 && start1.text.length <= 280 && deltasC.map((x) => x.delta).join('') === start1.text,
  JSON.stringify(start1).slice(0, 300));
ok('ladder: it grew from a mark already on the sheet', givenB.some((g) => g.id === start1.fromId), `fromId ${start1.fromId}`);

r = await evC([{ type: 'card.pencilled', role: 'starter', card: { id: id('c_'), stage: 4, kind: 'feature', text: 'A second start that nobody asked the agent for', hadOwn: false } }]);
ok('ladder: a second starter card without a second ask cannot be forged', r.status === 403, `status ${r.status} ${JSON.stringify(r.json)}`);
r = await evC([{ type: 'card.written', card: { id: id('c_'), stage: 4, kind: 'feature', text: 'A mark of my own dressed as a start', hadOwn: true, fromId: start1.fromId } }]);
ok('ladder: a mark the student writes cannot claim to be a start', r.status === 400, `status ${r.status} ${JSON.stringify(r.json)}`);
r = await evC([{ type: 'help.asked', stage: 4, kind: 'cut', rung: 3, hadOwn: false }]);
ok('ladder: a student cannot post help.asked', r.status === 403, `status ${r.status} ${JSON.stringify(r.json)}`);
r = await evC([{ type: 'defence.recorded', prompt: 'Why this approach?', outcome: 'explained' }]);
ok('defence: a student cannot post defence.recorded', r.status === 403, `status ${r.status} ${JSON.stringify(r.json)}`);
tc = (await call(`/api/trees/${TC}`)).json;
const starters = () => (tc.events ?? []).filter((e) => e.body.type === 'card.pencilled' && e.body.role === 'starter');
const rung3 = (kind) => tc.events.filter((e) => e.body.type === 'help.asked' && e.body.rung === 3 && e.body.kind === kind).length;
ok('ladder: the sheet holds one start for each ask, line by line',
  starters().length === 2 && ['cut', 'feature'].every((k) => rung3(k) === 1 && starters().filter((e) => e.body.card.kind === k).length === 1) && tc.events.every((e) => e.body.type !== 'defence.recorded'), `starts ${starters().length}`);

// ── a start is taken with a sentence
r = await evC([{ type: 'card.inked', cardId: start1.id, holdMs: 700 }]);
ok('ladder: inking a start without a reason is refused', r.status === 400 && /why you are taking/i.test(r.json.error ?? ''), `status ${r.status} ${JSON.stringify(r.json)}`);
r = await evC([{ type: 'card.inked', cardId: start1.id, holdMs: 700, reason: '   ' }]);
ok('ladder: …and so is a reason of nothing but spaces', r.status === 400, `status ${r.status} ${JSON.stringify(r.json)}`);
const WHY = 'Anyone can check before they set off, which is the whole point of the tool';
r = await evC([{ type: 'card.inked', cardId: start1.id, holdMs: 700, reason: WHY }]);
ok('ladder: with a reason the start is inked', r.status === 200 && r.json.events?.[0]?.body?.reason === WHY, `status ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);

// ── a feature said aloud, her own follow-through, and a second start asked for after a feature of her own
const saidC = await call(`/api/trees/${TC}/ai`, { method: 'POST', body: { role: 'scribe', stage: 4, leafId: tipC, talk: 'It prints the whole week of labs with one name beside each. It can also email a giraffe-print summary to every TA.' } });
ok('record: the agent takes no talk — nothing is pencilled from what a student says', saidC.status === 400 && /Say it on the line/.test(saidC.json.error ?? '') && !(saidC.json.events ?? []).length, `status ${saidC.status} ${JSON.stringify(saidC.json).slice(0, 300)}`);
const earlyC = await call(`/api/trees/${TC}/ai`, { method: 'POST', body: { role: 'skeptic', stage: 4, leafId: tipC } });
ok('record: an inked start is not her own view of the page — the skeptic still waits', earlyC.status === 403, `status ${earlyC.status} ${JSON.stringify(earlyC.json).slice(0, 200)}`);
const keptC = { id: id('c_'), stage: 4, kind: 'feature', text: 'Print the whole week of labs with one name beside each', spoken: true };
r = await evC([{ type: 'card.written', card: keptC }]);
ok('record: a feature said on the line is in ink at once, written by the student — nothing to hold, no reason asked', r.status === 200 && r.json.events?.length === 1 && r.json.events[0].actor === 'student' && r.json.events[0].body.type === 'card.written' && r.json.events[0].body.card.spoken === true, `status ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
const pokedC = await call(`/api/trees/${TC}/ai`, { method: 'POST', body: { role: 'skeptic', stage: 4, leafId: tipC } });
const leftC = (pokedC.json.events ?? []).filter((e) => e.body.type === 'card.pencilled').map((e) => e.body.card)[0];
ok('record: a mark said aloud is her own view of the page — it brings the skeptic out, whose questions stay in pencil', pokedC.status === 200 && !!leftC && leftC.kind === 'question', `status ${pokedC.status} ${JSON.stringify(pokedC.json).slice(0, 300)}`);
r = await evC([
  { type: 'card.written', card: { id: id('c_'), stage: 4, kind: 'done', parentId: start1.id, text: 'Asking about a lab prints one name and the room in under a second' } },
  { type: 'card.written', card: { id: id('c_'), stage: 4, kind: 'feature', text: 'List my own shifts for the next two weeks' } },
]);
ok('ladder: the student builds on the start in her own hand', r.status === 200, `status ${r.status} ${JSON.stringify(r.json)}`);
st = await startC(4, 'feature');
const again = st.chunks.at(-1)?.events ?? [];
const start2 = again[2]?.body?.card ?? {};
ok('ladder: a start asked for after a mark of her own says so, on the ask and on the card',
  st.status === 200 && again[0]?.body?.type === 'help.asked' && again[0].body.rung === 3 && again[0].body.hadOwn === true && start2.hadOwn === true && !!start2.text && start2.text !== start1.text,
  `status ${st.status} ${JSON.stringify(st.chunks.at(-1) ?? st.json).slice(0, 300)}`);
const pencilC = [leftC?.text, start2.text, start0.text].filter(Boolean);   // left in pencil: must never reach an agent

// ── settings: the defence line, the worksheet's own help, the starter — and malformed ones refused with a sentence
as(prof);
put = await putC({
  ...setC, defencePoints: 10,
  help: { questions: true, examples: true, extra: [{ kind: 'data', text: '  The loan book: one line for each ladder, with the house it is at  ' }] },
  ai: { ...setC.ai, stages: { ...setC.ai.stages, 2: { ...setC.ai.stages[2], starter: true } } },
});
const savedC = put.json.assignment;
ok('settings: defencePoints, help and starter are accepted, and the maximum follows the defence line',
  put.status === 200 && savedC?.settings?.defencePoints === 10 && savedC.settings.help?.extra?.length === 1 && savedC.settings.help.extra[0].text === 'The loan book: one line for each ladder, with the house it is at'
    && savedC.settings.ai.stages[2].starter === true && savedC.maxPoints === maxC - 10,
  `status ${put.status} maxPoints ${maxC} → ${savedC?.maxPoints} ${JSON.stringify(savedC?.settings?.help)}`);
as(dara);
hp = await helpC(6, 'data', 2);
ok('settings: the instructor\'s own example is the one the page shows', hp.status === 200 && hp.json.example?.own === true && hp.json.example.text === 'The loan book: one line for each ladder, with the house it is at', `status ${hp.status} ${JSON.stringify(hp.json).slice(0, 200)}`);
as(prof);
const sentence = (out) => out.status === 400 && typeof out.json.error === 'string' && /\s/.test(out.json.error.trim()) && /[.!?]$/.test(out.json.error.trim());
put = await putC({ ...setC, defencePoints: -5 });
ok('settings: defence points below zero are refused with a sentence', sentence(put), `status ${put.status} ${JSON.stringify(put.json)}`);
put = await putC({ ...setC, defencePoints: 'plenty' });
ok('settings: defence points that are not a number are refused with a sentence', sentence(put), `status ${put.status} ${JSON.stringify(put.json)}`);
put = await putC({ ...setC, help: 'yes please' });
ok('settings: help that is not a set of switches is refused with a sentence', sentence(put), `status ${put.status} ${JSON.stringify(put.json)}`);
put = await putC({ ...setC, help: { questions: true, examples: true, extra: [{ kind: 'done', text: 'A "done when" as a worked example' }] } });
ok('settings: an example of a kind no page asks for is refused with a sentence', sentence(put), `status ${put.status} ${JSON.stringify(put.json)}`);
put = await putC({ ...setC, help: { questions: 'on', examples: true, extra: [] } });
ok('settings: a help switch that is not on or off is refused with a sentence', sentence(put), `status ${put.status} ${JSON.stringify(put.json)}`);
put = await putC(setC);
ok('settings: restored after the ladder', put.status === 200 && put.json.assignment?.maxPoints === maxC && put.json.assignment.settings.defencePoints === 20 && put.json.assignment.settings.help.extra.length === 0 && put.json.assignment.settings.ai.stages[2].starter === false, `status ${put.status} ${JSON.stringify(put.json.assignment?.settings?.help)}`);

// ── the record says what the agent did (asserted on words that do not depend on who is reading)
as(dara);
const recC = await unzip(TC, 'record');
const sumC = json(recC['record/summary.json']);
const neutral = (text) => /from the agent as written/.test(text ?? '') && /starting idea/.test(text ?? '') && !/written down/.test(text ?? '');
ok('record: the summary sentence says what the agent did — and what was said aloud is not among it',
  neutral(sumC.summary?.sentence) && sumC.summary.takenFromAi === 1 && sumC.summary.taken?.started === 1 && sumC.summary.taken.sketched === 0 && sumC.summary.taken.other === 0 && !('dictated' in sumC.summary.taken) && sumC.summary.spoken === 1,
  JSON.stringify({ sentence: sumC.summary?.sentence, taken: sumC.summary?.taken, spoken: sumC.summary?.spoken }));
console.log('       →', sumC.summary?.sentence);
const ledStart = (sumC.decisions ?? []).find((d) => d.id === start1.id);
const ledSaid = (sumC.decisions ?? []).find((d) => d.id === keptC?.id);
ok('record: the tree\'s ledger names the move behind each tick, and keeps the tick and the reason for the start',
  ledStart?.whose === 'ai' && ledStart.move === 'starter' && ledStart.hadOwn === false && ledStart.inkReason === WHY && ledSaid?.whose === 'student' && ledSaid.move === undefined && ledSaid.tick !== true
    && /What the agent did/.test(recC['record/RECORD.md'] ?? '') && recC['record/RECORD.md'].includes(WHY) && /Said aloud rather than typed: 1 mark /.test(recC['record/RECORD.md']),
  JSON.stringify([ledStart, ledSaid]).slice(0, 400));
const helpNow = sumC.summary?.help ?? {};
ok('record: …and counts the ladder: every ask, the starts asked for before a mark of her own, the one she inked and built on',
  helpNow.questions === asked[1] && helpNow.examples === asked[2] && helpNow.starts === 3 && asked[3] === 3 && helpNow.startsInked === 1 && helpNow.startsBeforeOwn === 2 && helpNow.startsFollowed === 1,
  `${JSON.stringify(helpNow)} vs asked ${JSON.stringify(asked)}`);
const mdC = await unzip(TC, 'markdown');
const decC = mdC['DECISIONS.md'] ?? '';
ok('record: the exported DECISIONS.md says it too, and lists the spoken feature as the author\'s own like any other',
  /What the agent did/.test(decC) && neutral(decC) && decC.includes(WHY) && decC.includes(start1.text) && decC.includes(keptC.text) && !/said aloud|written down by/i.test(decC), decC.slice(0, 300));

// ── the defence: the instructor's to record, before hand-in and after; the student sees it
const promptsC = sumC.defencePrompts ?? [];
ok('defence: the prompts are written from the sheet, the starting idea first — and one to ask: a start taken with a reason decides which, not how many',
  promptsC.length >= 3 && promptsC.length <= 5 && promptsC[0].includes(start1.text) && sumC.defencePlan?.ask?.length === 1 && sumC.defencePlan.ask[0] === promptsC[0] && sumC.read === null,
  JSON.stringify(promptsC).slice(0, 300));
const defend = (treeId, body) => call(`/api/trees/${treeId}/defence`, { method: 'POST', body });
r = await defend(TC, { prompt: promptsC[0], outcome: 'explained' });
ok('defence: refused for the student', r.status === 403, `status ${r.status} ${JSON.stringify(r.json)}`);
as(prof);
const NOTE = 'wombat-note: needed one hint about who reads it';
r = await defend(TC, { prompt: promptsC[0], outcome: 'with-help', note: NOTE });
ok('defence: recorded by the instructor before hand-in', r.status === 200 && r.json.events?.length === 1 && r.json.events[0].actor === 'instructor' && r.json.events[0].body.type === 'defence.recorded' && r.json.events[0].body.prompt === promptsC[0] && r.json.events[0].body.outcome === 'with-help' && r.json.events[0].body.note === NOTE,
  `status ${r.status} ${JSON.stringify(r.json).slice(0, 300)}`);
r = await defend(TC, { prompt: promptsC[1], outcome: 'brilliantly' });
ok('defence: an outcome that is not one of the three is refused with a sentence', sentence(r), `status ${r.status} ${JSON.stringify(r.json)}`);
r = await defend(TC, { prompt: '   ', outcome: 'explained' });
ok('defence: a mark for no question is refused with a sentence', sentence(r), `status ${r.status} ${JSON.stringify(r.json)}`);
as(dara);
tc = (await call(`/api/trees/${TC}`)).json;
const marksC = () => (tc.events ?? []).filter((e) => e.body.type === 'defence.recorded');
ok('defence: the student sees the mark in their own tree', marksC().length === 1 && marksC()[0].actor === 'instructor' && marksC()[0].body.note === NOTE && tc.canWrite === true, JSON.stringify(marksC()).slice(0, 300));

// ── nothing a coding agent can read holds the defence, the help counts, or pencil
const HIDDEN = ['wombat-note', 'defence.recorded', 'defenceMarks', 'defencePlan', 'defencePrompts', 'What would you have tried otherwise', 'help.asked', 'helpAsks', 'startsInked', 'startsBeforeOwn', 'The ladder of help'];
const leaks = (text) => [...HIDDEN, ...pencilC].filter((x) => text.includes(x));
for (const target of ['speckit', 'kiro', 'figma', 'markdown']) {
  const files = await unzip(TC, target);
  const names = Object.keys(files);
  const found = names.flatMap((n) => leaks(files[n]).map((x) => `${n}: ${x.slice(0, 40)}`));
  const prov = json(files[names.find((n) => /grove-provenance\.json$/.test(n))]);
  const provStart = (prov.lines ?? []).find((l) => l.cardId === start1.id);
  ok(`export ${target}: no defence marks, no help counts, no pencil`,
    names.length > 0 && pencilC.length === 3 && found.length === 0 && !!prov.summary && !('help' in prov.summary) && !('defence' in prov.summary),
    found.join(' · ') || `files ${names.join(', ')} · summary keys ${Object.keys(prov.summary ?? {}).join(',')}`);
  ok(`export ${target}: …while the inked start keeps its provenance`, provStart?.whose === 'ai' && provStart.move === 'starter' && provStart.inkReason === WHY && names.some((n) => files[n].includes(start1.text)), JSON.stringify(provStart));
}
const hoC = await call(`/api/trees/${TC}/handoff`, { method: 'POST', body: { target: 'agent', agentName: 'smoke-agent' } });
const specC = await (await call(`/agent/${hoC.json.handoff?.token}/spec`, { raw: true, noCookie: true })).text();
ok('the agent channel: the inked start and the spoken mark are in the spec; pencil and the defence are not',
  hoC.status === 200 && specC.includes(start1.text) && specC.includes(keptC?.text) && leaks(specC).length === 0 && leaks(hoC.json.handoff?.agentsMd ?? '').length === 0,
  `status ${hoC.status} leaks ${JSON.stringify(leaks(specC))} ${specC.slice(0, 200)}`);

// ── hand in; the defence can still be recorded, and nothing else can be written
const subC = await call(`/api/trees/${TC}/submit`, { method: 'POST', body: { note: 'A friend on the course showed me how file locking works.' } });
ok('ladder: hand in, with a line about help had outside Grove', subC.status === 200 && subC.json.events?.at(-1)?.body?.type === 'tree.submitted' && /file locking/.test(subC.json.events.at(-1).body.note ?? ''), `status ${subC.status} ${JSON.stringify(subC.json).slice(0, 200)}`);
hp = await helpC(6, 'rule', 1);
ok('ladder: a handed-in sheet takes no more asks', hp.status >= 400, `status ${hp.status} ${JSON.stringify(hp.json).slice(0, 160)}`);
as(prof);
r = await defend(TC, { prompt: promptsC[1], outcome: 'could-not' });
ok('defence: recorded by the instructor after hand-in', r.status === 200 && r.json.events?.[0]?.actor === 'instructor' && r.json.events[0].body.outcome === 'could-not' && r.json.events[0].body.note === undefined, `status ${r.status} ${JSON.stringify(r.json).slice(0, 300)}`);
as(dara);
tc = (await call(`/api/trees/${TC}`)).json;
const subSeq = (tc.events ?? []).find((e) => e.body.type === 'tree.submitted')?.seq ?? Infinity;
ok('defence: the student sees both marks, one from before hand-in and one from after', marksC().length === 2 && marksC().every((e) => e.actor === 'instructor') && marksC()[0].seq < subSeq && marksC()[1].seq > subSeq && tc.canWrite === false,
  JSON.stringify(marksC().map((e) => [e.seq, e.actor, e.body.outcome])) + ` hand-in at ${subSeq}`);
r = await evC([{ type: 'card.written', card: { id: id('c_'), stage: 6, kind: 'rule', text: 'One more rule after the bell' } }]);
ok('defence: a mark for the defence does not reopen the sheet', r.status >= 400, `status ${r.status}`);
v = await call(`/api/trees/${TC}/verify`);
ok('defence: the chain verifies with the defence on it', v.json.ok === true && v.json.count === tc.events.length, JSON.stringify(v.json));

// ── the grade: the defence line counts in the score and in the maximum
as(prof);
const grade = (body) => call(`/api/trees/${TC}/grade`, { method: 'POST', body: { overrides: {}, comment: '', gradingSeconds: 30, ...body } });
const gr0 = await grade({ defencePoints: 0 });
const gr15 = await grade({ defencePoints: 15, comment: 'Explained the first start with one hint.' });
ok('grade: the defence line is in the maximum', gr0.status === 200 && gr0.json.grade?.max === maxC && gr0.json.grade.defence?.points === 0 && gr0.json.grade.defence.max === 20, JSON.stringify(gr0.json).slice(0, 300));
ok('grade: defence points count in the score', gr15.status === 200 && gr15.json.grade?.score === gr0.json.grade?.score + 15 && gr15.json.grade.max === gr0.json.grade.max && gr15.json.grade.defence?.points === 15 && gr15.json.grade.defence.max === 20,
  `${gr0.json.grade?.score}/${gr0.json.grade?.max} → ${gr15.json.grade?.score}/${gr15.json.grade?.max} ${JSON.stringify(gr15.json.grade?.defence)}`);
const grKept = await grade({});
ok('grade: left out of a later grade, the defence mark stands', grKept.status === 200 && grKept.json.grade?.defence?.points === 15 && grKept.json.grade.score === gr15.json.grade?.score, JSON.stringify(grKept.json.grade?.defence));
const grTop = await grade({ defencePoints: 999 });
ok('grade: defence points never pass what the line is worth', grTop.status === 200 && grTop.json.grade?.defence?.points === 20 && grTop.json.grade.score === gr0.json.grade?.score + 20 && grTop.json.grade.score <= grTop.json.grade.max, JSON.stringify(grTop.json.grade).slice(0, 200));
const grBad = await grade({ defencePoints: 'lots' });
ok('grade: defence points that are not a number are refused with a sentence', sentence(grBad), `status ${grBad.status} ${JSON.stringify(grBad.json)}`);
await grade({ defencePoints: 15, comment: 'Explained the first start with one hint.' });
console.log('       → score', gr15.json.grade?.score, '/', gr15.json.grade?.max, '· of which the defence', gr15.json.grade?.defence?.points, '/', gr15.json.grade?.defence?.max);

// ── the orchard: who is called when, how many prompts each is asked, the class's use of the ladder
const orchC = await call('/api/assignments/a2/orchard');
const rowsC = orchC.json.rows ?? [];
const rowC = rowsC.find((x) => x.meta.id === TC);
const places = rowsC.map((x) => x.callOrder).sort((a, b) => a - b);
ok('orchard: callOrder puts every sheet in one fixed order', orchC.status === 200 && rowsC.length >= 4 && places.every((p, i) => p === i + 1), JSON.stringify(rowsC.map((x) => [x.meta.studentId, x.callOrder])));
const orchAgain = await call('/api/assignments/a2/orchard');
ok('orchard: …the same order every time', JSON.stringify((orchAgain.json.rows ?? []).map((x) => [x.meta.id, x.callOrder])) === JSON.stringify(rowsC.map((x) => [x.meta.id, x.callOrder])));
// the read list: every handed-in sheet whose record raises a question, and a fixed-seed draw from the rest (at least
// three — so in a class this small, every handed-in sheet). On it: three questions. The row says so, and nothing more.
ok('orchard: a handed-in sheet is on the read list and is asked three questions; one not handed in is never on it',
  rowC?.read === true && rowC.defenceToAsk === 3 && rowsC.every((x) => typeof x.read === 'boolean' && (x.meta.submittedAt || x.read === false) && Number.isInteger(x.defenceToAsk) && x.defenceToAsk >= 0 && x.defenceToAsk <= 3),
  JSON.stringify(rowsC.map((x) => [x.meta.studentId, !!x.meta.submittedAt, x.read, x.defenceToAsk])));
ok('orchard: a row says a sheet is to be read, never why and never how many flags it has', rowsC.every((x) => !('flagCount' in x) && !('lookCount' in x) && !('readReason' in x)), Object.keys(rowC ?? {}).join(', '));
const readC = await call(`/api/trees/${TC}`);
ok('the sheet itself says why it is read closely — to its student as well', ['flag', 'draw'].includes(readC.json.read), String(readC.json.read));
const helpKeys = ['questions', 'examples', 'starts', 'startsInked', 'startsBeforeOwn', 'startsFollowed'];
ok('orchard: help adds up the ladder across the class', !!orchC.json.help && helpKeys.every((k) => orchC.json.help[k] === rowsC.reduce((n, x) => n + x.summary.help[k], 0)) && orchC.json.help.starts >= 4,
  JSON.stringify(orchC.json.help));
ok('orchard: the row carries the ladder, the defence and its one tick — the start\'s; the feature said aloud carries none',
  rowC?.summary?.help?.questions === asked[1] && rowC.summary.help.examples === asked[2] && rowC.summary.help.starts === 3 && rowC.summary.defence?.asked === 2 && rowC.summary.defence.withHelp === 1 && rowC.summary.defence.couldNot === 1
    && rowC.shape.reduce((n, b) => n + b.ticks, 0) === 1 && rowC.summary.spoken === 1 && /from the agent as written/.test(rowC.summary.sentence) && /starting idea/.test(rowC.summary.sentence) && rowC.meta.grade?.defence?.points === 15,
  JSON.stringify({ help: rowC?.summary?.help, defence: rowC?.summary?.defence, ticks: rowC?.shape?.map((b) => b.ticks), grade: rowC?.meta?.grade?.defence }));

// ── the seeded sheet that shows all of it: Ben's, on the fixed brief
const rowBen = rowsC.find((x) => x.meta.studentId === 'u-ben');
const TBen = rowBen?.meta.id;
const ben = TBen ? (await call(`/api/trees/${TBen}`)).json : {};
const benEvents = ben.events ?? [];
ok('seed: Ben\'s sheet on the fixed brief exists, handed in', !!rowBen && !!rowBen.meta.submittedAt && rowBen.stageReached === 6 && rowBen.summary.given === givenB.length, JSON.stringify(rowBen?.meta));
ok('seed: it replays — planted as a command-line sheet with the brief, every step in order',
  benEvents.length > 50 && benEvents.length === ben.meta?.eventCount && benEvents[0].body.type === 'tree.planted' && benEvents[0].body.project === 'cli'
    && benEvents.filter((e) => e.body.type === 'card.given').length === givenB.length && benEvents.every((e, i) => e.seq === i + 1 && (i === 0 || e.at >= benEvents[i - 1].at)) && ben.canWrite === false,
  `events ${benEvents.length} of ${ben.meta?.eventCount}`);
v = TBen ? await call(`/api/trees/${TBen}/verify`) : { json: {} };
ok('seed: it verifies, and its hand-in is anchored', v.json.ok === true && v.json.count === benEvents.length && v.json.anchoredMatches === true, JSON.stringify(v.json).slice(0, 300));
const benAsks = benEvents.filter((e) => e.body.type === 'help.asked');
const rung = (n) => benAsks.filter((e) => e.body.rung === n);
ok('seed: it used the ladder three ways — openers only, openers and an example, openers then a start (twice)',
  rung(1).length === 4 && rung(2).length === 1 && rung(3).length === 2 && rung(1).every((e) => e.actor === 'student') && rung(3).every((e) => e.actor === 'ai')
    && rung(3).map((e) => e.body.hadOwn).sort().join() === 'false,true' && rung(3).every((e) => rung(1).some((q) => q.seq < e.seq && q.body.kind === e.body.kind)),
  JSON.stringify(benAsks.map((e) => [e.body.kind, e.body.rung, e.body.hadOwn])));
const benStarts = benEvents.filter((e) => e.body.type === 'card.pencilled' && e.body.role === 'starter').map((e) => e.body.card.id);
const benTaken = benEvents.filter((e) => e.body.type === 'card.inked' && benStarts.includes(e.body.cardId));
ok('seed: both starts were inked with a reason of his own', benStarts.length === 2 && benTaken.length === 2 && benTaken.every((e) => e.actor === 'student' && typeof e.body.reason === 'string' && e.body.reason.trim().length > 0), JSON.stringify(benTaken.map((e) => e.body.reason)));
const benRec = TBen ? await unzip(TBen, 'record') : {};
const benSum = json(benRec['record/summary.json']);
const thinTake = (benSum.flags ?? []).filter((f) => f.kind === 'thin-take');
ok('seed: it shows a thin-take flag, on the start taken before a mark of his own', thinTake.length === 1 && thinTake[0].severity === 'look' && benStarts.includes(thinTake[0].cardIds?.[0]) && rowBen?.read === true && benSum.read === 'flag' && typeof thinTake[0].ask === 'string' && (benSum.defencePrompts ?? []).includes(thinTake[0].ask),
  JSON.stringify((benSum.flags ?? []).map((f) => [f.kind, f.severity, f.detail])).slice(0, 400));
const benMarks = benEvents.filter((e) => e.body.type === 'defence.recorded');
const benSub = benEvents.find((e) => e.body.type === 'tree.submitted');
ok('seed: it shows two defence marks, recorded by the instructor after hand-in',
  benMarks.length === 2 && benMarks.every((e) => e.actor === 'instructor' && e.seq > (benSub?.seq ?? Infinity)) && benMarks.map((e) => e.body.outcome).join() === 'with-help,could-not' && !!benMarks[0].body.note
    && rowBen?.summary?.defence?.asked === 2 && rowBen.summary.defence.withHelp === 1 && rowBen.summary.defence.couldNot === 1 && rowBen.defenceToAsk === 3,
  JSON.stringify(benMarks.map((e) => [e.seq, e.actor, e.body.outcome, e.body.note])));
ok('seed: …on prompts the ledger wrote for that sheet', benMarks.length === 2 && benMarks.every((e) => (benSum.defencePrompts ?? []).includes(e.body.prompt)) && (benSum.defenceMarks ?? []).length === 2, JSON.stringify(benSum.defencePrompts).slice(0, 300));
ok('seed: its summary says what the agent did, and its hand-in note says what help he had outside Grove',
  neutral(rowBen?.summary?.sentence) && rowBen.summary.taken.sketched === 1 && rowBen.summary.taken.started === 2 && rowBen.summary.spoken === 3 && rowBen.summary.made === rowBen.summary.total - 3 && rowBen.summary.help.startsBeforeOwn === 1 && rowBen.summary.help.startsFollowed === 1 && /cron/.test(benSub?.body?.note ?? '')
    && rowBen.checksPassed < rowBen.checksTotal && rowBen.checksPassed > rowBen.checksTotal / 2,
  JSON.stringify({ sentence: rowBen?.summary?.sentence, note: benSub?.body?.note, checks: `${rowBen?.checksPassed}/${rowBen?.checksTotal}` }));
console.log('       →', rowBen?.summary?.sentence, `· checks ${rowBen?.checksPassed}/${rowBen?.checksTotal} · flags ${(benSum.flags ?? []).map((f) => f.kind).join(', ')}`);
const benMd = TBen ? await unzip(TBen, 'markdown') : {};
ok('seed: nothing an agent would read from it holds the defence, the help counts or his hand-in note',
  Object.keys(benMd).length > 0 && Object.values(benMd).every((text) => leaks(text).length === 0 && !benMarks.some((e) => text.includes(e.body.note ?? '\u0000')) && !/cron/.test(text)),
  Object.keys(benMd).join(', '));
v = await call(`/api/trees/${TC}/verify`);
ok('ladder: chain verifies at the end', v.json.ok === true, JSON.stringify(v.json));

// ══ fourth walk: a coding problem (project type `problem`, §4.6), on the seeded assignment a3 ══
console.log('\nA coding problem (a3)');
const signIn3 = async (user) => { cookie = ''; await call(`/api/dev/login?user=${user}&assignment=a3`, { raw: true }); return cookie; };
const prof3 = await signIn3('u-prof');
await signIn3('u-farah');
const meD = await call('/api/me');
const A3 = meD.json.assignment;
const setD = A3?.settings;
const givenD = setD?.given ?? [];
const TD = meD.json.treeId;
ok('a3: a fresh student gets a sheet of their own on the coding problem', meD.status === 200 && A3?.id === 'a3' && !!TD && ![T, TB, TC].includes(TD), JSON.stringify(meD.json).slice(0, 300));
ok('a3: /api/me carries the project type and the five given marks — who needs the answer, the problem, three rules',
  setD?.project === 'problem' && givenD.map((g) => g.kind).join() === 'person,problem,rule,rule,rule', JSON.stringify(setD).slice(0, 300));
ok('a3: the assignment is out of 100, ten of them for the defence', A3?.maxPoints === 100 && setD?.defencePoints === 10, `maxPoints ${A3?.maxPoints} · defence ${setD?.defencePoints}`);
const evD = (bodies) => call(`/api/trees/${TD}/events`, { method: 'POST', body: { bodies } });
let td = (await call(`/api/trees/${TD}`)).json;
const plantedD = td.events?.[0];
const tipD = plantedD?.body?.trunkId;
const givenEventsD = (td.events ?? []).filter((e) => e.body.type === 'card.given');
ok('a3: the sheet is planted as a coding problem and arrives with the given marks, written by the instructor, in order',
  plantedD?.body?.type === 'tree.planted' && plantedD.body.project === 'problem' && givenEventsD.length === 5 && td.events.length === 6
    && givenEventsD.every((e, i) => e.actor === 'instructor' && e.body.card.id === givenD[i].id && e.body.card.kind === givenD[i].kind && e.body.card.text === givenD[i].text),
  JSON.stringify((td.events ?? []).map((e) => [e.actor, e.body.type, e.body.card?.id])).slice(0, 300));
const gProblemD = givenD.find((g) => g.kind === 'problem');

// The words on a page are not sent over HTTP: the browser replays these events with shared/reducer and words
// the page from shared/stages and shared/checks. Do what it does, with what the server sent.
let page = null;
let pageWhy = '';
try {
  const { tsImport } = await import('tsx/esm/api');
  const [stagesTs, checksTs, reducerTs] = await Promise.all(['stages', 'checks', 'reducer'].map((m) => tsImport(`../shared/${m}.ts`, import.meta.url)));
  page = { ...stagesTs, ...checksTs, ...reducerTs };
} catch (err) { pageWhy = String(err?.message ?? err); }
ok('a3: the page\'s own code loads (shared/stages, checks and reducer)', !!page, pageWhy);
const checksOf = (tr) => { try { const st8 = page.replay(tr.events); return page.runChecks(st8, st8.tip, tr.assignment.settings); } catch { return []; } };
const said = (fn) => { try { return fn(); } catch { return undefined; } };
const frameD = said(() => page.stageDef(2, 'problem'));
ok('a3: the Frame page asks the problem\'s own question', !!frameD && frameD.question !== said(() => page.stageDef(2, 'app').question) && /asked/.test(frameD.question), JSON.stringify(frameD));
ok('a3: …and the first and the last question stay the same six-stage walk',
  said(() => page.stagesFor('problem').length) === 6 && said(() => page.stageDef(1, 'problem').question) === 'What do you keep noticing?'
    && said(() => page.stageDef(6, 'problem').question) === 'Could an agent build this without asking you anything?',
  JSON.stringify(said(() => page.stagesFor('problem').map((x) => x.question))));
const linesD = ['today', 'signal', 'feature', 'cut', 'use', 'example', 'guard'].map((k) => said(() => page.kindLabel(k, 'problem'))).join(' · ');
ok('a3: the lines are called what someone solving a problem calls them', linesD === 'by hand · right when · step · not handling · case · should give · would catch', linesD);
let checksD = checksOf(td);
const checkD = (checkId) => checksD.find((x) => x.id === checkId) ?? {};
const asideD = checksD.filter((x) => x.given);
ok('a3: the two checks the brief settles are set aside and carry no points',
  checksD.length === 17 && asideD.map((x) => x.id).join() === 's1.someone,s2.problem' && asideD.every((x) => x.pass && x.points === 0 && x.detail === 'Given with the assignment'),
  JSON.stringify(asideD));
const pointsD = checksD.reduce((n, x) => n + x.points, 0);
ok('a3: what is left is 90 on the page, and 100 with the defence line', pointsD === 90 && pointsD + setD?.defencePoints === A3?.maxPoints, `checks ${pointsD} + defence ${setD?.defencePoints} vs ${A3?.maxPoints}`);
ok('a3: the checks are worded for a coding problem',
  checkD('s5.every-feature-shown').label === 'Every step is tried by a case' && /^Every case /.test(checkD('s5.start').label ?? '') && /^Every case /.test(checkD('s5.screens-real').label ?? '')
    && /steps/.test(checkD('s4.features').label ?? '') && /by hand/.test(checkD('s2.today').label ?? '') && /step/.test(checkD('s4.done-when').label ?? ''),
  JSON.stringify(checksD.map((x) => x.label)));
ok('a3: a sheet holding only the brief has passed nothing of the student\'s own', checksD.length > 0 && checksD.every((x) => x.given || !x.pass), JSON.stringify(checksD.filter((x) => !x.given && x.pass).map((x) => x.id)));

// the brief is locked here too
r = await evD([{ type: 'card.edited', cardId: gProblemD?.id, text: 'An easier problem' }]);
ok('a3: the given problem cannot be reworded', r.status === 400 && LOCKED.test(r.json.error ?? ''), `status ${r.status} ${JSON.stringify(r.json)}`);

// Notice to Shape by hand, in the problem's own lines
const cd = {};
const markD = (key, card) => { cd[key] = id('c_'); return { type: 'card.written', card: { id: cd[key], ...card } }; };
r = await evD([
  { type: 'tree.titled', title: 'A pair that makes the target' },
  markD('o1', { stage: 1, kind: 'observation', text: 'The numbers come in no order, so a position says nothing about size' }),
  markD('hand', { stage: 2, kind: 'today', text: 'On paper, [1, 4, 6] and target 10: 1 needs 9, not there. 4 needs 6, and 6 is at position 2, so [1, 2]' }),
  markD('right', { stage: 2, kind: 'signal', text: 'The two positions differ, their numbers add up to the target, and 100,000 numbers come back at once' }),
  markD('way', { stage: 3, kind: 'approach', text: 'One pass, remembering each number with its position and looking up what each new number needs' }),
  markD('cost', { stage: 3, kind: 'tradeoff', parentId: cd.way, text: 'What it remembers can grow as long as the list' }),
  markD('f1', { stage: 4, kind: 'feature', text: 'Look up target minus the number among the numbers already seen' }),
  markD('f1d', { stage: 4, kind: 'done', parentId: cd.f1, text: 'When it is there, the two positions come back, smaller first' }),
  markD('f2', { stage: 4, kind: 'feature', text: 'Otherwise remember the number with its position' }),
  markD('f2d', { stage: 4, kind: 'done', parentId: cd.f2, text: 'A number is remembered only after its own lookup has failed' }),
  markD('out', { stage: 4, kind: 'cut', text: 'A list with no pair in it at all' }),
  markD('keeps', { stage: 6, kind: 'data', text: 'A table from each number seen so far to its position' }),
]);
ok('a3: a case by hand, how to know it is right, a way and its cost, steps with a "done when" — all accepted', r.status === 200 && r.json.events?.length === 12, `status ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);

// the Sketch page holds cases, not screens
const aiD = (body) => call(`/api/trees/${TD}/ai`, { method: 'POST', body: { leafId: tipD, ...body } });
let pd = await aiD({ role: 'sketcher', stage: 5 });
ok('a3: the sketcher waits for a case of your own', pd.status === 403 && /case/.test(pd.json.error ?? ''), `status ${pd.status} ${JSON.stringify(pd.json).slice(0, 200)}`);
r = await evD([{ type: 'card.written', card: { id: id('c_'), stage: 5, kind: 'screen', text: 'Answer screen', isStart: true, shows: [cd.f1], wire: { device: 'phone', els: [{ id: 'e1', type: 'heading', label: 'Positions' }, { id: 'e2', type: 'text', label: '[1, 2]' }, { id: 'e3', type: 'button', label: 'Again' }] } } }]);
ok('a3: a screen is refused, and the refusal asks for a case', r.status === 400 && /case/.test(r.json.error ?? ''), `status ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
r = await evD([{ type: 'card.written', card: { id: id('c_'), stage: 5, kind: 'example', parentId: cd.f1, text: '[1, 2]' } }]);
ok('a3: a "should give" with no case to hang under is refused', r.status === 400 && /should give/.test(r.json.error ?? '') && /case/.test(r.json.error ?? ''), `status ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
const CASE = 'nums = [1, 4, 6], target = 10';
const CATCH = 'Giving back the numbers 4 and 6 instead of their positions';
r = await evD([markD('case', { stage: 5, kind: 'use', text: CASE, shows: [cd.f1, cd.f2] })]);
ok('a3: a case is accepted, written as the input itself', r.status === 200, `status ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
r = await evD([markD('gives', { stage: 5, kind: 'example', parentId: cd.case, text: 'It should give back [1, 2]' })]);
ok('a3: …with what it should give', r.status === 200, `status ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
r = await evD([markD('catches', { stage: 5, kind: 'guard', parentId: cd.case, text: CATCH })]);
ok('a3: …and the mistake it would catch', r.status === 200, `status ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
td = (await call(`/api/trees/${TD}`)).json;
checksD = checksOf(td);
ok('a3: then every step is tried by a case, and every case says what should come back and what it would catch',
  ['s5.every-feature-shown', 's5.start', 's5.screens-real'].every((x) => checkD(x).pass === true) && /2 of 2 steps/.test(checkD('s5.every-feature-shown').detail ?? '') && /1 of 1 case/.test(checkD('s5.start').detail ?? ''),
  JSON.stringify(['s5.every-feature-shown', 's5.start', 's5.screens-real'].map((x) => [checkD(x).pass, checkD(x).detail])));
ok('a3: …while two steps are still one short of three, in the page\'s words', checkD('s4.features').pass === false && /2 of 3 steps/.test(checkD('s4.features').detail ?? '') && checkD('s2.today').pass === true && /by hand/.test(checkD('s2.today').detail ?? ''),
  JSON.stringify([checkD('s4.features').detail, checkD('s2.today').detail]));

// pencil, then the hand-off: the brief and the case reach the agent because they are ink; pencil does not
pd = await aiD({ role: 'scribe', stage: 1, talk: 'The list could also hold a walrus-sized run of zeros.' });
ok('a3: the agent takes no talk on this sheet either', pd.status === 400 && /Say it on the line/.test(pd.json.error ?? ''), `status ${pd.status} ${JSON.stringify(pd.json).slice(0, 300)}`);
const SAID_D = 'The list could also hold a walrus-sized run of zeros';
r = await evD([{ type: 'card.written', card: { id: id('c_'), stage: 1, kind: 'observation', text: SAID_D, spoken: true } }]);
ok('a3: said on the line instead, it is the student\'s own', r.status === 200 && r.json.events?.[0]?.actor === 'student' && r.json.events[0].body.card.spoken === true, `status ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
pd = await aiD({ role: 'skeptic', stage: 4 });
const pencilD = (pd.json.events ?? []).filter((e) => e.body.type === 'card.pencilled');
ok('a3: the skeptic pencils questions on this sheet too', pd.status === 200 && pencilD.length >= 1 && pencilD.every((e) => e.actor === 'ai' && e.body.card.kind === 'question'), `status ${pd.status} ${JSON.stringify(pd.json).slice(0, 300)}`);
const hoD = await call(`/api/trees/${TD}/handoff`, { method: 'POST', body: { target: 'agent', agentName: 'smoke-agent' } });
ok('a3: hand-off to an agent, told that the spec describes a coding problem', hoD.status === 200 && !!hoD.json.handoff?.token && /coding problem/.test(hoD.json.handoff?.agentsMd ?? ''), JSON.stringify(hoD.json).slice(0, 300));
const specD = await (await call(`/agent/${hoD.json.handoff?.token}/spec`, { raw: true, noCookie: true })).text();
ok('a3: the spec the agent reads holds the given problem and the given limits', !!gProblemD && givenD.every((g) => specD.includes(g.text)), specD.slice(0, 300));
ok('a3: …and the case, what it should give and what it would catch, under the problem\'s own headings',
  specD.includes(CASE) && specD.includes('It should give back [1, 2]') && specD.includes(CATCH) && /^## Cases$/m.test(specD) && /^## Steps$/m.test(specD), specD.slice(0, 600));
ok('a3: pencil never reaches the agent', pencilD.length >= 1 && pencilD.every((e) => !specD.includes(e.body.card.text)), 'a pencil draft leaked into the spec');
ok('a3: what was said does, under what was noticed about the problem', specD.includes(SAID_D), specD.slice(0, 400));
for (const target of ['speckit', 'kiro', 'markdown']) {
  const texts = Object.values(await unzip(TD, target));
  ok(`a3: export ${target} carries the given problem and the case, and no pencil`,
    texts.length > 0 && texts.some((x) => !!gProblemD && x.includes(gProblemD.text)) && texts.some((x) => x.includes(CASE)) && texts.some((x) => x.includes(SAID_D)) && texts.every((x) => pencilD.every((e) => !x.includes(e.body.card.text))),
    `${texts.length} files`);
}
td = (await call(`/api/trees/${TD}`)).json;
checksD = checksOf(td);
ok('a3: once a coding agent has read the spec, the page says so', checkD('s6.agent-read').pass === true && /coding agent/.test(checkD('s6.agent-read').detail ?? ''), JSON.stringify(checkD('s6.agent-read')));
v = await call(`/api/trees/${TD}/verify`);
ok('a3: chain verifies', v.json.ok === true && v.json.count === td.events.length, JSON.stringify(v.json));

// the instructor: the roster, and a grade out of 100 with the defence line in it
as(prof3);
const orchD = await call('/api/assignments/a3/orchard');
const rowsD = orchD.json.rows ?? [];
const rowD = rowsD.find((x) => x.meta.id === TD);
ok('a3: the roster holds the fresh sheet and the three seeded ones; the other two students have not started',
  orchD.status === 200 && rowsD.map((x) => x.meta.studentId).sort().join() === 'u-chidi,u-dara,u-eli,u-farah' && (orchD.json.notStarted ?? []).map((u) => u.id).sort().join() === 'u-ana,u-ben',
  JSON.stringify([rowsD.map((x) => x.meta.studentId), (orchD.json.notStarted ?? []).map((u) => u.id)]));
ok('a3: the roster leaves the two set-aside checks out of the count, and says five marks came with the assignment',
  rowsD.length > 0 && rowsD.every((x) => x.checksTotal === 15 && x.summary?.given === 5) && rowD?.checksPassed === checksD.filter((x) => !x.given && x.pass).length,
  JSON.stringify(rowsD.map((x) => [x.meta.studentId, x.checksPassed, x.checksTotal, x.summary?.given])));
console.log('       →', rowD?.summary?.sentence, `· checks ${rowD?.checksPassed}/${rowD?.checksTotal}`);
const gradeD = (body) => call(`/api/trees/${TD}/grade`, { method: 'POST', body: { overrides: {}, comment: '', gradingSeconds: 20, ...body } });
const grD0 = await gradeD({ defencePoints: 0 });
const grD7 = await gradeD({ defencePoints: 7, comment: 'Explained why the lookup comes before the store.' });
const earnedD = checksD.filter((x) => !x.given && x.pass).reduce((n, x) => n + x.points, 0);
ok('a3: the grade is out of 100 — 90 on the page and the defence line of 10', grD0.status === 200 && grD0.json.grade?.max === 100 && grD0.json.grade.defence?.max === 10 && grD0.json.grade.defence.points === 0 && grD0.json.grade.score === earnedD,
  `${grD0.json.grade?.score}/${grD0.json.grade?.max} ${JSON.stringify(grD0.json.grade?.defence)} · the page adds up to ${earnedD}`);
ok('a3: defence points count in the score, not in the maximum', grD7.status === 200 && grD7.json.grade?.score === earnedD + 7 && grD7.json.grade.max === 100 && grD7.json.grade.defence?.points === 7,
  `${grD7.json.grade?.score}/${grD7.json.grade?.max} ${JSON.stringify(grD7.json.grade?.defence)}`);
const grD2 = await gradeD({ overrides: { 's1.someone': { pass: false }, 's2.problem': { pass: false } } });
ok('a3: overriding a set-aside check changes nothing', grD2.status === 200 && grD2.json.grade?.score === grD7.json.grade?.score && grD2.json.grade?.max === 100, `${grD2.json.grade?.score}/${grD2.json.grade?.max}`);
console.log('       → score', grD7.json.grade?.score, '/', grD7.json.grade?.max, '· of which the defence', grD7.json.grade?.defence?.points, '/', grD7.json.grade?.defence?.max);

// ── the seeded sheets on the coding problem: Dara's (strong, nearly all her own), Chidi's (leaned on help), Eli's (mid-way)
const seededD = async (user) => {
  const found = rowsD.find((x) => x.meta.studentId === user);
  const tr = found ? (await call(`/api/trees/${found.meta.id}`)).json : {};
  const events = tr.events ?? [];
  const verify = found ? (await call(`/api/trees/${found.meta.id}/verify`)).json : {};
  const record = found ? json((await unzip(found.meta.id, 'record'))['record/summary.json']) : {};
  // what the sheet holds now: every mark written, pencilled or asked, less the ones rubbed out
  const gone = new Set(events.filter((e) => e.body.type === 'card.erased').map((e) => e.body.cardId));
  const cards = events.filter((e) => ['card.written', 'card.pencilled', 'agent.asked'].includes(e.body.type) && !gone.has(e.body.card.id)).map((e) => ({ ...e.body.card, by: e.actor, type: e.body.type }));
  return { row: found, id: found?.meta.id, tr, events, verify, record, cards, checks: found ? checksOf(tr) : [] };
};
const planted3 = (x) => x.events.length === x.tr.meta?.eventCount && x.events[0]?.body.type === 'tree.planted' && x.events[0].body.project === 'problem'
  && x.events.filter((e) => e.body.type === 'card.given').length === 5 && x.events.every((e, i) => e.seq === i + 1 && (i === 0 || e.at >= x.events[i - 1].at))
  && x.cards.every((y) => y.kind !== 'screen');

const sDara = await seededD('u-dara');
ok('seed: Dara\'s sheet on the coding problem exists, handed in, and replays as a coding problem with the brief',
  !!sDara.row && !!sDara.row.meta.submittedAt && sDara.row.stageReached === 6 && sDara.events.length > 60 && planted3(sDara) && sDara.tr.canWrite === false, `events ${sDara.events.length} of ${sDara.tr.meta?.eventCount}`);
ok('seed: it verifies, and its hand-in is anchored', sDara.verify.ok === true && sDara.verify.count === sDara.events.length && sDara.verify.anchoredMatches === true, JSON.stringify(sDara.verify).slice(0, 300));
ok('seed: it passes every check that is hers to pass, with nothing flagged',
  sDara.row?.checksPassed === 15 && sDara.row.checksTotal === 15 && sDara.checks.length === 17 && sDara.checks.every((x) => x.pass) && (sDara.record.flags ?? []).length === 0,
  JSON.stringify([`${sDara.row?.checksPassed}/${sDara.row?.checksTotal}`, sDara.checks.filter((x) => !x.pass).map((x) => x.id), sDara.record.flags]).slice(0, 400));
ok('seed: nothing flagged, and still read closely — the draw picked it, and it says so: three questions instead of one',
  sDara.row?.read === true && sDara.tr.read === 'draw' && sDara.record.read === 'draw' && sDara.row.defenceToAsk === 3 && (sDara.record.defencePlan?.ask ?? []).length === 3,
  JSON.stringify([sDara.row?.read, sDara.tr.read, sDara.record.read, sDara.row?.defenceToAsk]));
ok('seed: the record carries her own sentences — the reasons for both cuts, as written', (sDara.record.ownWords ?? []).filter((w) => w.kind === 'cut').length === 2 && (sDara.record.ownWords ?? []).every((w) => typeof w.text === 'string' && w.text.length > 0 && Number.isInteger(w.seq)),
  JSON.stringify((sDara.record.ownWords ?? []).map((w) => [w.kind, w.about, w.text])).slice(0, 400));
const daraForks = sDara.events.filter((e) => e.body.type === 'branch.forked');
const daraCuts = sDara.events.filter((e) => e.body.type === 'branch.pruned');
ok('seed: three ways on three branches, two of them cut with a reason of several words',
  daraForks.length === 2 && daraForks.every((e) => e.body.atStage === 3) && daraCuts.length === 2 && daraCuts.every((e) => e.body.reason.trim().split(/\s+/).length >= 12)
    && sDara.row?.summary?.approachesDropped === 2 && sDara.row.summary.droppedWithReasons === 2 && sDara.row.shape.length === 4 && sDara.row.shape.filter((b) => b.pruned).length === 2,
  JSON.stringify(daraCuts.map((e) => e.body.reason)).slice(0, 300));
const daraCases = sDara.cards.filter((y) => y.kind === 'use');
ok('seed: five cases written as the input itself, each with what it should give and what it would catch',
  daraCases.length === 5 && daraCases.every((u) => /^nums = \[.+\], target = -?\d+$/.test(u.text) && u.shows?.length >= 1
    && sDara.cards.filter((y) => y.kind === 'example' && y.parentId === u.id).length === 1 && sDara.cards.filter((y) => y.kind === 'guard' && y.parentId === u.id).length === 1),
  JSON.stringify(daraCases.map((u) => u.text)));
ok('seed: all her own — one line said aloud, one skeptic question kept and answered, four answers to the coding agent',
  sDara.row?.summary?.takenFromAi === 0 && sDara.row.summary.spoken === 1 && sDara.row.summary.made === sDara.row.summary.total && sDara.row.summary.skeptic.inked === 1 && sDara.row.summary.skeptic.answered === 1
    && sDara.row.summary.agentQuestions === 4 && sDara.row.summary.agentAnswered === 4 && sDara.row.summary.help.questions + sDara.row.summary.help.examples + sDara.row.summary.help.starts === 0
    && sDara.events.find((e) => e.body.type === 'tree.submitted')?.body.note === undefined,
  JSON.stringify(sDara.row?.summary).slice(0, 400));
console.log('       →', sDara.row?.summary?.sentence, `· checks ${sDara.row?.checksPassed}/${sDara.row?.checksTotal}`);

const sChidi = await seededD('u-chidi');
ok('seed: Chidi\'s sheet on the coding problem exists, handed in, verifies and is anchored',
  !!sChidi.row && !!sChidi.row.meta.submittedAt && sChidi.row.stageReached === 6 && planted3(sChidi) && sChidi.tr.canWrite === false
    && sChidi.verify.ok === true && sChidi.verify.count === sChidi.events.length && sChidi.verify.anchoredMatches === true,
  `events ${sChidi.events.length} ${JSON.stringify(sChidi.verify).slice(0, 200)}`);
const chidiAsks = sChidi.events.filter((e) => e.body.type === 'help.asked');
const chidiStarts = sChidi.events.filter((e) => e.body.type === 'card.pencilled' && e.body.role === 'starter').map((e) => e.body.card);
const chidiTaken = sChidi.events.filter((e) => e.body.type === 'card.inked' && chidiStarts.some((y) => y.id === e.body.cardId));
ok('seed: he was stuck on the Approaches page — the page\'s openers, then a start asked for before he had an approach of his own',
  chidiAsks.filter((e) => e.body.kind === 'approach').map((e) => `${e.actor} ${e.body.rung} ${e.body.hadOwn}`).join() === 'student 1 false,ai 3 false'
    && chidiStarts.length === 1 && chidiStarts[0].kind === 'approach' && chidiStarts[0].hadOwn === false && !!chidiStarts[0].fromId && /hash map/.test(chidiStarts[0].text),
  JSON.stringify(chidiAsks.map((e) => [e.actor, e.body.kind, e.body.rung, e.body.hadOwn])));
ok('seed: …and took it with two words', chidiTaken.length === 1 && chidiTaken[0].actor === 'student' && chidiTaken[0].body.reason === 'seems fastest', JSON.stringify(chidiTaken.map((e) => e.body.reason)));
const chidiFlags = sChidi.record.flags ?? [];
const flagOf = (kind) => chidiFlags.find((f) => f.kind === kind) ?? {};
ok('seed: it shows the flags — thin-take, started-direction, thin-prune and thin-answer, and nothing else',
  chidiFlags.map((f) => f.kind).sort().join() === 'started-direction,thin-answer,thin-prune,thin-take'
    && flagOf('thin-take').severity === 'look' && flagOf('thin-take').cardIds?.[0] === chidiStarts[0]?.id && flagOf('started-direction').severity === 'note' && flagOf('started-direction').cardIds?.[0] === chidiStarts[0]?.id
    && flagOf('thin-prune').severity === 'look' && /too slow/.test(flagOf('thin-prune').detail ?? '') && flagOf('thin-answer').severity === 'look'
    && sChidi.row?.read === true && sChidi.tr.read === 'flag' && sChidi.record.read === 'flag'
    && chidiFlags.filter((f) => f.severity === 'look').every((f) => typeof f.ask === 'string' && (sChidi.record.defencePrompts ?? []).includes(f.ask))
    && chidiFlags.filter((f) => f.severity !== 'look').every((f) => f.ask === undefined),
  JSON.stringify(chidiFlags.map((f) => [f.kind, f.severity, f.detail])).slice(0, 500));
const chidiSub = sChidi.events.find((e) => e.body.type === 'tree.submitted');
const chidiMarks = sChidi.events.filter((e) => e.body.type === 'defence.recorded');
ok('seed: it shows two defence marks, recorded by the instructor after hand-in, each with a note',
  chidiMarks.length === 2 && chidiMarks.every((e) => e.actor === 'instructor' && e.seq > (chidiSub?.seq ?? Infinity) && !!e.body.note) && chidiMarks.map((e) => e.body.outcome).join() === 'with-help,could-not'
    && sChidi.row?.summary?.defence?.asked === 2 && sChidi.row.summary.defence.withHelp === 1 && sChidi.row.summary.defence.couldNot === 1 && sChidi.row.defenceToAsk === 3,
  JSON.stringify(chidiMarks.map((e) => [e.seq, e.actor, e.body.outcome, e.body.note])));
ok('seed: …on the first two prompts the ledger wrote for that sheet: the start, then the two-word cut',
  chidiMarks.length === 2 && chidiMarks[0].body.prompt === sChidi.record.defencePrompts?.[0] && chidiMarks[1].body.prompt === sChidi.record.defencePrompts?.[1]
    && chidiMarks[0].body.prompt.includes(chidiStarts[0]?.text) && /too slow/.test(chidiMarks[1].body.prompt) && (sChidi.record.defenceMarks ?? []).length === 2,
  JSON.stringify(sChidi.record.defencePrompts).slice(0, 400));
const chidiFailed = sChidi.checks.filter((x) => !x.given && !x.pass).map((x) => x.id);
ok('seed: not every check passes — the approach he took has no cost named, and one case does not say what it would catch',
  sChidi.row?.checksPassed === 13 && sChidi.row.checksTotal === 15 && chidiFailed.join() === 's3.costs,s5.screens-real', `${sChidi.row?.checksPassed}/${sChidi.row?.checksTotal} · failed ${chidiFailed.join(', ')}`);
ok('seed: its summary says what the agent did, and its hand-in note says what help he had outside Grove',
  neutral(sChidi.row?.summary?.sentence) && sChidi.row.summary.takenFromAi === 2 && sChidi.row.summary.spoken === 3 && sChidi.row.summary.taken.sketched === 1 && sChidi.row.summary.taken.started === 1
    && sChidi.row.summary.help.startsBeforeOwn === 1 && sChidi.row.summary.help.startsFollowed === 0 && /watched a video/.test(chidiSub?.body?.note ?? ''),
  JSON.stringify({ sentence: sChidi.row?.summary?.sentence, note: chidiSub?.body?.note }));
console.log('       →', sChidi.row?.summary?.sentence, `· checks ${sChidi.row?.checksPassed}/${sChidi.row?.checksTotal} · flags ${chidiFlags.map((f) => f.kind).join(', ')}`);
const chidiMd = sChidi.id ? await unzip(sChidi.id, 'markdown') : {};
ok('seed: nothing an agent would read from it holds the defence, the help counts or his hand-in note',
  Object.keys(chidiMd).length > 0 && Object.values(chidiMd).every((text) => leaks(text).length === 0 && !chidiMarks.some((e) => text.includes(e.body.note ?? '\u0000')) && !/watched a video/.test(text)),
  Object.keys(chidiMd).join(', '));

const sEli = await seededD('u-eli');
ok('seed: Eli\'s sheet is mid-way — one approach and its cost, the page\'s openers and a worked example, no start, no branch, not handed in',
  !!sEli.row && !sEli.row.meta.submittedAt && sEli.row.stageReached === 3 && planted3(sEli) && sEli.verify.ok === true && sEli.verify.anchoredMatches === undefined
    && sEli.row.summary.help.questions === 1 && sEli.row.summary.help.examples === 1 && sEli.row.summary.help.starts === 0 && sEli.row.shape.length === 1 && sEli.row.read === false && sEli.tr.read === null
    && sEli.events.every((e) => e.actor !== 'ai') && sEli.cards.filter((y) => y.kind === 'approach').length === 1 && sEli.cards.every((y) => y.stage <= 3),
  JSON.stringify([sEli.row?.stageReached, sEli.row?.summary?.help, sEli.verify]).slice(0, 300));
v = await call(`/api/trees/${TD}/verify`);
ok('a3: chain verifies at the end', v.json.ok === true, JSON.stringify(v.json));

// ══ fifth walk: the practice sheet (a5) — speaking is writing, and each of the agent's moves answers ══
console.log('\nThe practice sheet (a5)');
const signIn5 = async (user) => { cookie = ''; await call(`/api/dev/login?user=${user}&assignment=a5`, { raw: true }); return cookie; };
const prof5 = await signIn5('u-prof');
const farah5 = await signIn5('u-farah');
const meP = await call('/api/me');
const A5 = meP.json.assignment;
const TP = meP.json.treeId;
ok('a5: a fresh student gets a sheet of their own on the practice sheet', meP.status === 200 && A5?.id === 'a5' && !!TP && ![T, TB, TC, TD].includes(TP), JSON.stringify(meP.json).slice(0, 300));
ok('a5: it is an app with who and what is wrong given, out of 90, with no defence line',
  A5?.settings?.project === 'app' && (A5.settings.given ?? []).map((g) => g.kind).join() === 'person,problem' && A5.maxPoints === 90 && A5.settings.defencePoints === 0,
  JSON.stringify([A5?.settings?.project, A5?.maxPoints, A5?.settings?.given]).slice(0, 300));
ok('a5: every move of the agent is on — a start from page two, where the other assignments wait for page three',
  A5?.settings?.ai?.enabled === true && [1, 2, 3, 4, 5, 6].every((n) => A5.settings.ai.stages[n].skeptic && A5.settings.ai.stages[n].sketcher)
    && [2, 3, 4, 5, 6].every((n) => A5.settings.ai.stages[n].starter === true),
  JSON.stringify(A5?.settings?.ai));
ok('a5: the brief is the walk — six numbered things to try, the mic first',
  [1, 2, 3, 4, 5, 6].every((n) => new RegExp(`\\n${n}\\. `).test(A5?.brief ?? '')) && /1\. Say a line instead of typing it\. Press the mic/.test(A5?.brief ?? ''), (A5?.brief ?? '').slice(0, 200));
ok('a5: /api/me says which agent answers, and why it is the built-in one', meP.json.ai?.engine === 'offline' && meP.json.ai.why === 'off', JSON.stringify(meP.json.ai));

const evP = (bodies) => call(`/api/trees/${TP}/events`, { method: 'POST', body: { bodies } });
const aiP = (role, stage) => call(`/api/trees/${TP}/ai`, { method: 'POST', body: { role, stage, leafId: tipP } });
let tp = (await call(`/api/trees/${TP}`)).json;
const tipP = tp.events?.[0]?.body?.trunkId;
ok('a5: the sheet is planted as an app and arrives with its two given marks',
  tp.events?.[0]?.body?.project === 'app' && tp.events.length === 3 && tp.events.slice(1).every((e) => e.actor === 'instructor' && e.body.type === 'card.given'),
  JSON.stringify((tp.events ?? []).map((e) => [e.actor, e.body.type])));
const p5 = {};
const mark = async (key, card) => { p5[key] = id('c_'); const r = await evP([{ type: 'card.written', card: { id: p5[key], ...card } }]); return r; };

// Speaking is writing: a line said aloud is the student's own event, in ink, and it opens the page to the agent.
let rP = await aiP('skeptic', 1);
ok('a5: the skeptic waits for a mark of the student\'s own — the given "who" does not count', rP.status === 403 && /of your own/.test(rP.json.error ?? ''), `${rP.status} ${JSON.stringify(rP.json)}`);
rP = await mark('o1', { stage: 1, kind: 'observation', text: 'The fern in the hall was watered twice on Sunday and not at all the week before', spoken: true });
const saidP = rP.json.events?.[0];
ok('a5: a line said aloud is written by the student, in ink — not pencilled, not the agent\'s',
  rP.status === 200 && saidP?.actor === 'student' && saidP.body.type === 'card.written' && saidP.body.card.spoken === true && rP.json.events.length === 1, `${rP.status} ${JSON.stringify(rP.json).slice(0, 300)}`);
rP = await aiP('skeptic', 1);
const skP = (rP.json.events ?? []).filter((e) => e.body.type === 'card.pencilled');
ok('a5: …and one spoken mark is enough of the student\'s own for the skeptic to answer, in pencil',
  rP.status === 200 && rP.json.engine === 'offline' && rP.json.events?.[0]?.body.type === 'ai.asked' && rP.json.events[0].body.role === 'skeptic'
    && skP.length >= 1 && skP.every((e) => e.actor === 'ai' && e.body.role === 'skeptic' && e.body.card.kind === 'question' && /\?/.test(e.body.card.text)),
  `${rP.status} ${JSON.stringify(rP.json).slice(0, 400)}`);
// A careful sentence trips none of the built-in agent's sharper probes; it still has one thing to ask about it.
ok('a5: on a plain first page the built-in agent asks one question, about the line that was said',
  skP.length === 1 && skP[0].body.card.parentId === p5.o1 && /^How many times have you seen “The fern in the hall/.test(skP[0].body.card.text), JSON.stringify(skP.map((e) => e.body.card)).slice(0, 300));
if (skP[0]) {
  rP = await evP([{ type: 'card.inked', cardId: skP[0].body.card.id, holdMs: 650 }]);
  const answered = await mark('ans', { stage: 1, kind: 'answer', parentId: skP[0].body.card.id, text: 'Because two of us saw it droop and neither said so', spoken: true });
  ok('a5: a pencilled question is inked, and answered aloud', rP.status === 200 && answered.status === 200, `${rP.status} ${answered.status} ${JSON.stringify(answered.json).slice(0, 200)}`);
}
for (const q of skP.slice(1)) await evP([{ type: 'card.erased', cardId: q.body.card.id }]);
await mark('o2', { stage: 1, kind: 'observation', text: 'Nobody touched the plants on the bathroom shelf for three weeks', spoken: true });
await mark('o3', { stage: 1, kind: 'observation', text: 'There is a cleaning rota on the fridge but the plants are not on it' });

// A start on page two — allowed on this assignment — arrives in pencil and is inked only with a reason.
await mark('td', { stage: 2, kind: 'today', text: 'Whoever notices a drooping plant waters it and sometimes says so in the group chat' });
const startP = async (stage, kind) => {
  const res = await call(`/api/trees/${TP}/start`, { method: 'POST', body: { leafId: tipP, stage, kind }, raw: true });
  const type = res.headers.get('content-type') ?? '';
  const text = await res.text();
  const parse = (line) => { try { return JSON.parse(line); } catch { return { _text: line }; } };
  return /ndjson/.test(type) ? { status: res.status, chunks: text.split('\n').filter(Boolean).map(parse), json: {} } : { status: res.status, chunks: [], json: parse(text) };
};
let stP = await startP(2, 'signal');
const lastP = stP.chunks.at(-1) ?? {};
const startCard = (lastP.events ?? []).find((e) => e.body.type === 'card.pencilled');
ok('a5: a start is given on the Frame page: streamed, then one pencilled starting idea from the agent',
  stP.status === 200 && lastP.done === true && lastP.engine === 'offline' && (lastP.events ?? []).map((e) => e.body.type).join() === 'help.asked,ai.asked,card.pencilled'
    && startCard?.actor === 'ai' && startCard.body.role === 'starter' && startCard.body.card.kind === 'signal' && stP.chunks.slice(0, -1).map((x) => x.delta).join('') === startCard.body.card.text,
  `${stP.status} ${JSON.stringify(stP.json)} ${JSON.stringify(lastP).slice(0, 300)}`);
if (startCard) {
  rP = await evP([{ type: 'card.inked', cardId: startCard.body.card.id, holdMs: 700 }]);
  const noReason = rP.status;
  rP = await evP([{ type: 'card.inked', cardId: startCard.body.card.id, holdMs: 700, reason: 'It is the thing we would actually notice in the flat' }]);
  ok('a5: the start is inked with a reason, and not without one', noReason === 400 && rP.status === 200, `${noReason} then ${rP.status} ${JSON.stringify(rP.json).slice(0, 200)}`);
}

// Shape by voice, then the Sketch page: one screen of the student's own, and the sketcher draws the rest.
await mark('ap', { stage: 3, kind: 'approach', text: 'A small web app that shows whose turn it is and passes the turn on by itself' });
await mark('f1', { stage: 4, kind: 'feature', text: 'Show whose turn it is this week', spoken: true });
await mark('f1d', { stage: 4, kind: 'done', parentId: p5.f1, text: 'One name and the day the turn ends, without tapping anything', spoken: true });
await mark('f2', { stage: 4, kind: 'feature', text: 'Tick off a plant when it is watered', spoken: true });
await mark('f3', { stage: 4, kind: 'feature', text: 'Give each plant its own gap between waterings' });
rP = await aiP('sketcher', 5);
ok('a5: the sketcher waits for one screen of the student\'s own', rP.status === 403 && /screen of your own/.test(rP.json.error ?? ''), `${rP.status} ${JSON.stringify(rP.json)}`);
rP = await mark('s1', { stage: 5, kind: 'screen', text: 'This week', isStart: true, shows: [p5.f1],
  wire: { device: 'phone', els: [{ id: 'e1', type: 'heading', label: 'This week' }, { id: 'e2', type: 'text', label: 'Whose turn' }, { id: 'e3', type: 'button', label: 'Watered' }] } });
rP = await aiP('sketcher', 5);
const drawn = (rP.json.events ?? []).filter((e) => e.body.type === 'card.pencilled');
const drawnShows = new Set(drawn.flatMap((e) => e.body.card.shows ?? []));
ok('a5: …then sketches screens, in pencil, for the features no screen shows yet — wireframes with their parts',
  rP.status === 200 && rP.json.engine === 'offline' && drawn.length >= 1 && drawn.length <= 2
    && drawn.every((e) => e.actor === 'ai' && e.body.role === 'sketcher' && e.body.card.kind === 'screen' && e.body.card.wire?.els?.length >= 3 && !e.body.card.isStart && !e.body.card.parentId)
    && !drawnShows.has(p5.f1) && (drawnShows.has(p5.f2) || drawnShows.has(p5.f3)),
  `${rP.status} ${JSON.stringify(rP.json).slice(0, 500)}`);

if (drawn[0]) {
  rP = await evP([{ type: 'card.inked', cardId: drawn[0].body.card.id, holdMs: 640 }]);
  ok('a5: a sketched screen is inked as the agent drew it, and carries the tick', rP.status === 200, `${rP.status} ${JSON.stringify(rP.json).slice(0, 200)}`);
}

// What the record says: the spoken marks are the student's own; what was inked from the agent is the agent's.
// (A "how you'd know" line is not a decision, so the start taken on it is counted with the help asked for.)
tp = (await call(`/api/trees/${TP}`)).json;
cookie = prof5;
const orchP = (await call('/api/assignments/a5/orchard')).json;
const rowP = (orchP.rows ?? []).find((x) => x.meta.id === TP);
const spokenWritten = tp.events.filter((e) => e.body.type === 'card.written' && e.body.card.spoken);
ok('a5: six marks said aloud are on the record as the student\'s — none of them counted as the agent\'s',
  spokenWritten.length === 6 && spokenWritten.every((e) => e.actor === 'student') && rowP?.summary?.spoken === 6 && rowP.summary.takenFromAi === 1 && rowP.summary.taken.sketched === 1
    && /Took 1 from the agent as written: 1 was sketched from the student's features\./.test(rowP.summary.sentence),
  JSON.stringify(rowP?.summary).slice(0, 500));
ok('a5: the start that was asked for and inked is on the record as help asked for, and the skeptic\'s question as asked and answered',
  rowP?.summary?.help?.starts === 1 && rowP.summary.help.startsInked === 1 && rowP.summary.skeptic?.inked === 1 && rowP.summary.skeptic.answered === 1,
  JSON.stringify([rowP?.summary?.help, rowP?.summary?.skeptic]));
ok('a5: every pencil mark on the record was written by the agent, and nothing of the agent\'s was born in ink',
  tp.events.filter((e) => e.body.type === 'card.pencilled').length === skP.length + 1 + drawn.length && tp.events.filter((e) => e.actor === 'ai').every((e) => ['ai.asked', 'help.asked', 'card.pencilled'].includes(e.body.type)),
  JSON.stringify(tp.events.filter((e) => e.actor === 'ai').map((e) => e.body.type)));

// The finished sheet seeded on it: Ana's.
const rowA5 = (orchP.rows ?? []).find((x) => x.meta.studentId === 'u-ana');
ok('seed: Ana\'s practice sheet is handed in with every check met — spoken marks, and each of the agent\'s moves, on its record',
  !!rowA5?.meta.submittedAt && rowA5.checksPassed === 15 && rowA5.checksTotal === 15 && rowA5.summary.spoken === 8 && rowA5.summary.takenFromAi === 2
    && rowA5.summary.taken.sketched === 1 && rowA5.summary.taken.started === 1 && rowA5.summary.skeptic.answered === 1 && rowA5.read === true,
  JSON.stringify([rowA5?.checksPassed, rowA5?.checksTotal, rowA5?.summary?.sentence, rowA5?.read]));
ok('seed: the other four students have no sheet on it — theirs are the blank ones',
  (orchP.rows ?? []).filter((x) => x.meta?.id).map((x) => x.meta.studentId).sort().join() === 'u-ana,u-farah', JSON.stringify((orchP.rows ?? []).map((x) => x.meta?.studentId)));
cookie = farah5;
v = await call(`/api/trees/${TP}/verify`);
ok('a5: chain verifies at the end', v.json.ok === true, JSON.stringify(v.json));

console.log(failures ? `\n${failures} failure(s)` : '\nall good');
process.exit(failures ? 1 : 0);
