import { logError } from '../log';
import { createHash, randomUUID } from 'node:crypto';
import { loadEnv } from '../config/env';
import { HttpError } from '../http/errors';
import { ingestionQueue } from '../ingestion/worker';
import { storage, storagePath } from '../storage/storage';
import * as repo from './repository';

export interface UploadedFile {
  buffer: Buffer;
  originalName: string;
}

function validatePdf(file: UploadedFile): void {
  if (file.buffer.length === 0) throw new HttpError(400, 'EMPTY_FILE', 'The file is empty');
  if (file.buffer.subarray(0, 5).toString('latin1') !== '%PDF-')
    throw new HttpError(415, 'NOT_A_PDF', 'Only PDF files are supported');
}

/** Strips control characters and path parts; the name is only ever displayed. */
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  const cleaned = base.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 200);
  return cleaned || 'document.pdf';
}

const titleFrom = (fileName: string) => fileName.replace(/\.pdf$/i, '').trim() || 'Untitled document';

async function storeFile(userId: string, documentId: string, file: UploadedFile) {
  validatePdf(file);
  const sha256 = createHash('sha256').update(file.buffer).digest('hex');
  if (await repo.hasSameFile(userId, sha256))
    throw new HttpError(409, 'DUPLICATE_FILE', 'You have already uploaded this exact file');
  const id = randomUUID();
  const fileName = cleanFileName(file.originalName);
  const path = storagePath(userId, documentId, id);
  await storage.upload(path, file.buffer);
  return { id, path, fileName, sha256, sizeBytes: file.buffer.length };
}

export async function uploadDocument(userId: string, file: UploadedFile, title?: string) {
  if ((await repo.countDocuments(userId)) >= loadEnv().MAX_DOCUMENTS_PER_USER)
    throw new HttpError(409, 'QUOTA_EXCEEDED', 'Document limit reached. Delete a document to upload another.');
  const documentId = randomUUID();
  const stored = await storeFile(userId, documentId, file);
  try {
    await repo.createDocument(userId, documentId, title?.trim() || titleFrom(stored.fileName), {
      id: stored.id,
      storagePath: stored.path,
      fileName: stored.fileName,
      sizeBytes: stored.sizeBytes,
      sha256: stored.sha256,
    });
  } catch (error) {
    await storage.remove([stored.path]).catch(() => {});
    throw error;
  }
  ingestionQueue.enqueue(stored.id);
  return (await repo.getDocument(userId, documentId))!;
}

export async function uploadVersion(userId: string, documentId: string, file: UploadedFile) {
  if (!(await repo.getDocument(userId, documentId))) throw new HttpError(404, 'NOT_FOUND', 'Document not found');
  const stored = await storeFile(userId, documentId, file);
  try {
    await repo.createVersion(userId, documentId, {
      id: stored.id,
      storagePath: stored.path,
      fileName: stored.fileName,
      sizeBytes: stored.sizeBytes,
      sha256: stored.sha256,
    });
  } catch (error) {
    await storage.remove([stored.path]).catch(() => {});
    throw error;
  }
  ingestionQueue.enqueue(stored.id);
  return (await repo.getDocument(userId, documentId))!;
}

export async function removeDocument(userId: string, documentId: string): Promise<void> {
  const paths = await repo.markDeleting(userId, documentId);
  if (!paths) throw new HttpError(404, 'NOT_FOUND', 'Document not found');
  try {
    await storage.remove(paths);
  } catch (error) {
    logError('Stored file delete failed', error);
    throw new HttpError(502, 'STORAGE_DELETE_FAILED', 'Could not delete the stored file. Try again.');
  }
  await repo.deleteDocumentRows(userId, documentId);
}

export async function fileUrl(userId: string, documentId: string) {
  if (!(await repo.getDocument(userId, documentId))) throw new HttpError(404, 'NOT_FOUND', 'Document not found');
  const path = await repo.currentFilePath(userId, documentId);
  if (!path) throw new HttpError(409, 'NOT_READY', 'This document is not ready yet');
  const expiresIn = 60;
  return { url: await storage.signedUrl(path, expiresIn), expiresIn };
}
