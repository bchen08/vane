/**
 * "Schoolhouse" — a local mock LMS that plays the LTI 1.3 PLATFORM faithfully:
 * OIDC auth endpoint, signed id_tokens, JWKS, OAuth2 client-credentials token endpoint, and the
 * AGS score service. Grove (the tool, server/lti.ts) talks to it only through those endpoints.
 *
 * It owns one table: lms_scores (every score Grove has posted; history kept, latest wins for display).
 */
import express, { Router, type Request, type Response } from 'express';
import { randomBytes } from 'node:crypto';
import { SignJWT, createLocalJWKSet, createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyOptions } from 'jose';
import { db, getAssignment, getUser, listAssignments, listUsers } from './db';
import {
  AGS_CLAIM, AGS_SCOPE, BASE, CLIENT_ID, DEPLOYMENT_ID, ISSUER, LTI_CLAIM, ROLE_INSTRUCTOR, ROLE_LEARNER,
  platformJwks, platformKey, toolJwks,
} from './keys';
import type { Assignment, User } from '../shared/types';

db.exec(`CREATE TABLE IF NOT EXISTS lms_scores (
  assignmentId TEXT NOT NULL,
  userId TEXT NOT NULL,
  json TEXT NOT NULL,
  at TEXT NOT NULL
)`);

const LAUNCH_URL = `${BASE}/lti/launch`;
const TOKEN_URL = `${ISSUER}/token`;
const SCORE_TYPE = 'application/vnd.ims.lis.v1.score+json';
const ASSERTION_TYPE = 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer';
const SUPPORTED_SCOPES: string[] = [AGS_SCOPE.lineitem, AGS_SCOPE.score, AGS_SCOPE.result];
const COOKIE = 'lms_user';
const COOKIE_PATH = '/lms';

// ───────────────────────── small helpers ─────────────────────────

