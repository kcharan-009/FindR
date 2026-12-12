import { randomUUID } from 'node:crypto';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { makePdf } from '../fixtures/make-pdf';

// Real database and embeddings; storage is kept in memory and the account removal call is
// replaced by the same deletion the real service performs on auth.users.
const files = vi.hoisted(() => new Map<string, Uint8Array>());
vi.mock('@/server/storage/storage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/server/storage/storage')>()),
  storage: {
    upload: async (path: string, data: Uint8Array) => void files.set(path, data),
    download: async (path: string) => files.get(path)!,
    remove: async (paths: string[]) => paths.forEach((p) => files.delete(p)),
    removeUserFolder: async (userId: string) => {
      for (const key of [...files.keys()]) if (key.startsWith(`${userId}/`)) files.delete(key);
    },
    exists: async (path: string) => files.has(path),
    signedUrl: async (path: string) => `https://files.test/${path}`,
  },
}));
vi.mock('@/server/auth-admin', async () => ({
  deleteAuthUser: async (userId: string) => {
    const { getPool } = await import('@/server/db/pool');
    await getPool().query('delete from auth.users where id = $1', [userId]);
  },
}));

const hasDatabase = Boolean(process.env.DATABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

describe('API responses are never cached', () => {
  it('sets no-store on every response that passes through the middleware', async () => {
    const { noStore } = await import('@/server/http/limits');
    const app = express();
    app.use(noStore);
    app.get('/x', (_req, res) => void res.json({ ok: true }));
    const res = await request(app).get('/x');
    expect(res.headers['cache-control']).toContain('no-store');
  });
});

describe.skipIf(!hasDatabase)('security against the real database', () => {
  const alice = randomUUID();
  const bob = randomUUID();
  let app: express.Express;
  let db: typeof import('@/server/db/pool');
  let queue: typeof import('@/server/ingestion/worker');
  const n = async (sql: string, args: unknown[] = []) => Number((await db.getPool().query<{ n: string }>(sql, args)).rows[0]!.n);
  const as = (user: string) => ({
    upload: (pdf: Uint8Array | Buffer, name = 'file.pdf') => request(app).post('/documents').set('x-test-user', user).attach('file', Buffer.from(pdf), name),
  });

  beforeAll(async () => {
    db = await import('@/server/db/pool');
    queue = await import('@/server/ingestion/worker');
    const { documentsRouter } = await import('@/server/http/documents');
    const { errorHandler } = await import('@/server/http/errors');
    app = express();
    app.use((req, _res, next) => {
      req.user = { id: String(req.headers['x-test-user']) };
      next();
    });
    app.use('/documents', express.json(), documentsRouter());
    app.use(errorHandler);
    for (const id of [alice, bob])
      await db.getPool().query("insert into auth.users (id, aud, role, email) values ($1, 'authenticated', 'authenticated', $2)", [id, `${id}@example.test`]);
  }, 60_000);

  afterAll(async () => {
    await db.getPool().query('delete from auth.users where id = any($1)', [[alice, bob]]);
    await db.closePool();
  });

  it('limits uploads per user, and one user cannot use up another’s allowance', async () => {
    const results: number[] = [];
    for (let i = 0; i < 12; i++) results.push((await as(alice).upload(Buffer.from('not a pdf'))).status);
    expect(results.slice(0, 10).every((s) => s === 415)).toBe(true);
    expect(results.slice(10).every((s) => s === 429)).toBe(true);
    expect((await as(bob).upload(Buffer.from('not a pdf'))).status).toBe(415);
  });

  it('account deletion erases everything the user owns and nothing of anyone else', async () => {
    const chat = await import('@/server/chat/repository');
    const pdfFor = (text: string) => makePdf([text]);
    const a = await as(alice).upload(pdfFor('Alice private text about refunds.'));
    // The earlier test used alice's upload allowance, so create her data directly when limited.
    const aliceDocId = a.status === 202 ? a.body.id : null;
    const b = await as(bob).upload(pdfFor('Bob private text about refunds and notice periods.'));
    expect(b.status).toBe(202);
    await queue.ingestionQueue.idle();
    if (!aliceDocId) {
      const { uploadDocument } = await import('@/server/documents/service');
      await uploadDocument(alice, { buffer: Buffer.from(pdfFor('Alice private text about refunds.')), originalName: 'a.pdf' });
      await queue.ingestionQueue.idle();
    }
    const conv = await chat.createConversation(alice, 'Alice chat');
    await chat.addUserMessage(alice, conv.id, 'a private question');
    expect(await n('select count(*) as n from chunks where user_id = $1', [alice])).toBeGreaterThan(0);
    expect([...files.keys()].some((k) => k.startsWith(`${alice}/`))).toBe(true);

    const { deleteAccount } = await import('@/server/account/service');
    await deleteAccount(alice);

    for (const table of ['documents', 'document_versions', 'chunks', 'conversations', 'messages', 'profiles'])
      expect(await n(`select count(*) as n from ${table} where ${table === 'profiles' ? 'id' : 'user_id'} = $1`, [alice])).toBe(0);
    expect(await n('select count(*) as n from auth.users where id = $1', [alice])).toBe(0);
    expect([...files.keys()].some((k) => k.startsWith(`${alice}/`))).toBe(false);

    // Bob is untouched: his rows and his file are still there.
    expect(await n('select count(*) as n from chunks where user_id = $1', [bob])).toBeGreaterThan(0);
    expect([...files.keys()].some((k) => k.startsWith(`${bob}/`))).toBe(true);
  }, 120_000);
});
