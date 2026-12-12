import type { Conversation, ConversationDetail, DropReasons, Message, MessageStatus, Source } from '@/shared/api';
import { getPool, withTransaction } from '../db/pool';
import { HttpError } from '../http/errors';
import type { Answer } from '../rag/answer';
import { buildReceipt } from './receipt';

// Every function takes the owner's user ID and filters on it.

const toConversation = (r: { id: string; title: string; created_at: Date; updated_at: Date }): Conversation => ({
  id: r.id,
  title: r.title,
  createdAt: r.created_at.toISOString(),
  updatedAt: r.updated_at.toISOString(),
});

export async function createConversation(userId: string, title: string): Promise<Conversation> {
  const { rows } = await getPool().query(
    'insert into conversations (user_id, title) values ($1, $2) returning id, title, created_at, updated_at',
    [userId, title],
  );
  return toConversation(rows[0]);
}

export async function listConversations(userId: string): Promise<Conversation[]> {
  const { rows } = await getPool().query(
    'select id, title, created_at, updated_at from conversations where user_id = $1 order by updated_at desc limit 100',
    [userId],
  );
  return rows.map(toConversation);
}

export async function conversationExists(userId: string, conversationId: string): Promise<boolean> {
  const { rowCount } = await getPool().query('select 1 from conversations where id = $1 and user_id = $2', [
    conversationId,
    userId,
  ]);
  return (rowCount ?? 0) > 0;
}

export async function getConversation(userId: string, conversationId: string): Promise<ConversationDetail | null> {
  const pool = getPool();
  const conv = await pool.query(
    'select id, title, created_at, updated_at from conversations where id = $1 and user_id = $2',
    [conversationId, userId],
  );
  if (conv.rows.length === 0) return null;
  const messages = await pool.query<{
    id: string; role: 'user' | 'assistant'; content: string; status: MessageStatus; dropped_claims: number; dropped_reasons: DropReasons; kept_claims: number; model: string | null; created_at: Date;
  }>(
    'select id, role, content, status, dropped_claims, dropped_reasons, kept_claims, model, created_at from messages where conversation_id = $1 and user_id = $2 order by created_at, id',
    [conversationId, userId],
  );
  const sources = await pool.query<{
    message_id: string; marker: number; document_id: string; document_title: string; version_number: number;
    page_number: number; quote: string | null; snippet: string | null; cited: boolean;
  }>(
    `select s.message_id, s.marker, s.document_id, s.document_title, s.version_number, s.page_number, s.quote, s.snippet, s.cited
       from message_sources s join messages m on m.id = s.message_id
      where m.conversation_id = $1 and m.user_id = $2 order by s.message_id, s.marker`,
    [conversationId, userId],
  );
  const detail: Message[] = messages.rows.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    status: m.status,
    droppedClaims: m.dropped_claims,
    createdAt: m.created_at.toISOString(),
    receipt: m.role === 'assistant' ? buildReceipt({
      status: m.status, model: m.model, dropped: m.dropped_claims, kept: m.kept_claims, reasons: m.dropped_reasons,
      passages: sources.rows.filter((s) => s.message_id === m.id).map((s) => ({ documentTitle: s.document_title, pageNumber: s.page_number, versionNumber: s.version_number, cited: s.cited })),
    }) : null,
    citations: sources.rows
      .filter((s) => s.message_id === m.id && s.cited)
      .map((s): Source => ({
        marker: s.marker,
        documentId: s.document_id,
        documentTitle: s.document_title,
        versionNumber: s.version_number,
        pageNumber: s.page_number,
        quote: s.quote ?? '',
        snippet: s.snippet,
      })),
  }));
  return { ...toConversation(conv.rows[0]), messages: detail };
}

export async function deleteConversation(userId: string, conversationId: string): Promise<boolean> {
  const { rowCount } = await getPool().query('delete from conversations where id = $1 and user_id = $2', [
    conversationId,
    userId,
  ]);
  return (rowCount ?? 0) > 0;
}

export async function previousQuestion(userId: string, conversationId: string): Promise<string | undefined> {
  const { rows } = await getPool().query<{ content: string }>(
    "select content from messages where conversation_id = $1 and user_id = $2 and role = 'user' order by created_at desc, id desc limit 1",
    [conversationId, userId],
  );
  return rows[0]?.content;
}

