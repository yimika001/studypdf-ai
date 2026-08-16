import type { KnowledgeDocument } from "../../domain/knowledge/types.js";

export type SessionStatus =
  | "created"
  | "processing"
  | "extracting"
  | "ocr"
  | "detecting-structure"
  | "assembling"
  | "ready"
  | "failed"
  | "expired";

export interface DocumentSession {
  sessionId: string;
  status: SessionStatus;
  progress: number; // 0-1, stage-level only, not per-page precision
  createdAt: Date;
  lastActivityAt: Date;
  expiresAt: Date;
  filePath: string;
  knowledgeDocument?: KnowledgeDocument;
  error?: string;
}
