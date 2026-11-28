import {
  AbiCoder, Contract, Interface, ZeroAddress, getAddress, keccak256, type ContractTransactionResponse, type Provider,
  type Signer, type TransactionReceipt,
} from "ethers";
import {
  AERO_FACTORY_ABI, AERO_POOL_ABI, AERO_ROUTER_ABI, ERC20_ABI, PERMIT2_ABI, V2_FACTORY_ABI, V2_PAIR_ABI, V2_ROUTER_ABI,
  V3_FACTORY_ABI, V3_NFPM_ABI, V3_POOL_ABI, V4_POSITION_MANAGER_ABI, V4_STATE_VIEW_ABI, WETH_ABI,
} from "./abis";
import { ADDRESSES, BASE_CHAIN_ID, DEAD, FEE, PERMIT2, TICK_SPACING, TOKENS, type DexId, type QuoteAsset } from "./constants";
import {
  MAX_TICK, MIN_TICK, encodeSqrtRatioX96, fullRangeTicks, getSqrtRatioAtTick, liquidityForAmounts, amountsForLiquidity, sortsBefore,
} from "./math";

export interface MarketRequest {
  dex: DexId;
  /** The token that already exists (deployed here or elsewhere). */
  token: string;
  quote: QuoteAsset;
  /** Quote amount in base units (USDC 6 decimals, WETH 18). */
  quoteAmount: bigint;
  /** Token amount in base units. */
  tokenAmount: bigint;
  /** Send the liquidity position to the dead address in the same transaction that creates it. */
  burn: boolean;
  account: string;
}

export const QUOTE_DECIMALS: Record<QuoteAsset, number> = { USDC: 6, WETH: 18 };

export function quoteAddress(q: QuoteAsset): string {
  return q === "USDC" ? TOKENS.usdc : TOKENS.weth;
}

/** Where the tokens must be approved for each venue. */
export function spenderFor(dex: DexId): string {
  switch (dex) {
    case "uniswap-v2": return ADDRESSES.uniswapV2.router;
    case "aerodrome": return ADDRESSES.aerodrome.router;
    case "uniswap-v3": return ADDRESSES.uniswapV3.positionManager;
    case "uniswap-v4": return PERMIT2;
  }
}

const abi = AbiCoder.defaultAbiCoder();
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const min99 = (v: bigint) => (v * 99n) / 100n;

interface PoolKey { c0: string; c1: string }
function v4Key(token: string, quote: string): PoolKey {
  return sortsBefore(token, quote) ? { c0: token, c1: quote } : { c0: quote, c1: token };
}
export function v4PoolId(token: string, quote: string): string {
  const k = v4Key(token, quote);
  return keccak256(abi.encode(["address", "address", "uint24", "int24", "address"], [k.c0, k.c1, FEE, TICK_SPACING, ZeroAddress]));
}

/** sqrt price of the new pool, with token0 = the lower address. */
export function openingSqrtPrice(req: Pick<MarketRequest, "token" | "quote" | "quoteAmount" | "tokenAmount">): bigint {
  const q = quoteAddress(req.quote);
  return sortsBefore(req.token, q)
    ? encodeSqrtRatioX96(req.quoteAmount, req.tokenAmount) // token0 = token, token1 = quote
    : encodeSqrtRatioX96(req.tokenAmount, req.quoteAmount);
}

export interface Preflight {
  ok: boolean;
  /** Reasons the launch cannot proceed. */
  issues: string[];
  warnings: string[];
  tokenSymbol?: string;
  tokenDecimals?: number;
  tokenBalance?: bigint;
  quoteBalance?: bigint;
  ethBalance?: bigint;
  /** ETH that has to be wrapped into WETH first (zero for USDC or if enough WETH is held). */
  wrapAmount: bigint;
}

