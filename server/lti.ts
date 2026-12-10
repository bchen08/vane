/**
 * Grove as an LTI 1.3 TOOL: third-party-initiated login, launch validation, public JWKS, and
 * AGS score passback. It knows the platform only through PLATFORM (server/keys.ts) — issuer,
 * client id, deployment id and three URLs — and talks to it only over the protocol.
 */
import express, { Router, type Request, type Response } from 'express';
import { randomBytes, randomUUID } from 'node:crypto';
import { SignJWT, createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { getAssignment, getTreeFor, getTreeRow, kvGet, kvSet, upsertUser } from './db';
import { plantTree } from './events';
import { startSession } from './auth';
import { AGS_CLAIM, AGS_SCOPE, LTI_CLAIM, PLATFORM, TOOL, toolJwks, toolKey } from './keys';
import type { Role } from '../shared/types';

const STATE_COOKIE = 'lti_state';
const STATE_PATH = '/lti';
const STATE_TTL_MS = 10 * 60_000;
const SCORE_TYPE = 'application/vnd.ims.lis.v1.score+json';
const ASSERTION_TYPE = 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer';
/** A cross-site platform (a real LMS over https) needs SameSite=None; the local mock is same-site. */
const SECURE = TOOL.launchUrl.startsWith('https://');

// ───────────────────────── helpers ─────────────────────────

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
function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function errorPage(res: Response, status: number, what: string): void {
  const back = `${PLATFORM.issuer}`;
  res.status(status).type('html').set('Cache-Control', 'no-store').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Grove could not open</title>
<style>body{margin:0;background:#f6f3ec;color:#1c2333;font:17px/1.55 Georgia,"Times New Roman",serif}
main{max-width:34rem;margin:14vh auto 0;padding:0 1.5rem}h1{font-size:1.5rem;font-weight:500;margin:0 0 .75rem}
p{margin:.5rem 0}.what{border-left:2px solid #a4532a;padding-left:.9rem;margin:1rem 0}a{color:inherit}</style></head>
<body><main><h1>Grove could not open from ${esc(PLATFORM.name)}.</h1>
<p class="what">${esc(what)}</p>
<p>Go back to <a href="${esc(back)}">${esc(PLATFORM.name)}</a> and open the assignment again.</p></main></body></html>`);
}

// ───────────────────────── login state (memory + cookie) ─────────────────────────

const pending = new Map<string, { nonce: string; exp: number }>();
const usedNonces = new Map<string, number>();   // nonce → forget-after (ms)

function sweep(): void {
  const now = Date.now();
  for (const [k, v] of pending) if (v.exp <= now) pending.delete(k);
  for (const [k, exp] of usedNonces) if (exp <= now) usedNonces.delete(k);
}

const platformJwks = createRemoteJWKSet(new URL(PLATFORM.jwksUrl), { timeoutDuration: 5000 });

// ───────────────────────── router ─────────────────────────

export const ltiRouter: Router = Router();
const form = express.urlencoded({ extended: false });

// Step 1 — third-party-initiated login. The platform sends the browser here; we send it to the platform's auth endpoint.
function login(req: Request, res: Response): void {
  const iss = param(req, 'iss');
  const loginHint = param(req, 'login_hint');
  const target = param(req, 'target_link_uri');
  const messageHint = param(req, 'lti_message_hint');
  const clientId = param(req, 'client_id');
  const deployment = param(req, 'lti_deployment_id');
  if (!iss) return errorPage(res, 400, 'The login request did not say which LMS it came from (no iss).');
  if (iss !== PLATFORM.issuer) return errorPage(res, 400, `This LMS (${iss}) is not one Grove is registered with.`);
  if (clientId && clientId !== PLATFORM.clientId) return errorPage(res, 400, 'The login request named a client_id Grove does not recognise.');
  if (deployment && deployment !== PLATFORM.deploymentId) return errorPage(res, 400, 'The login request named a deployment Grove does not recognise.');
  if (!loginHint) return errorPage(res, 400, 'The login request did not say who is signing in (no login_hint).');
  if (!target) return errorPage(res, 400, 'The login request did not say what to open (no target_link_uri).');
  if (target !== TOOL.launchUrl) return errorPage(res, 400, 'The login request asked for a target_link_uri that is not Grove\'s launch address.');

  sweep();
  const state = randomBytes(24).toString('base64url');
  const nonce = randomBytes(24).toString('base64url');
  pending.set(state, { nonce, exp: Date.now() + STATE_TTL_MS });
  res.cookie(STATE_COOKIE, state, {
    httpOnly: true, path: STATE_PATH, maxAge: STATE_TTL_MS,
    sameSite: SECURE ? 'none' : 'lax', secure: SECURE,
  });

  const u = new URL(PLATFORM.authUrl);
  u.searchParams.set('scope', 'openid');
  u.searchParams.set('response_type', 'id_token');
  u.searchParams.set('response_mode', 'form_post');
  u.searchParams.set('prompt', 'none');
  u.searchParams.set('client_id', PLATFORM.clientId);
  u.searchParams.set('redirect_uri', TOOL.launchUrl);
  u.searchParams.set('login_hint', loginHint);
  if (messageHint) u.searchParams.set('lti_message_hint', messageHint);
  u.searchParams.set('state', state);
  u.searchParams.set('nonce', nonce);
  res.redirect(302, u.toString());
}
ltiRouter.get('/lti/login', login);
ltiRouter.post('/lti/login', form, login);

// Step 3 — the platform posts the signed id_token back through the browser.
ltiRouter.post('/lti/launch', form, async (req, res) => {
  try {
    const platformError = param(req, 'error');
    if (platformError) {
      return errorPage(res, 400, `${PLATFORM.name} refused the sign-in: ${param(req, 'error_description') || platformError}.`);
    }
    const state = param(req, 'state');
    const idToken = param(req, 'id_token');
    if (!state || !idToken) return errorPage(res, 400, 'The launch is missing its state or its id_token.');

    // state: must be the one this browser was given, and one we issued in the last ten minutes. Single use.
    sweep();
    const cookieState = readCookie(req, STATE_COOKIE);
    if (!cookieState || cookieState !== state) {
      return errorPage(res, 400, 'The launch state does not match this browser. It may have been started in another window, or cookies are blocked.');
    }
    const issued = pending.get(state);
    if (!issued) return errorPage(res, 400, 'The launch state is unknown or older than ten minutes.');
    pending.delete(state);
    res.clearCookie(STATE_COOKIE, { path: STATE_PATH });

    // signature (platform JWKS over HTTP), issuer, audience, expiry
    let claims: JWTPayload;
    try {
      ({ payload: claims } = await jwtVerify(idToken, platformJwks, {
        issuer: PLATFORM.issuer, audience: PLATFORM.clientId, algorithms: ['RS256'], clockTolerance: 5,
      }));
    } catch (e) {
      return errorPage(res, 401, `The id_token from ${PLATFORM.name} did not verify: ${(e as Error).message}.`);
    }
    if (Array.isArray(claims.aud) && claims.aud.length > 1 && claims.azp !== PLATFORM.clientId) {
      return errorPage(res, 401, 'The id_token is addressed to several tools and does not name Grove as the authorised party.');
    }

    // nonce: the one we issued with this state, never seen before
    const nonce = str(claims.nonce);
    if (!nonce || nonce !== issued.nonce) return errorPage(res, 401, 'The id_token nonce is not the one Grove issued for this launch.');
    if (usedNonces.has(nonce)) return errorPage(res, 401, 'This id_token has already been used.');
    usedNonces.set(nonce, Date.now() + 60 * 60_000);

    // LTI claims
    const lti = (name: string) => claims[`${LTI_CLAIM}${name}`];
    if (lti('deployment_id') !== PLATFORM.deploymentId) return errorPage(res, 401, 'The launch came from a deployment Grove is not installed in.');
    if (lti('message_type') !== 'LtiResourceLinkRequest') return errorPage(res, 400, 'Grove only opens resource-link launches (message_type was not LtiResourceLinkRequest).');
    if (lti('version') !== '1.3.0') return errorPage(res, 400, 'The launch is not LTI version 1.3.0.');
    const sub = str(claims.sub);
    if (!sub) return errorPage(res, 400, 'The launch did not say who is signing in (no sub).');

    const roles = Array.isArray(lti('roles')) ? (lti('roles') as unknown[]).map(str) : [];
    const teaches = roles.some((r) => /(membership|institution\/person|system\/person)#(Instructor|Administrator|ContentDeveloper|Faculty)$/.test(r)
      || /membership\/Instructor#/.test(r));
    const role: Role = teaches ? 'instructor' : 'student';

    const assignmentId = str(obj(lti('custom')).grove_assignment) || str(obj(lti('resource_link')).id);
    if (!assignmentId) return errorPage(res, 400, 'The launch did not say which assignment to open.');
    const assignment = getAssignment(assignmentId);
    if (!assignment) return errorPage(res, 404, `Grove has no assignment called “${assignmentId}”.`);

    const name = str(claims.name) || [str(claims.given_name), str(claims.family_name)].filter(Boolean).join(' ') || sub;
    upsertUser({ id: sub, name, email: str(claims.email), role });
    if (role === 'student' && !getTreeFor(assignment.id, sub)) plantTree(assignment.id, sub);

    const endpoint = obj(claims[AGS_CLAIM]);
    const lineitem = str(endpoint.lineitem);
    const scope = Array.isArray(endpoint.scope) ? (endpoint.scope as unknown[]).map(str).filter(Boolean) : [];
    const returnUrl = str(obj(lti('launch_presentation')).return_url) || undefined;

    startSession(res, {
      userId: sub, role, assignmentId: assignment.id, via: 'lti',
      ...(lineitem ? { ags: { lineitem, scope } } : {}),
      returnUrl,
    });
    if (lineitem) kvSet(`ags:${assignment.id}`, lineitem);
    res.redirect(303, '/');
  } catch (e) {
    errorPage(res, 500, `Something went wrong while opening the launch: ${(e as Error).message}`);
  }
});

ltiRouter.get('/lti/jwks', async (_req, res) => {
  res.set('Cache-Control', 'no-store').json(await toolJwks());
});

// ───────────────────────── AGS score passback ─────────────────────────

let cachedToken: { token: string; exp: number } | null = null;

async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.exp > Date.now() + 30_000) return cachedToken.token;
  const key = await toolKey();
  const assertion = await new SignJWT({})
    .setProtectedHeader({ alg: 'RS256', kid: key.kid, typ: 'JWT' })
    .setIssuer(PLATFORM.clientId)
    .setSubject(PLATFORM.clientId)
    .setAudience(PLATFORM.tokenUrl)
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(key.privateKey);
  const r = await fetch(PLATFORM.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_assertion_type: ASSERTION_TYPE,
      client_assertion: assertion,
      scope: AGS_SCOPE.score,
    }).toString(),
    signal: AbortSignal.timeout(8000),
  });
  const text = await r.text();
  let j: Record<string, unknown> = {};
  try { j = obj(JSON.parse(text)); } catch { /* not JSON */ }
  if (!r.ok || !str(j.access_token)) {
    throw new Error(`${PLATFORM.name} would not issue an access token (${r.status}): ${str(j.error_description) || str(j.error) || text.slice(0, 200) || 'no reason given'}`);
  }
  const ttl = typeof j.expires_in === 'number' ? j.expires_in : 300;
  cachedToken = { token: str(j.access_token), exp: Date.now() + ttl * 1000 };
  return cachedToken.token;
}

/** `${lineitem}/scores`, keeping any query string the platform put on the line item URL. */
function scoresUrl(lineitem: string): string {
  const u = new URL(lineitem);
  u.pathname = `${u.pathname.replace(/\/$/, '')}/scores`;
  return u.toString();
}

/**
 * Publish a score (or a submission with no score yet) for one tree to the LMS it was opened from.
 * Full AGS flow: signed client assertion → access token → POST score. Never throws.
 */
export async function publishScore(o: {
  treeId: string; userId: string; scoreGiven?: number; scoreMaximum: number;
  activityProgress: string; gradingProgress: string; comment?: string;
}): Promise<{ ok: boolean; detail: string }> {
  try {
    const row = getTreeRow(o.treeId);
    if (!row) return { ok: false, detail: 'That tree does not exist.' };
    const lineitem = kvGet(`ags:${row.assignmentId}`);
    if (!lineitem) return { ok: false, detail: 'This tree was not opened from an LMS yet.' };

    const body = {
      userId: o.userId,
      ...(typeof o.scoreGiven === 'number' ? { scoreGiven: o.scoreGiven } : {}),
      scoreMaximum: o.scoreMaximum,
      activityProgress: o.activityProgress,
      gradingProgress: o.gradingProgress,
      timestamp: new Date().toISOString(),
      ...(o.comment ? { comment: o.comment } : {}),
    };
    const post = async (token: string) => fetch(scoresUrl(lineitem), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': SCORE_TYPE, Accept: 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    let r = await post(await accessToken());
    if (r.status === 401) {            // token no longer known to the platform (e.g. it restarted): get a fresh one, once
      cachedToken = null;
      r = await post(await accessToken());
    }
    if (!r.ok) {
      const text = await r.text().catch(() => '');
      let why = text.slice(0, 200);
      try { const j = obj(JSON.parse(text)); why = str(j.error_description) || str(j.error) || why; } catch { /* keep text */ }
      return { ok: false, detail: `${PLATFORM.name} did not accept the score (${r.status}): ${why || 'no reason given'}` };
    }
    const what = typeof o.scoreGiven === 'number' ? `${o.gradingProgress} ${o.scoreGiven}/${o.scoreMaximum}` : `${o.activityProgress}, ${o.gradingProgress}`;
    return { ok: true, detail: `${PLATFORM.name} accepted the score (${what}).` };
  } catch (e) {
    const err = e as Error & { cause?: { code?: string } };
    const unreachable = err.name === 'TimeoutError' || err.name === 'AbortError' || err.message === 'fetch failed';
    return {
      ok: false,
      detail: unreachable ? `Could not reach ${PLATFORM.name} to send the score. Nothing was sent.` : (err.message || 'The score could not be sent.'),
    };
  }
}
