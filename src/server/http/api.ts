import express, { type RequestHandler, type Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import type { HealthResponse } from '@/shared/api';
import { loadEnv } from '../config/env';
import { requireAuth, supabaseKeys } from './auth';
import { chatRouter } from './chat';
import { documentsRouter } from './documents';
import { deleteAccount } from '../account/service';
import { errorHandler, notFound } from './errors';
import { noStore, perUser } from './limits';

// Built on the first request so the app can start (and tests can run) without a full environment.
let auth: RequestHandler | undefined;
const authenticate: RequestHandler = (req, res, next) => {
  auth ??= requireAuth(supabaseKeys(loadEnv().NEXT_PUBLIC_SUPABASE_URL));
  return auth(req, res, next);
};

export function createApi(): Router {
  const api = express.Router();
  api.use(helmet());
  api.use(rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }));

  // Nothing the API returns may be cached anywhere.
  api.use(noStore);
  api.get('/health', (_req, res) => {
    const body: HealthResponse = { status: 'ok' };
    res.json(body);
  });

  // Everything below needs a signed-in user.
  api.use(authenticate);
  api.get('/me', (req, res) => {
    res.json(req.user);
  });
  // Erases the account and everything it owns. Counted per user and kept rare.
  api.delete('/me', perUser(3, 3_600_000), async (req, res) => {
    await deleteAccount(req.user!.id);
    res.status(204).end();
  });
  api.use(
    '/documents',
    perUser(60),
    express.json({ limit: '4kb' }),
    documentsRouter(),
  );

  api.use(
    '/conversations',
    rateLimit({
      windowMs: 60_000,
      limit: 60,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      keyGenerator: (req) => req.user?.id ?? 'anonymous',
    }),
    express.json({ limit: '16kb' }),
    chatRouter(),
  );

  api.use(notFound);
  api.use(errorHandler);
  return api;
}
