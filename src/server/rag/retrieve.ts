import { loadEnv } from '../config/env';
import { getPool } from '../db/pool';
import { getEmbeddings } from '../providers/embedding';

export interface RetrievedChunk {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  versionId: string;
  versionNumber: number;
  pageNumber: number;
  content: string;
  /** Cosine similarity to the question, 0 to 1 for related text. */
  similarity: number;
}

interface Row {
  chunk_id: string;
  document_id: string;
  title: string;
  version_id: string;
  version_number: number;
  page_number: number;
  content: string;
  similarity: number;
}

const toChunk = (row: Row): RetrievedChunk => ({
  chunkId: row.chunk_id,
  documentId: row.document_id,
  documentTitle: row.title,
  versionId: row.version_id,
  versionNumber: row.version_number,
  pageNumber: row.page_number,
  content: row.content,
  similarity: Number(row.similarity),
});

// Joining on current_version_id is what keeps old versions out of every result.
const FROM = `
  from chunks c
  join documents d on d.current_version_id = c.version_id and d.id = c.document_id and d.user_id = c.user_id
  join document_versions v on v.id = c.version_id
  where c.user_id = $2 and d.deleting_at is null
    and ($3::uuid[] is null or d.id = any($3))`;
const COLUMNS = `
  select c.id as chunk_id, d.id as document_id, d.title, v.id as version_id, v.version_number,
         c.page_number, c.content, 1 - (c.embedding <=> $5::extensions.vector) as similarity`;

/** Words only, joined with OR, so a long question still matches on its rare terms. */
export function toTsQuery(question: string): string | null {
  const words = [...new Set(question.toLowerCase().match(/\p{N}+|[\p{L}\p{N}]{3,}/gu) ?? [])].slice(0, 12);
  return words.length > 0 ? words.join(' | ') : null;
}

/** Reciprocal rank fusion: a chunk ranked well by either search floats up. */
export function fuse(lists: RetrievedChunk[][], limit: number): RetrievedChunk[] {
  const scores = new Map<string, { chunk: RetrievedChunk; score: number }>();
  for (const list of lists)
    list.forEach((chunk, rank) => {
      const entry = scores.get(chunk.chunkId) ?? { chunk, score: 0 };
      entry.score += 1 / (60 + rank);
      scores.set(chunk.chunkId, entry);
    });
  return [...scores.values()].sort((a, b) => b.score - a.score).slice(0, limit).map((entry) => entry.chunk);
}

export interface Retrieval {
  chunks: RetrievedChunk[];
  /** Highest similarity between the new question alone and any chunk found. Used to refuse before calling the model. */
  bestSimilarity: number;
}

/**
 * The previous question helps find passages for a follow-up, but relevance is always
 * judged on the new question alone, so a change of topic cannot ride on the old one.
 */
/** A question this short ("And Basic?") means nothing alone, so it is judged together with the previous one. */
export const isShortFollowUp = (question: string, previousQuestion: string | undefined): boolean =>
  Boolean(previousQuestion) && question.trim().split(/\s+/).length <= 4;

export async function retrieve(
  userId: string,
  question: string,
  previousQuestion: string | undefined,
  documentIds: string[] | null,
): Promise<Retrieval> {
  const env = loadEnv();
  const searchText = previousQuestion ? `${previousQuestion}\n${question}` : question;
  const [own, combined] = await getEmbeddings().embed([question, searchText]);
  const asVector = (v: number[] | undefined) => `[${v!.join(',')}]`;
  const searchVector = asVector(combined);
  const questionVector = asVector(own);
  const pool = getPool();
  const limit = 20;

  // `judgeBy` is the vector that similarity is measured against for the relevance gate.
  const vectorSearch = async (vector: string, judgeBy = questionVector) =>
    (await pool.query<Row>(`${COLUMNS} ${FROM} order by c.embedding <=> $1::extensions.vector limit $4`, [vector, userId, documentIds, limit, judgeBy])).rows.map(toChunk);
  const textSearch = async (text: string) => {
    const tsQuery = toTsQuery(text);
    if (!tsQuery) return [];
    const result = await pool.query<Row>(
      `${COLUMNS} ${FROM} and $1::extensions.vector is not null and c.tsv @@ to_tsquery('english', $6)
       order by ts_rank_cd(c.tsv, to_tsquery('english', $6)) desc limit $4`,
      [questionVector, userId, documentIds, limit, questionVector, tsQuery],
    );
    return result.rows.map(toChunk);
  };

  // The new question is always searched on its own, so a standalone question is never pulled off
  // course by the previous one. The combined text is searched as well, to rescue short follow-ups.
  const lists = [await vectorSearch(questionVector), await textSearch(question)];
  if (previousQuestion) lists.push(await vectorSearch(searchVector, isShortFollowUp(question, previousQuestion) ? searchVector : questionVector));

  return {
    chunks: fuse(lists, env.RETRIEVAL_TOP_K),
    bestSimilarity: Math.max(0, ...lists.flat().map((c) => c.similarity)),
  };
}
