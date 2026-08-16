import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import http from "node:http";
import { randomUUID } from "node:crypto";
import { createApp } from "../../src/app.js";
import { sessionRepository } from "../../src/application/session/sessionRepository.js";
import { PdfExportGenerator } from "../../src/infrastructure/export/PdfExportGenerator.js";
import { makeReadySession } from "./ai-feature-test-helpers.js";

describe("POST /v1/sessions/:id/export/:format", () => {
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

  const validBody = {
    feature: "quick-summary",
    result: { summary: "S", bulletPoints: ["a", "b"] },
  };

  it("exports a PDF successfully with correct headers", async () => {
    const session = makeReadySession();
    sessionRepository.save(session);

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/export/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/pdf");
    expect(res.headers.get("content-disposition")).toContain(
      `${session.sessionId}-quick-summary.pdf`,
    );
    const buffer = Buffer.from(await res.arrayBuffer());
    expect(buffer.subarray(0, 5).toString("utf8")).toBe("%PDF-");
  });

  it("exports a DOCX successfully with correct headers", async () => {
    const session = makeReadySession();
    sessionRepository.save(session);

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/export/docx`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    expect(res.headers.get("content-disposition")).toContain(
      `${session.sessionId}-quick-summary.docx`,
    );
    const buffer = Buffer.from(await res.arrayBuffer());
    expect(buffer[0]).toBe(0x50);
    expect(buffer[1]).toBe(0x4b);
  });

  it("returns 400 for an invalid format", async () => {
    const session = makeReadySession();
    sessionRepository.save(session);

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/export/txt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validBody),
    });
    expect(res.status).toBe(400);
  });

  it("returns 400 for an invalid result payload", async () => {
    const session = makeReadySession();
    sessionRepository.save(session);

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/export/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ feature: "quick-summary", result: { summary: "S" } }),
    });
    expect(res.status).toBe(400);
  });

  it("returns 404 for an unknown session id", async () => {
    const res = await fetch(`${baseUrl}/v1/sessions/${randomUUID()}/export/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validBody),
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

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/export/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validBody),
    });
    const json = await res.json();
    expect(res.status).toBe(409);
    expect(json.error.code).toBe("SESSION_NOT_READY");
  });

  it("returns 500 via existing error handling when the generator fails", async () => {
    const session = makeReadySession();
    sessionRepository.save(session);

    vi.spyOn(PdfExportGenerator.prototype, "generate").mockRejectedValueOnce(new Error("boom"));

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/export/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validBody),
    });
    const json = await res.json();
    expect(res.status).toBe(500);
    expect(json.error.code).toBe("EXPORT_FAILED");

    vi.restoreAllMocks();
  });
});
