import { useCallback, useEffect, useState } from "react";
import type { Provider } from "ethers";
import { findPool, loadPool, loadSupply, type PoolSnapshot } from "../lib/pool";
import { describeError } from "../lib/errors";

export interface PoolState {
  snapshot?: PoolSnapshot;
  /** Total supply read from the token contract, in base units. */
  supply?: bigint;
  /** True once the lookup finished and no pool exists. */
  missing: boolean;
  error?: string;
  refresh: () => Promise<void>;
}

/** Reads the ORION/USDC pool, polling every `pollMs` (0 disables polling, used in tests). */
export function usePool(provider: Provider | undefined, orion: string | undefined, usdc: string | undefined, knownPool: string | undefined, pollMs = 20_000): PoolState {
  const [snapshot, setSnapshot] = useState<PoolSnapshot>();
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string>();
  const [supply, setSupply] = useState<bigint>();

  const refresh = useCallback(async () => {
    if (!provider || !orion || !usdc) return;
    try {
      setSupply(await loadSupply(provider, orion).catch(() => undefined));
      const pool = knownPool ?? (await findPool(provider, orion, usdc));
      if (!pool) {
        setSnapshot(undefined);
        setMissing(true);
        setError(undefined);
        return;
      }
      setSnapshot(await loadPool(provider, pool, usdc));
      setMissing(false);
      setError(undefined);
    } catch (e) {
      setError(describeError(e));
    }
  }, [provider, orion, usdc, knownPool]);

  useEffect(() => {
    void refresh();
    if (!pollMs) return;
    const id = setInterval(() => void refresh(), pollMs);
    return () => clearInterval(id);
  }, [refresh, pollMs]);

  return { snapshot, supply, missing, error, refresh };
}
