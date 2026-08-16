// src/domain/processing/ocr/MockOCRService.ts
import type { OCRService, OCRInput, OCRResult } from "./OCRService.js";

export class MockOCRService implements OCRService {
  constructor(private readonly fixedText: string = "mock ocr text") {}

  async extractText(input: OCRInput): Promise<OCRResult> {
    return { pageNumber: input.pageNumber, text: this.fixedText };
  }
}
