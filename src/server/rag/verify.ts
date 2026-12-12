import { z } from 'zod';
import type { DropReasons } from '@/shared/api';

/** Lowercase letters and digits only, so punctuation and table separators never block a match. */
export const normalize = (text: string): string =>
  text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const MIN_QUOTE_WORDS = 2;
const MIN_QUOTE_CHARS = 6;

/** True only if the quote appears word for word in the passage. */
export function quoteIsInPassage(quote: string, passage: string): boolean {
  const q = normalize(quote);
  if (q.length < MIN_QUOTE_CHARS || q.split(' ').length < MIN_QUOTE_WORDS) return false;
  return ` ${normalize(passage)} `.includes(` ${q} `);
}

/** Every number in the statement must also appear in its quote. Stops invented figures. */
export function numbersAreSupported(statement: string, quote: string): boolean {
  const quoted = new Set(normalize(quote).split(' '));
  return normalize(statement)
    .split(' ')
    .filter((token) => /\d/.test(token))
    .every((token) => quoted.has(token));
}

const replySchema = z.object({
  found: z.boolean(),
  claims: z
    .array(z.object({ text: z.string(), source: z.number(), quote: z.string() }))
    .max(12)
    .default([]),
});

export type ModelClaim = z.infer<typeof replySchema>['claims'][number];

/** Parses the model's JSON reply. Returns null if it is not in the expected shape. */
export function parseReply(raw: string): { found: boolean; claims: ModelClaim[] } | null {
  const text = raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  try {
    const parsed = replySchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export interface VerifiedClaim extends ModelClaim {
  /** Zero-based index into the passages that were given to the model. */
  passageIndex: number;
}

/** Keeps only statements whose quote really is in the passage they cite, and counts why the others were dropped. */
export function verifyClaims(
  claims: ModelClaim[],
  passages: string[],
): { kept: VerifiedClaim[]; dropped: number; reasons: DropReasons } {
  const kept: VerifiedClaim[] = [];
  const reasons: DropReasons = {};
  const drop = (reason: keyof DropReasons) => void (reasons[reason] = (reasons[reason] ?? 0) + 1);
  for (const claim of claims) {
    const index = claim.source - 1;
    const passage = passages[index];
    const text = claim.text.trim();
    if (!Number.isInteger(claim.source) || passage === undefined || text.length === 0 || text.length > 600) drop('invalid');
    else if (!quoteIsInPassage(claim.quote, passage)) drop('quote');
    else if (!numbersAreSupported(text, claim.quote)) drop('numbers');
    else kept.push({ ...claim, text, passageIndex: index });
  }
  return { kept, dropped: claims.length - kept.length, reasons };
}
