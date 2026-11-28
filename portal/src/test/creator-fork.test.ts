// @vitest-environment node
/**
 * Runs the Token Creator and Market Maker code against the REAL Uniswap v2/v3/v4 and Aerodrome contracts on a fork of
 * Base made with anvil. Skipped unless BASE_RPC_URL is set:
 *   BASE_RPC_URL=https://mainnet.base.org npx vitest run src/test/creator-fork.test.ts
 */
import { Contract, JsonRpcProvider, ZeroAddress, parseEther, parseUnits } from "ethers";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startFork, setUsdcBalance, wallet, type Fork } from "./anvilFork";
import { AERO_POOL_ABI, ERC20_ABI, V2_PAIR_ABI, V3_FACTORY_ABI, V3_NFPM_ABI, V3_POOL_ABI, V4_POSITION_MANAGER_ABI, V4_STATE_VIEW_ABI } from "../lib/creator/abis";
import { ADDRESSES, DEAD, FEE, TOKENS, type DexId, type QuoteAsset } from "../lib/creator/constants";
import { deployToken, validateToken, verifyDeployedToken } from "../lib/creator/token";
import { buildSteps, describeResult, openingSqrtPrice, preflight, quoteAddress, v4PoolId, type MarketRequest } from "../lib/creator/markets";
import { sortsBefore } from "../lib/creator/math";

const RPC = process.env.BASE_RPC_URL ?? "";
let fork: Fork;
let provider: JsonRpcProvider;

beforeAll(async () => {
  if (!RPC) return;
  fork = await startFork(RPC);
  provider = fork.provider;
}, 60_000);
afterAll(() => fork?.stop());

async function newToken(name: string, symbol: string, supply: string, decimals = "18") {
  const signer = wallet(provider);
  const v = validateToken({ name, symbol, supply, decimals });
  if (!v.ok) throw new Error("invalid");
  const d = await deployToken(signer, v.value);
  await d.tx.wait();
  await verifyDeployedToken(signer, d.address, v.value);
  return { signer, token: d.address, params: v.value };
}

async function runLaunch(req: MarketRequest) {
  const signer = wallet(provider);
  const pre = await preflight(provider, req);
  expect(pre.issues).toEqual([]);
  let last;
  for (const step of buildSteps(req)) {
    const tx = await step.run(signer);
    if (tx) last = await tx.wait();
  }
  return { receipt: last!, result: await describeResult(provider, req, last!) };
}

describe.skipIf(!RPC)("Token Creator on a Base fork", () => {
  it("deploys through the CREATE2 proxy at the predicted address and mints everything to the creator", async () => {
    const { signer, token, params } = await newToken("Fork Token", "FORK", "1000000");
    const t = new Contract(token, ERC20_ABI, provider);
    expect(await t.name()).toBe("Fork Token");
    expect(await t.symbol()).toBe("FORK");
    expect(await t.totalSupply()).toBe(params.supplyTokens * 10n ** 18n);
    expect(await t.balanceOf(await signer.getAddress())).toBe(params.supplyTokens * 10n ** 18n);
  });

  it("deploys the form defaults: 469,000,000,000 tokens with 12 decimals", async () => {
    const { signer, token } = await newToken("Default Token", "DFT", "469000000000", "12");
    const t = new Contract(token, ERC20_ABI, provider);
    expect(await t.decimals()).toBe(12n);
    expect(await t.totalSupply()).toBe(469_000_000_000n * 10n ** 12n);
    expect(await t.balanceOf(await signer.getAddress())).toBe(469_000_000_000n * 10n ** 12n);
  });

  it("two tokens with the same name get different addresses (random salt)", async () => {
    const a = await newToken("Same", "SAME", "10");
    const b = await newToken("Same", "SAME", "10");
    expect(a.token).not.toBe(b.token);
  });
});

interface Case { dex: DexId; quote: QuoteAsset; burn: boolean }
const CASES: Case[] = [];
for (const dex of ["aerodrome", "uniswap-v2", "uniswap-v3", "uniswap-v4"] as DexId[]) {
  for (const quote of ["USDC", "WETH"] as QuoteAsset[]) for (const burn of [true, false]) CASES.push({ dex, quote, burn });
}

