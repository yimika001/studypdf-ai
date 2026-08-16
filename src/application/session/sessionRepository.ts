import type { DocumentSession } from "./session.js";

export interface SessionRepository {
  save(session: DocumentSession): void;
  get(sessionId: string): DocumentSession | undefined;
  delete(sessionId: string): void;
  listExpired(now: Date): DocumentSession[];
}

export class InMemorySessionRepository implements SessionRepository {
  private readonly sessions = new Map<string, DocumentSession>();

  save(session: DocumentSession): void {
    this.sessions.set(session.sessionId, session);
  }

  get(sessionId: string): DocumentSession | undefined {
    return this.sessions.get(sessionId);
  }

  delete(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  listExpired(now: Date): DocumentSession[] {
    return [...this.sessions.values()].filter((s) => s.expiresAt <= now);
  }
}

export const sessionRepository: SessionRepository = new InMemorySessionRepository();
