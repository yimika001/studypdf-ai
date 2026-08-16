// src/domain/processing/ocr/TesseractOCRService.ts
import { createWorker } from "tesseract.js";
import type { OCRService, OCRInput, OCRResult } from "./OCRService.js";
import { logger } from "../../../config/logger.js";

export class TesseractOCRService implements OCRService {
  async extractText(input: OCRInput): Promise<OCRResult> {
    const start = Date.now();
    logger.info({ stage: "ocr", pageNumber: input.pageNumber }, "OCR triggered");

    const worker = await createWorker("eng");
    try {
      const { data } = await worker.recognize(input.imageBuffer);
      const durationMs = Date.now() - start;
      logger.info(
        { stage: "ocr", pageNumber: input.pageNumber, durationMs },
        "OCR completed"
      );
      return { pageNumber: input.pageNumber, text: data.text };
    } finally {
      await worker.terminate();
    }
  }
}
