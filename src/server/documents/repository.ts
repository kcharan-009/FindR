import type pg from 'pg';
import type { DocumentDetail, DocumentSummary, DocumentVersion, VersionStatus } from '@/shared/api';
import { getPool, withTransaction } from '../db/pool';
import { HttpError } from '../http/errors';

// Every function here takes the owner's user ID and filters on it.

interface VersionRow {
  id: string;
  document_id: string;
  version_number: number;
  status: VersionStatus;
  error_code: string | null;
  file_name: string;
  size_bytes: string;
  page_count: number | null;
  created_at: Date;
}

interface DocumentRow {
  id: string;
  title: string;
  current_version_id: string | null;
  created_at: Date;
  updated_at: Date;
}

const VERSION_COLUMNS =
  'id, document_id, version_number, status, error_code, file_name, size_bytes, page_count, created_at';

const toVersion = (row: VersionRow): DocumentVersion => ({
  id: row.id,
  versionNumber: row.version_number,
  status: row.status,
  errorCode: row.error_code,
  fileName: row.file_name,
  sizeBytes: Number(row.size_bytes),
  pageCount: row.page_count,
  createdAt: row.created_at.toISOString(),
});

function toSummary(doc: DocumentRow, versions: VersionRow[]): DocumentSummary {
  const current = versions.find((v) => v.id === doc.current_version_id);
  const newest = versions
    .filter((v) => v.status === 'queued' || v.status === 'processing' || v.status === 'failed')
    .sort((a, b) => b.version_number - a.version_number)[0];
  const pending = newest && (!current || newest.version_number > current.version_number) ? newest : undefined;
  return {
    id: doc.id,
    title: doc.title,
    currentVersion: current ? toVersion(current) : null,
    pendingVersion: pending ? toVersion(pending) : null,
    createdAt: doc.created_at.toISOString(),
    updatedAt: doc.updated_at.toISOString(),
  };
}

export interface NewVersion {
  id: string;
  storagePath: string;
  fileName: string;
  sizeBytes: number;
  sha256: string;
}

export async function countDocuments(userId: string): Promise<number> {
  const { rows } = await getPool().query<{ n: string }>(
    'select count(*) as n from documents where user_id = $1 and deleting_at is null',
    [userId],
  );
  return Number(rows[0]?.n ?? 0);
}

export async function hasSameFile(userId: string, sha256: string): Promise<boolean> {
  const { rowCount } = await getPool().query(
    `select 1 from document_versions v
       join documents d on d.id = v.document_id and d.user_id = v.user_id
      where v.user_id = $1 and v.sha256 = $2 and d.deleting_at is null
        and v.status in ('queued','processing','ready')
      limit 1`,
    [userId, sha256],
  );
  return (rowCount ?? 0) > 0;
}

export async function createDocument(userId: string, documentId: string, title: string, version: NewVersion) {
  await withTransaction(async (db) => {
    await db.query('insert into documents (id, user_id, title) values ($1, $2, $3)', [documentId, userId, title]);
    await insertVersion(db, userId, documentId, 1, version);
  });
}

/** Returns the new version number, or throws 404 / 409. */
export async function createVersion(userId: string, documentId: string, version: NewVersion): Promise<number> {
  return withTransaction(async (db) => {
    const doc = await db.query('select 1 from documents where id = $1 and user_id = $2 and deleting_at is null for update', [
      documentId,
      userId,
    ]);
    if (doc.rowCount === 0) throw new HttpError(404, 'NOT_FOUND', 'Document not found');
    const { rows } = await db.query<{ next: number }>(
      'select coalesce(max(version_number), 0) + 1 as next from document_versions where document_id = $1',
      [documentId],
    );
    const number = rows[0]!.next;
    try {
      await insertVersion(db, userId, documentId, number, version);
    } catch (error) {
      if ((error as { code?: string }).code === '23505')
        throw new HttpError(409, 'VERSION_IN_PROGRESS', 'A new version of this document is already being processed');
      throw error;
    }
    return number;
  });
}

async function insertVersion(db: pg.PoolClient, userId: string, documentId: string, number: number, v: NewVersion) {
  await db.query(
    `insert into document_versions (id, document_id, user_id, version_number, status, storage_path, file_name, size_bytes, sha256)
     values ($1, $2, $3, $4, 'queued', $5, $6, $7, $8)`,
    [v.id, documentId, userId, number, v.storagePath, v.fileName, v.sizeBytes, v.sha256],
  );
}

