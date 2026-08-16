import { randomUUID } from "node:crypto";
import type { DocumentSession } from "../../src/application/session/session.js";
import type { KnowledgeDocument } from "../../src/domain/knowledge/types.js";

export function makeReadySession(): DocumentSession {
  const now = new Date();
  const knowledgeDocument = {
    metadata: {} as any,
    pages: [{ pageNumber: 1, text: "Photosynthesis converts light into chemical energy.", ocrUsed: false }],
    chapters: [
      { id: "ch1", title: "Chapter 1", startPage: 1, endPage: 1, confidence: 1, sections: [] },
    ],
    tables: [],
  } as unknown as KnowledgeDocument;

  return {
    sessionId: randomUUID(),
    status: "ready",
    progress: 1,
    createdAt: now,
    lastActivityAt: now,
    expiresAt: new Date(now.getTime() + 60_000),
    filePath: "unused",
    knowledgeDocument,
  };
}