function esc(v: unknown): string {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}
function str(v: unknown): string { return typeof v === 'string' ? v : ''; }
function param(req: Request, name: string): string {
  const body = (req.body ?? {}) as Record<string, unknown>;
  return str(body[name]) || str((req.query as Record<string, unknown>)[name]);
}
function readCookie(req: Request, name: string): string | null {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i < 0 || part.slice(0, i).trim() !== name) continue;
    const raw = part.slice(i + 1).trim();
    try { return decodeURIComponent(raw); } catch { return raw; }
  }
  return null;
}
function currentUser(req: Request): User | null {
  const id = readCookie(req, COOKIE);
  return id ? getUser(id) : null;
}
function people(): User[] {
  const all = listUsers();
  return [...all.filter((u) => u.role === 'instructor'), ...all.filter((u) => u.role !== 'instructor')];
}
function firstCourse(): { first: Assignment; all: Assignment[] } | null {
  const list = listAssignments();
  if (!list.length) return null;
  return { first: list[0], all: list.filter((a) => a.courseId === list[0].courseId) };
}
function when(iso: string | undefined | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

// ───────────────────────── scores ─────────────────────────

export interface AgsScore {
  userId: string;
  scoreGiven?: number;
  scoreMaximum?: number;
  activityProgress: string;
  gradingProgress: string;
  timestamp: string;
  comment?: string;
}
interface StoredScore { score: AgsScore; at: string }

/** Every score posted for one student on one assignment, oldest first. */
function scoresFor(assignmentId: string, userId: string): StoredScore[] {
  const rows = db.prepare('SELECT json, at FROM lms_scores WHERE assignmentId = ? AND userId = ? ORDER BY rowid ASC')
    .all(assignmentId, userId) as unknown as { json: string; at: string }[];
  const out: StoredScore[] = [];
  for (const r of rows) {
    try { out.push({ score: JSON.parse(r.json) as AgsScore, at: r.at }); } catch { /* skip unreadable row */ }
  }
  return out;
}

const ANCHOR_RE = /grove-head:\s*([0-9a-f]{6,64})/i;

interface Standing {
  status: string;            // "Handed in — waiting to be graded"
  raw: string;               // "Submitted / PendingManual"
  grade: string;             // "82 / 100" or ''
  comment: string;
  anchor: string | null;     // most recent grove-head hash seen in any comment
  anchorAt: string | null;
  at: string | null;
  updates: number;
}
function standing(assignmentId: string, userId: string): Standing {
  const history = scoresFor(assignmentId, userId);
  const last = history[history.length - 1];
  if (!last) return { status: 'Not handed in', raw: '', grade: '', comment: '', anchor: null, anchorAt: null, at: null, updates: 0 };
  const s = last.score;
  let status: string;
  if (s.gradingProgress === 'FullyGraded') status = 'Graded';
  else if (s.activityProgress === 'Submitted' || s.activityProgress === 'Completed') {
    status = s.gradingProgress === 'Failed' ? 'Handed in — grading failed' : 'Handed in — waiting to be graded';
  } else if (s.activityProgress === 'InProgress' || s.activityProgress === 'Started') status = 'In progress';
  else if (s.activityProgress === 'Initialized') status = 'Not handed in';
  else status = `${s.activityProgress} / ${s.gradingProgress}`;
  const grade = typeof s.scoreGiven === 'number' && s.gradingProgress !== 'NotReady'
    ? `${s.scoreGiven} / ${s.scoreMaximum ?? ''}`.trim() : '';
  let anchor: string | null = null; let anchorAt: string | null = null;
  for (let i = history.length - 1; i >= 0; i--) {
    const m = ANCHOR_RE.exec(history[i].score.comment ?? '');
    if (m) { anchor = m[1]; anchorAt = history[i].score.timestamp || history[i].at; break; }
  }
  return {
    status, raw: `${s.activityProgress} / ${s.gradingProgress}`, grade, comment: s.comment ?? '',
    anchor, anchorAt, at: s.timestamp || last.at, updates: history.length,
  };
}

/** Escape a comment, setting any `grove-head:<hash>` anchor in mono. */
function commentHtml(comment: string): string {
  if (!comment) return '';
  const m = ANCHOR_RE.exec(comment);
  if (!m) return esc(comment);
  const before = comment.slice(0, m.index); const after = comment.slice(m.index + m[0].length);
  return `${esc(before)}<code class="anchor" title="Hash of the student's record at hand-in">${esc(m[0])}</code>${esc(after)}`;
}

// ───────────────────────── page chrome ─────────────────────────

const CSS = `
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#1f2a37;background:#fff}
a{color:#1a5fb4}
a:focus-visible,button:focus-visible{outline:3px solid #f5a623;outline-offset:2px}
.bar{background:#1b4f8f;color:#fff;display:flex;align-items:center;gap:20px;padding:0 24px;height:52px}
.bar .name{font-weight:700;font-size:17px;letter-spacing:.01em;color:#fff;text-decoration:none}
.bar .who{margin-left:auto;font-size:14px;display:flex;gap:14px;align-items:center}
.bar .who a{color:#dbe8f8}
.sub{border-bottom:1px solid #d5dbe3;background:#f5f7fa;padding:0 24px;display:flex;gap:22px;font-size:14px}
.sub a{display:block;padding:10px 0;color:#34404f;text-decoration:none;border-bottom:3px solid transparent}
.sub a[aria-current="page"]{border-bottom-color:#1b4f8f;color:#12233a;font-weight:600}
main{max-width:920px;margin:0 auto;padding:28px 24px 64px}
.crumbs{font-size:13px;color:#5b6777;margin:0 0 6px}
h1{font-size:24px;line-height:1.25;margin:0 0 20px;font-weight:600}
h2{font-size:17px;margin:28px 0 10px;font-weight:600}
.quiet{color:#5b6777;font-size:13px}
.panel{border:1px solid #d5dbe3;border-radius:4px;padding:18px 20px;margin:0 0 16px}
.panel h3{margin:0 0 4px;font-size:17px;font-weight:600}
.panel p{margin:8px 0}
.facts{display:flex;flex-wrap:wrap;gap:6px 28px;margin:10px 0 14px;padding:0;list-style:none;font-size:14px;color:#34404f}
.facts b{font-weight:600;color:#1f2a37}
.btn{display:inline-block;font:inherit;font-weight:600;color:#fff;background:#1b4f8f;border:1px solid #163f73;border-radius:4px;padding:8px 16px;cursor:pointer;text-decoration:none}
.btn:hover{background:#163f73}
.people{list-style:none;margin:16px 0 0;padding:0;max-width:520px}
.people li{margin:0 0 8px}
.people button{display:block;width:100%;text-align:left;font:inherit;font-size:16px;padding:14px 16px;background:#fff;color:#1f2a37;border:1px solid #b9c2ce;border-radius:4px;cursor:pointer}
.people button:hover{background:#f0f5fb;border-color:#1b4f8f}
.people .role{color:#5b6777}
table{border-collapse:collapse;width:100%;font-size:14px}
th,td{text-align:left;padding:9px 12px;border-bottom:1px solid #dfe4ea;vertical-align:top}
th{background:#f5f7fa;font-weight:600;font-size:13px;color:#34404f;border-top:1px solid #d5dbe3}
td.num{white-space:nowrap;font-variant-numeric:tabular-nums}
code,.anchor{font:12.5px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.anchor{background:#f1f3f6;border:1px solid #dfe4ea;border-radius:3px;padding:1px 5px;word-break:break-all}
.status{font-weight:600}
.err{border-left:4px solid #b3261e;background:#fdf3f2;padding:14px 18px;border-radius:2px}
form.inline{display:inline}
`;

function page(o: { title: string; user?: User | null; nav?: 'course' | 'gradebook' | null; body: string }): string {
  const who = o.user
    ? `<div class="who"><span>${esc(o.user.name)} <span aria-hidden="true">·</span> ${esc(o.user.role)}</span><a href="/lms/logout">Sign out</a></div>`
    : '';
  const nav = o.user && o.nav
    ? `<nav class="sub" aria-label="Course"><a href="/lms/course"${o.nav === 'course' ? ' aria-current="page"' : ''}>Course home</a>` +
      `<a href="/lms/gradebook"${o.nav === 'gradebook' ? ' aria-current="page"' : ''}>${o.user.role === 'instructor' ? 'Gradebook' : 'My grades'}</a></nav>`
    : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)} — Schoolhouse</title><style>${CSS}</style></head>
