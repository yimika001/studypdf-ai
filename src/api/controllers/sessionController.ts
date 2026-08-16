import type { Request, Response, NextFunction } from "express";
import { validatePdfUpload } from "../../domain/processing/upload/pdfValidation.js";
import { tempStorage } from "../../infrastructure/storage/tempStorage.js";
import { sessionService } from "../../application/session/index.js";
import { sessionRepository } from "../../application/session/sessionRepository.js";
import { documentProcessingService } from "../../application/session/document-processing.service.js";
import { cleanupService } from "../../infrastructure/cleanup/index.js";
import { config } from "../../config/index.js";
import { AppError } from "../../utils/AppError.js";

export async function createSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  const start = Date.now();
  let filePath: string | undefined;

  try {
    await validatePdfUpload(req.file, config.UPLOAD_MAX_FILE_SIZE_BYTES);

    const stored = await tempStorage.save(req.file!.buffer);
    filePath = stored.filePath;

    let session;
    try {
      session = sessionService.create(filePath);
    } catch {
      await cleanupService.removeFile(filePath);
      throw new AppError(500, "Failed to create document session", "SESSION_CREATE_FAILED");
    }

    req.log.info(
      { stage: "upload", sessionId: session.sessionId, durationMs: Date.now() - start },
      "Upload completed",
    );

    res.status(201).json({
      success: true,
      data: { sessionId: session.sessionId, status: session.status },
      meta: { requestId: req.id, timestamp: new Date().toISOString() },
    });

    const sessionId = session.sessionId;
    // Fire-and-forget: processing runs after the response is sent so upload
    // latency is unaffected. documentProcessingService.process() catches
    // all its own errors internally and never rejects; this .catch is
    // defense-in-depth against unhandled rejections regardless.
    void documentProcessingService.process(sessionId, req.log).catch((err) => {
      req.log.error({ stage: "process", sessionId, err }, "Unexpected processing error");
    });
  } catch (err) {
    if (filePath) await cleanupService.removeFile(filePath);
    next(err);
  }
}

/**
 * GET /v1/sessions/:id
 * Read-only status/progress poll. Never throws SESSION_NOT_READY (that
 * belongs to the AI-feature routes only) — this endpoint's whole purpose
 * is to be pollable during processing, so any known status is a valid 200.
 * Only an unknown session id is an error.
 */
export function getSession(req: Request, res: Response, next: NextFunction): void {
  try {
    const { id } = req.params as { id: string };
    const session = sessionRepository.get(id);
    if (!session) {
      throw new AppError(404, "Session not found", "SESSION_NOT_FOUND");
    }

    const isReady = session.status === "ready" && !!session.knowledgeDocument;

    res.status(200).json({
      sessionId: session.sessionId,
      status: session.status,
      progress: Math.round((isReady ? 1 : session.progress) * 100),
      error: session.error ?? null,
      knowledgeDocument: isReady ? session.knowledgeDocument : null,
    });
  } catch (err) {
    next(err);
  }
}