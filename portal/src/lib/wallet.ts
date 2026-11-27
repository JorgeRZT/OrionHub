import type { ChainConfig } from "./chains";

export interface Eip1193Provider {
  request(args: { method: string; params?: unknown[] | object }): Promise<unknown>;
  on?(event: string, listener: (...args: any[]) => void): void;
  removeListener?(event: string, listener: (...args: any[]) => void): void;
  isMetaMask?: boolean;
  providers?: Eip1193Provider[];
}

/**
 * Returns the injected EIP-1193 provider, preferring MetaMask when several wallets are installed.
 */
export function getInjectedProvider(win: { ethereum?: Eip1193Provider } | undefined = typeof window === "undefined" ? undefined : (window as any)): Eip1193Provider | undefined {
  const eth = win?.ethereum;
  if (!eth) return undefined;
  if (Array.isArray(eth.providers) && eth.providers.length > 0) {
    return eth.providers.find((p) => p.isMetaMask) ?? eth.providers[0];
  }
  return eth;
}

export async function getAccounts(provider: Eip1193Provider): Promise<string[]> {
  return (await provider.request({ method: "eth_accounts" })) as string[];
}

/** Prompts the user to connect. Returns the accounts the wallet exposes. */
export async function requestAccounts(provider: Eip1193Provider): Promise<string[]> {
  const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
  if (!accounts || accounts.length === 0) throw new Error("No account available in the wallet.");
  return accounts;
}

export async function getChainId(provider: Eip1193Provider): Promise<number> {
  const hex = (await provider.request({ method: "eth_chainId" })) as string;
  return parseInt(hex, 16);
}

function errorCode(error: unknown): number | undefined {
  const e = error as { code?: number; data?: { originalError?: { code?: number } } } | undefined;
  return e?.code ?? e?.data?.originalError?.code;
}

/** MetaMask reports an unknown chain as 4902 (sometimes nested). */
function isUnknownChain(error: unknown): boolean {
  return errorCode(error) === 4902;
}

/**
 * Switches the wallet to `chain`, adding it first when the wallet does not know it.
 * Throws the original error if the user rejects.
 */
export async function ensureChain(provider: Eip1193Provider, chain: ChainConfig): Promise<void> {
  try {
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: chain.hexId }] });
  } catch (error) {
    if (!isUnknownChain(error)) throw error;
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: chain.hexId,
          chainName: chain.name,
          rpcUrls: [chain.rpcUrl],
          nativeCurrency: chain.nativeCurrency,
          blockExplorerUrls: chain.explorerUrl ? [chain.explorerUrl] : undefined,
        },
      ],
    });
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: chain.hexId }] });
  }
}
