import { fileTypeFromBuffer } from "file-type";
import { AppError } from "../../../utils/AppError.js";

export const PDF_MIME_TYPE = "application/pdf";
export const PDF_EXTENSION = ".pdf";

export function hasPdfExtension(filename: string): boolean {
  return filename.toLowerCase().endsWith(PDF_EXTENSION);
}

export function hasPdfMimeType(mimetype: string): boolean {
  return mimetype === PDF_MIME_TYPE;
}

export function isWithinSizeLimit(sizeBytes: number, maxBytes: number): boolean {
  return sizeBytes > 0 && sizeBytes <= maxBytes;
}

export async function hasPdfSignature(buffer: Buffer): Promise<boolean> {
  const detected = await fileTypeFromBuffer(buffer);
  return detected?.mime === PDF_MIME_TYPE && detected?.ext === "pdf";
}

export async function validatePdfUpload(
  file: Express.Multer.File | undefined,
  maxSizeBytes: number,
): Promise<void> {
  if (!file) {
    throw new AppError(400, "No file was uploaded", "FILE_REQUIRED");
  }
  if (!hasPdfExtension(file.originalname)) {
    throw new AppError(400, "File must have a .pdf extension", "INVALID_EXTENSION");
  }
  if (!hasPdfMimeType(file.mimetype)) {
    throw new AppError(400, "File must be application/pdf", "INVALID_MIME_TYPE");
  }
  if (!isWithinSizeLimit(file.size, maxSizeBytes)) {
    throw new AppError(400, "File is empty or exceeds the maximum allowed size", "INVALID_FILE_SIZE");
  }
  const validSignature = await hasPdfSignature(file.buffer);
  if (!validSignature) {
    throw new AppError(400, "File content does not match a valid PDF signature", "INVALID_FILE_SIGNATURE");
  }
}
