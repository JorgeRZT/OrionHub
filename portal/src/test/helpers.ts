import { vi } from "vitest";
import type { Eip1193Provider } from "../lib/wallet";
import { PresaleState } from "../lib/state";
import type { PresaleSnapshot } from "../lib/presale";

export const ADDR = {
  presale: "0xa513E6E4b8f2a923D98304ec87F64353C4D5C853",
  usdc: "0x5FbDB2315678afecb367f032d93F642f64180aa3",
  orion: "0x2279B7A0a67DB372996a5FaB50D91eAA73d2eBe6",
  locker: "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0",
  treasury: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
  user: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
  pool: "0x0000000000000000000000000000000000000000",
};

export function makeSnapshot(over: Partial<PresaleSnapshot> = {}): PresaleSnapshot {
  return {
    presale: ADDR.presale, usdc: ADDR.usdc, orion: ADDR.orion, locker: ADDR.locker, treasury: ADDR.treasury,
    state: PresaleState.Active,
    startTime: 1_000, endTime: 2_000_000, finalizationDeadline: 4_600_000,
    softCap: 100_000_000_000n, hardCap: 300_000_000_000n,
    minContribution: 50_000_000n, maxContribution: 5_000_000_000n,
    priceUsdcPerOrion: 2000n, liquidityBps: 6000,
    raised: 75_000_000_000n, finalized: false, genesisTokenId: 0n, genesisPool: ADDR.pool,
    chainTime: Math.floor(Date.now() / 1000),
    ...over,
  };
}

export type FakeWallet = Eip1193Provider & {
  emit(event: string, ...args: unknown[]): void;
  calls: { method: string; params?: unknown }[];
  state: { accounts: string[]; authorised: boolean; chainId: string };
};

/** A minimal MetaMask look-alike. */
export function makeFakeMetaMask(opts: { authorised?: boolean; chainId?: string; account?: string; balance?: string } = {}): FakeWallet {
  const listeners = new Map<string, Set<(...a: any[]) => void>>();
  const state = {
    accounts: [opts.account ?? ADDR.user],
    authorised: opts.authorised ?? false,
    chainId: opts.chainId ?? "0x7a69",
  };
  const calls: { method: string; params?: unknown }[] = [];
  const wallet: FakeWallet = {
    isMetaMask: true,
    calls,
    state,
    request: vi.fn(async ({ method, params }: { method: string; params?: unknown }) => {
      calls.push({ method, params });
      switch (method) {
        case "eth_accounts": return state.authorised ? state.accounts : [];
        case "eth_requestAccounts": state.authorised = true; return state.accounts;
        case "eth_chainId": return state.chainId;
        case "eth_getBalance": return opts.balance ?? "0x0";
        case "wallet_switchEthereumChain": {
          state.chainId = (params as [{ chainId: string }])[0].chainId;
          wallet.emit("chainChanged", state.chainId);
          return null;
        }
        default: throw new Error(`unexpected method ${method}`);
      }
    }),
    on(event, listener) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(listener);
    },
    removeListener(event, listener) { listeners.get(event)?.delete(listener); },
    emit(event, ...args) { listeners.get(event)?.forEach((l) => l(...args)); },
  };
  return wallet;
}
