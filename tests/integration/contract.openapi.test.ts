import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { load as loadYaml } from "js-yaml";
import Ajv from "ajv";
import { createApp } from "../../src/app.js";
import { sessionRepository } from "../../src/application/session/sessionRepository.js";
import { aiProvider } from "../../src/infrastructure/ai/index.js";
import { makeReadySession } from "./ai-feature-test-helpers.js";

// ---------------------------------------------------------------------------
// Contract test: verifies docs/openapi.yaml (source of truth) against the
// actual running Express app. Black-box HTTP calls only, mocked AI provider,
// no live Gemini calls, no snapshots.
// ---------------------------------------------------------------------------

const specPath = path.join(process.cwd(), "docs", "openapi.yaml");
const spec = loadYaml(fs.readFileSync(specPath, "utf8")) as any;

const ajv = new Ajv({ strict: false, allErrors: true });

/** Compiles a named, self-contained component schema (no internal $refs) directly. */
function componentValidator(name: string) {
  const schema = spec.components.schemas[name];
  if (!schema) throw new Error(`Component schema not found in spec: ${name}`);
  return ajv.compile(schema);
}

const validateErrorResponse = componentValidator("ErrorResponse");
const validateResponseMeta = componentValidator("ResponseMeta");
const validateSessionStatus = componentValidator("SessionStatus");
const validateQuickSummaryResult = componentValidator("QuickSummaryResult");
const validateExplainSimplyResult = componentValidator("ExplainSimplyResult");
const validateGlossaryBuilderResult = componentValidator("GlossaryBuilderResult");
const validateFlashcardsResult = componentValidator("FlashcardsResult");
const validatePracticeCenterResult = componentValidator("PracticeCenterResult");
const validateHealthResponse = ajv.compile(spec.paths["/health"].get.responses["200"].content["application/json"].schema);
const validateRateLimitedResponse = ajv.compile(
  spec.components.responses.RateLimited.content["application/json"].schema,
);

function assertValid(validator: Ajv.ValidateFunction, data: unknown, label: string) {
  const ok = validator(data);
  if (!ok) {
    throw new Error(`${label} failed schema validation: ${JSON.stringify(validator.errors)}`);
  }
}

// ---------------------------------------------------------------------------
// 1. Documented path+method inventory matches expectation (8 routes).
// ---------------------------------------------------------------------------
describe("OpenAPI spec: documented path/method inventory", () => {
  it("declares exactly the 8 expected path+method combinations", () => {
    const actual = new Set<string>();
    for (const [p, methods] of Object.entries(spec.paths as Record<string, any>)) {
      for (const method of Object.keys(methods)) {
        actual.add(`${method.toUpperCase()} ${p}`);
      }
    }
    const expected = new Set([
      "GET /health",
      "GET /v1/sessions/{id}",
      "POST /v1/sessions",
      "POST /v1/sessions/{id}/ai/quick-summary",
      "POST /v1/sessions/{id}/ai/explain-simply",
      "POST /v1/sessions/{id}/ai/glossary-builder",
      "POST /v1/sessions/{id}/ai/flashcards",
      "POST /v1/sessions/{id}/ai/practice-center",
      "POST /v1/sessions/{id}/export/{format}",
    ]);
    expect(actual).toEqual(expected);
  });
});

