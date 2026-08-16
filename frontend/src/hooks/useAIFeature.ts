import { useState, useCallback } from "react";
import { runAIFeature } from "../api/ai";
import { ApiRequestError } from "../api/client";
import { friendlyErrorMessage } from "../lib/errors";
import type { ApiErrorCode } from "../types/api";
import type { AIFeature } from "../types/ai";

interface UseAIFeatureState<TRequest extends object, TResult> {
  data: TResult | null;
  loading: boolean;
  error: string | null;
  run: (body: TRequest) => Promise<void>;
  reset: () => void;
}

export function useAIFeature<TRequest extends object, TResult>(
  sessionId: string,
  feature: AIFeature
): UseAIFeatureState<TRequest, TResult> {
  const [data, setData] = useState<TResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (body: TRequest) => {
      setLoading(true);
      setError(null);
      try {
        const result = await runAIFeature<TRequest, TResult>(sessionId, feature, body);
        setData(result);
      } catch (err) {
        if (err instanceof ApiRequestError) {
          setError(friendlyErrorMessage(err.code as ApiErrorCode, err.message));
        } else {
          setError(friendlyErrorMessage(undefined, "Something went wrong. Please try again."));
        }
      } finally {
        setLoading(false);
      }
    },
    [sessionId, feature]
  );

  const reset = useCallback(() => {
    setData(null);
    setError(null);
  }, []);

  return { data, loading, error, run, reset };
}