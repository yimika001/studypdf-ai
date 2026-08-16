import { describe, it, expect, beforeAll, afterAll } from "vitest";
import http from "node:http";

process.env.CORS_ORIGIN = "http://localhost:5173";

describe("CORS", () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    const { createApp } = await import("../../src/app.js");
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

  it("allowed origin receives matching Access-Control-Allow-Origin header", async () => {
    const res = await fetch(`${baseUrl}/health`, {
      headers: { Origin: "http://localhost:5173" },
    });
    expect(res.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
  });

  it("disallowed origin does not receive a matching CORS header", async () => {
    const res = await fetch(`${baseUrl}/health`, {
      headers: { Origin: "http://evil.example.com" },
    });
    expect(res.headers.get("access-control-allow-origin")).not.toBe("http://evil.example.com");
  });

  it("existing API routes still work", async () => {
    const res = await fetch(`${baseUrl}/health`);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.status).toBe("ok");
  });

  it("request id and rate-limit behavior are unaffected", async () => {
    const noFileRes = await fetch(`${baseUrl}/v1/sessions`, { method: "POST", body: new FormData() });
    const noFileJson = await noFileRes.json();
    expect(noFileJson.requestId).toBeTruthy();

    const healthRes = await fetch(`${baseUrl}/health`);
    const hasRateLimitHeader = [...healthRes.headers.keys()].some((h) => h.toLowerCase().startsWith("ratelimit"));
    expect(hasRateLimitHeader).toBe(true);
  });
});