import { beforeAll, describe, expect, it } from 'vitest';
import { createLocalJWKSet, jwtVerify } from 'jose';
import type { Assignment, User } from '../shared/types';

// A throwaway database, set before anything imports ./db.
process.env.GROVE_DB = `/private/tmp/claude-501/s/137412766652/scratchpad/lti-test-${process.pid}-${Date.now()}.db`;

let keys: typeof import('./keys');
let lms: typeof import('./lms');

beforeAll(async () => {
  keys = await import('./keys');
  lms = await import('./lms');
});

const LTI = 'https://purl.imsglobal.org/spec/lti/claim/';
const student: User = { id: 'u-ana', name: 'Ana Reyes', email: 'ana@example.test', role: 'student' };
const assignment = {
  id: 'a-spec', courseId: 'c-101', courseTitle: 'Software Design', title: 'Grow an idea into a spec', brief: 'Brief.',
  maxPoints: 100, settings: {},
} as unknown as Assignment;

describe('LTI keys and id_token', () => {
  it('keeps two separate keypairs, stable across calls, and publishes only public parts', async () => {
    const a = await keys.platformKey();
    const b = await keys.platformKey();
    const tool = await keys.toolKey();
    expect(a.kid).toBe(b.kid);
    expect(tool.kid).not.toBe(a.kid);
    const { keys: [jwk] } = await keys.platformJwks();
    expect(jwk).toMatchObject({ kty: 'RSA', kid: a.kid, alg: 'RS256', use: 'sig' });
    expect(jwk.d).toBeUndefined();
    expect(jwk.n).not.toBe((await keys.toolJwks()).keys[0].n);
  });

  it('builds an id_token the tool can verify against the platform JWKS', async () => {
    const token = await lms.buildIdToken({ user: student, assignment, nonce: 'n-1' });
    const { payload, protectedHeader } = await jwtVerify(token, createLocalJWKSet(await keys.platformJwks()), {
      issuer: keys.ISSUER, audience: keys.CLIENT_ID, algorithms: ['RS256'],
    });
    expect(protectedHeader.kid).toBe((await keys.platformKey()).kid);
    expect(payload.sub).toBe('u-ana');
    expect(payload.nonce).toBe('n-1');
    expect(payload[`${LTI}message_type`]).toBe('LtiResourceLinkRequest');
    expect(payload[`${LTI}version`]).toBe('1.3.0');
    expect(payload[`${LTI}deployment_id`]).toBe(keys.DEPLOYMENT_ID);
    expect(payload[`${LTI}roles`]).toEqual(['http://purl.imsglobal.org/vocab/lis/v2/membership#Learner']);
    expect(payload[`${LTI}custom`]).toEqual({ grove_assignment: 'a-spec' });
    expect(payload[keys.AGS_CLAIM]).toMatchObject({ lineitem: `${keys.BASE}/lms/ags/lineitems/a-spec` });
  });

  it('is rejected when checked against the wrong key or the wrong audience', async () => {
    const token = await lms.buildIdToken({ user: student, assignment, nonce: 'n-2' });
    await expect(jwtVerify(token, createLocalJWKSet(await keys.toolJwks()), { issuer: keys.ISSUER, audience: keys.CLIENT_ID })).rejects.toThrow();
    await expect(jwtVerify(token, createLocalJWKSet(await keys.platformJwks()), { issuer: keys.ISSUER, audience: 'someone-else' })).rejects.toThrow();
  });
});
