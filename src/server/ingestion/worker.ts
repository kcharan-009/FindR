import { loadEnv } from '../config/env';
import { clearStoragePaths, deleteDocumentRows, findLeftovers, markDeleting } from '../documents/repository';
import { getEmbeddings } from '../providers/embedding';
import { storage } from '../storage/storage';
import { chunkPages } from './chunk';
import { cleanText } from './clean';
import { extractPages, PageLimitError } from './extract';
import { JobQueue } from './queue';
import { claimVersion, commitIngestion, markFailed, requeueInterrupted, type ChunkInput } from './repository';

const EMBED_BATCH = 16;

class IngestionError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

function errorCode(error: unknown): string {
  if (error instanceof IngestionError) return error.code;
  if (error instanceof PageLimitError) return 'TOO_MANY_PAGES';
  const name = error instanceof Error ? error.name : '';
  if (name === 'PasswordException') return 'PASSWORD_PROTECTED';
  if (name === 'InvalidPDFException' || name === 'FormatError' || name === 'MissingPDFException') return 'UNREADABLE';
  console.error('Ingestion failed', error);
  return 'PROCESSING_ERROR';
}

async function tryRemove(paths: string[]): Promise<void> {
  try {
    await storage.remove(paths);
    await clearStoragePaths(paths);
  } catch (error) {
    // The startup sweep will retry.
    console.error('Could not remove stored file', error instanceof Error ? error.message : error);
  }
}

export async function processVersion(versionId: string): Promise<void> {
  const env = loadEnv();
  const version = await claimVersion(versionId);
  if (!version) return;

  try {
    const file = await storage.download(version.storagePath);
    const pages = (await extractPages(file, env.MAX_PAGES)).map((page) => ({
      ...page,
      text: cleanText(page.text),
    }));
    if (pages.every((page) => page.text === '')) throw new IngestionError('NO_TEXT');

    const embeddings = getEmbeddings();
    const countTokens = await embeddings.tokenCounter();
    const chunks = chunkPages(pages, {
      maxTokens: env.CHUNK_MAX_TOKENS,
      overlapTokens: env.CHUNK_OVERLAP_TOKENS,
      countTokens,
    });

    const prepared: ChunkInput[] = [];
    for (let start = 0; start < chunks.length; start += EMBED_BATCH) {
      const batch = chunks.slice(start, start + EMBED_BATCH);
      const vectors = await embeddings.embed(batch.map((chunk) => chunk.content));
      batch.forEach((chunk, i) => prepared.push({ ...chunk, embedding: vectors[i]! }));
    }

    const result = await commitIngestion(version, pages.length, prepared, embeddings.model);
    if (result.outcome === 'abandoned') await tryRemove([version.storagePath]);
    else if (result.supersededPath) await tryRemove([result.supersededPath]);
  } catch (error) {
    const code = errorCode(error);
    const path = await markFailed(version.id, code).catch(() => null);
    if (path) await tryRemove([path]);
  }
}

const queue = new JobQueue(processVersion);

export const ingestionQueue = {
  enqueue: (versionId: string) => queue.enqueue(versionId),
  idle: () => queue.idle(),
};

/** On startup: resume interrupted work and finish deletions that were cut short. */
export async function recover(): Promise<void> {
  try {
    (await requeueInterrupted()).forEach((id) => queue.enqueue(id));
    const { deleting, files } = await findLeftovers();
    for (const { userId, documentId } of deleting) {
      const paths = await markDeleting(userId, documentId);
      if (paths) await storage.remove(paths);
      await deleteDocumentRows(userId, documentId);
    }
    if (files.length > 0) await tryRemove(files);
  } catch (error) {
    console.error('Startup recovery failed', error instanceof Error ? error.message : error);
  }
}
