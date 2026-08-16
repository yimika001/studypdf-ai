import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { config } from "../../config/index.js";
import { createSession, getSession } from "../controllers/sessionController.js";
import {
  quickSummary,
  explainSimply,
  glossaryBuilder,
  flashcards,
  practiceCenter,
} from "../controllers/aiController.js";
import { exportContent } from "../controllers/exportController.js";
import { FEATURE_REGISTRY } from "../../domain/ai-features/registry.js";
import { validate } from "../../middleware/validate.js";
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.UPLOAD_MAX_FILE_SIZE_BYTES },
});
export const sessionRouter = Router();
sessionRouter.post("/", upload.single("file"), createSession);
const sessionIdParamsSchema = z.object({ id: z.string().uuid() });
sessionRouter.get(
  "/:id",
  validate(sessionIdParamsSchema, "params"),
  getSession,
);
const chapterOnlyBodySchema = z.object({ chapterId: z.string().min(1).optional() }).optional();
const flashcardsBodySchema = z
  .object({ chapterId: z.string().min(1).optional(), count: z.number().int().min(1).max(50).optional() })
  .optional();
const practiceCenterBodySchema = z
  .object({ chapterId: z.string().min(1).optional(), questionCount: z.number().int().min(1).max(200).optional() })
  .optional();
sessionRouter.post(
  "/:id/ai/quick-summary",
  validate(sessionIdParamsSchema, "params"),
  validate(chapterOnlyBodySchema, "body"),
  quickSummary,
);
sessionRouter.post(
  "/:id/ai/explain-simply",
  validate(sessionIdParamsSchema, "params"),
  validate(chapterOnlyBodySchema, "body"),
  explainSimply,
);
sessionRouter.post(
  "/:id/ai/glossary-builder",
  validate(sessionIdParamsSchema, "params"),
  validate(chapterOnlyBodySchema, "body"),
  glossaryBuilder,
);
sessionRouter.post(
  "/:id/ai/flashcards",
  validate(sessionIdParamsSchema, "params"),
  validate(flashcardsBodySchema, "body"),
  flashcards,
);
sessionRouter.post(
  "/:id/ai/practice-center",
  validate(sessionIdParamsSchema, "params"),
  validate(practiceCenterBodySchema, "body"),
  practiceCenter,
);
const exportParamsSchema = z.object({ id: z.string().uuid(), format: z.enum(["pdf", "docx"]) });
const exportBodySchema = z.discriminatedUnion("feature", [
  z.object({ feature: z.literal("quick-summary"), result: FEATURE_REGISTRY["quick-summary"].responseSchema }),
  z.object({ feature: z.literal("explain-simply"), result: FEATURE_REGISTRY["explain-simply"].responseSchema }),
  z.object({ feature: z.literal("glossary-builder"), result: FEATURE_REGISTRY["glossary-builder"].responseSchema }),
  z.object({ feature: z.literal("flashcards"), result: FEATURE_REGISTRY["flashcards"].responseSchema }),
  z.object({ feature: z.literal("practice-center"), result: FEATURE_REGISTRY["practice-center"].responseSchema }),
]);
sessionRouter.post(
  "/:id/export/:format",
  validate(exportParamsSchema, "params"),
  validate(exportBodySchema, "body"),
  exportContent,
);