export async function addUserMessage(userId: string, conversationId: string, content: string): Promise<string> {
  const { rows } = await getPool().query<{ id: string }>(
    "insert into messages (conversation_id, user_id, role, content) values ($1, $2, 'user', $3) returning id",
    [conversationId, userId, content],
  );
  await getPool().query('update conversations set updated_at = now() where id = $1 and user_id = $2', [conversationId, userId]);
  return rows[0]!.id;
}

export async function readyDocumentCount(userId: string, documentIds: string[] | null): Promise<number> {
  const { rows } = await getPool().query<{ n: string }>(
    `select count(*) as n from documents
      where user_id = $1 and deleting_at is null and current_version_id is not null
        and ($2::uuid[] is null or id = any($2))`,
    [userId, documentIds],
  );
  return Number(rows[0]!.n);
}

/** True only if every given ID is one of the user's own, undeleted documents. */
export async function ownsDocuments(userId: string, documentIds: string[]): Promise<boolean> {
  const { rows } = await getPool().query<{ n: string }>(
    'select count(*) as n from documents where user_id = $1 and deleting_at is null and id = any($2)',
    [userId, documentIds],
  );
  return Number(rows[0]!.n) === new Set(documentIds).size;
}

/**
 * Saves the answer. Fails if any source was replaced or deleted while the answer
 * was being written, so an answer never points at a version that is no longer current.
 */
export async function saveAnswer(userId: string, conversationId: string, answer: Answer): Promise<Message> {
  return withTransaction(async (db) => {
    const versionIds = [...new Set(answer.considered.map((c) => c.chunk.versionId))];
    if (versionIds.length > 0) {
      const documentIds = [...new Set(answer.considered.map((c) => c.chunk.documentId))];
      // Locks these rows until commit, so a replacement cannot slip in between check and save.
      const current = await db.query(
        `select id from documents
          where user_id = $1 and deleting_at is null and id = any($2) and current_version_id = any($3)
            for share`,
        [userId, documentIds, versionIds],
      );
      const expected = new Set(answer.considered.map((c) => `${c.chunk.documentId}:${c.chunk.versionId}`)).size;
      if (current.rowCount !== new Set(answer.considered.map((c) => c.chunk.documentId)).size || expected !== current.rowCount)
        throw new HttpError(409, 'SOURCES_CHANGED', 'A document changed while answering. Please ask again.');
    }
    const message = await db.query<{ id: string; created_at: Date }>(
      `insert into messages (conversation_id, user_id, role, content, status, model, dropped_claims, dropped_reasons, kept_claims)
       values ($1, $2, 'assistant', $3, $4, $5, $6, $7, $8) returning id, created_at`,
      [conversationId, userId, answer.content, answer.status, answer.model, answer.droppedClaims, JSON.stringify(answer.droppedReasons), answer.keptClaims],
    );
    const id = message.rows[0]!.id;
    for (const { chunk, marker, cited } of answer.considered) {
      const citation = answer.citations.find((c) => c.marker === marker && cited);
      await db.query(
        `insert into message_sources (message_id, marker, cited, document_id, version_id, document_title, version_number, page_number, snippet, quote)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [id, marker, cited, chunk.documentId, chunk.versionId, chunk.documentTitle, chunk.versionNumber, chunk.pageNumber, citation?.snippet ?? null, citation?.quote ?? null],
      );
    }
    await db.query('update conversations set updated_at = now() where id = $1 and user_id = $2', [conversationId, userId]);
    return {
      id,
      role: 'assistant',
      content: answer.content,
      status: answer.status,
      droppedClaims: answer.droppedClaims,
      citations: answer.citations,
      receipt: buildReceipt({
        status: answer.status, model: answer.model, dropped: answer.droppedClaims, kept: answer.keptClaims, reasons: answer.droppedReasons,
        passages: answer.considered.map((c) => ({ documentTitle: c.chunk.documentTitle, pageNumber: c.chunk.pageNumber, versionNumber: c.chunk.versionNumber, cited: c.cited })),
      }),
      createdAt: message.rows[0]!.created_at.toISOString(),
    };
  });
}
