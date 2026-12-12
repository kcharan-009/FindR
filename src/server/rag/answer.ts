import { INSUFFICIENT_ANSWER, type DropReasons, type MessageStatus, type Source } from '@/shared/api';
import { loadEnv } from '../config/env';
import { LlmError, type LlmProvider } from '../providers/llm/types';
import { buildMessages } from './prompt';
import type { Retrieval, RetrievedChunk } from './retrieve';
import { parseReply, verifyClaims } from './verify';

export interface Answer {
  status: Extract<MessageStatus, 'complete' | 'insufficient'>;
  content: string;
  citations: Source[];
  /** Passages given to the model, for the audit trail. Cited ones are marked. */
  considered: { chunk: RetrievedChunk; marker: number; cited: boolean }[];
  droppedClaims: number;
  droppedReasons: DropReasons;
  /** Statements that passed every check. */
  keptClaims: number;
  model: string | null;
}

export interface AnswerDeps {
  retrieve: (question: string, previousQuestion: string | undefined) => Promise<Retrieval>;
  providers: LlmProvider[];
  signal?: AbortSignal;
  onStage?: (stage: 'searching' | 'writing' | 'checking') => void;
}

const SNIPPET_LIMIT = 800;

const insufficient = (considered: Answer['considered'], model: string | null, dropped = 0, reasons: DropReasons = {}): Answer => ({
  status: 'insufficient',
  content: INSUFFICIENT_ANSWER,
  citations: [],
  considered,
  droppedClaims: dropped,
  droppedReasons: reasons,
  keptClaims: 0,
  model,
});

/** Asks each model in turn until one gives a reply in the expected shape. */
async function askModels(providers: LlmProvider[], messages: ReturnType<typeof buildMessages>, signal?: AbortSignal) {
  const failures: string[] = [];
  for (const provider of providers) {
    try {
      const raw = await provider.completeJson(messages, { maxTokens: 900, signal });
      const reply = parseReply(raw);
      if (reply) return { reply, model: provider.model };
      failures.push(`${provider.name}: unexpected reply format`);
    } catch (error) {
      if (signal?.aborted) throw error;
      failures.push(error instanceof Error ? error.message : String(error));
    }
  }
  throw new LlmError(`No model could answer. ${failures.join('; ')}`);
}

export async function answerQuestion(question: string, previousQuestion: string | undefined, deps: AnswerDeps): Promise<Answer> {
  deps.onStage?.('searching');
  const { chunks, bestSimilarity } = await deps.retrieve(question, previousQuestion);
  const toConsidered = (cited: Set<number>) => chunks.map((chunk, i) => ({ chunk, marker: i + 1, cited: cited.has(i) }));

  // Too far from anything in the user's documents: refuse without calling the model.
  if (chunks.length === 0 || bestSimilarity < loadEnv().RETRIEVAL_MIN_SCORE) return insufficient(toConsidered(new Set()), null);

  deps.onStage?.('writing');
  const { reply, model } = await askModels(
    deps.providers,
    buildMessages(chunks.map((c) => c.content), question, previousQuestion),
    deps.signal,
  );

  deps.onStage?.('checking');
  const { kept, dropped, reasons } = reply.found
    ? verifyClaims(reply.claims, chunks.map((c) => c.content))
    : { kept: [], dropped: 0, reasons: {} as DropReasons };
  if (kept.length === 0) return insufficient(toConsidered(new Set()), model, dropped, reasons);

  // Number sources in order of first use, so the reader sees [1], [2], ...
  const order = [...new Set(kept.map((c) => c.passageIndex))];
  const markerOf = new Map(order.map((passageIndex, i) => [passageIndex, i + 1]));
  const content = kept.map((c) => `${c.text} [${markerOf.get(c.passageIndex)}]`).join('\n\n');

  const citations: Source[] = order.map((passageIndex) => {
    const chunk = chunks[passageIndex]!;
    return {
      marker: markerOf.get(passageIndex)!,
      documentId: chunk.documentId,
      documentTitle: chunk.documentTitle,
      versionNumber: chunk.versionNumber,
      pageNumber: chunk.pageNumber,
      quote: kept.find((c) => c.passageIndex === passageIndex)!.quote.trim(),
      snippet: chunk.content.slice(0, SNIPPET_LIMIT),
    };
  });

  const considered = chunks.map((chunk, i) => ({
    chunk,
    cited: markerOf.has(i),
    marker: markerOf.get(i) ?? order.length + 1 + i,
  }));
  return { status: 'complete', content, citations, considered, droppedClaims: dropped, droppedReasons: reasons, keptClaims: kept.length, model };
}
