import type { DropReasons, MessageStatus, Outcome, Receipt, ReceiptPassage } from '@/shared/api';

interface Recorded {
  status: MessageStatus;
  model: string | null;
  dropped: number;
  kept: number;
  reasons: DropReasons;
  passages: ReceiptPassage[];
}

/** Rebuilds how an answer was produced from what was recorded. Nothing is estimated. */
export function buildReceipt(r: Recorded): Receipt | null {
  if (r.status === 'redacted' || r.status === 'failed') return null;
  let outcome: Outcome;
  if (r.status === 'complete') outcome = 'answered';
  else if (r.model === null) outcome = 'too_far'; // refused before the model was called
  else if (r.dropped > 0) outcome = 'unverified';
  else outcome = 'not_in_passages';
  return { outcome, passages: r.passages, kept: r.kept, dropped: r.dropped, reasons: r.reasons };
}
