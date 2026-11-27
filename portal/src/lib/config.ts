import { getAddress, isAddress } from "ethers";
import { BASE, chainById, type ChainConfig } from "./chains";

export interface AppConfig {
  chain: ChainConfig;
  rpcUrl: string;
  presale?: string;
  usdc?: string;
  orion?: string;
  locker?: string;
  /** OrionSpread contract (bulk distribution page). */
  spread?: string;
  /** OPSALE announcement token (quick-select in the Spread page). */
  opsale?: string;
  /** First block to scan for contributions (the presale deployment block). */
  fromBlock: number;
}

type Env = Record<string, string | undefined>;

function parseAddress(value: string | undefined): string | undefined {
  const v = value?.trim();
  if (!v) return undefined;
  if (!isAddress(v)) throw new Error(`Invalid address in configuration: ${v}`);
  return getAddress(v);
}

function parseBlock(value: string | undefined): number {
  const v = value?.trim();
  if (!v) return 0;
  if (!/^\d+$/.test(v)) throw new Error(`Invalid block number in configuration: ${v}`);
  return Number(v);
}

/** Builds the runtime configuration from Vite env variables (injected for testability). */
export function loadConfig(env: Env): AppConfig {
  const chainId = Number(env.VITE_CHAIN_ID?.trim() || BASE.id);
  const chain = chainById(chainId);
  if (!chain) throw new Error(`Unsupported chain id: ${env.VITE_CHAIN_ID}`);
  return {
    chain,
    rpcUrl: env.VITE_RPC_URL?.trim() || chain.rpcUrl,
    presale: parseAddress(env.VITE_PRESALE_ADDRESS),
    usdc: parseAddress(env.VITE_USDC_ADDRESS),
    orion: parseAddress(env.VITE_ORION_ADDRESS),
    locker: parseAddress(env.VITE_LOCKER_ADDRESS),
    spread: parseAddress(env.VITE_SPREAD_ADDRESS),
    opsale: parseAddress(env.VITE_OPSALE_ADDRESS),
    fromBlock: parseBlock(env.VITE_PRESALE_DEPLOY_BLOCK),
  };
}

export function isConfigured(config: AppConfig): boolean {
  return Boolean(config.presale);
}