export async function listDocuments(userId: string): Promise<DocumentSummary[]> {
  const pool = getPool();
  const docs = await pool.query<DocumentRow>(
    `select id, title, current_version_id, created_at, updated_at from documents
      where user_id = $1 and deleting_at is null order by updated_at desc limit 200`,
    [userId],
  );
  if (docs.rows.length === 0) return [];
  const versions = await pool.query<VersionRow>(
    `select ${VERSION_COLUMNS} from document_versions
      where user_id = $1 and document_id = any($2) and status <> 'superseded'`,
    [userId, docs.rows.map((d) => d.id)],
  );
  return docs.rows.map((doc) =>
    toSummary(doc, versions.rows.filter((v) => v.document_id === doc.id)),
  );
}

export async function getDocument(userId: string, documentId: string): Promise<DocumentDetail | null> {
  const pool = getPool();
  const docs = await pool.query<DocumentRow>(
    `select id, title, current_version_id, created_at, updated_at from documents
      where id = $1 and user_id = $2 and deleting_at is null`,
    [documentId, userId],
  );
  const doc = docs.rows[0];
  if (!doc) return null;
  const versions = await pool.query<VersionRow>(
    `select ${VERSION_COLUMNS} from document_versions where document_id = $1 and user_id = $2
      order by version_number desc`,
    [documentId, userId],
  );
  return { ...toSummary(doc, versions.rows), versions: versions.rows.map(toVersion) };
}

export async function renameDocument(userId: string, documentId: string, title: string): Promise<boolean> {
  const { rowCount } = await getPool().query(
    'update documents set title = $3, updated_at = now() where id = $1 and user_id = $2 and deleting_at is null',
    [documentId, userId, title],
  );
  return (rowCount ?? 0) > 0;
}

export async function currentFilePath(userId: string, documentId: string): Promise<string | null> {
  const { rows } = await getPool().query<{ storage_path: string | null }>(
    `select v.storage_path from documents d
       join document_versions v on v.id = d.current_version_id and v.document_id = d.id and v.user_id = d.user_id
      where d.id = $1 and d.user_id = $2 and d.deleting_at is null`,
    [documentId, userId],
  );
  return rows[0]?.storage_path ?? null;
}

/** Hides the document everywhere at once and returns every stored file it owns. */
export async function markDeleting(userId: string, documentId: string): Promise<string[] | null> {
  const pool = getPool();
  const { rowCount } = await pool.query(
    'update documents set deleting_at = coalesce(deleting_at, now()) where id = $1 and user_id = $2',
    [documentId, userId],
  );
  if (rowCount === 0) return null;
  const { rows } = await pool.query<{ storage_path: string }>(
    'select storage_path from document_versions where document_id = $1 and user_id = $2 and storage_path is not null',
    [documentId, userId],
  );
  return rows.map((row) => row.storage_path);
}

export const REDACTED_TEXT = 'This answer was removed because a document it used was deleted.';

/** Removes the document and everything under it. Answers that used it are blanked. */
export async function deleteDocumentRows(userId: string, documentId: string): Promise<void> {
  await withTransaction(async (db) => {
    await db.query(
      `update messages set content = $3, status = 'redacted'
        where user_id = $1 and role = 'assistant'
          and id in (select message_id from message_sources where document_id = $2)`,
      [userId, documentId, REDACTED_TEXT],
    );
    await db.query('delete from documents where id = $1 and user_id = $2', [documentId, userId]);
  });
}

/** Files left behind by interrupted work: deleting documents and superseded versions. */
export async function findLeftovers(): Promise<{ deleting: { userId: string; documentId: string }[]; files: string[] }> {
  const pool = getPool();
  const deleting = await pool.query<{ user_id: string; id: string }>(
    'select user_id, id from documents where deleting_at is not null',
  );
  const files = await pool.query<{ storage_path: string }>(
    "select storage_path from document_versions where status in ('superseded','failed') and storage_path is not null",
  );
  return {
    deleting: deleting.rows.map((r) => ({ userId: r.user_id, documentId: r.id })),
    files: files.rows.map((r) => r.storage_path),
  };
}

export async function clearStoragePaths(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  await getPool().query('update document_versions set storage_path = null where storage_path = any($1)', [paths]);
}
