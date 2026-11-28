import { AbiCoder, Contract, ZeroAddress, keccak256, type ContractTransactionResponse, type Provider, type Signer } from "ethers";
import {
  AERO_FACTORY_ABI, AERO_POOL_ABI, AERO_SWAP_ABI, ERC20_ABI, UNIVERSAL_ROUTER_ABI, V2_FACTORY_ABI, V2_PAIR_ABI, V2_SWAP_ABI, V3_FACTORY_ABI,
  V3_POOL_ABI, V3_QUOTER_ABI, V3_SWAP_ROUTER_ABI, V4_QUOTER_ABI, V4_STATE_VIEW_ABI, WETH_ABI,
} from "../creator/abis";
import { ADDRESSES, PERMIT2, SWAP_ADDRESSES, TOKENS, type QuoteAsset } from "../creator/constants";
import { approveStep, chainDeadline, permit2Step, quoteAddress, type Step } from "../creator/markets";
import { sortsBefore } from "../creator/math";

export type SwapVenue = "aerodrome" | "uniswap";
export type Side = "buy" | "sell";
export type PoolKind = "aerodrome-volatile" | "aerodrome-stable" | "uniswap-v2" | "uniswap-v3" | "uniswap-v4";

export interface Pool {
  kind: PoolKind;
  /** Fee in hundredths of a basis point (v3 / v4). */
  fee?: number;
  tickSpacing?: number;
  /** v2 / Aerodrome pair, v3 pool; the v4 pool id is not an address. */
  address?: string;
  label: string;
}

export interface Quote {
  pool: Pool;
  amountIn: bigint;
  amountOut: bigint;
}

const abi = AbiCoder.defaultAbiCoder();
const V3_FEES = [100, 500, 3000, 10000] as const;
const V4_CONFIGS: readonly (readonly [number, number])[] = [[100, 1], [500, 10], [3000, 60], [10000, 200]];
const feeLabel = (fee: number) => `${fee / 10_000}%`;

export function parseVenue(value: string | null | undefined): SwapVenue | undefined {
  const v = value?.trim().toLowerCase();
  return v === "uniswap" || v === "aerodrome" ? v : undefined;
}

/** `?token=0x…&dex=uniswap|aerodrome`. Anything else is reported instead of guessed. */
export function parseSwapParams(search: string): { token?: string; venue?: SwapVenue; tokenInvalid: boolean; venueInvalid: boolean } {
  const q = new URLSearchParams(search);
  const rawToken = q.get("token");
  const rawVenue = q.get("dex");
  const token = rawToken && /^0x[0-9a-fA-F]{40}$/.test(rawToken.trim()) ? rawToken.trim() : undefined;
  const venue = parseVenue(rawVenue);
  return { token, venue, tokenInvalid: Boolean(rawToken) && !token, venueInvalid: Boolean(rawVenue) && !venue };
}

export function swapPath(token: string, venue: SwapVenue): string {
  return `/swap?token=${token}&dex=${venue}`;
}

export function venueOfPool(kind: "aerodrome" | "uniswap-v2" | "uniswap-v3" | "uniswap-v4"): SwapVenue {
  return kind === "aerodrome" ? "aerodrome" : "uniswap";
}

/** The least amount the swap may return given the slippage the user accepts. */
export function minimumOut(amountOut: bigint, slippageBps: number): bigint {
  if (!Number.isInteger(slippageBps) || slippageBps < 0 || slippageBps > 5000) throw new Error("slippage must be between 0% and 50%");
  return (amountOut * BigInt(10_000 - slippageBps)) / 10_000n;
}

// ---------------------------------------------------------------------------------------------- discovery

