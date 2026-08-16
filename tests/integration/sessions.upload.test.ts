import { describe, it, expect, beforeAll, afterAll } from "vitest";
import http from "node:http";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createApp } from "../../src/app.js";

const fixturesDir = path.join(process.cwd(), "tests/fixtures/sample-pdfs");

describe("POST /v1/sessions", () => {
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

  afterAll(() => {
    server.close();
  });

  function buildForm(filePath: string, filename: string, type: string): FormData {
    const buffer = readFileSync(filePath);
    const form = new FormData();
    form.append("file", new Blob([buffer], { type }), filename);
    return form;
  }

  it("returns 201 and a sessionId for a valid PDF", async () => {
    const form = buildForm(path.join(fixturesDir, "valid.pdf"), "valid.pdf", "application/pdf");
    const res = await fetch(`${baseUrl}/v1/sessions`, { method: "POST", body: form });
    const json = await res.json();
    expect(res.status).toBe(201);
    expect(json.success).toBe(true);
    expect(json.data.sessionId).toBeTruthy();
    expect(json.data.status).toBe("created");
  });

  it("returns 4xx when no file is provided", async () => {
    const res = await fetch(`${baseUrl}/v1/sessions`, { method: "POST", body: new FormData() });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
  });

  it("returns 4xx for a non-PDF file", async () => {
    const form = buildForm(path.join(fixturesDir, "notpdf.txt"), "notpdf.txt", "text/plain");
    const res = await fetch(`${baseUrl}/v1/sessions`, { method: "POST", body: form });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
  });

  it("returns 4xx for a .pdf file with an invalid signature", async () => {
    const form = buildForm(path.join(fixturesDir, "invalid.pdf"), "invalid.pdf", "application/pdf");
    const res = await fetch(`${baseUrl}/v1/sessions`, { method: "POST", body: form });
    const json = await res.json();
    expect(res.status).toBe(400);
    expect(json.error.code).toBe("INVALID_FILE_SIGNATURE");
  });
});

