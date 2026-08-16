import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import http from "node:http";

describe("GET /docs (Swagger UI)", () => {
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

  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  it("serves the Swagger UI shell", async () => {
    const res = await fetch(`${baseUrl}/docs/`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");

    const body = await res.text();
    expect(body).toContain("swagger-ui-init.js");
  });

  it("injects the documented API title and routes from docs/openapi.yaml", async () => {
    const res = await fetch(`${baseUrl}/docs/swagger-ui-init.js`);
    expect(res.status).toBe(200);

    const body = await res.text();
    expect(body).toContain("StudyPDF AI API");
    expect(body).toContain("quick-summary");
    expect(body).toContain("export");
  });

  it("does not expose Swagger UI when NODE_ENV is production", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");

    const { createApp: createProdApp } = await import("../../src/app.js");
    const prodApp = createProdApp();
    const prodServer = http.createServer(prodApp);
    await new Promise<void>((resolve) => prodServer.listen(0, resolve));
    const address = prodServer.address();
    const port = typeof address === "object" && address ? address.port : 0;
    const prodBaseUrl = `http://127.0.0.1:${port}`;

    const res = await fetch(`${prodBaseUrl}/docs/`);
    expect(res.status).toBe(404);

    await new Promise<void>((resolve) => prodServer.close(() => resolve()));
    vi.unstubAllEnvs();
    vi.resetModules();
  });
});
