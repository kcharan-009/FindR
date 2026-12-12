export interface ApiError {
  error: { code: string; message: string; details?: unknown };
}

export interface HealthResponse {
  status: 'ok';
}

export type VersionStatus = 'queued' | 'processing' | 'ready' | 'failed' | 'superseded';

export interface DocumentVersion {
  id: string;
  versionNumber: number;
  status: VersionStatus;
  errorCode: string | null;
  fileName: string;
  sizeBytes: number;
  pageCount: number | null;
  createdAt: string;
}

export interface DocumentSummary {
  id: string;
  title: string;
  /** The version answers come from. Null until the first version is ready. */
  currentVersion: DocumentVersion | null;
  /** A newer version that is being processed or has failed. */
  pendingVersion: DocumentVersion | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentDetail extends DocumentSummary {
  versions: DocumentVersion[];
}

/** Shown to the user when a file cannot be processed. */
export const INGESTION_ERRORS: Record<string, string> = {
  PASSWORD_PROTECTED: 'This PDF is password protected. Remove the password and upload it again.',
  UNREADABLE: 'This file could not be read as a PDF. It may be damaged.',
  NO_TEXT: 'No text was found. Scanned documents need OCR, which is not supported yet.',
  TOO_MANY_PAGES: 'This PDF has more pages than the limit allows.',
  PROCESSING_ERROR: 'Processing failed unexpectedly. Please try uploading again.',
};

export interface Source {
  marker: number;
  documentId: string;
  documentTitle: string;
  versionNumber: number;
  pageNumber: number;
  /** Words copied from the document that support the statement. */
  quote: string;
  /** The surrounding passage, for display. Null once its version is replaced. */
  snippet: string | null;
}

/** Why statements were left out of an answer. */
export interface DropReasons {
  /** The quote was not found word for word in the passage. */
  quote?: number;
  /** The statement held a number that the quote does not contain. */
  numbers?: number;
  /** The statement named a passage that does not exist, or was empty or too long. */
  invalid?: number;
}

export type Outcome = 'answered' | 'too_far' | 'not_in_passages' | 'unverified';

export interface ReceiptPassage {
  documentTitle: string;
  pageNumber: number;
  versionNumber: number;
  cited: boolean;
}

/** How an answer was produced and checked. Everything here is recorded, none of it is estimated. */
export interface Receipt {
  outcome: Outcome;
  /** Every passage the model was given, in the order given. */
  passages: ReceiptPassage[];
  kept: number;
  dropped: number;
  reasons: DropReasons;
}

export type MessageStatus = 'complete' | 'insufficient' | 'failed' | 'redacted';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  status: MessageStatus;
  /** Statements the model made that could not be verified and were left out. */
  droppedClaims: number;
  citations: Source[];
  /** Present on answers that were produced by the pipeline. */
  receipt: Receipt | null;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationDetail extends Conversation {
  messages: Message[];
}

export const INSUFFICIENT_ANSWER =
  "I couldn't find this in your documents, so I won't guess. Try rephrasing, or check that the right document is uploaded.";
