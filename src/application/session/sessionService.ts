import { randomUUID } from "node:crypto";
import type { DocumentSession } from "./session.js";
import type { SessionRepository } from "./sessionRepository.js";
import { config } from "../../config/index.js";

export class SessionService {
  constructor(private readonly repo: SessionRepository) {}

  create(filePath: string): DocumentSession {
    const now = new Date();
    const session: DocumentSession = {
      sessionId: randomUUID(),
      status: "created",
      progress: 0,
      createdAt: now,
      lastActivityAt: now,
      expiresAt: new Date(now.getTime() + config.SESSION_TTL_MS),
      filePath,
    };
    this.repo.save(session);
    return session;
  }

  isExpired(session: DocumentSession, now: Date = new Date()): boolean {
    return session.expiresAt <= now;
  }
}