<body><header class="bar"><a class="name" href="/lms">Schoolhouse</a>${who}</header>${nav}
<main>${o.body}</main></body></html>`;
}

function send(res: Response, html: string, status = 200): void {
  res.status(status).type('html').set('Cache-Control', 'no-store').send(html);
}
function fail(res: Response, status: number, what: string, user?: User | null): void {
  send(res, page({
    title: 'Something went wrong', user,
    body: `<h1>Schoolhouse could not do that</h1><div class="err"><p>${esc(what)}</p></div><p><a href="/lms/course">Back to the course</a></p>`,
  }), status);
}

// ───────────────────────── id_token ─────────────────────────

/** Build and sign the LTI 1.3 resource-link launch id_token for one person and one assignment. */
export async function buildIdToken(o: { user: User; assignment: Assignment; nonce: string }): Promise<string> {
  const { user, assignment: a, nonce } = o;
  const key = await platformKey();
  const claims: JWTPayload = {
    nonce,
    name: user.name,
    email: user.email,
    [`${LTI_CLAIM}message_type`]: 'LtiResourceLinkRequest',
    [`${LTI_CLAIM}version`]: '1.3.0',
    [`${LTI_CLAIM}deployment_id`]: DEPLOYMENT_ID,
    [`${LTI_CLAIM}target_link_uri`]: LAUNCH_URL,
    [`${LTI_CLAIM}resource_link`]: { id: a.id, title: a.title },
    [`${LTI_CLAIM}roles`]: [user.role === 'instructor' ? ROLE_INSTRUCTOR : ROLE_LEARNER],
    [`${LTI_CLAIM}context`]: { id: a.courseId, label: a.courseId, title: a.courseTitle },
    [`${LTI_CLAIM}custom`]: { grove_assignment: a.id },
    [`${LTI_CLAIM}launch_presentation`]: { return_url: `${BASE}/lms/course` },
    [AGS_CLAIM]: {
      scope: [AGS_SCOPE.lineitem, AGS_SCOPE.score, AGS_SCOPE.result],
      lineitems: `${BASE}/lms/ags/lineitems`,
      lineitem: `${BASE}/lms/ags/lineitems/${encodeURIComponent(a.id)}`,
    },
  };
  return new SignJWT(claims)
    .setProtectedHeader({ alg: 'RS256', kid: key.kid, typ: 'JWT' })
    .setIssuer(ISSUER)
    .setSubject(user.id)
    .setAudience(CLIENT_ID)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(key.privateKey);
}

// ───────────────────────── access tokens (in memory) ─────────────────────────

const accessTokens = new Map<string, { scope: string[]; exp: number }>();
const seenJti = new Map<string, number>();   // jti → exp (ms)

function sweep(): void {
  const now = Date.now();
  for (const [k, v] of accessTokens) if (v.exp <= now) accessTokens.delete(k);
  for (const [k, exp] of seenJti) if (exp <= now) seenJti.delete(k);
}

const remoteToolJwks = createRemoteJWKSet(new URL(`${BASE}/lti/jwks`), { timeoutDuration: 3000 });
const VERIFY_FAILURES = new Set([
  'ERR_JWT_CLAIM_VALIDATION_FAILED', 'ERR_JWT_EXPIRED', 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED',
  'ERR_JWT_INVALID', 'ERR_JWS_INVALID', 'ERR_JOSE_ALG_NOT_ALLOWED',
]);

/** Verify the tool's client assertion against the tool's published JWKS. */
async function verifyAssertion(jwt: string): Promise<JWTPayload> {
  const opts: JWTVerifyOptions = {
    issuer: CLIENT_ID, subject: CLIENT_ID, audience: [TOKEN_URL, ISSUER], algorithms: ['RS256'], clockTolerance: 5,
  };
  try {
    return (await jwtVerify(jwt, remoteToolJwks, opts)).payload;
  } catch (e) {
    if (VERIFY_FAILURES.has((e as { code?: string })?.code ?? '')) throw e;
    // The tool's JWKS URL could not be read (e.g. this app is not listening on BASE): use the registered key.
    return (await jwtVerify(jwt, createLocalJWKSet(await toolJwks()), opts)).payload;
  }
}

function requireBearer(req: Request, res: Response, scope: string): boolean {
  sweep();
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.authorization ?? '');
  const tok = m ? accessTokens.get(m[1].trim()) : undefined;
  if (!tok) {
    res.status(401).set('WWW-Authenticate', 'Bearer').json({ error: 'A valid access token is required.' });
    return false;
  }
  if (!tok.scope.includes(scope)) {
    res.status(403).json({ error: `The access token does not carry the scope ${scope}.` });
    return false;
  }
  return true;
}

// ───────────────────────── router ─────────────────────────

export const lmsRouter: Router = Router();

// Sign-in: pick a person. No passwords — this is a local mock.
lmsRouter.get('/lms', (req, res) => {
  const pick = str(req.query.user);
  if (pick) {
    const u = getUser(pick);
    if (!u) return fail(res, 404, 'Nobody with that id is enrolled here.');
    res.cookie(COOKIE, u.id, { httpOnly: true, sameSite: 'lax', path: COOKIE_PATH });
    return res.redirect(303, '/lms/course');
  }
  const list = people();
  const buttons = list.map((u) =>
    `<li><button type="submit" name="user" value="${esc(u.id)}">Continue as ${esc(u.name)} <span class="role">— ${esc(u.role)}</span></button></li>`).join('');
  const body = `<p class="crumbs">Sign in</p><h1>Who is using Schoolhouse?</h1>
