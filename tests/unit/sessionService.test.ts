import { describe, it, expect, beforeEach } from "vitest";
import { InMemorySessionRepository } from "../../src/application/session/sessionRepository.js";
import { SessionService } from "../../src/application/session/sessionService.js";

describe("SessionService", () => {
  let repo: InMemorySessionRepository;
  let service: SessionService;

  beforeEach(() => {
    repo = new InMemorySessionRepository();
    service = new SessionService(repo);
  });

  it("creates a session with an opaque id and processing status", () => {
    const session = service.create("/tmp/fake.pdf");
    expect(session.sessionId).toBeTruthy();
    expect(session.status).toBe("created");
    expect(repo.get(session.sessionId)).toEqual(session);
  });

  it("flags expired sessions", () => {
    const session = service.create("/tmp/fake.pdf");
    session.expiresAt = new Date(Date.now() - 1000);
    expect(service.isExpired(session)).toBe(true);
  });

  it("listExpired returns only expired sessions", () => {
    const fresh = service.create("/tmp/a.pdf");
    const stale = service.create("/tmp/b.pdf");
    stale.expiresAt = new Date(Date.now() - 1000);
    repo.save(stale);
    const expired = repo.listExpired(new Date());
    expect(expired.map((s) => s.sessionId)).toEqual([stale.sessionId]);
    expect(expired.map((s) => s.sessionId)).not.toContain(fresh.sessionId);
  });
});

