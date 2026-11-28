// @vitest-environment node
/**
 * Swaps on the REAL Aerodrome and Uniswap v2/v3/v4 contracts, on an anvil fork of Base.
 *   BASE_RPC_URL=https://mainnet.base.org npx vitest run src/test/swap-fork.test.ts
 */
import { Contract, JsonRpcProvider, Wallet, parseEther, parseUnits, type Signer } from "ethers";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { freshAccount, setUsdcBalance, startFork, wallet, type Fork } from "./anvilFork";
import { ERC20_ABI } from "../lib/creator/abis";
import { TOKENS, type DexId, type QuoteAsset } from "../lib/creator/constants";
import { deployToken, validateToken } from "../lib/creator/token";
import { buildSteps, quoteAddress, type MarketRequest } from "../lib/creator/markets";
import { bestQuote, findPools, minimumOut, priceImpactBps, swapPreflight, swapSteps, type Pool, type SwapVenue } from "../lib/swap/swap";

const RPC = process.env.BASE_RPC_URL ?? "";
let fork: Fork;
let provider: JsonRpcProvider;
beforeAll(async () => {
  if (!RPC) return;
  fork = await startFork(RPC);
  provider = fork.provider;
}, 60_000);
afterAll(() => fork?.stop());

async function run(steps: ReturnType<typeof swapSteps>, signer: Signer) {
  for (const s of steps) {
    const tx = await s.run(signer);
    if (tx) await tx.wait();
  }
}

const CASES: { dex: DexId; venue: SwapVenue; kind: Pool["kind"] }[] = [
  { dex: "aerodrome", venue: "aerodrome", kind: "aerodrome-volatile" },
  { dex: "uniswap-v2", venue: "uniswap", kind: "uniswap-v2" },
  { dex: "uniswap-v3", venue: "uniswap", kind: "uniswap-v3" },
  { dex: "uniswap-v4", venue: "uniswap", kind: "uniswap-v4" },
];

describe.skipIf(!RPC)("swap on a Base fork", () => {
  for (const c of CASES) {
    for (const quote of ["USDC", "WETH"] as QuoteAsset[]) {
      it(`${c.dex} with ${quote}: finds the pool, buys, then sells back`, async () => {
        // the pool is opened by account 0 with the Market Maker code; account 1 is the trader
        const { token } = await launchOnce(c.dex, quote);
        const trader = await freshAccount(provider);
        const account = await trader.getAddress();
        const q = quoteAddress(quote);

        // other venue has no pool; this venue finds exactly this one
        const otherVenue: SwapVenue = c.venue === "aerodrome" ? "uniswap" : "aerodrome";
        expect(await findPools(provider, otherVenue, token, quote)).toEqual([]);
        const pools = await findPools(provider, c.venue, token, quote);
        expect(pools.map((p) => p.kind)).toEqual([c.kind]);

        // BUY: pay quote, receive the token
        const amountIn = quote === "USDC" ? parseUnits("10", 6) : parseEther("0.005");
        if (quote === "USDC") await setUsdcBalance(provider, TOKENS.usdc, account, amountIn);
        const buyQuote = (await bestQuote(provider, pools, q, token, amountIn))!;
        expect(buyQuote.amountOut).toBeGreaterThan(0n);
        const pre = await swapPreflight(provider, q, amountIn, account);
        expect(pre.ok).toBe(true);
        const tokenC = new Contract(token, ERC20_ABI, provider);
        const before: bigint = await tokenC.balanceOf(account);
        await run(swapSteps({ quote: buyQuote, tokenIn: q, tokenOut: token, minOut: minimumOut(buyQuote.amountOut, 100), account, wrapIfNeeded: true }), trader);
        const bought = ((await tokenC.balanceOf(account)) as bigint) - before;
        expect(bought).toBeGreaterThanOrEqual(minimumOut(buyQuote.amountOut, 100));
        expect(bought).toBeLessThanOrEqual(buyQuote.amountOut + 1n); // the quote is the real result on a fork

        // price impact is reported and positive for a trade of that size
        const impact = await priceImpactBps(provider, buyQuote, q, token);
        expect(impact).toBeGreaterThanOrEqual(0);

        // SELL half of it back for the quote asset
        const sellAmount = bought / 2n;
        const sellQuote = (await bestQuote(provider, pools, token, q, sellAmount))!;
        const quoteC = new Contract(q, ERC20_ABI, provider);
        const quoteBefore: bigint = await quoteC.balanceOf(account);
        await run(swapSteps({ quote: sellQuote, tokenIn: token, tokenOut: q, minOut: minimumOut(sellQuote.amountOut, 100), account, wrapIfNeeded: false }), trader);
        const received = ((await quoteC.balanceOf(account)) as bigint) - quoteBefore;
        expect(received).toBeGreaterThanOrEqual(minimumOut(sellQuote.amountOut, 100));
        expect(received).toBeLessThan(amountIn); // half the tokens cannot be worth more than what was paid
      }, 180_000);
    }
  }

  it("a minimum-out above what the pool can return makes the swap revert and leaves the balances alone", async () => {
    const { token } = await launchOnce("aerodrome", "USDC");
    const trader = await freshAccount(provider);
    const account = await trader.getAddress();
    await setUsdcBalance(provider, TOKENS.usdc, account, parseUnits("10", 6));
    const pools = await findPools(provider, "aerodrome", token, "USDC");
    const q = (await bestQuote(provider, pools, TOKENS.usdc, token, parseUnits("10", 6)))!;
    const steps = swapSteps({ quote: q, tokenIn: TOKENS.usdc, tokenOut: token, minOut: q.amountOut * 2n, account, wrapIfNeeded: false });
    await expect(run(steps, trader)).rejects.toBeTruthy();
    expect(await new Contract(token, ERC20_ABI, provider).balanceOf(account)).toBe(0n);
  }, 120_000);

  it("a pool that does not exist yields no route and a missing balance is reported", async () => {
    const { token } = await launchOnce("uniswap-v2", "WETH");
    expect(await findPools(provider, "aerodrome", token, "USDC")).toEqual([]);
    const nobody = Wallet.createRandom().address;
    const pre = await swapPreflight(provider, TOKENS.usdc, parseUnits("5", 6), nobody);
    expect(pre.ok).toBe(false);
    expect(pre.issues.join(" ")).toMatch(/enough/);
  }, 120_000);
});

// each (dex, quote) pair launches one token once and reuses it across the tests that need it
const launched = new Map<string, Promise<{ token: string }>>();
function launchOnce(dex: DexId, quote: QuoteAsset) {
  const k = `${dex}-${quote}`;
  if (!launched.has(k)) launched.set(k, (async () => ({ token: (await launchProper(dex, quote)).token }))());
  return launched.get(k)!;
}

async function launchProper(dex: DexId, quote: QuoteAsset) {
  const creator = wallet(provider);
  const v = validateToken({ name: `Swap ${dex}`, symbol: "SWP", supply: "1000000000", decimals: "12" });
  if (!v.ok) throw new Error("invalid");
  const d = await deployToken(creator, v.value);
  await d.tx.wait();
  const account = await creator.getAddress();
  const quoteAmount = quote === "USDC" ? parseUnits("1000", 6) : parseEther("0.5");
  if (quote === "USDC") await setUsdcBalance(provider, TOKENS.usdc, account, quoteAmount);
  const req: MarketRequest = { dex, token: d.address, quote, quoteAmount, tokenAmount: parseUnits("100000000", 12), burn: false, account };
  for (const step of buildSteps(req)) {
    const tx = await step.run(creator);
    if (tx) await tx.wait();
  }
  return { creator, token: d.address };
}
