import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { loadEnv } from '@/server/config/env';
import { createApi } from '@/server/http/api';

const app = express();
app.use('/api/v1', createApi());

describe('API basics', () => {
  it('reports health', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('asks for sign-in before revealing which routes exist', async () => {
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('names missing variables without printing values', () => {
    vi.stubEnv('DATABASE_URL', undefined);
    expect(() => loadEnv({ DATABASE_URL: 'secret-value' })).toThrow(/SUPABASE_SECRET_KEY/);
    expect(() => loadEnv({ DATABASE_URL: 'secret-value' })).not.toThrow(/secret-value/);
    vi.unstubAllEnvs();
  });
});
