import { apiRequest, apiRequestRaw } from "./client";
import type { SessionCreateData, SessionDetail } from "../types/api";

export async function createSession(file: File): Promise<SessionCreateData> {
  const formData = new FormData();
  formData.append("file", file);
  return apiRequest<SessionCreateData>("/v1/sessions", {
    method: "POST",
    body: formData,
  });
}

export async function getSession(sessionId: string): Promise<SessionDetail> {
  return apiRequestRaw<SessionDetail>(`/v1/sessions/${sessionId}`);
}