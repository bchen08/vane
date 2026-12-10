/**
 * Signing keys and LTI constants.
 *
 * Two independent RS256 keypairs live here: one for the mock platform ("Schoolhouse", signs id_tokens)
 * and one for the tool (Grove, signs OAuth client assertions for AGS). Each side only ever reads the
 * other's *public* key, and only over HTTP via its JWKS URL — never through this module — so the
 * platform can be swapped for a real LMS by changing configuration.
 *
 * Keys are generated on first use and persisted as JWK JSON in the kv table ('lms.key', 'tool.key').
 */
import { randomBytes } from 'node:crypto';
import { exportJWK, generateKeyPair, importJWK, type JWK } from 'jose';
import { kvGet, kvSet } from './db';

export const PORT = process.env.GROVE_PORT ?? '4747';
export const BASE = `http://localhost:${PORT}`;
/** Alias — the spec text calls it `base`. */
export const base = BASE;

// ── The mock platform's identity (what Schoolhouse says about itself) ──
export const ISSUER = `${BASE}/lms`;
export const CLIENT_ID = 'grove-local';
export const DEPLOYMENT_ID = 'schoolhouse-1';

/**
 * The tool's registration with *a* platform. Defaults point at Schoolhouse; pointing Grove at Canvas
 * (or any LTI 1.3 platform) means setting these, not editing code.
 */
export const PLATFORM = {
  name: process.env.GROVE_LTI_PLATFORM_NAME ?? 'Schoolhouse',
  issuer: process.env.GROVE_LTI_ISSUER ?? ISSUER,
  clientId: process.env.GROVE_LTI_CLIENT_ID ?? CLIENT_ID,
  deploymentId: process.env.GROVE_LTI_DEPLOYMENT_ID ?? DEPLOYMENT_ID,
  authUrl: process.env.GROVE_LTI_AUTH_URL ?? `${ISSUER}/auth`,
  jwksUrl: process.env.GROVE_LTI_JWKS_URL ?? `${ISSUER}/jwks`,
  tokenUrl: process.env.GROVE_LTI_TOKEN_URL ?? `${ISSUER}/token`,
} as const;

/** The tool's own URLs. */
export const TOOL = {
  loginUrl: `${BASE}/lti/login`,
  launchUrl: `${BASE}/lti/launch`,
  jwksUrl: `${BASE}/lti/jwks`,
} as const;

export const LTI_CLAIM = 'https://purl.imsglobal.org/spec/lti/claim/';
export const AGS_CLAIM = 'https://purl.imsglobal.org/spec/lti-ags/claim/endpoint';
export const AGS_SCOPE = {
  lineitem: 'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem',
  score: 'https://purl.imsglobal.org/spec/lti-ags/scope/score',
  result: 'https://purl.imsglobal.org/spec/lti-ags/scope/result.readonly',
} as const;
export const ROLE_INSTRUCTOR = 'http://purl.imsglobal.org/vocab/lis/v2/membership#Instructor';
export const ROLE_LEARNER = 'http://purl.imsglobal.org/vocab/lis/v2/membership#Learner';

// ───────────────────────── Keys ─────────────────────────

export type KeyOwner = 'lms' | 'tool';
export type PrivateKey = Awaited<ReturnType<typeof importJWK>>;
export interface SigningKey { kid: string; alg: 'RS256'; privateKey: PrivateKey; publicJwk: JWK }

interface StoredKey { kid: string; privateJwk: JWK; publicJwk: JWK }

const loaded = new Map<KeyOwner, Promise<SigningKey>>();

function readStored(owner: KeyOwner): StoredKey | null {
  const raw = kvGet(`${owner}.key`);
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Partial<StoredKey>;
    if (s && typeof s.kid === 'string' && s.privateJwk && s.publicJwk) return s as StoredKey;
  } catch { /* unreadable → regenerate */ }
  return null;
}

async function load(owner: KeyOwner): Promise<SigningKey> {
  let stored = readStored(owner);
  if (!stored) {
    const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true, modulusLength: 2048 });
    const kid = `${owner}-${randomBytes(6).toString('hex')}`;
    const pub = await exportJWK(publicKey);
    const priv = await exportJWK(privateKey);
    const fresh: StoredKey = {
      kid,
      privateJwk: { ...priv, kid, alg: 'RS256', use: 'sig' },
      publicJwk: { kty: pub.kty, n: pub.n, e: pub.e, kid, alg: 'RS256', use: 'sig' },
    };
    // Another caller (or process) may have written one while we were generating: first write wins.
    stored = readStored(owner);
    if (!stored) { kvSet(`${owner}.key`, JSON.stringify(fresh)); stored = fresh; }
  }
  const privateKey = await importJWK(stored.privateJwk, 'RS256');
  return { kid: stored.kid, alg: 'RS256', privateKey, publicJwk: stored.publicJwk };
}

/** The private signing key (with its kid) for one side. Generated and persisted on first use. */
export function signingKey(owner: KeyOwner): Promise<SigningKey> {
  let p = loaded.get(owner);
  if (!p) {
    p = load(owner);
    loaded.set(owner, p);
    p.catch(() => loaded.delete(owner));
  }
  return p;
}

export async function getPrivateKey(owner: KeyOwner): Promise<PrivateKey> {
  return (await signingKey(owner)).privateKey;
}

/** Public JWKS document for one side: `{ keys: [{ kty, n, e, kid, alg: 'RS256', use: 'sig' }] }`. */
export async function publicJwks(owner: KeyOwner): Promise<{ keys: JWK[] }> {
  return { keys: [(await signingKey(owner)).publicJwk] };
}

export const platformKey = (): Promise<SigningKey> => signingKey('lms');
export const toolKey = (): Promise<SigningKey> => signingKey('tool');
export const platformJwks = (): Promise<{ keys: JWK[] }> => publicJwks('lms');
export const toolJwks = (): Promise<{ keys: JWK[] }> => publicJwks('tool');
