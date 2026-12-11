import { randomUUID } from 'node:crypto';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { makePdf } from '../fixtures/make-pdf';

// Real database and real embedding model. Only file storage is replaced by memory,
// and the JWT check (covered in auth.test.ts) is replaced by a test header.
const files = vi.hoisted(() => new Map<string, Uint8Array>());
vi.mock('@/server/storage/storage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/server/storage/storage')>()),
  storage: {
    upload: async (path: string, data: Uint8Array) => void files.set(path, data),
    download: async (path: string) => {
      const data = files.get(path);
      if (!data) throw new Error('missing file');
      return data;
    },
    remove: async (paths: string[]) => paths.forEach((path) => files.delete(path)),
    exists: async (path: string) => files.has(path),
    signedUrl: async (path: string) => `https://files.test/${path}`,
  },
}));

const hasDatabase = Boolean(process.env.DATABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

describe.skipIf(!hasDatabase)('documents against the real database', () => {
  const alice = randomUUID();
  const bob = randomUUID();
  let app: express.Express;
  let db: typeof import('@/server/db/pool');
  let queue: typeof import('@/server/ingestion/worker');

  const as = (user: string) => ({
    get: (url: string) => request(app).get(url).set('x-test-user', user),
    del: (url: string) => request(app).delete(url).set('x-test-user', user),
    patch: (url: string) => request(app).patch(url).set('x-test-user', user),
    upload: (url: string, pdf: Uint8Array | Buffer, name = 'file.pdf') =>
      request(app).post(url).set('x-test-user', user).attach('file', Buffer.from(pdf), name),
  });
  const count = async (sql: string, args: unknown[] = []) =>
    Number((await db.getPool().query<{ n: string }>(sql, args)).rows[0]!.n);
  const settle = () => queue.ingestionQueue.idle();

  beforeAll(async () => {
    process.env.MAX_UPLOAD_MB = '1';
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
      await db.getPool().query("insert into auth.users (id, aud, role, email) values ($1, 'authenticated', 'authenticated', $2)", [
        id,
        `${id}@example.test`,
      ]);
  }, 60_000);

  afterAll(async () => {
    await db.getPool().query('delete from auth.users where id = any($1)', [[alice, bob]]);
    await db.closePool();
  });

  const pdfV1 = () => makePdf(['Refunds are paid within 14 days of the request.', 'The notice period is 30 days.']);
  const pdfV2 = () => makePdf(['Refunds are paid within 30 days of the request.']);
  let docId = '';

  it('stores a PDF as page-tagged chunks with embeddings', async () => {
    const res = await as(alice).upload('/documents', pdfV1(), 'Policy.pdf');
    expect(res.status).toBe(202);
    expect(res.body.title).toBe('Policy');
    docId = res.body.id;
    await settle();

    const doc = (await as(alice).get(`/documents/${docId}`)).body;
    expect(doc.currentVersion).toMatchObject({ status: 'ready', versionNumber: 1, pageCount: 2 });
    const chunks = await db.getPool().query<{ page_number: number; content: string; dims: number }>(
      'select page_number, content, vector_dims(embedding) as dims from chunks where document_id = $1 order by chunk_index',
      [docId],
    );
    expect(chunks.rows.map((c) => c.page_number)).toEqual([1, 2]);
    expect(chunks.rows[0]!.content).toContain('14 days');
    expect(chunks.rows.every((c) => c.dims === 384)).toBe(true);
  }, 120_000);

  it('rejects files that are not PDFs or are too large, and stores nothing', async () => {
    const before = files.size;
    expect((await as(alice).upload('/documents', Buffer.from('just text'), 'a.pdf')).status).toBe(415);
    const big = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(1.5 * 1024 * 1024)]);
    const tooBig = await as(alice).upload('/documents', big);
    expect(tooBig.status).toBe(413);
    expect(tooBig.body.error.code).toBe('FILE_TOO_LARGE');
    expect(files.size).toBe(before);
  });

  it('refuses the same file twice', async () => {
    const res = await as(alice).upload('/documents', pdfV1());
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE_FILE');
  });

  it("hides one user's documents from another on every route", async () => {
    expect((await as(bob).get('/documents')).body.items).toEqual([]);
    for (const res of [
      await as(bob).get(`/documents/${docId}`),
      await as(bob).get(`/documents/${docId}/file`),
      await as(bob).patch(`/documents/${docId}`).send({ title: 'Hacked' }),
      await as(bob).upload(`/documents/${docId}/versions`, pdfV2()),
      await as(bob).del(`/documents/${docId}`),
    ])
      expect(res.status).toBe(404);
    expect((await as(alice).get(`/documents/${docId}`)).body.title).toBe('Policy');
    expect(await count('select count(*) as n from chunks where document_id = $1', [docId])).toBe(2);
  });

  it('allows the same file for a different user', async () => {
    const res = await as(bob).upload('/documents', pdfV1(), 'Mine.pdf');
    expect(res.status).toBe(202);
    await settle();
    expect((await as(bob).del(`/documents/${res.body.id}`)).status).toBe(204);
  }, 120_000);

  it('replaces a version: only the new text remains and only one upload wins', async () => {
    // Sent together, so exactly one can claim the single pending-version slot.
    const [one, two] = await Promise.all([
      as(alice).upload(`/documents/${docId}/versions`, pdfV2()),
      as(alice).upload(`/documents/${docId}/versions`, makePdf(['Refunds are paid within 30 days. Other copy.'])),
    ]);
    expect([one.status, two.status].sort()).toEqual([202, 409]);
    const loser = one.status === 409 ? one : two;
    expect(loser.body.error.code).toBe('VERSION_IN_PROGRESS');
    await settle();

    const doc = (await as(alice).get(`/documents/${docId}`)).body;
    expect(doc.currentVersion).toMatchObject({ versionNumber: 2, status: 'ready' });
    expect(doc.pendingVersion).toBeNull();
    const texts = (await db.getPool().query<{ content: string }>('select content from chunks where document_id = $1', [docId])).rows;
    expect(texts.some((c) => c.content.includes('14 days'))).toBe(false);
    expect(texts.some((c) => c.content.includes('30 days'))).toBe(true);
    expect(await count("select count(*) as n from document_versions where document_id = $1 and status = 'superseded'", [docId])).toBe(1);
    // The old file and the losing upload's file are both gone; one file remains.
    expect([...files.keys()].filter((k) => k.startsWith(`${alice}/${docId}/`))).toHaveLength(1);
  }, 120_000);

  it('reports unreadable and text-less files as failed, with clear codes and no leftovers', async () => {
    const before = files.size;
    const broken = await as(alice).upload('/documents', Buffer.from('%PDF-1.4\nthis is not really a pdf'), 'broken.pdf');
    const empty = await as(alice).upload('/documents', makePdf(['']), 'scan.pdf');
    await settle();
    const codes = await Promise.all(
      [broken, empty].map(async (r) => (await as(alice).get(`/documents/${r.body.id}`)).body.pendingVersion),
    );
    expect(codes.map((v) => [v.status, v.errorCode])).toEqual([
      ['failed', 'UNREADABLE'],
      ['failed', 'NO_TEXT'],
    ]);
    expect(files.size).toBe(before);
    for (const r of [broken, empty]) await as(alice).del(`/documents/${r.body.id}`);
  }, 120_000);

  it('deletes everything, and blanks answers that used the document', async () => {
    const pool = db.getPool();
    const conv = await pool.query<{ id: string }>("insert into conversations (user_id, title) values ($1, 't') returning id", [alice]);
    const msg = await pool.query<{ id: string }>(
      "insert into messages (conversation_id, user_id, role, content) values ($1, $2, 'assistant', 'Refunds take 30 days.') returning id",
      [conv.rows[0]!.id, alice],
    );
    const version = await pool.query<{ id: string }>('select current_version_id as id from documents where id = $1', [docId]);
    await pool.query(
      "insert into message_sources (message_id, marker, cited, document_id, version_id, document_title, version_number, page_number, snippet) values ($1, 1, true, $2, $3, 'Policy', 2, 1, 'Refunds are paid within 30 days')",
      [msg.rows[0]!.id, docId, version.rows[0]!.id],
    );

    expect((await as(alice).del(`/documents/${docId}`)).status).toBe(204);

    expect(await count('select count(*) as n from documents where id = $1', [docId])).toBe(0);
    expect(await count('select count(*) as n from document_versions where document_id = $1', [docId])).toBe(0);
    expect(await count('select count(*) as n from chunks where document_id = $1', [docId])).toBe(0);
    expect(await count('select count(*) as n from message_sources where document_id = $1', [docId])).toBe(0);
    expect([...files.keys()].filter((k) => k.startsWith(`${alice}/${docId}/`))).toHaveLength(0);
    const after = await pool.query<{ content: string; status: string }>('select content, status from messages where id = $1', [msg.rows[0]!.id]);
    expect(after.rows[0]).toMatchObject({ status: 'redacted' });
    expect(after.rows[0]!.content).not.toContain('30 days');
    expect((await as(alice).del(`/documents/${docId}`)).status).toBe(404);
  });

  it('leaves nothing behind when a document is deleted while it is still processing', async () => {
    const res = await as(alice).upload('/documents', makePdf(['A document deleted mid-processing.']), 'race.pdf');
    expect((await as(alice).del(`/documents/${res.body.id}`)).status).toBe(204);
    await settle();
    expect(await count('select count(*) as n from documents where id = $1', [res.body.id])).toBe(0);
    expect(await count('select count(*) as n from chunks where document_id = $1', [res.body.id])).toBe(0);
    expect([...files.keys()].filter((k) => k.startsWith(`${alice}/${res.body.id}/`))).toHaveLength(0);
  }, 120_000);
});
