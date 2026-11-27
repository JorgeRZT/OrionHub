import { useCallback, useEffect, useRef, useState } from "react";
import type { Provider } from "ethers";
import { presaleContract } from "../lib/presale";
import { rankBuyers, scanContributors, type Buyer } from "../lib/leaderboard";

export interface LeaderboardData {
  buyers: Buyer[];
  loading: boolean;
  /** True once the first load finished (successfully or not). */
  ready: boolean;
  error?: string;
}

/** A few blocks are re-scanned each time so a small reorg cannot hide a contribution. */
const OVERLAP = 20;

/**
 * Builds the leaderboard from public on-chain data. `refreshKey` should change whenever the presale changes
 * (for example the amount raised) so the ranking is refreshed without polling on its own.
 */
export function useLeaderboard(
  provider: Provider | undefined,
  presale: string | undefined,
  fromBlock: number,
  refreshKey: string,
): LeaderboardData {
  const [state, setState] = useState<LeaderboardData>({ buyers: [], loading: false, ready: false });
  const known = useRef<Set<string>>(new Set());
  const scannedTo = useRef<number>(fromBlock - 1);
  const request = useRef(0);

  // A different presale or provider starts from scratch.
  useEffect(() => {
    known.current = new Set();
    scannedTo.current = fromBlock - 1;
    setState({ buyers: [], loading: false, ready: false });
  }, [provider, presale, fromBlock]);

  const load = useCallback(async () => {
    if (!provider || !presale) return;
    const id = ++request.current;
    setState((s) => ({ ...s, loading: true }));
    try {
      const from = Math.max(fromBlock, scannedTo.current + 1 - OVERLAP);
      const scan = await scanContributors(provider, presale, from);
      scan.addresses.forEach((a) => known.current.add(a));
      scannedTo.current = scan.scannedTo;
      const contract = presaleContract(presale, provider);
      const buyers = await rankBuyers([...known.current], (a) => contract.contributions(a) as Promise<bigint>);
      if (id === request.current) setState({ buyers, loading: false, ready: true });
    } catch {
      if (id === request.current) {
        setState((s) => ({ ...s, loading: false, ready: true, error: "The leaderboard could not be loaded right now." }));
      }
    }
  }, [provider, presale, fromBlock]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  return state;
}
