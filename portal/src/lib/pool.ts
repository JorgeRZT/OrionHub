import { Contract, formatUnits, type Provider, ZeroAddress } from "ethers";
import { AERODROME } from "../content";
import { AERODROME_FACTORY_ABI, AERODROME_POOL_ABI, ERC20_ABI } from "./abi";

export interface PoolSnapshot {
  pool: string;
  /** USDC in the pool, in base units (6 decimals). */
  usdcReserve: bigint;
  /** ORION in the pool, in base units (18 decimals). */
  orionReserve: bigint;
  /** Total LP tokens (including the 1,000 burned at the first deposit). */
  lpSupply: bigint;
  /** USDC per ORION, scaled by 1e18. Zero if the pool has no ORION. */
  priceE18: bigint;
  stable: boolean;
}

/** USDC per ORION scaled by 1e18, from raw reserves (USDC has 6 decimals, ORION 18). */
export function priceE18(usdcReserve: bigint, orionReserve: bigint): bigint {
  if (orionReserve === 0n) return 0n;
  return (usdcReserve * 10n ** 30n) / orionReserve;
}

/** A readable USDC price with enough digits for very small values, e.g. "0.000005". */
export function formatPrice(price: bigint): string {
  if (price === 0n) return "0";
  const n = Number(formatUnits(price, 18));
  if (n >= 1) return n.toFixed(4).replace(/\.?0+$/, "");
  const digits = Math.min(18, Math.max(2, 2 - Math.floor(Math.log10(n))));
  return n.toFixed(digits).replace(/0+$/, "");
}

/** The value implied by the pool price times the whole supply, in USD. It is arithmetic, not a valuation. */
export function impliedFdvUsd(price: bigint, totalSupplyTokens: bigint): number {
  return Number(formatUnits(price * totalSupplyTokens, 18));
}

/** Finds the volatile ORION/USDC pool in Aerodrome's factory. Undefined if it does not exist yet. */
export async function findPool(provider: Provider, orion: string, usdc: string): Promise<string | undefined> {
  const factory = new Contract(AERODROME.poolFactory, AERODROME_FACTORY_ABI, provider);
  const pool: string = await factory.getPool(orion, usdc, false);
  return pool === ZeroAddress ? undefined : pool;
}

export async function loadPool(provider: Provider, pool: string, usdc: string): Promise<PoolSnapshot> {
  const c = new Contract(pool, AERODROME_POOL_ABI, provider);
  const [token0, stable, lpSupply, reserves] = await Promise.all([
    c.token0() as Promise<string>,
    c.stable() as Promise<boolean>,
    c.totalSupply() as Promise<bigint>,
    c.getReserves() as Promise<[bigint, bigint, bigint]>,
  ]);
  const usdcIsToken0 = token0.toLowerCase() === usdc.toLowerCase();
  const usdcReserve = usdcIsToken0 ? reserves[0] : reserves[1];
  const orionReserve = usdcIsToken0 ? reserves[1] : reserves[0];
  return { pool, usdcReserve, orionReserve, lpSupply, priceE18: priceE18(usdcReserve, orionReserve), stable };
}

/** ORION's total supply as the token contract reports it (base units). */
export async function loadSupply(provider: Provider, orion: string): Promise<bigint> {
  return (await new Contract(orion, ERC20_ABI, provider).totalSupply()) as bigint;
}