${list.length
    ? `<form method="get" action="/lms"><ul class="people">${buttons}</ul></form>`
    : '<p>Nobody is enrolled yet. Run <code>npm run seed</code> and reload.</p>'}
<p class="quiet">This is a local stand-in for a school LMS, so there are no passwords.</p>`;
  send(res, page({ title: 'Sign in', body }));
});

lmsRouter.get('/lms/logout', (_req, res) => {
  res.clearCookie(COOKIE, { path: COOKIE_PATH });
  res.redirect(303, '/lms');
});

lmsRouter.get('/lms/course', (req, res) => {
  const user = currentUser(req);
  if (!user) return res.redirect(303, '/lms');
  const course = firstCourse();
  if (!course) {
    return send(res, page({ title: 'Course', user, nav: 'course', body: '<h1>No course yet</h1><p>Run <code>npm run seed</code> and reload.</p>' }));
  }
  const items = course.all.map((a) => {
    const facts = [`<li><b>${esc(a.maxPoints)}</b> points</li>`];
    if (a.dueAt) facts.push(`<li>Due <b>${esc(when(a.dueAt))}</b></li>`);
    let mine = '';
    if (user.role === 'student') {
      const st = standing(a.id, user.id);
      facts.push(`<li>Status: <b>${esc(st.status)}</b></li>`);
      if (st.grade) facts.push(`<li>Grade: <b>${esc(st.grade)}</b></li>`);
      if (st.comment && st.status === 'Graded') mine = `<p class="quiet">Comment: ${commentHtml(st.comment)}</p>`;
    }
    const hidden: Record<string, string> = {
      iss: ISSUER,
      login_hint: user.id,
      target_link_uri: LAUNCH_URL,
      lti_message_hint: a.id,
      client_id: CLIENT_ID,
      lti_deployment_id: DEPLOYMENT_ID,
    };
    const fields = Object.entries(hidden).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('');
    return `<section class="panel"><h3>${esc(a.title)}</h3>
