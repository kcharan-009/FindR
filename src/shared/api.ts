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
