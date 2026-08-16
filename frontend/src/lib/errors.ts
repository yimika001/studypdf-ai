import type { ApiErrorCode } from "../types/api";

const ERROR_MESSAGES: Record<ApiErrorCode, string> = {
  FILE_REQUIRED: "Please choose a file to upload.",
  INVALID_EXTENSION: "That file type is not supported. Please upload a PDF.",
  INVALID_MIME_TYPE: "That file type is not supported. Please upload a PDF.",
  INVALID_FILE_SIZE: "That file is too large.",
  INVALID_FILE_SIGNATURE: "That file does not look like a valid PDF.",
  SESSION_NOT_FOUND: "We could not find that session. It may have expired.",
  SESSION_NOT_READY: "This document is still processing. Please wait.",
  SESSION_CREATE_FAILED: "Something went wrong starting your session. Please try again.",
  AI_PROVIDER_ERROR: "Our AI assistant had trouble responding. Please try again.",
  AI_RESPONSE_INVALID: "Our AI assistant returned an unexpected response. Please try again.",
  VALIDATION_ERROR: "Something about that request was invalid.",
  EXPORT_FAILED: "We could not generate that export. Please try again.",
  RATE_LIMITED: "You are making requests too quickly. Please wait a moment and try again.",
  INTERNAL_ERROR: "Something went wrong on our end. Please try again.",
};

export function friendlyErrorMessage(code: ApiErrorCode | undefined, fallback?: string): string {
  if (code && ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
  return fallback ?? "Something went wrong. Please try again.";
}