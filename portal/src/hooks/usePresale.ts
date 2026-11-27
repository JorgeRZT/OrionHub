import { useCallback, useEffect, useRef, useState } from "react";
import type { Provider } from "ethers";
import { loadSnapshot, type PresaleSnapshot } from "../lib/presale";
import { describeError } from "../lib/errors";

export interface PresaleData {
  snapshot?: PresaleSnapshot;
  loading: boolean;
  error?: string;
  refresh(): Promise<void>;
}

/** Loads the presale state and keeps it fresh. `provider` is the read provider (wallet or public RPC). */
export function usePresale(
  provider: Provider | undefined,
  presale: string | undefined,
  account: string | undefined,
  pollMs = 15_000,
): PresaleData {
  const [snapshot, setSnapshot] = useState<PresaleSnapshot>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    if (!provider || !presale) return;
    const id = ++requestId.current;
    setLoading(true);
    try {
      const next = await loadSnapshot(provider, presale, account);
      if (id === requestId.current) {
        setSnapshot(next);
        setError(undefined);
      }
    } catch (e) {
      if (id === requestId.current) setError(describeError(e));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [provider, presale, account]);

  useEffect(() => {
    void refresh();
    if (pollMs <= 0) return;
    const timer = setInterval(() => void refresh(), pollMs);
    return () => clearInterval(timer);
  }, [refresh, pollMs]);

  return { snapshot, loading, error, refresh };
}
