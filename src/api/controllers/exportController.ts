import type { Request, Response, NextFunction } from "express";
import { getReadySession } from "./aiController.js";
import { exportService } from "../../application/export/index.js";
import { AppError } from "../../utils/AppError.js";
import type { AIFeatureId } from "../../domain/ai-features/types.js";
import type { ExportFormat } from "../../domain/export/types.js";

export async function exportContent(req: Request, res: Response, next: NextFunction): Promise<void> {
  const { id, format } = req.params as { id: string; format: ExportFormat };
  const { feature, result } = req.body as { feature: AIFeatureId; result: unknown };

  try {
    getReadySession(id);

    const exportResult = await exportService.export(id, feature, result, format, req.log);

    res.status(200);
    res.setHeader("Content-Type", exportResult.contentType);
    res.setHeader("Content-Disposition", `attachment; filename="${exportResult.filename}"`);
    res.send(exportResult.buffer);
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError(500, "Export generation failed", "EXPORT_FAILED"));
  }
}
