import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createSession } from "../api/sessions";
import { ApiRequestError } from "../api/client";
import { friendlyErrorMessage } from "../lib/errors";
import type { ApiErrorCode } from "../types/api";

export function useSession() {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  async function uploadFile(file: File) {
    setIsUploading(true);
    setError(null);
    try {
      const { sessionId } = await createSession(file);
      sessionStorage.setItem(`studypdf:filename:${sessionId}`, file.name);
      navigate(`/process/${sessionId}`);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(friendlyErrorMessage(err.code as ApiErrorCode, err.message));
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setIsUploading(false);
    }
  }

  return { uploadFile, isUploading, error };
}