/** Pools of `venue` that already hold liquidity for token/other. */
export async function findPools(provider: Provider, venue: SwapVenue, token: string, other: QuoteAsset): Promise<Pool[]> {
  const q = quoteAddress(other);
  const pools: Pool[] = [];
  const safe = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch {
      /* a venue that cannot be read simply has no route */
    }
  };

  if (venue === "aerodrome") {
    const factory = new Contract(ADDRESSES.aerodrome.factory, AERO_FACTORY_ABI, provider);
    for (const stable of [false, true]) {
      await safe(async () => {
        const address: string = await factory.getPool(token, q, stable);
        if (address === ZeroAddress) return;
        const [r0, r1] = await new Contract(address, AERO_POOL_ABI, provider).getReserves();
        if (r0 > 0n && r1 > 0n) pools.push({ kind: stable ? "aerodrome-stable" : "aerodrome-volatile", address, label: `Aerodrome ${stable ? "stable" : "volatile"}` });
      });
    }
    return pools;
  }

  await safe(async () => {
    const address: string = await new Contract(ADDRESSES.uniswapV2.factory, V2_FACTORY_ABI, provider).getPair(token, q);
    if (address === ZeroAddress) return;
    const [r0, r1] = await new Contract(address, V2_PAIR_ABI, provider).getReserves();
    if (r0 > 0n && r1 > 0n) pools.push({ kind: "uniswap-v2", address, label: "Uniswap v2" });
  });
  for (const fee of V3_FEES) {
    await safe(async () => {
      const address: string = await new Contract(SWAP_ADDRESSES.uniswapV3.factory, V3_FACTORY_ABI, provider).getPool(token, q, fee);
      if (address === ZeroAddress) return;
      if ((await new Contract(address, V3_POOL_ABI, provider).liquidity()) > 0n) pools.push({ kind: "uniswap-v3", fee, address, label: `Uniswap v3 · ${feeLabel(fee)}` });
    });
  }
  const view = new Contract(SWAP_ADDRESSES.uniswapV4.stateView, V4_STATE_VIEW_ABI, provider);
  for (const [fee, tickSpacing] of V4_CONFIGS) {
    await safe(async () => {
      const id = v4PoolIdFor(token, q, fee, tickSpacing);
      const [sqrtP] = await view.getSlot0(id);
      if (sqrtP > 0n && (await view.getLiquidity(id)) > 0n) pools.push({ kind: "uniswap-v4", fee, tickSpacing, label: `Uniswap v4 · ${feeLabel(fee)}` });
    });
  }
  return pools;
}

function v4PoolIdFor(a: string, b: string, fee: number, tickSpacing: number): string {
  const [c0, c1] = sortsBefore(a, b) ? [a, b] : [b, a];
  return keccak256(abi.encode(["address", "address", "uint24", "int24", "address"], [c0, c1, fee, tickSpacing, ZeroAddress]));
}
function v4Key(a: string, b: string, fee: number, tickSpacing: number) {
  const [c0, c1] = sortsBefore(a, b) ? [a, b] : [b, a];
  return [c0, c1, fee, tickSpacing, ZeroAddress];
}

// ---------------------------------------------------------------------------------------------- quotes

/** What `amountIn` of `tokenIn` returns in `tokenOut` on one pool. Throws if the pool cannot take that amount. */
export async function quoteOnPool(provider: Provider, pool: Pool, tokenIn: string, tokenOut: string, amountIn: bigint): Promise<bigint> {
  switch (pool.kind) {
    case "aerodrome-volatile":
    case "aerodrome-stable": {
      const router = new Contract(ADDRESSES.aerodrome.router, AERO_SWAP_ABI, provider);
      const amounts: bigint[] = await router.getAmountsOut(amountIn, [[tokenIn, tokenOut, pool.kind === "aerodrome-stable", ADDRESSES.aerodrome.factory]]);
      return amounts[amounts.length - 1];
    }
    case "uniswap-v2": {
      const amounts: bigint[] = await new Contract(ADDRESSES.uniswapV2.router, V2_SWAP_ABI, provider).getAmountsOut(amountIn, [tokenIn, tokenOut]);
      return amounts[amounts.length - 1];
    }
    case "uniswap-v3": {
      const quoter = new Contract(SWAP_ADDRESSES.uniswapV3.quoter, V3_QUOTER_ABI, provider);
      const [out] = await quoter.quoteExactInputSingle.staticCall([tokenIn, tokenOut, amountIn, pool.fee, 0]);
      return out as bigint;
    }
    case "uniswap-v4": {
      const quoter = new Contract(SWAP_ADDRESSES.uniswapV4.quoter, V4_QUOTER_ABI, provider);
      const key = v4Key(tokenIn, tokenOut, pool.fee!, pool.tickSpacing!);
      const zeroForOne = tokenIn.toLowerCase() === (key[0] as string).toLowerCase();
      const [out] = await quoter.quoteExactInputSingle.staticCall([key, zeroForOne, amountIn, "0x"]);
      return out as bigint;
    }
  }
}