/** Everything that can be checked before sending any transaction. */
export async function preflight(provider: Provider, req: MarketRequest): Promise<Preflight> {
  const issues: string[] = [];
  const warnings: string[] = [];
  const out: Preflight = { ok: false, issues, warnings, wrapAmount: 0n };

  const network = await provider.getNetwork();
  if (Number(network.chainId) !== BASE_CHAIN_ID) issues.push("Switch your wallet to the Base network.");
  if (req.tokenAmount <= 0n) issues.push("Enter how much of the token goes into the pool.");
  if (req.quoteAmount <= 0n) issues.push("Enter the initial capital for the pool.");
  const quote = quoteAddress(req.quote);
  if (same(req.token, quote)) issues.push("The token cannot be paired with itself.");
  if (issues.length) return out;

  const token = new Contract(req.token, ERC20_ABI, provider);
  try {
    const [symbol, decimals, balance] = await Promise.all([token.symbol(), token.decimals(), token.balanceOf(req.account)]);
    out.tokenSymbol = symbol as string;
    out.tokenDecimals = Number(decimals);
    out.tokenBalance = balance as bigint;
  } catch {
    issues.push("That address is not a token on this network.");
    return out;
  }
  if (out.tokenBalance! < req.tokenAmount) issues.push("You do not hold enough of the token for that pool.");

  const quoteToken = new Contract(quote, ERC20_ABI, provider);
  out.quoteBalance = (await quoteToken.balanceOf(req.account)) as bigint;
  out.ethBalance = await provider.getBalance(req.account);
  if (out.quoteBalance < req.quoteAmount) {
    if (req.quote === "WETH") {
      out.wrapAmount = req.quoteAmount - out.quoteBalance;
      if (out.ethBalance < out.wrapAmount) issues.push("You do not hold enough ETH or WETH for that capital.");
      else warnings.push("Part of the capital will be wrapped from ETH into WETH first.");
    } else {
      issues.push("You do not hold enough USDC for that capital.");
    }
  }

  if (req.dex === "uniswap-v3" || req.dex === "uniswap-v4") {
    const sqrtP = openingSqrtPrice(req);
    const lo = getSqrtRatioAtTick(MIN_TICK);
    const hi = getSqrtRatioAtTick(MAX_TICK);
    if (sqrtP <= lo || sqrtP >= hi) issues.push("The ratio between the capital and the tokens is too extreme for this venue.");
  }

  const taken = await poolAlreadyExists(provider, req);
  if (taken) issues.push(taken);

  out.ok = issues.length === 0;
  return out;
}

/** This tool only opens NEW pools. Returns a message if a pool for the pair already holds a price or liquidity. */
async function poolAlreadyExists(provider: Provider, req: MarketRequest): Promise<string | undefined> {
  const quote = quoteAddress(req.quote);
  const msg = "A pool for this pair already exists on this venue, so a new one cannot be opened here.";
  switch (req.dex) {
    case "uniswap-v2": {
      const pair: string = await new Contract(ADDRESSES.uniswapV2.factory, V2_FACTORY_ABI, provider).getPair(req.token, quote);
      if (pair === ZeroAddress) return undefined;
      const [r0, r1] = await new Contract(pair, V2_PAIR_ABI, provider).getReserves();
      return r0 > 0n || r1 > 0n ? msg : undefined;
    }
    case "aerodrome": {
      const pool: string = await new Contract(ADDRESSES.aerodrome.factory, AERO_FACTORY_ABI, provider).getPool(req.token, quote, false);
      if (pool === ZeroAddress) return undefined;
      const [r0, r1] = await new Contract(pool, AERO_POOL_ABI, provider).getReserves();
      return r0 > 0n || r1 > 0n ? msg : undefined;
    }
    case "uniswap-v3": {
      const pool: string = await new Contract(ADDRESSES.uniswapV3.factory, V3_FACTORY_ABI, provider).getPool(req.token, quote, FEE);
      if (pool === ZeroAddress) return undefined;
      const slot0 = await new Contract(pool, V3_POOL_ABI, provider).slot0();
      return slot0[0] > 0n ? msg : undefined;
    }
    case "uniswap-v4": {
      const slot0 = await new Contract(ADDRESSES.uniswapV4.stateView, V4_STATE_VIEW_ABI, provider).getSlot0(v4PoolId(req.token, quote));
      return slot0[0] > 0n ? msg : undefined;
    }
  }
}

export interface Step {
  key: string;
  label: string;
  /** Sends the transaction, or returns undefined if nothing needs to be done (already approved, enough WETH...). */
  run: (signer: Signer) => Promise<ContractTransactionResponse | undefined>;
}

