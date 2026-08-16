import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import http from "node:http";
import { randomUUID } from "node:crypto";
import { createApp } from "../../src/app.js";
import { sessionRepository } from "../../src/application/session/sessionRepository.js";
import { aiProvider } from "../../src/infrastructure/ai/index.js";
import { AIProviderError } from "../../src/infrastructure/ai/AIProvider.js";
import { makeReadySession } from "./ai-feature-test-helpers.js";

describe("POST /v1/sessions/:id/ai/flashcards", () => {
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
  afterEach(() => vi.restoreAllMocks());

  it("returns 200 with a validated flashcards result for a ready session", async () => {
    const session = makeReadySession();
    sessionRepository.save(session);

    vi.spyOn(aiProvider, "complete").mockResolvedValueOnce({
      text: JSON.stringify({ flashcards: [{ question: "What is X?", answer: "Y" }] }),
      provider: "mock",
      model: "mock-model",
      durationMs: 1,
      promptChars: 10,
      responseChars: 10,
    });

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/ai/flashcards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chapterId: "ch1", count: 5 }),
    });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data.flashcards)).toBe(true);
  });

  it("returns 404 for an unknown session id", async () => {
    const res = await fetch(`${baseUrl}/v1/sessions/${randomUUID()}/ai/flashcards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const json = await res.json();
    expect(res.status).toBe(404);
    expect(json.error.code).toBe("SESSION_NOT_FOUND");
  });

  it("returns 409 when the session is not ready", async () => {
    const session = makeReadySession();
    session.status = "processing";
    session.knowledgeDocument = undefined;
    sessionRepository.save(session);

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/ai/flashcards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const json = await res.json();
    expect(res.status).toBe(409);
    expect(json.error.code).toBe("SESSION_NOT_READY");
  });

  it("returns 400 for an invalid session id", async () => {
    const res = await fetch(`${baseUrl}/v1/sessions/not-a-uuid/ai/flashcards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(400);
  });

  it("returns 400 when count is out of range", async () => {
    const session = makeReadySession();
    sessionRepository.save(session);

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/ai/flashcards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ count: 999 }),
    });
    expect(res.status).toBe(400);
  });

  it("returns 502 when the AI provider fails", async () => {
    const session = makeReadySession();
    sessionRepository.save(session);

    vi.spyOn(aiProvider, "complete").mockRejectedValueOnce(
      new AIProviderError("simulated provider failure", "mock"),
    );

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/ai/flashcards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chapterId: "ch1" }),
    });
    const json = await res.json();
    expect(res.status).toBe(502);
    expect(json.error.code).toBe("AI_PROVIDER_ERROR");
  });

  it("returns 502 when the AI response is malformed", async () => {
    const session = makeReadySession();
    sessionRepository.save(session);

    vi.spyOn(aiProvider, "complete").mockResolvedValue({
      text: JSON.stringify({ flashcards: [{ question: "What is X?" }] }),
      provider: "mock",
      model: "mock-model",
      durationMs: 1,
      promptChars: 10,
      responseChars: 10,
    });

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/ai/flashcards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chapterId: "ch1" }),
    });
    const json = await res.json();
    expect(res.status).toBe(502);
    expect(json.error.code).toBe("AI_RESPONSE_INVALID");
  });
});
