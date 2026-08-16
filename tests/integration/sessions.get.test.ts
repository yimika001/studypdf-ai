import { describe, it, expect, beforeAll, afterAll } from "vitest";
import http from "node:http";
import { randomUUID } from "node:crypto";
import { createApp } from "../../src/app.js";
import { sessionRepository } from "../../src/application/session/sessionRepository.js";
import { makeReadySession } from "./ai-feature-test-helpers.js";
import type { DocumentSession } from "../../src/application/session/session.js";

describe("GET /v1/sessions/:id", () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(() => server.close());

  it("returns 200 with stage/progress for a processing session", async () => {
    const now = new Date();
    const session: DocumentSession = {
      sessionId: randomUUID(),
      status: "extracting",
      progress: 0.4,
      createdAt: now,
      lastActivityAt: now,
      expiresAt: new Date(now.getTime() + 60_000),
      filePath: "unused",
    };
    sessionRepository.save(session);

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}`);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({
      sessionId: session.sessionId,
      status: "extracting",
      progress: 40,
      error: null,
      knowledgeDocument: null,
    });
  });

  it("returns 200 with knowledgeDocument for a ready session", async () => {
    const session = makeReadySession();
    sessionRepository.save(session);

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}`);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.status).toBe("ready");
    expect(body.progress).toBe(100);
    expect(body.error).toBeNull();
    expect(body.knowledgeDocument).toEqual(session.knowledgeDocument);
  });

  it("returns 200 with error for a failed session", async () => {
    const now = new Date();
    const session: DocumentSession = {
      sessionId: randomUUID(),
      status: "failed",
      progress: 0.6,
      createdAt: now,
      lastActivityAt: now,
      expiresAt: new Date(now.getTime() + 60_000),
      filePath: "unused",
      error: "Processing failed: unreadable PDF structure",
    };
    sessionRepository.save(session);

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}`);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.status).toBe("failed");
    expect(body.error).toBe("Processing failed: unreadable PDF structure");
    expect(body.knowledgeDocument).toBeNull();
  });

  it("returns 404 for an unknown session id", async () => {
    const res = await fetch(`${baseUrl}/v1/sessions/${randomUUID()}`);
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body.error.code).toBe("SESSION_NOT_FOUND");
    expect(body.requestId).toBeTruthy();
  });

  it("does not expose internal fields (filePath, raw pdfjs structures)", async () => {
    const session = makeReadySession();
    sessionRepository.save(session);

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}`);
    const body = await res.json();
    const raw = JSON.stringify(body);

    expect(body.filePath).toBeUndefined();
    expect(raw).not.toContain("textItems");
    expect(raw).not.toContain("buffer");
  });
});