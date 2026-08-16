import { API_BASE_URL } from "../lib/constants";
import type { ApiErrorEnvelope, ApiSuccessEnvelope } from "../types/api";

export class ApiRequestError extends Error {
  code: string;
  details?: unknown;
  constructor(code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiRequestError";
    this.code = code;
    this.details = details;
  }
}

async function parseJsonSafely(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, init);
  const body = await parseJsonSafely(response);

  if (!response.ok) {
    const errBody = body as ApiErrorEnvelope | undefined;
    if (errBody?.error) {
      throw new ApiRequestError(errBody.error.code, errBody.error.message, errBody.error.details);
    }
    throw new ApiRequestError("INTERNAL_ERROR", `Request failed with status ${response.status}`);
  }

  const success = body as ApiSuccessEnvelope<T>;
  return success.data;
}

export async function apiRequestRaw<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, init);
  const body = await parseJsonSafely(response);

  if (!response.ok) {
    const errBody = body as ApiErrorEnvelope | undefined;
    if (errBody?.error) {
      throw new ApiRequestError(errBody.error.code, errBody.error.message, errBody.error.details);
    }
    throw new ApiRequestError("INTERNAL_ERROR", `Request failed with status ${response.status}`);
  }

  return body as T;
}

export async function apiRequestBlob(
  path: string,
  init?: RequestInit,
): Promise<{ blob: Blob; filename?: string }> {
  const response = await fetch(`${API_BASE_URL}${path}`, init);
  if (!response.ok) {
    const body = await parseJsonSafely(response);
    const errBody = body as ApiErrorEnvelope | undefined;
    if (errBody?.error) {
      throw new ApiRequestError(errBody.error.code, errBody.error.message, errBody.error.details);
    }
    throw new ApiRequestError("EXPORT_FAILED", `Export failed with status ${response.status}`);
  }
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = /filename="?([^"]+)"?/.exec(disposition);
  const blob = await response.blob();
  return { blob, filename: match?.[1] };
}