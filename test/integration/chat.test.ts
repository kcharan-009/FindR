import { randomUUID } from 'node:crypto';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { INSUFFICIENT_ANSWER } from '@/shared/api';
import type { ChatMessage, LlmProvider } from '@/server/providers/llm/types';
import { makePdf } from '../fixtures/make-pdf';

// Real database, real embedding model, real search. Only file storage (memory) and the
// language model (a scripted stand-in) are replaced, and the JWT check is a test header.
const files = vi.hoisted(() => new Map<string, Uint8Array>());
vi.mock('@/server/storage/storage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/server/storage/storage')>()),
  storage: {
    upload: async (path: string, data: Uint8Array) => void files.set(path, data),
    download: async (path: string) => files.get(path)!,
    remove: async (paths: string[]) => paths.forEach((path) => files.delete(path)),
    exists: async (path: string) => files.has(path),
    signedUrl: async (path: string) => `https://files.test/${path}`,
  },
}));

const hasDatabase = Boolean(process.env.DATABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

describe.skipIf(!hasDatabase)('asking questions against the real database', () => {
  const alice = randomUUID();
  const bob = randomUUID();
  let app: express.Express;
  let db: typeof import('@/server/db/pool');
  let queue: typeof import('@/server/ingestion/worker');
  let script: (prompt: string) => string = () => '{"found": false, "claims": []}';
  const prompts: string[] = [];
  const model: LlmProvider = {
    name: 'scripted', model: 'scripted-1',
    completeJson: async (messages: ChatMessage[]) => {
      prompts.push(messages.map((m) => m.content).join('\n'));
      return script(prompts.at(-1)!);
    },
  };

  const as = (user: string) => ({
    get: (url: string) => request(app).get(url).set('x-test-user', user),
    post: (url: string) => request(app).post(url).set('x-test-user', user),
    upload: (url: string, pdf: Uint8Array) => request(app).post(url).set('x-test-user', user).attach('file', Buffer.from(pdf), 'f.pdf'),
  });
  const claims = (...c: { text: string; source: number; quote: string }[]) => JSON.stringify({ found: true, claims: c });
  const ask = async (user: string, conversationId: string, question: string, documentIds?: string[]) => {
    const res = await as(user).post(`/conversations/${conversationId}/messages`).send({ question, documentIds })
      .buffer(true).parse((r, cb) => { let d = ''; r.on('data', (c) => (d += c)); r.on('end', () => cb(null, d)); });
    if (res.status !== 200) return { status: res.status, events: [], last: undefined, raw: res.body };
    const events = String(res.body).split('\n\n').filter(Boolean).map((block) => {
      const [event, data] = block.split('\n');
      return { event: event!.replace('event: ', ''), data: JSON.parse(data!.replace('data: ', '')) };
    });
    return { status: res.status, events, last: events.at(-1), raw: res.body };
  };
  const newConversation = async (user: string) => (await as(user).post('/conversations').send({})).body.id as string;

  beforeAll(async () => {
    db = await import('@/server/db/pool');
    queue = await import('@/server/ingestion/worker');
    const { documentsRouter } = await import('@/server/http/documents');
    const { chatRouter } = await import('@/server/http/chat');
    const { errorHandler } = await import('@/server/http/errors');
    app = express();
    app.use((req, _res, next) => { req.user = { id: String(req.headers['x-test-user']) }; next(); });
    app.use('/documents', express.json(), documentsRouter());
    app.use('/conversations', express.json(), chatRouter({ providers: () => [model] }));
    app.use(errorHandler);
    for (const id of [alice, bob])
      await db.getPool().query("insert into auth.users (id, aud, role, email) values ($1, 'authenticated', 'authenticated', $2)", [id, `${id}@example.test`]);
  }, 60_000);

  afterAll(async () => {
    await db.getPool().query('delete from auth.users where id = any($1)', [[alice, bob]]);
    await db.closePool();
  });

  let docId = '';
  let conv = '';

  it('refuses to start a chat when nothing is ready', async () => {
    conv = await newConversation(alice);
    const res = await ask(alice, conv, 'Anything?');
    expect(res.status).toBe(409);
  });

  it('answers with a verified quote, the right page and the document name', async () => {
    const up = await as(alice).upload('/documents', makePdf([
      'Refunds are paid within 14 days of the request.',
      'The notice period for cancelling the contract is 30 days.',
    ]));
    docId = up.body.id;
    await queue.ingestionQueue.idle();

    script = () => claims({ text: 'Refunds are paid within 14 days.', source: 1, quote: 'paid within 14 days of the request' });
    const res = await ask(alice, conv, 'How long do refunds take?');
    expect(res.status).toBe(200);
    expect(res.events.map((e) => e.event)).toEqual(['status', 'status', 'status', 'done']);
    const message = res.last!.data.message;
    expect(message).toMatchObject({ status: 'complete', content: 'Refunds are paid within 14 days. [1]' });
    expect(message.citations[0]).toMatchObject({ documentTitle: 'f', pageNumber: 1, versionNumber: 1, marker: 1 });

    const stored = (await as(alice).get(`/conversations/${conv}`)).body;
    expect(stored.messages.map((m: { role: string }) => m.role)).toEqual(['user', 'assistant']);
    expect(stored.messages[1].citations[0].snippet).toContain('14 days');
  }, 120_000);

  it('refuses without calling the model when the question has nothing to do with the documents', async () => {
    const before = prompts.length;
    const res = await ask(alice, conv, 'What is the capital of France?');
    expect(res.last!.data.message).toMatchObject({ status: 'insufficient', content: INSUFFICIENT_ANSWER, citations: [] });
    expect(prompts.length).toBe(before);
  });

  it('refuses when the model invents a quote', async () => {
    script = () => claims({ text: 'Refunds are paid within 90 days.', source: 1, quote: 'paid within 90 days of the request' });
    const res = await ask(alice, conv, 'How long do refunds take?');
    expect(res.last!.data.message).toMatchObject({ status: 'insufficient', droppedClaims: 1, citations: [] });
  });

  it("gives another user nothing: not the conversation, not the documents, not the answers", async () => {
    expect((await as(bob).get(`/conversations/${conv}`)).status).toBe(404);
    expect((await ask(bob, conv, 'How long do refunds take?')).status).toBe(404);
    const bobConv = await newConversation(bob);
    expect((await ask(bob, bobConv, 'How long do refunds take?', [docId])).status).toBe(404);
    const noDocs = await ask(bob, bobConv, 'How long do refunds take?');
    expect(noDocs.status).toBe(409);
    expect((await as(bob).get('/conversations')).body.items.map((c: { id: string }) => c.id)).toEqual([bobConv]);
  });

  it('only searches the current version after a replacement', async () => {
    const up = await as(alice).upload(`/documents/${docId}/versions`, makePdf(['Refunds are paid within 30 days of the request.']));
    expect(up.status).toBe(202);
    await queue.ingestionQueue.idle();

    script = () => claims({ text: 'Refunds are paid within 30 days.', source: 1, quote: 'paid within 30 days of the request' });
    const before = prompts.length;
    const res = await ask(alice, conv, 'How long do refunds take?');
    const sent = prompts.slice(before).join('\n');
    expect(sent).toContain('30 days of the request');
    expect(sent).not.toContain('14 days');
    expect(res.last!.data.message.citations[0]).toMatchObject({ versionNumber: 2, pageNumber: 1 });

    // The earlier answer stays in history, but no longer carries text from the old version.
    const history = (await as(alice).get(`/conversations/${conv}`)).body.messages;
    const old = history.find((m: { content: string }) => m.content.includes('14 days'));
    expect(old.citations[0]).toMatchObject({ versionNumber: 1, snippet: null, quote: '' });
  }, 120_000);

  it('does not send earlier answers back to the model', async () => {
    const before = prompts.length;
    await ask(alice, conv, 'And how many days until they are paid?');
    const sent = prompts.slice(before).join('\n');
    expect(sent).not.toContain('Refunds are paid within 14 days.');
    expect(sent).toContain('Earlier question, for context only: How long do refunds take?');
  });

  it('validates input', async () => {
    expect((await as(alice).post(`/conversations/${conv}/messages`).send({ question: '' })).status).toBe(400);
    expect((await as(alice).post(`/conversations/${conv}/messages`).send({ question: 'x'.repeat(2001) })).status).toBe(400);
    expect((await as(alice).post(`/conversations/not-an-id/messages`).send({ question: 'hi' })).status).toBe(400);
  });
});
