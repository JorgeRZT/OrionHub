import { getAddress, isAddress } from "ethers";
import { BASE, chainById, type ChainConfig } from "./chains";

export interface AppConfig {
  chain: ChainConfig;
  rpcUrl: string;
  /** ORION token. Not set until it is deployed. */
  orion?: string;
  usdc?: string;
  /** The one-shot launcher that opened the pool. */
  launcher?: string;
  /** The ORION/USDC Aerodrome pool. If unset, the site looks it up from the factory once ORION is set. */
  pool?: string;
  /** OrionSpread contract (bulk distribution page). */
  spread?: string;
  /** OPSALE announcement token (quick-select in the Spread page). */
  opsale?: string;
}

type Env = Record<string, string | undefined>;

function parseAddress(value: string | undefined): string | undefined {
  const v = value?.trim();
  if (!v) return undefined;
  if (!isAddress(v)) throw new Error(`Invalid address in configuration: ${v}`);
  return getAddress(v);
}

/** Builds the runtime configuration from Vite env variables (injected for testability). */
export function loadConfig(env: Env): AppConfig {
  const chainId = Number(env.VITE_CHAIN_ID?.trim() || BASE.id);
  const chain = chainById(chainId);
  if (!chain) throw new Error(`Unsupported chain id: ${env.VITE_CHAIN_ID}`);
  return {
    chain,
    rpcUrl: env.VITE_RPC_URL?.trim() || chain.rpcUrl,
    orion: parseAddress(env.VITE_ORION_ADDRESS),
    usdc: parseAddress(env.VITE_USDC_ADDRESS),
    launcher: parseAddress(env.VITE_LAUNCHER_ADDRESS),
    pool: parseAddress(env.VITE_POOL_ADDRESS),
    spread: parseAddress(env.VITE_SPREAD_ADDRESS),
    opsale: parseAddress(env.VITE_OPSALE_ADDRESS),
  };
}

/** True once the token is deployed and the site can show live market data. */
export function isConfigured(config: AppConfig): boolean {
  return Boolean(config.orion);
}
