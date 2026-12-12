import express, { type Router } from 'express';
import { z } from 'zod';
import * as repo from '../chat/repository';
import { getLlmProviders } from '../providers/llm/openai-compatible';
import { LlmError, type LlmProvider } from '../providers/llm/types';
import { answerQuestion } from '../rag/answer';
import { retrieve } from '../rag/retrieve';
import { logError } from '../log';
import { HttpError } from './errors';
import { perUser } from './limits';

const idSchema = z.uuid();
const parseId = (value: unknown): string => {
  const parsed = idSchema.safeParse(value);
  if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid ID');
  return parsed.data;
};
const userId = (req: express.Request): string => {
  if (!req.user) throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to continue');
  return req.user.id;
};

const createBody = z.object({ title: z.string().trim().min(1).max(120).optional() });
const askBody = z.object({
  question: z.string().trim().min(1).max(2000),
  documentIds: z.array(z.uuid()).min(1).max(20).optional(),
});

export interface ChatDeps {
  providers: () => LlmProvider[];
}

export function chatRouter({ providers }: ChatDeps = { providers: getLlmProviders }): Router {
  const router = express.Router();

  router.post('/', async (req, res) => {
    const body = createBody.safeParse(req.body ?? {});
    if (!body.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Title must be 1 to 120 characters');
    res.status(201).json(await repo.createConversation(userId(req), body.data.title ?? 'New conversation'));
  });

  router.get('/', async (req, res) => {
    res.json({ items: await repo.listConversations(userId(req)) });
  });

  router.get('/:id', async (req, res) => {
    const conversation = await repo.getConversation(userId(req), parseId(req.params.id));
    if (!conversation) throw new HttpError(404, 'NOT_FOUND', 'Conversation not found');
    res.json(conversation);
  });

  router.delete('/:id', async (req, res) => {
    if (!(await repo.deleteConversation(userId(req), parseId(req.params.id))))
      throw new HttpError(404, 'NOT_FOUND', 'Conversation not found');
    res.status(204).end();
  });

  // Each question calls an outside language model, so it has its own tighter limit.
  router.post('/:id/messages', perUser(15), async (req, res) => {
    const user = userId(req);
    const conversationId = parseId(req.params.id);
    const body = askBody.safeParse(req.body);
    if (!body.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Ask a question of 1 to 2000 characters');
    const { question, documentIds } = body.data;

    // Everything that can fail with a normal HTTP error happens before the stream starts.
    if (!(await repo.conversationExists(user, conversationId)))
      throw new HttpError(404, 'NOT_FOUND', 'Conversation not found');
    if (documentIds && !(await repo.ownsDocuments(user, documentIds)))
      throw new HttpError(404, 'NOT_FOUND', 'Document not found');
    if ((await repo.readyDocumentCount(user, documentIds ?? null)) === 0)
      throw new HttpError(409, 'NO_READY_DOCUMENTS', 'Upload a document and wait for it to finish processing first');
    const models = providers();
    if (models.length === 0) throw new HttpError(503, 'LLM_UNAVAILABLE', 'No language model is configured');

    const previous = await repo.previousQuestion(user, conversationId);
    await repo.addUserMessage(user, conversationId, question);

    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

    const abort = new AbortController();
    res.on('close', () => abort.abort());
    try {
      const answer = await answerQuestion(question, previous, {
        retrieve: (text, earlier) => retrieve(user, text, earlier, documentIds ?? null),
        providers: models,
        signal: abort.signal,
        onStage: (stage) => send('status', { stage }),
      });
      send('done', { message: await repo.saveAnswer(user, conversationId, answer) });
    } catch (error) {
      if (!abort.signal.aborted) {
        const known = error instanceof HttpError;
        if (!known && !(error instanceof LlmError)) logError('Answer failed', error);
        send('error', {
          code: known ? error.code : error instanceof LlmError ? 'LLM_UNAVAILABLE' : 'INTERNAL',
          message: known
            ? error.message
            : error instanceof LlmError
              ? 'The language model is unavailable right now. Please try again.'
              : 'Something went wrong',
        });
      }
    }
    res.end();
  });

  return router;
}
