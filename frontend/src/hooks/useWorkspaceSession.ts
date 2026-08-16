import { useEffect, useState } from "react";
import { getSession } from "../api/sessions";
import { friendlyErrorMessage } from "../lib/errors";
import { ApiRequestError } from "../api/client";
import type { ApiErrorCode, SessionDetail } from "../types/api";

export function useWorkspaceSession(sessionId: string | undefined) {
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const detail = await getSession(sessionId!);
        if (!cancelled) setSession(detail);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiRequestError) {
          setError(friendlyErrorMessage(err.code as ApiErrorCode, err.message));
        } else {
          setError("Something went wrong loading this document.");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  return { session, isLoading, error };
}