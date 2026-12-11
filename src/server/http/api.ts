import express, { type Router } from 'express';
import helmet from 'helmet';
import type { HealthResponse } from '@/shared/api';
import { errorHandler, notFound } from './errors';

export function createApi(): Router {
  const api = express.Router();
  api.use(helmet());
  api.use(express.json({ limit: '32kb' }));

  api.get('/health', (_req, res) => {
    const body: HealthResponse = { status: 'ok' };
    res.json(body);
  });

  api.use(notFound);
  api.use(errorHandler);
  return api;
}
