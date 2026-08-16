import { useEffect, useRef, useState } from "react";
import { getSession } from "../api/sessions";
import type { SessionDetail } from "../types/api";

const TERMINAL_STATUSES = new Set(["ready", "failed", "expired"]);

export function usePollStatus(sessionId: string | undefined, intervalMs: number) {
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;

    async function poll() {
      try {
        const detail = await getSession(sessionId!);
        if (cancelled) return;
        setSession(detail);
        if (!TERMINAL_STATUSES.has(detail.status)) {
          timerRef.current = setTimeout(poll, intervalMs);
        }
      } catch {
        if (cancelled) return;
        setError("We lost track of this session. Please try again.");
      }
    }

    void poll();

    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [sessionId, intervalMs]);

  return { session, error };
}