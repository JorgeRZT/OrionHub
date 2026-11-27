export interface ChainConfig {
  id: number;
  hexId: string;
  name: string;
  rpcUrl: string;
  explorerUrl: string;
  nativeCurrency: { name: string; symbol: string; decimals: number };
}

export const BASE: ChainConfig = {
  id: 8453,
  hexId: "0x2105",
  name: "Base",
  rpcUrl: "https://mainnet.base.org",
  explorerUrl: "https://basescan.org",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
};

export const BASE_SEPOLIA: ChainConfig = {
  id: 84532,
  hexId: "0x14a34",
  name: "Base Sepolia",
  rpcUrl: "https://sepolia.base.org",
  explorerUrl: "https://sepolia.basescan.org",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
};

export const LOCAL: ChainConfig = {
  id: 31337,
  hexId: "0x7a69",
  name: "Local (anvil)",
  rpcUrl: "http://127.0.0.1:8545",
  explorerUrl: "",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
};

export const SUPPORTED_CHAINS: readonly ChainConfig[] = [BASE, BASE_SEPOLIA, LOCAL];

export function chainById(id: number): ChainConfig | undefined {
  return SUPPORTED_CHAINS.find((c) => c.id === id);
}

export function explorerAddressUrl(chain: ChainConfig, address: string): string | undefined {
  return chain.explorerUrl ? `${chain.explorerUrl}/address/${address}` : undefined;
}

export function explorerTxUrl(chain: ChainConfig, hash: string): string | undefined {
  return chain.explorerUrl ? `${chain.explorerUrl}/tx/${hash}` : undefined;
}
