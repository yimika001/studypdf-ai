import http from "node:http";
import { randomUUID } from "node:crypto";
import { createApp } from "../app.js";
import { sessionRepository } from "../application/session/sessionRepository.js";
import type { DocumentSession } from "../application/session/session.js";
import type { KnowledgeDocument } from "../domain/knowledge/types.js";

function makeReadySession(): DocumentSession {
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

async function main() {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  const routes: { feature: string; path: string; body: object }[] = [
    { feature: "explain-simply", path: "explain-simply", body: {} },
    { feature: "glossary-builder", path: "glossary-builder", body: {} },
    { feature: "flashcards", path: "flashcards", body: { chapterId: "ch1", count: 5 } },
    { feature: "practice-center", path: "practice-center", body: {} },
  ];

  for (const r of routes) {
    const session = makeReadySession();
    sessionRepository.save(session);
    const start = Date.now();
    try {
      const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/ai/${r.path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(r.body),
      });
      const duration = Date.now() - start;
      const json: any = await res.json();
      console.log(`[${r.feature}] status=${res.status} durationMs=${duration} success=${json.success}`);
      if (!json.success) console.log(`[${r.feature}] error=${JSON.stringify(json.error)}`);
    } catch (err) {
      console.log(`[${r.feature}] THREW ${(err as Error).message}`);
    }
  }

  server.close();
  process.exit(0);
}

main();
