import express from 'express';
import { exportJWK, generateKeyPair, createLocalJWKSet, SignJWT } from 'jose';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { requireAuth } from '@/server/http/auth';
import { errorHandler } from '@/server/http/errors';

const issuer = 'https://example.supabase.co/auth/v1';
const userId = '3f1a6c1e-8a6b-4c55-9d7e-2b1f0a9c4e11';
let app: express.Express;
let sign: (overrides?: { audience?: string; expires?: string; sub?: string }) => Promise<string>;

beforeAll(async () => {
  const { publicKey, privateKey } = await generateKeyPair('ES256');
  const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), alg: 'ES256' }] });
  sign = ({ audience = 'authenticated', expires = '5m', sub = userId } = {}) =>
    new SignJWT({})
      .setProtectedHeader({ alg: 'ES256' })
      .setSubject(sub)
      .setIssuer(issuer)
      .setAudience(audience)
      .setExpirationTime(expires)
      .sign(privateKey);
  app = express();
  app.get('/me', requireAuth({ issuer, keys }), (req, res) => void res.json(req.user));
  app.use(errorHandler);
});

const call = (token?: string) => {
  const req = request(app).get('/me');
  return token ? req.set('authorization', `Bearer ${token}`) : req;
};

describe('requireAuth', () => {
  it('accepts a valid token and takes the user ID from it', async () => {
    const res = await call(await sign());
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(userId);
  });

  it.each([
    ['no token', async () => undefined],
    ['a garbage token', async () => 'abc.def.ghi'],
    ['an expired token', () => sign({ expires: '-1m' })],
    ['the wrong audience', () => sign({ audience: 'anon' })],
    ['a subject that is not a user ID', () => sign({ sub: 'admin' })],
  ])('rejects %s', async (_name, makeToken) => {
    const res = await call(await makeToken());
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });
});
