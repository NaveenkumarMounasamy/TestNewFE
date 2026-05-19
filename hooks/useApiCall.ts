import { useCallback, useState } from 'react';
import { ApiError } from '../services/apiClient';

export interface UseApiCallState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  statusCode: number | null;
}

/** Minimal async call hook for pages that need explicit loading/error without a data library. */
export function useApiCall<T>() {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusCode, setStatusCode] = useState<number | null>(null);

  const execute = useCallback(async (fn: () => Promise<T>) => {
    setLoading(true);
    setError(null);
    setStatusCode(null);
    try {
      const result = await fn();
      setData(result);
      return result;
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Request failed';
      setError(msg);
      setStatusCode(e instanceof ApiError ? e.status : null);
      setData(null);
      throw e;
    } finally {
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setData(null);
    setError(null);
    setStatusCode(null);
    setLoading(false);
  }, []);

  return { data, error, loading, statusCode, execute, reset };
}
