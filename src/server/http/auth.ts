import type { RequestHandler } from 'express';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';
import { HttpError } from './errors';

export interface AuthUser {
  id: string;
  email?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const claims = z.object({ sub: z.uuid(), email: z.string().optional() });

export function supabaseKeys(supabaseUrl: string): { issuer: string; keys: JWTVerifyGetKey } {
  const issuer = new URL('/auth/v1', supabaseUrl).toString();
  return { issuer, keys: createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`)) };
}

/** The user ID comes only from a verified token, never from the request body or URL. */
export function requireAuth({ issuer, keys }: { issuer: string; keys: JWTVerifyGetKey }): RequestHandler {
  return async (req, _res, next) => {
    const token = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1];
    if (!token) throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to continue');
    try {
      const { payload } = await jwtVerify(token, keys, {
        issuer,
        audience: 'authenticated',
        algorithms: ['ES256', 'RS256'],
      });
      const { sub, email } = claims.parse(payload);
      req.user = { id: sub, email };
    } catch {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Your session is invalid or has expired');
    }
    next();
  };
}