${a.brief.split(/\n{2,}/).map((para) => `<p>${esc(para.trim())}</p>`).join('\n')}
<ul class="facts">${facts.join('')}</ul>${mine}
<form method="post" action="${esc(`${BASE}/lti/login`)}">${fields}<button class="btn" type="submit">Open in Grove</button></form></section>`;
  }).join('');
  const body = `<p class="crumbs">Courses <span aria-hidden="true">›</span> ${esc(course.first.courseTitle)}</p>
<h1>${esc(course.first.courseTitle)}</h1>
<h2>Assignments</h2>${items}
${user.role === 'instructor' ? '<p><a href="/lms/gradebook">Gradebook</a></p>' : ''}`;
  send(res, page({ title: course.first.courseTitle, user, nav: 'course', body }));
});

lmsRouter.get('/lms/gradebook', (req, res) => {
  const user = currentUser(req);
  if (!user) return res.redirect(303, '/lms');
  const course = firstCourse();
  if (!course) {
    return send(res, page({ title: 'Gradebook', user, nav: 'gradebook', body: '<h1>Gradebook</h1><p>No course yet.</p>' }));
  }
  const students = user.role === 'instructor' ? listUsers().filter((u) => u.role === 'student') : [user];
  const tables = course.all.map((a) => {
    const rows = students.map((s) => {
      const st = standing(a.id, s.id);
      const anchorNote = st.anchor && !ANCHOR_RE.test(st.comment)
        ? `<div class="quiet">Anchored at hand-in: <code class="anchor">grove-head:${esc(st.anchor)}</code></div>` : '';
      return `<tr><td>${esc(s.name)}</td>
<td><span class="status">${esc(st.status)}</span>${st.raw ? `<div class="quiet">${esc(st.raw)}</div>` : ''}</td>
<td class="num">${st.grade ? esc(st.grade) : `<span class="quiet">— / ${esc(a.maxPoints)}</span>`}</td>
<td>${commentHtml(st.comment)}${anchorNote}</td>
<td class="num">${st.at ? `${esc(when(st.at))}${st.updates > 1 ? `<div class="quiet">${st.updates} updates</div>` : ''}` : ''}</td></tr>`;
    }).join('');
    return `<h2>${esc(a.title)}</h2>
<table><thead><tr><th scope="col">Student</th><th scope="col">Submission</th><th scope="col">Score</th><th scope="col">Comment</th><th scope="col">Last update</th></tr></thead>
<tbody>${rows || '<tr><td colspan="5" class="quiet">No students enrolled.</td></tr>'}</tbody></table>`;
  }).join('');
  const title = user.role === 'instructor' ? 'Gradebook' : 'My grades';
  const body = `<p class="crumbs">Courses <span aria-hidden="true">›</span> ${esc(course.first.courseTitle)} <span aria-hidden="true">›</span> ${title}</p>
