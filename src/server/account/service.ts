import { getPool } from '../db/pool';
import { HttpError } from '../http/errors';
import { deleteAuthUser } from '../auth-admin';
import { storage } from '../storage/storage';

/**
 * Erases everything a user owns: stored files first, then the account, which cascades to
 * documents, versions, chunks, embeddings, conversations, messages and sources.
 * Documents are hidden first, so a failure half-way leaves nothing visible and can be retried.
 */
export async function deleteAccount(userId: string): Promise<void> {
  const pool = getPool();
  await pool.query('update documents set deleting_at = coalesce(deleting_at, now()) where user_id = $1', [userId]);
  const { rows } = await pool.query<{ storage_path: string }>(
    'select storage_path from document_versions where user_id = $1 and storage_path is not null',
    [userId],
  );
  try {
    for (let i = 0; i < rows.length; i += 100) await storage.remove(rows.slice(i, i + 100).map((r) => r.storage_path));
    // Also sweeps files that were stored but never recorded, such as an interrupted upload.
    await storage.removeUserFolder(userId);
  } catch {
    throw new HttpError(502, 'STORAGE_DELETE_FAILED', 'Could not delete your stored files. Try again.');
  }
  try {
    await deleteAuthUser(userId);
  } catch {
    throw new HttpError(502, 'ACCOUNT_DELETE_FAILED', 'Could not delete the account. Try again.');
  }
}
