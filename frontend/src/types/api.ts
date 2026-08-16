export type SessionStatus =
  | 'created'
  | 'processing'
  | 'extracting'
  | 'ocr'
  | 'detecting-structure'
  | 'assembling'
  | 'ready'
  | 'failed'
  | 'expired';

export type Confidence = 'high' | 'medium' | 'low';

export interface Section {
  id: string;
  chapterId: string;
  title: string;
  startPage: number;
  endPage: number;
  confidence: Confidence;
}

export interface Chapter {
  id: string;
  title: string;
  startPage: number;
  endPage: number;
  confidence: Confidence;
  sections: Section[];
}

export interface TableData {
  id: string;
  page: number;
  headers: string[];
  rows: string[][];
  confidence: number;
}

export interface KnowledgePage {
  pageNumber: number;
  text: string;
  ocrUsed: boolean;
}

export interface DocumentMetadata {
  pageCount: number;
  title?: string;
  author?: string;
  pdfFormatVersion?: string;
  processedAt: string;
  ocrPageCount: number;
}

export interface KnowledgeDocument {
  metadata: DocumentMetadata;
  pages: KnowledgePage[];
  chapters: Chapter[];
  tables: TableData[];
}

export interface SessionCreateData {
  sessionId: string;
  status: SessionStatus;
}

export interface SessionDetail {
  sessionId: string;
  status: SessionStatus;
  progress: number;
  error?: string;
  knowledgeDocument?: KnowledgeDocument;
}

export type ApiErrorCode =
  | 'FILE_REQUIRED'
  | 'INVALID_EXTENSION'
  | 'INVALID_MIME_TYPE'
  | 'INVALID_FILE_SIZE'
  | 'INVALID_FILE_SIGNATURE'
  | 'SESSION_NOT_FOUND'
  | 'SESSION_NOT_READY'
  | 'SESSION_CREATE_FAILED'
  | 'AI_PROVIDER_ERROR'
  | 'AI_RESPONSE_INVALID'
  | 'VALIDATION_ERROR'
  | 'EXPORT_FAILED'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export interface ApiErrorBody {
  code: ApiErrorCode;
  message: string;
  details?: unknown;
}

export interface ApiErrorEnvelope {
  success: false;
  error: ApiErrorBody;
  requestId?: string;
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
  meta?: unknown;
}