// ---------------------------------------------------------------------------
// 2. Live app: routes exist, methods match, status codes + schemas match.
// ---------------------------------------------------------------------------
describe("OpenAPI contract vs live app", () => {
  let server: http.Server;
  let baseUrl: string;
  const fixturesDir = path.join(process.cwd(), "tests/fixtures/sample-pdfs");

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

  it("GET /health matches documented 200 shape", async () => {
    const res = await fetch(`${baseUrl}/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    const json = await res.json();
    assertValid(validateHealthResponse, json, "GET /health 200 body");
  });

  it("POST /v1/sessions matches documented 201 shape", async () => {
    const buffer = fs.readFileSync(path.join(fixturesDir, "valid.pdf"));
    const form = new FormData();
    form.append("file", new Blob([buffer], { type: "application/pdf" }), "valid.pdf");
    const res = await fetch(`${baseUrl}/v1/sessions`, { method: "POST", body: form });
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(typeof json.data.sessionId).toBe("string");
    assertValid(validateSessionStatus, json.data.status, "POST /v1/sessions 201 data.status");
    assertValid(validateResponseMeta, json.meta, "POST /v1/sessions 201 meta");
  });

  it("POST /v1/sessions matches documented 400 error shape (missing file)", async () => {
    const res = await fetch(`${baseUrl}/v1/sessions`, { method: "POST", body: new FormData() });
    expect(res.status).toBe(400);
    const json = await res.json();
    assertValid(validateErrorResponse, json, "POST /v1/sessions 400 body");
  });

  // -- AI feature routes: success-path schema validation for all 5 --------
  const aiCases: Array<{
    feature: string;
    path: string;
    mockResult: unknown;
    validator: Ajv.ValidateFunction;
  }> = [
    {
      feature: "quick-summary",
      path: "quick-summary",
      mockResult: { summary: "S", bulletPoints: ["a", "b"] },
      validator: validateQuickSummaryResult,
    },
    {
      feature: "explain-simply",
      path: "explain-simply",
      mockResult: { explanation: "E", keyTakeaways: ["a"] },
      validator: validateExplainSimplyResult,
    },
    {
      feature: "glossary-builder",
      path: "glossary-builder",
      mockResult: { terms: [{ term: "T", definition: "D" }] },
      validator: validateGlossaryBuilderResult,
    },
    {
      feature: "flashcards",
      path: "flashcards",
      mockResult: { flashcards: [{ question: "Q", answer: "A" }] },
      validator: validateFlashcardsResult,
    },
    {
      feature: "practice-center",
      path: "practice-center",
      mockResult: { questions: [{ question: "Q", options: ["a", "b"], answer: "a", explanation: "" }] },
      validator: validatePracticeCenterResult,
    },
  ];

  for (const c of aiCases) {
    it(`POST /v1/sessions/:id/ai/${c.path} matches documented 200 shape`, async () => {
      const session = makeReadySession();
      sessionRepository.save(session);

      vi.spyOn(aiProvider, "complete").mockResolvedValueOnce({
        text: JSON.stringify(c.mockResult),
        provider: "mock",
        model: "mock-model",
        durationMs: 1,
        promptChars: 10,
        responseChars: 10,
      });

      const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/ai/${c.path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chapterId: "ch1" }),
      });
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      assertValid(c.validator, json.data, `POST .../ai/${c.path} 200 data`);
      assertValid(validateResponseMeta, json.meta, `POST .../ai/${c.path} 200 meta`);
    });
  }

  it("AI feature route matches documented 404 error shape (unknown session)", async () => {
    const res = await fetch(`${baseUrl}/v1/sessions/${randomUUID()}/ai/quick-summary`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(404);
    const json = await res.json();
    assertValid(validateErrorResponse, json, "AI route 404 body");
    expect(json.error.code).toBe("SESSION_NOT_FOUND");
  });

  it("AI feature route matches documented 409 error shape (session not ready)", async () => {
    const session = makeReadySession();
    session.status = "processing";
    session.knowledgeDocument = undefined;
    sessionRepository.save(session);

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/ai/quick-summary`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(409);
    const json = await res.json();
    assertValid(validateErrorResponse, json, "AI route 409 body");
    expect(json.error.code).toBe("SESSION_NOT_READY");
  });

  it("AI feature route: unknown body fields are silently stripped, matching the (corrected) spec", async () => {
    const session = makeReadySession();
    sessionRepository.save(session);

    vi.spyOn(aiProvider, "complete").mockResolvedValueOnce({
      text: JSON.stringify({ summary: "S", bulletPoints: ["a"] }),
      provider: "mock",
      model: "mock-model",
      durationMs: 1,
      promptChars: 10,
      responseChars: 10,
    });

    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/ai/quick-summary`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chapterId: "ch1", unexpectedField: "stripped, not rejected" }),
    });
    // The underlying Zod body schemas (chapterOnlyBodySchema etc.) don't call
    // .strict(), so unknown fields are stripped rather than rejected. The
    // spec previously claimed additionalProperties:false (implying 400);
    // that was a documentation bug, corrected in docs/openapi.yaml rather
    // than changing this working app behavior.
    expect(res.status).toBe(200);
  });

  // -- Export route ---------------------------------------------------------
  const validExportBody = { feature: "quick-summary", result: { summary: "S", bulletPoints: ["a", "b"] } };

  it("POST /v1/sessions/:id/export/pdf matches documented 200 shape", async () => {
    const session = makeReadySession();
    sessionRepository.save(session);
    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/export/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validExportBody),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/pdf");
    expect(res.headers.get("content-disposition")).toContain(`${session.sessionId}-quick-summary.pdf`);
  });

  it("POST /v1/sessions/:id/export/docx matches documented 200 shape", async () => {
    const session = makeReadySession();
    sessionRepository.save(session);
    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/export/docx`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validExportBody),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    expect(res.headers.get("content-disposition")).toContain(`${session.sessionId}-quick-summary.docx`);
  });

  it("POST /v1/sessions/:id/export/:format matches documented 400 for invalid format", async () => {
    const session = makeReadySession();
    sessionRepository.save(session);
    const res = await fetch(`${baseUrl}/v1/sessions/${session.sessionId}/export/xyz`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validExportBody),
    });
    expect(res.status).toBe(400);
    const json = await res.json();
    assertValid(validateErrorResponse, json, "export 400 body");
  });

  it("POST /v1/sessions/:id/export/:format matches documented 404/409 error shapes", async () => {
    const notFoundRes = await fetch(`${baseUrl}/v1/sessions/${randomUUID()}/export/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validExportBody),
    });
    expect(notFoundRes.status).toBe(404);
    assertValid(validateErrorResponse, await notFoundRes.json(), "export 404 body");

    const notReady = makeReadySession();
    notReady.status = "processing";
    notReady.knowledgeDocument = undefined;
    sessionRepository.save(notReady);
    const notReadyRes = await fetch(`${baseUrl}/v1/sessions/${notReady.sessionId}/export/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validExportBody),
    });
    expect(notReadyRes.status).toBe(409);
    assertValid(validateErrorResponse, await notReadyRes.json(), "export 409 body");
  });
});

// ---------------------------------------------------------------------------
// 3. Rate limiting: isolated app instance so earlier requests in this file
//    don't consume the shared 100-request window before this runs.
// ---------------------------------------------------------------------------
describe("OpenAPI contract: rate limiting (429)", () => {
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

  it("returns documented 429 shape (no requestId field) once the window limit is exceeded", async () => {
    let last: Response | undefined;
    for (let i = 0; i < 101; i++) {
      last = await fetch(`${baseUrl}/health`);
    }
    expect(last!.status).toBe(429);
    const json = await last!.json();
    assertValid(validateRateLimitedResponse, json, "429 body");
    expect(json).not.toHaveProperty("requestId");
  }, 30000);
});
