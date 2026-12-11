import { getPool, withTransaction } from '../db/pool';

export interface ClaimedVersion {
  id: string;
  documentId: string;
  userId: string;
  storagePath: string;
}

export interface ChunkInput {
  pageNumber: number;
  chunkIndex: number;
  content: string;
  tokenCount: number;
  embedding: number[];
}

export type CommitResult = { outcome: 'committed'; supersededPath: string | null } | { outcome: 'abandoned' };

export async function requeueInterrupted(): Promise<string[]> {
  const pool = getPool();
  await pool.query("update document_versions set status = 'queued' where status = 'processing'");
  const { rows } = await pool.query<{ id: string }>(
    "select id from document_versions where status = 'queued' order by created_at",
  );
  return rows.map((row) => row.id);
}

/** Takes a queued version. Returns null if it was already taken or no longer exists. */
export async function claimVersion(versionId: string): Promise<ClaimedVersion | null> {
  const { rows } = await getPool().query<{ id: string; document_id: string; user_id: string; storage_path: string | null }>(
    `update document_versions v set status = 'processing'
      where v.id = $1 and v.status = 'queued' and v.storage_path is not null
        and exists (select 1 from documents d where d.id = v.document_id and d.deleting_at is null)
      returning v.id, v.document_id, v.user_id, v.storage_path`,
    [versionId],
  );
  const row = rows[0];
  return row?.storage_path
    ? { id: row.id, documentId: row.document_id, userId: row.user_id, storagePath: row.storage_path }
    : null;
}

export async function markFailed(versionId: string, errorCode: string): Promise<string | null> {
  const { rows } = await getPool().query<{ storage_path: string | null }>(
    `update document_versions v set status = 'failed', error_code = $2
       from document_versions old
      where v.id = $1 and old.id = v.id
      returning old.storage_path`,
    [versionId, errorCode],
  );
  return rows[0]?.storage_path ?? null;
}

/**
 * One transaction: store chunks, mark the version ready, make it current and
 * remove the previous version's chunks. Nothing is visible before it commits.
 */
export async function commitIngestion(
  version: ClaimedVersion,
  pageCount: number,
  chunks: ChunkInput[],
  embeddingModel: string,
): Promise<CommitResult> {
  return withTransaction(async (db) => {
    const doc = await db.query<{ deleting_at: Date | null; current_version_id: string | null }>(
      'select deleting_at, current_version_id from documents where id = $1 and user_id = $2 for update',
      [version.documentId, version.userId],
    );
    const row = doc.rows[0];
    if (!row || row.deleting_at) return { outcome: 'abandoned' } as const;

    for (let start = 0; start < chunks.length; start += 100) {
      const batch = chunks.slice(start, start + 100);
      await db.query(
        `insert into chunks (version_id, document_id, user_id, page_number, chunk_index, content, token_count, embedding, embedding_model)
         select $1, $2, $3, u.page, u.idx, u.content, u.tokens, u.embedding::extensions.vector, $9
           from unnest($4::int[], $5::int[], $6::text[], $7::int[], $8::text[]) as u(page, idx, content, tokens, embedding)`,
        [
          version.id,
          version.documentId,
          version.userId,
          batch.map((c) => c.pageNumber),
          batch.map((c) => c.chunkIndex),
          batch.map((c) => c.content),
          batch.map((c) => c.tokenCount),
          batch.map((c) => `[${c.embedding.join(',')}]`),
          embeddingModel,
        ],
      );
    }

    let supersededPath: string | null = null;
    const previous = row.current_version_id;
    if (previous) {
      await db.query('delete from chunks where version_id = $1', [previous]);
      await db.query("update message_sources set snippet = null, quote = null where version_id = $1", [previous]);
      const old = await db.query<{ storage_path: string | null }>(
        "update document_versions set status = 'superseded' where id = $1 returning storage_path",
        [previous],
      );
      supersededPath = old.rows[0]?.storage_path ?? null;
    }
    await db.query("update document_versions set status = 'ready', page_count = $2, error_code = null where id = $1", [
      version.id,
      pageCount,
    ]);
    await db.query('update documents set current_version_id = $1, updated_at = now() where id = $2', [
      version.id,
      version.documentId,
    ]);
    return { outcome: 'committed', supersededPath } as const;
  });
}
