import { useCallback, useEffect, useMemo, useState } from "react";
import { BrowserProvider, type Signer } from "ethers";
import type { ChainConfig } from "../lib/chains";
import {
  ensureChain,
  getAccounts,
  getChainId,
  getInjectedProvider,
  requestAccounts,
  type Eip1193Provider,
} from "../lib/wallet";
import { describeError, isUserRejection } from "../lib/errors";

export interface WalletState {
  hasWallet: boolean;
  account?: string;
  chainId?: number;
  wrongNetwork: boolean;
  connecting: boolean;
  error?: string;
  connect(): Promise<void>;
  switchNetwork(): Promise<void>;
  getSigner(): Promise<Signer>;
  provider?: BrowserProvider;
}

export function useWallet(targetChain: ChainConfig, injected?: Eip1193Provider): WalletState {
  const ethereum = useMemo(() => injected ?? getInjectedProvider(), [injected]);
  const [account, setAccount] = useState<string>();
  const [chainId, setChainId] = useState<number>();
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string>();

  const browserProvider = useMemo(() => (ethereum ? new BrowserProvider(ethereum, "any", { cacheTimeout: -1 }) : undefined), [ethereum]);

  // Restore an existing authorisation silently, without prompting.
  useEffect(() => {
    if (!ethereum) return;
    let cancelled = false;
    (async () => {
      try {
        const [accounts, id] = await Promise.all([getAccounts(ethereum), getChainId(ethereum)]);
        if (cancelled) return;
        setAccount(accounts[0]);
        setChainId(id);
      } catch {
        /* the user can still connect manually */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ethereum]);

  // Follow account / network changes made inside MetaMask.
  useEffect(() => {
    if (!ethereum?.on) return;
    const onAccounts = (accounts: string[]) => setAccount(accounts[0]);
    const onChain = (hex: string) => setChainId(parseInt(hex, 16));
    ethereum.on("accountsChanged", onAccounts);
    ethereum.on("chainChanged", onChain);
    return () => {
      ethereum.removeListener?.("accountsChanged", onAccounts);
      ethereum.removeListener?.("chainChanged", onChain);
    };
  }, [ethereum]);

  const connect = useCallback(async () => {
    if (!ethereum) return;
    setConnecting(true);
    setError(undefined);
    try {
      const accounts = await requestAccounts(ethereum);
      setAccount(accounts[0]);
      setChainId(await getChainId(ethereum));
    } catch (e) {
      if (!isUserRejection(e)) setError(describeError(e));
    } finally {
      setConnecting(false);
    }
  }, [ethereum]);

  const switchNetwork = useCallback(async () => {
    if (!ethereum) return;
    setError(undefined);
    try {
      await ensureChain(ethereum, targetChain);
      setChainId(await getChainId(ethereum));
    } catch (e) {
      if (!isUserRejection(e)) setError(describeError(e));
    }
  }, [ethereum, targetChain]);

  const getSigner = useCallback(async () => {
    if (!browserProvider) throw new Error("No wallet detected.");
    return browserProvider.getSigner();
  }, [browserProvider]);

  return {
    hasWallet: Boolean(ethereum),
    account,
    chainId,
    wrongNetwork: chainId !== undefined && chainId !== targetChain.id,
    connecting,
    error,
    connect,
    switchNetwork,
    getSigner,
    provider: browserProvider,
  };
}