export async function chainDeadline(signer: Signer, seconds = 1200): Promise<bigint> {
  const block = await signer.provider!.getBlock("latest");
  return BigInt((block?.timestamp ?? Math.floor(Date.now() / 1000)) + seconds);
}

export function approveStep(key: string, label: string, token: string, spender: string, amount: bigint): Step {
  return {
    key, label,
    async run(signer) {
      const c = new Contract(token, ERC20_ABI, signer);
      const current: bigint = await c.allowance(await signer.getAddress(), spender);
      if (current >= amount) return undefined;
      return (await c.approve(spender, amount)) as ContractTransactionResponse;
    },
  };
}

export function permit2Step(key: string, label: string, token: string, spender: string, amount: bigint): Step {
  return {
    key, label,
    async run(signer) {
      const p = new Contract(PERMIT2, PERMIT2_ABI, signer);
      const [current, expiration] = await p.allowance(await signer.getAddress(), token, spender);
      const now = BigInt((await signer.provider!.getBlock("latest"))?.timestamp ?? 0);
      if (current >= amount && expiration > now + 600n) return undefined;
      return (await p.approve(token, spender, amount, now + 3600n)) as ContractTransactionResponse;
    },
  };
}

/** The ordered transactions that open the pool. Each step re-checks what it needs, so a retry never repeats work. */
export function buildSteps(req: MarketRequest): Step[] {
  const quote = quoteAddress(req.quote);
  const steps: Step[] = [];
  const recipient = req.burn ? DEAD : req.account;
  const spender = spenderFor(req.dex);

  if (req.quote === "WETH") {
    steps.push({
      key: "wrap",
      label: "Wrap ETH into WETH (only what is missing)",
      async run(signer) {
        const weth = new Contract(TOKENS.weth, WETH_ABI, signer);
        const have: bigint = await weth.balanceOf(await signer.getAddress());
        if (have >= req.quoteAmount) return undefined;
        return (await weth.deposit({ value: req.quoteAmount - have })) as ContractTransactionResponse;
      },
    });
  }

  steps.push(approveStep("approve-token", "Approve the token", req.token, spender, req.tokenAmount));
  steps.push(approveStep("approve-quote", `Approve ${req.quote}`, quote, spender, req.quoteAmount));

  if (req.dex === "uniswap-v4") {
    const pm = ADDRESSES.uniswapV4.positionManager;
    steps.push(permit2Step("permit2-token", "Let Uniswap v4 pull the token (Permit2)", req.token, pm, req.tokenAmount));
    steps.push(permit2Step("permit2-quote", `Let Uniswap v4 pull ${req.quote} (Permit2)`, quote, pm, req.quoteAmount));
  }

  const burnNote = req.burn ? " and burn the position" : "";
  const final = (label: string, send: (signer: Signer) => Promise<ContractTransactionResponse>): Step => ({
    key: "create-pool", label: `${label}${burnNote}`, run: send,
  });

  switch (req.dex) {
    case "uniswap-v2":
      steps.push(final("Create the Uniswap v2 pool", async (signer) => {
        const router = new Contract(ADDRESSES.uniswapV2.router, V2_ROUTER_ABI, signer);
        return router.addLiquidity(req.token, quote, req.tokenAmount, req.quoteAmount, min99(req.tokenAmount), min99(req.quoteAmount), recipient, await chainDeadline(signer));
      }));
      break;
    case "aerodrome":
      steps.push(final("Create the Aerodrome pool", async (signer) => {
        const router = new Contract(ADDRESSES.aerodrome.router, AERO_ROUTER_ABI, signer);
        return router.addLiquidity(req.token, quote, false, req.tokenAmount, req.quoteAmount, min99(req.tokenAmount), min99(req.quoteAmount), recipient, await chainDeadline(signer));
      }));
      break;
    case "uniswap-v3":
      steps.push(final("Create the Uniswap v3 pool", async (signer) => {
        const nfpm = new Contract(ADDRESSES.uniswapV3.positionManager, V3_NFPM_ABI, signer);
        const iface = new Interface(V3_NFPM_ABI);
        const [t0, t1] = sortsBefore(req.token, quote) ? [req.token, quote] : [quote, req.token];
        const [a0, a1] = sortsBefore(req.token, quote) ? [req.tokenAmount, req.quoteAmount] : [req.quoteAmount, req.tokenAmount];
        const ticks = fullRangeTicks(TICK_SPACING);
        const init = iface.encodeFunctionData("createAndInitializePoolIfNecessary", [t0, t1, FEE, openingSqrtPrice(req)]);
        const mint = iface.encodeFunctionData("mint", [{
          token0: t0, token1: t1, fee: FEE, tickLower: ticks.lower, tickUpper: ticks.upper,
          amount0Desired: a0, amount1Desired: a1, amount0Min: min99(a0), amount1Min: min99(a1),
          recipient, deadline: await chainDeadline(signer),
        }]);
        return nfpm.multicall([init, mint]);
      }));
      break;
    case "uniswap-v4":
      steps.push(final("Create the Uniswap v4 pool", async (signer) => {
        const pm = new Contract(ADDRESSES.uniswapV4.positionManager, V4_POSITION_MANAGER_ABI, signer);
        const iface = new Interface(V4_POSITION_MANAGER_ABI);
        const k = v4Key(req.token, quote);
        const [a0, a1] = sortsBefore(req.token, quote) ? [req.tokenAmount, req.quoteAmount] : [req.quoteAmount, req.tokenAmount];
        const sqrtP = openingSqrtPrice(req);
        const ticks = fullRangeTicks(TICK_SPACING);
        const liquidity = liquidityForAmounts(sqrtP, getSqrtRatioAtTick(ticks.lower), getSqrtRatioAtTick(ticks.upper), a0, a1);
        if (liquidity <= 0n) throw new Error("These amounts are too small to open a pool.");
        const key = [k.c0, k.c1, FEE, TICK_SPACING, ZeroAddress];
        const mintParams = abi.encode(
          ["tuple(address,address,uint24,int24,address)", "int24", "int24", "uint256", "uint128", "uint128", "address", "bytes"],
          [key, ticks.lower, ticks.upper, liquidity, a0, a1, recipient, "0x"],
        );
        const settle = abi.encode(["address", "address"], [k.c0, k.c1]);
        const MINT_POSITION = "02";
        const SETTLE_PAIR = "0d";
        const unlock = abi.encode(["bytes", "bytes[]"], [`0x${MINT_POSITION}${SETTLE_PAIR}`, [mintParams, settle]]);
        const init = iface.encodeFunctionData("initializePool", [key, sqrtP]);
        const modify = iface.encodeFunctionData("modifyLiquidities", [unlock, await chainDeadline(signer)]);
        return pm.multicall([init, modify]);
      }));
      break;
  }
  return steps;
}

