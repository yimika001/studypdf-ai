import { logger } from "../../config/logger.js";
import type { TempStorage } from "../storage/tempStorage.js";
import type { SessionRepository } from "../../application/session/sessionRepository.js";

export class CleanupService {
  constructor(
    private readonly storage: TempStorage,
    private readonly sessions: SessionRepository,
  ) {}

  async removeFile(filePath: string): Promise<void> {
    try {
      await this.storage.remove(filePath);
    } catch (err) {
      logger.warn({ err }, "Cleanup: failed to remove temp file");
    }
  }

  async sweepExpiredSessions(): Promise<number> {
    const expired = this.sessions.listExpired(new Date());
    for (const session of expired) {
      await this.removeFile(session.filePath);
      this.sessions.delete(session.sessionId);
      logger.info({ stage: "cleanup", sessionId: session.sessionId }, "Expired session cleaned up");
    }
    return expired.length;
  }

  startScheduler(intervalMs: number): NodeJS.Timeout {
    return setInterval(() => {
      this.sweepExpiredSessions().catch((err) => logger.error({ err }, "Cleanup sweep failed"));
    }, intervalMs);
  }
}