/** The best quote among `pools`, or undefined if none of them can take the amount. */
export async function bestQuote(provider: Provider, pools: Pool[], tokenIn: string, tokenOut: string, amountIn: bigint): Promise<Quote | undefined> {
  let best: Quote | undefined;
  await Promise.all(pools.map(async (pool) => {
    try {
      const amountOut = await quoteOnPool(provider, pool, tokenIn, tokenOut, amountIn);
      if (amountOut > 0n && (!best || amountOut > best.amountOut)) best = { pool, amountIn, amountOut };
    } catch {
      /* this pool cannot fill that amount */
    }
  }));
  return best;
}

/**
 * Price impact in basis points: how much worse the average price of this trade is than the price of a trade 1/100th
 * of the size. Undefined when the small trade cannot be quoted.
 */
export async function priceImpactBps(provider: Provider, quote: Quote, tokenIn: string, tokenOut: string): Promise<number | undefined> {
  const small = quote.amountIn / 100n;
  if (small === 0n) return undefined;
  try {
    const smallOut = await quoteOnPool(provider, quote.pool, tokenIn, tokenOut, small);
    if (smallOut === 0n) return undefined;
    // compare out/in ratios without dividing: (out_small * amountIn) vs (out * small)
    const reference = smallOut * quote.amountIn;
    const actual = quote.amountOut * small;
    if (actual >= reference) return 0;
    return Number(((reference - actual) * 10_000n) / reference);
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------------------------------------- execution

export interface SwapRequest {
  quote: Quote;
  tokenIn: string;
  tokenOut: string;
  minOut: bigint;
  account: string;
  /** When paying with WETH: wrap any missing amount from ETH first. */
  wrapIfNeeded: boolean;
}

export function swapSteps(req: SwapRequest): Step[] {
  const { quote, tokenIn, tokenOut, minOut, account } = req;
  const amountIn = quote.amountIn;
  const steps: Step[] = [];

  if (req.wrapIfNeeded && tokenIn.toLowerCase() === TOKENS.weth.toLowerCase()) {
    steps.push({
      key: "wrap",
      label: "Wrap ETH into WETH (only what is missing)",
      async run(signer) {
        const weth = new Contract(TOKENS.weth, WETH_ABI, signer);
        const have: bigint = await weth.balanceOf(await signer.getAddress());
        if (have >= amountIn) return undefined;
        return (await weth.deposit({ value: amountIn - have })) as ContractTransactionResponse;
      },
    });
  }

  const send = (label: string, fn: (signer: Signer) => Promise<ContractTransactionResponse>): Step => ({ key: "swap", label, run: fn });

  switch (quote.pool.kind) {
    case "aerodrome-volatile":
    case "aerodrome-stable": {
      steps.push(approveStep("approve", "Approve the token", tokenIn, ADDRESSES.aerodrome.router, amountIn));
      steps.push(send("Swap on Aerodrome", async (signer) => {
        const router = new Contract(ADDRESSES.aerodrome.router, AERO_SWAP_ABI, signer);
        return router.swapExactTokensForTokens(amountIn, minOut, [[tokenIn, tokenOut, quote.pool.kind === "aerodrome-stable", ADDRESSES.aerodrome.factory]], account, await chainDeadline(signer));
      }));
      break;
    }
    case "uniswap-v2": {
      steps.push(approveStep("approve", "Approve the token", tokenIn, ADDRESSES.uniswapV2.router, amountIn));
      steps.push(send("Swap on Uniswap v2", async (signer) => {
        const router = new Contract(ADDRESSES.uniswapV2.router, V2_SWAP_ABI, signer);
        return router.swapExactTokensForTokens(amountIn, minOut, [tokenIn, tokenOut], account, await chainDeadline(signer));
      }));
      break;
    }
    case "uniswap-v3": {
      steps.push(approveStep("approve", "Approve the token", tokenIn, SWAP_ADDRESSES.uniswapV3.swapRouter, amountIn));
      steps.push(send("Swap on Uniswap v3", async (signer) => {
        const router = new Contract(SWAP_ADDRESSES.uniswapV3.swapRouter, V3_SWAP_ROUTER_ABI, signer);
        return router.exactInputSingle([tokenIn, tokenOut, quote.pool.fee, account, amountIn, minOut, 0]);
      }));
      break;
    }
    case "uniswap-v4": {
      const ur = SWAP_ADDRESSES.uniswapV4.universalRouter;
      steps.push(approveStep("approve", "Approve the token", tokenIn, PERMIT2, amountIn));
      steps.push(permit2Step("permit2", "Let Uniswap v4 pull the token (Permit2)", tokenIn, ur, amountIn));
      steps.push(send("Swap on Uniswap v4", async (signer) => {
        const router = new Contract(ur, UNIVERSAL_ROUTER_ABI, signer);
        const key = v4Key(tokenIn, tokenOut, quote.pool.fee!, quote.pool.tickSpacing!);
        const zeroForOne = tokenIn.toLowerCase() === (key[0] as string).toLowerCase();
        const swap = abi.encode(
          ["tuple(tuple(address,address,uint24,int24,address),bool,uint128,uint128,bytes)"],
          [[key, zeroForOne, amountIn, minOut, "0x"]],
        );
        const settle = abi.encode(["address", "uint256"], [tokenIn, amountIn]);
        const take = abi.encode(["address", "uint256"], [tokenOut, minOut]);
        const SWAP_EXACT_IN_SINGLE = "06";
        const SETTLE_ALL = "0c";
        const TAKE_ALL = "0f";
        const input = abi.encode(["bytes", "bytes[]"], [`0x${SWAP_EXACT_IN_SINGLE}${SETTLE_ALL}${TAKE_ALL}`, [swap, settle, take]]);
        const V4_SWAP = "0x10";
        return router.execute(V4_SWAP, [input], await chainDeadline(signer));
      }));
      break;
    }
  }
  return steps;
}

export interface SwapPreflight {
  ok: boolean;
  issues: string[];
  warnings: string[];
  balanceIn?: bigint;
  ethBalance?: bigint;
}

/** Checks the balance (wrapping ETH for WETH if needed) before any transaction is sent. */
export async function swapPreflight(provider: Provider, tokenIn: string, amountIn: bigint, account: string): Promise<SwapPreflight> {
  const issues: string[] = [];
  const warnings: string[] = [];
  const balanceIn: bigint = await new Contract(tokenIn, ERC20_ABI, provider).balanceOf(account);
  const ethBalance = await provider.getBalance(account);
  if (balanceIn < amountIn) {
    if (tokenIn.toLowerCase() === TOKENS.weth.toLowerCase()) {
      if (ethBalance >= amountIn - balanceIn) warnings.push("Part of the payment will be wrapped from ETH into WETH first.");
      else issues.push("You do not hold enough ETH or WETH.");
    } else {
      issues.push("You do not hold enough of the token you are paying with.");
    }
  }
  return { ok: issues.length === 0, issues, warnings, balanceIn, ethBalance };
}

/** Balances of the connected account for the two sides of a swap. */
export async function loadBalances(provider: Provider, token: string, asset: QuoteAsset, account: string): Promise<{ token: bigint; asset: bigint }> {
  const [t, a] = await Promise.all([
    new Contract(token, ERC20_ABI, provider).balanceOf(account),
    new Contract(quoteAddress(asset), ERC20_ABI, provider).balanceOf(account),
  ]);
  return { token: t as bigint, asset: a as bigint };
}