<h1>${title}</h1>${tables}
<p class="quiet">Scores arrive from Grove through the LTI Assignment and Grade Services.</p>`;
  send(res, page({ title, user, nav: 'gradebook', body }));
});

// OIDC authentication endpoint (LTI 1.3 step 2 → 3).
lmsRouter.get('/lms/auth', async (req, res) => {
  const user = currentUser(req);
  const q = (name: string) => str(req.query[name]);
  if (q('client_id') !== CLIENT_ID) return fail(res, 400, 'Unknown client_id: this tool is not registered with Schoolhouse.', user);
  if (q('redirect_uri') !== LAUNCH_URL) return fail(res, 400, 'The redirect_uri is not one registered for this tool.', user);
  if (!q('scope').split(/\s+/).includes('openid')) return fail(res, 400, 'The scope must be openid.', user);
  if (q('response_type') !== 'id_token') return fail(res, 400, 'The response_type must be id_token.', user);
  if (q('response_mode') !== 'form_post') return fail(res, 400, 'The response_mode must be form_post.', user);
  if (!q('nonce')) return fail(res, 400, 'The request is missing a nonce.', user);
  if (!q('state')) return fail(res, 400, 'The request is missing state.', user);
  if (!user) return fail(res, 401, 'You are not signed in to Schoolhouse. Sign in and open the assignment again.');
  if (q('login_hint') !== user.id) return fail(res, 403, 'The login_hint does not match the person signed in to Schoolhouse.', user);
  const hint = q('lti_message_hint');
  const assignment = hint ? getAssignment(hint) : (firstCourse()?.first ?? null);
  if (!assignment) return fail(res, 404, 'That assignment does not exist in Schoolhouse.', user);

  const idToken = await buildIdToken({ user, assignment, nonce: q('nonce') });
  res.status(200).type('html').set('Cache-Control', 'no-store').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Opening Grove — Schoolhouse</title>
<style>body{font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;color:#34404f;margin:48px}</style></head>
<body><form id="f" method="post" action="${esc(LAUNCH_URL)}">
<input type="hidden" name="id_token" value="${esc(idToken)}">
<input type="hidden" name="state" value="${esc(q('state'))}">
<p>Opening Grove…</p><noscript><button type="submit">Continue to Grove</button></noscript>
</form><script>document.getElementById('f').submit()</script></body></html>`);
});

lmsRouter.get('/lms/jwks', async (_req, res) => {
  res.set('Cache-Control', 'no-store').json(await platformJwks());
});

// OAuth2 client-credentials grant with a signed JWT client assertion (RFC 7523), as LTI AGS requires.
lmsRouter.post('/lms/token', express.urlencoded({ extended: false }), async (req, res) => {
  const b = (name: string) => param(req, name);
  const bad = (status: number, error: string, description: string) =>
    res.status(status).set('Cache-Control', 'no-store').json({ error, error_description: description });
  if (b('grant_type') !== 'client_credentials') return bad(400, 'unsupported_grant_type', 'grant_type must be client_credentials.');
  if (b('client_assertion_type') !== ASSERTION_TYPE) return bad(400, 'invalid_request', `client_assertion_type must be ${ASSERTION_TYPE}.`);
  if (!b('client_assertion')) return bad(400, 'invalid_request', 'client_assertion is missing.');
  let payload: JWTPayload;
  try {
    payload = await verifyAssertion(b('client_assertion'));
  } catch (e) {
    return bad(401, 'invalid_client', `The client assertion was not accepted: ${(e as Error).message}`);
  }
  sweep();
  if (!payload.jti || !payload.exp) return bad(401, 'invalid_client', 'The client assertion needs a jti and an exp.');
  if (seenJti.has(payload.jti)) return bad(401, 'invalid_client', 'This client assertion has already been used.');
  seenJti.set(payload.jti, payload.exp * 1000 + 10_000);
  const asked = b('scope').split(/\s+/).filter(Boolean);
  const scope = asked.filter((s) => SUPPORTED_SCOPES.includes(s));
  if (!scope.length) return bad(400, 'invalid_scope', 'Ask for at least one Assignment and Grade Services scope.');
  const token = randomBytes(32).toString('base64url');
  accessTokens.set(token, { scope, exp: Date.now() + 3600_000 });
  res.set('Cache-Control', 'no-store').json({ access_token: token, token_type: 'Bearer', expires_in: 3600, scope: scope.join(' ') });
});