export interface MarketResult {
  /** Pool (v2 / Aerodrome) or position manager (v3 / v4) address. */
  venue: string;
  /** NFT id of the position, for v3 and v4. */
  tokenId?: bigint;
  /** Who ended up holding the LP tokens or the position. */
  holder?: string;
}

const TRANSFER_TOPIC = new Interface(["event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)"]).getEvent("Transfer")!.topicHash;

/** Reads what the final transaction produced. */
export async function describeResult(provider: Provider, req: MarketRequest, receipt: TransactionReceipt): Promise<MarketResult> {
  const quote = quoteAddress(req.quote);
  switch (req.dex) {
    case "uniswap-v2": {
      const pair: string = await new Contract(ADDRESSES.uniswapV2.factory, V2_FACTORY_ABI, provider).getPair(req.token, quote);
      return { venue: pair, holder: req.burn ? DEAD : req.account };
    }
    case "aerodrome": {
      const pool: string = await new Contract(ADDRESSES.aerodrome.factory, AERO_FACTORY_ABI, provider).getPool(req.token, quote, false);
      return { venue: pool, holder: req.burn ? DEAD : req.account };
    }
    default: {
      const manager = req.dex === "uniswap-v3" ? ADDRESSES.uniswapV3.positionManager : ADDRESSES.uniswapV4.positionManager;
      const log = receipt.logs.find((l) => same(l.address, manager) && l.topics[0] === TRANSFER_TOPIC && l.topics.length === 4);
      if (!log) return { venue: manager };
      return { venue: manager, tokenId: BigInt(log.topics[3]), holder: getAddress("0x" + log.topics[2].slice(26)) };
    }
  }
}

export { amountsForLiquidity };
