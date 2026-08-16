import type { Request, Response, NextFunction } from "express";
import { sessionRepository } from "../../application/session/sessionRepository.js";
import { aiOrchestrationService } from "../../application/ai/index.js";
import { AppError } from "../../utils/AppError.js";
import { AIProviderError } from "../../infrastructure/ai/AIProvider.js";
import { AIResponseValidationError } from "../../domain/ai-features/types.js";
import type { AIFeatureId, FeatureParams } from "../../domain/ai-features/types.js";
import type { DocumentSession } from "../../application/session/session.js";

export function getReadySession(id: string): DocumentSession {
  const session = sessionRepository.get(id);
  if (!session) {
    throw new AppError(404, "Session not found", "SESSION_NOT_FOUND");
  }
  if (session.status !== "ready" || !session.knowledgeDocument) {
    throw new AppError(409, "Session is not ready for AI features", "SESSION_NOT_READY");
  }
  return session;
}

/**
 * Shared execution path for every AI feature route. Controllers stay thin:
 * they only extract/validate their own body shape and delegate here.
 * Never call AIProvider/Gemini directly from a controller.
 */
async function runFeatureRoute(
  req: Request,
  res: Response,
  next: NextFunction,
  featureId: AIFeatureId,
  params: FeatureParams,
  chapterId: string | undefined,
): Promise<void> {
  const { id } = req.params as { id: string };

  try {
    const session = getReadySession(id);

    const result = await aiOrchestrationService.run(
      featureId,
      session.knowledgeDocument!,
      params,
      chapterId ? { chapterId } : {},
    );

    req.log.info(
      { stage: "ai-feature", sessionId: id, meta: { feature: featureId } },
      "AI feature request completed",
    );

    res.status(200).json({
      success: true,
      data: result,
      meta: { requestId: req.id, timestamp: new Date().toISOString() },
    });
  } catch (err) {
    if (err instanceof AIProviderError) {
      req.log.error(
        {
          stage: "ai-provider-error",
          meta: {
            message: err.message,
            cause: err.cause instanceof Error ? err.cause.message : err.cause,
          },
        },
        "AI provider request failed",
      );
      next(new AppError(502, "AI provider request failed", "AI_PROVIDER_ERROR"));
      return;
    }
    if (err instanceof AIResponseValidationError) {
      next(new AppError(502, "AI response failed validation", "AI_RESPONSE_INVALID"));
      return;
    }
    next(err);
  }
}

export async function quickSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
  const { chapterId } = (req.body ?? {}) as { chapterId?: string };
  await runFeatureRoute(req, res, next, "quick-summary", {}, chapterId);
}

export async function explainSimply(req: Request, res: Response, next: NextFunction): Promise<void> {
  const { chapterId } = (req.body ?? {}) as { chapterId?: string };
  await runFeatureRoute(req, res, next, "explain-simply", {}, chapterId);
}

export async function glossaryBuilder(req: Request, res: Response, next: NextFunction): Promise<void> {
  const { chapterId } = (req.body ?? {}) as { chapterId?: string };
  await runFeatureRoute(req, res, next, "glossary-builder", {}, chapterId);
}

export async function flashcards(req: Request, res: Response, next: NextFunction): Promise<void> {
  const { chapterId, count } = (req.body ?? {}) as { chapterId?: string; count?: number };
  await runFeatureRoute(req, res, next, "flashcards", count !== undefined ? { count } : {}, chapterId);
}

export async function practiceCenter(req: Request, res: Response, next: NextFunction): Promise<void> {
  // No chapterId requirement — Practice Center defaults to whole-document
  // context per the frozen feature contract (contextText falls back to all
  // pages when no chapter is passed). chapterId remains supported if a
  // caller wants to scope it.
  const { chapterId, questionCount } = (req.body ?? {}) as { chapterId?: string; questionCount?: number };
  await runFeatureRoute(
    req,
    res,
    next,
    "practice-center",
    questionCount !== undefined ? { questionCount } : {},
    chapterId,
  );
}