describe.skipIf(!RPC)("Market Maker on a Base fork", () => {
  for (const c of CASES) {
    it(`${c.dex} with ${c.quote}, ${c.burn ? "burned" : "kept"}`, async () => {
      const { signer, token } = await newToken(`MM ${c.dex}`, "MM", "1000000000", "12");
      const account = await signer.getAddress();
      const quoteAmount = c.quote === "USDC" ? parseUnits("50", 6) : parseEther("0.02");
      const tokenAmount = parseUnits("10000000", 12); // 1% of the supply, with the new default of 12 decimals
      if (c.quote === "USDC") await setUsdcBalance(provider, TOKENS.usdc, account, quoteAmount);

      const req: MarketRequest = { dex: c.dex, token, quote: c.quote, quoteAmount, tokenAmount, burn: c.burn, account };
      const { result } = await runLaunch(req);
      const q = quoteAddress(c.quote);

      // price: the pool opens at exactly quote / token
      if (c.dex === "uniswap-v2" || c.dex === "aerodrome") {
        const pool = result.venue;
        expect(pool).not.toBe(ZeroAddress);
        const lp = new Contract(pool, c.dex === "aerodrome" ? AERO_POOL_ABI : V2_PAIR_ABI, provider);
        const [r0, r1] = await lp.getReserves();
        const [rt, rq] = sortsBefore(token, q) ? [r0, r1] : [r1, r0];
        expect(rt).toBeGreaterThan(tokenAmount * 99n / 100n);
        expect(rq).toBeGreaterThan(quoteAmount * 99n / 100n);
        // LP tokens: burned ones sit on the dead address and the creator has none; otherwise the creator has them
        const mine: bigint = await lp.balanceOf(account);
        const dead: bigint = await lp.balanceOf(DEAD);
        if (c.burn) { expect(mine).toBe(0n); expect(dead).toBeGreaterThan(1000n); } else { expect(mine).toBeGreaterThan(0n); expect(dead).toBe(0n); }
      } else if (c.dex === "uniswap-v3") {
        const pool: string = await new Contract(ADDRESSES.uniswapV3.factory, V3_FACTORY_ABI, provider).getPool(token, q, FEE);
        const slot0 = await new Contract(pool, V3_POOL_ABI, provider).slot0();
        expect(slot0[0]).toBe(openingSqrtPrice(req));
        expect(await new Contract(pool, V3_POOL_ABI, provider).liquidity()).toBeGreaterThan(0n);
        const owner: string = await new Contract(ADDRESSES.uniswapV3.positionManager, V3_NFPM_ABI, provider).ownerOf(result.tokenId!);
        expect(owner.toLowerCase()).toBe((c.burn ? DEAD : account).toLowerCase());
      } else {
        const id = v4PoolId(token, q);
        const view = new Contract(ADDRESSES.uniswapV4.stateView, V4_STATE_VIEW_ABI, provider);
        expect((await view.getSlot0(id))[0]).toBe(openingSqrtPrice(req));
        expect(await view.getLiquidity(id)).toBeGreaterThan(0n);
        const owner: string = await new Contract(ADDRESSES.uniswapV4.positionManager, V4_POSITION_MANAGER_ABI, provider).ownerOf(result.tokenId!);
        expect(owner.toLowerCase()).toBe((c.burn ? DEAD : account).toLowerCase());
      }
      expect(result.holder?.toLowerCase()).toBe((c.burn ? DEAD : account).toLowerCase());

      // the pool already exists now: a second launch for the same pair is refused before any transaction
      const again = await preflight(provider, req);
      expect(again.ok).toBe(false);
      expect(again.issues.join(" ")).toMatch(/already exists/);
    }, 120_000);
  }

  it("refuses when the creator does not hold enough tokens or capital", async () => {
    const { signer, token } = await newToken("Poor", "POOR", "1000");
    const account = await signer.getAddress();
    const base = { dex: "aerodrome" as DexId, token, quote: "USDC" as QuoteAsset, burn: false, account };
    const noUsdc = await preflight(provider, { ...base, quoteAmount: parseUnits("50", 6), tokenAmount: parseUnits("10", 18) });
    expect(noUsdc.issues.join(" ")).toMatch(/enough USDC/);
    const tooMany = await preflight(provider, { ...base, quoteAmount: 1n, tokenAmount: parseUnits("2000", 18) });
    expect(tooMany.issues.join(" ")).toMatch(/enough of the token/);
    const notAToken = await preflight(provider, { ...base, token: ADDRESSES.uniswapV2.router, quoteAmount: 1n, tokenAmount: 1n });
    expect(notAToken.issues.join(" ")).toMatch(/not a token/);
  });

  it("wraps only the missing ETH when the capital is WETH", async () => {
    const { signer, token } = await newToken("Wrap", "WRAP", "1000");
    const account = await signer.getAddress();
    const weth = new Contract(TOKENS.weth, ERC20_ABI, provider);
    const dust: bigint = await weth.balanceOf(account); // rounding dust left by the earlier cases
    const req: MarketRequest = { dex: "uniswap-v2", token, quote: "WETH", quoteAmount: parseEther("0.01"), tokenAmount: parseUnits("500", 18), burn: false, account };
    const pre = await preflight(provider, req);
    expect(pre.wrapAmount).toBe(parseEther("0.01") - dust);
    await runLaunch(req);
    expect(await weth.balanceOf(account)).toBeLessThan(10n ** 6n); // all but rounding dust went into the pool
  });

  it("a pre-created pool with donated capital cannot make the opening price silently wrong", async () => {
    const { signer, token } = await newToken("Grief", "GRF", "1000000");
    const account = await signer.getAddress();
    // someone creates the v3 pool and initialises it at a silly price before the creator
    const quoteAmount = parseEther("0.01");
    const tokenAmount = parseUnits("1000", 18);
    const nfpm = new Contract(ADDRESSES.uniswapV3.positionManager, V3_NFPM_ABI, signer);
    const [t0, t1] = sortsBefore(token, TOKENS.weth) ? [token, TOKENS.weth] : [TOKENS.weth, token];
    await (await nfpm.createAndInitializePoolIfNecessary(t0, t1, FEE, 79228162514264337593543950336n * 1000n)).wait();
    const req: MarketRequest = { dex: "uniswap-v3", token, quote: "WETH", quoteAmount, tokenAmount, burn: true, account };
    const pre = await preflight(provider, req);
    expect(pre.ok).toBe(false);
    expect(pre.issues.join(" ")).toMatch(/already exists/);
  });
});
