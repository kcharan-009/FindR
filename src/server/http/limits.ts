import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type { RequestHandler } from 'express';

/** A limit counted per signed-in user. Use after authentication. */
export const perUser = (limit: number, windowMs = 60_000): RequestHandler =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? ''),
    message: { error: { code: 'RATE_LIMITED', message: 'Too many requests. Wait a moment and try again.' } },
  });

/** Private data must never be stored by a browser cache, a proxy or a CDN. */
export const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  next();
};
