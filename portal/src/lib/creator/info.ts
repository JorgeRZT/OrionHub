import { Contract, getAddress, isAddress, type Provider } from "ethers";
import { ERC20_ABI } from "./abis";

export interface TokenInfo {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: bigint;
  /** Balance of the connected account, in base units. */
  balance: bigint;
}

export function normaliseAddress(input: string): string | undefined {
  const v = input.trim();
  return isAddress(v) ? getAddress(v) : undefined;
}

/** Reads a token. Throws if the address is not an ERC-20 on this network. */
export async function loadTokenInfo(provider: Provider, address: string, account?: string): Promise<TokenInfo> {
  const c = new Contract(address, ERC20_ABI, provider);
  const [name, symbol, decimals, totalSupply, balance] = await Promise.all([
    c.name(), c.symbol(), c.decimals(), c.totalSupply(), account ? c.balanceOf(account) : Promise.resolve(0n),
  ]);
  return { address, name, symbol, decimals: Number(decimals), totalSupply, balance };
}