// AGS: score publish.
lmsRouter.post('/lms/ags/lineitems/:id/scores', express.json({ type: SCORE_TYPE }), (req, res) => {
  if (!requireBearer(req, res, AGS_SCOPE.score)) return;
  if (!req.is(SCORE_TYPE)) return void res.status(415).json({ error: `Content-Type must be ${SCORE_TYPE}.` });
  const assignment = getAssignment(String(req.params.id));
  if (!assignment) return void res.status(404).json({ error: 'No such line item.' });
  const s = (req.body ?? {}) as Partial<AgsScore>;
  const missing = (['userId', 'activityProgress', 'gradingProgress', 'timestamp'] as const).filter((k) => typeof s[k] !== 'string' || !s[k]);
  if (missing.length) return void res.status(400).json({ error: `The score is missing ${missing.join(', ')}.` });
  if (s.scoreGiven !== undefined && (typeof s.scoreGiven !== 'number' || typeof s.scoreMaximum !== 'number' || !(s.scoreMaximum > 0))) {
    return void res.status(400).json({ error: 'scoreGiven needs a numeric scoreGiven and a positive scoreMaximum.' });
  }
  if (Number.isNaN(Date.parse(s.timestamp as string))) return void res.status(400).json({ error: 'timestamp must be an ISO 8601 date-time.' });
  if (!getUser(s.userId as string)) return void res.status(404).json({ error: 'No such user in this course.' });
  db.prepare('INSERT INTO lms_scores (assignmentId, userId, json, at) VALUES (?, ?, ?, ?)')
    .run(assignment.id, s.userId as string, JSON.stringify(s), new Date().toISOString());
  res.status(200).json({ resultUrl: `${BASE}/lms/ags/lineitems/${encodeURIComponent(assignment.id)}/results?user_id=${encodeURIComponent(s.userId as string)}` });
});

// AGS: line item + results (read-only), so a tool can read back what the platform holds.
lmsRouter.get('/lms/ags/lineitems/:id', (req, res) => {
  if (!requireBearer(req, res, AGS_SCOPE.lineitem)) return;
  const a = getAssignment(String(req.params.id));
  if (!a) return void res.status(404).json({ error: 'No such line item.' });
  res.type('application/vnd.ims.lis.v2.lineitem+json').send(JSON.stringify({
    id: `${BASE}/lms/ags/lineitems/${encodeURIComponent(a.id)}`,
    scoreMaximum: a.maxPoints, label: a.title, resourceLinkId: a.id, ...(a.dueAt ? { endDateTime: a.dueAt } : {}),
  }));
});

lmsRouter.get('/lms/ags/lineitems/:id/results', (req, res) => {
  if (!requireBearer(req, res, AGS_SCOPE.result)) return;
  const a = getAssignment(String(req.params.id));
  if (!a) return void res.status(404).json({ error: 'No such line item.' });
  const only = str(req.query.user_id);
  const lineitem = `${BASE}/lms/ags/lineitems/${encodeURIComponent(a.id)}`;
  const results = listUsers()
    .filter((u) => u.role === 'student' && (!only || u.id === only))
    .flatMap((u) => {
      const last = scoresFor(a.id, u.id).pop();
      if (!last) return [];
      const s = last.score;
      return [{
        id: `${lineitem}/results/${encodeURIComponent(u.id)}`, scoreOf: lineitem, userId: u.id,
        ...(typeof s.scoreGiven === 'number' ? { resultScore: s.scoreGiven, resultMaximum: s.scoreMaximum } : {}),
        ...(s.comment ? { comment: s.comment } : {}),
      }];
    });
  res.type('application/vnd.ims.lis.v2.resultcontainer+json').send(JSON.stringify(results));
});
