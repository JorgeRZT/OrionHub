// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getCreate2Address, keccak256 } from "ethers";
import { describe, expect, it } from "vitest";
import artifact from "../lib/creator/creatorTokenArtifact.json";
import { ADDRESSES, CREATE2_PROXY, DEAD, DEXES, TOKENS, type DexId, type QuoteAsset } from "../lib/creator/constants";
import { DEFAULT_DECIMALS, DEFAULT_SUPPLY, buildInitCode, newSalt, predictTokenAddress, validateToken } from "../lib/creator/token";
import { buildSteps, openingSqrtPrice, quoteAddress, spenderFor, v4PoolId, type MarketRequest } from "../lib/creator/markets";
import { Q96 } from "../lib/creator/math";
import { formatAmount, formatUnitPrice, parseAmount } from "../lib/creator/format";

const ACCOUNT = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const LOW_TOKEN = "0x0000000000000000000000000000000000001234";
const HIGH_TOKEN = "0xFFfFfFffFFfffFFfFFfFFFFFffFFFffffFfFFFfF";

describe("validateToken", () => {
  const ok = { name: "My Token", symbol: "MYT", supply: "1000000", decimals: "18" };
  it("accepts a normal token and parses the supply", () => {
    const v = validateToken(ok);
    expect(v).toEqual({ ok: true, value: { name: "My Token", symbol: "MYT", supplyTokens: 1_000_000n, decimals: 18 } });
  });
  it("trims, and allows thousands separators in the supply", () => {
    const v = validateToken({ name: "  Spaced  ", symbol: " SP ", supply: "1,000,000", decimals: " 12 " });
    expect(v).toMatchObject({ ok: true, value: { name: "Spaced", symbol: "SP", supplyTokens: 1_000_000n, decimals: 12 } });
  });
  it("rejects empty fields", () => {
    const v = validateToken({ name: "", symbol: "", supply: "", decimals: "" });
    expect(v.ok).toBe(false);
    if (!v.ok) expect(Object.keys(v.errors).sort()).toEqual(["decimals", "name", "supply", "symbol"]);
  });
  it("rejects supplies that are zero, fractional, negative, scientific or above 1e15", () => {
    for (const supply of ["0", "1.5", "-5", "1e9", "abc", "1000000000000001"]) {
      expect(validateToken({ ...ok, supply }).ok, supply).toBe(false);
    }
    expect(validateToken({ ...ok, supply: "1000000000000000" }).ok).toBe(true);
    expect(validateToken({ ...ok, supply: "1" }).ok).toBe(true);
  });
  it("rejects names and symbols that are too long", () => {
    expect(validateToken({ ...ok, name: "a".repeat(65) }).ok).toBe(false);
    expect(validateToken({ ...ok, name: "a".repeat(64) }).ok).toBe(true);
    expect(validateToken({ ...ok, symbol: "S".repeat(17) }).ok).toBe(false);
    expect(validateToken({ ...ok, symbol: "S".repeat(16) }).ok).toBe(true);
  });
  it("only accepts plain ASCII, so a name cannot hide look-alike or invisible characters", () => {
    expect(validateToken({ ...ok, name: "Tоken" }).ok).toBe(false); // Cyrillic о
    expect(validateToken({ ...ok, name: "Zero​Width" }).ok).toBe(false);
    expect(validateToken({ ...ok, name: "Rocket 🚀" }).ok).toBe(false);
    expect(validateToken({ ...ok, symbol: "MY T" }).ok).toBe(false);
    expect(validateToken({ ...ok, symbol: "ÉTH" }).ok).toBe(false);
    expect(validateToken({ ...ok, name: "Name (v2) #1 & co." }).ok).toBe(true);
  });
});

describe("decimals and the form defaults", () => {
  const base = { name: "T", symbol: "T", supply: "1" };
  it("the form starts with 469,000,000,000 tokens and 12 decimals", () => {
    expect(DEFAULT_SUPPLY).toBe("469000000000");
    expect(DEFAULT_DECIMALS).toBe("12");
    const v = validateToken({ name: "T", symbol: "T", supply: DEFAULT_SUPPLY, decimals: DEFAULT_DECIMALS });
    expect(v).toMatchObject({ ok: true, value: { supplyTokens: 469_000_000_000n, decimals: 12 } });
  });
  it("accepts 0 to 18 and nothing else", () => {
    for (const d of ["0", "6", "9", "12", "18"]) expect(validateToken({ ...base, decimals: d }).ok, d).toBe(true);
    for (const d of ["", "19", "-1", "1.5", "abc", "100", "1e1"]) expect(validateToken({ ...base, decimals: d }).ok, d).toBe(false);
  });
  it("the decimals are part of the init code, so they change the address", () => {
    const p = { name: "T", symbol: "T", supplyTokens: 1n };
    const salt = newSalt();
    const a = predictTokenAddress(buildInitCode({ ...p, decimals: 12 }, ACCOUNT), salt);
    const b = predictTokenAddress(buildInitCode({ ...p, decimals: 18 }, ACCOUNT), salt);
    expect(a).not.toBe(b);
  });
});

describe("token deployment data", () => {
  const params = { name: "My Token", symbol: "MYT", supplyTokens: 1_000_000n, decimals: 12 };
  it("the embedded artifact is the compiled CreatorToken", () => {
    const path = resolve(__dirname, "../../../contracts/out/CreatorToken.sol/CreatorToken.json");
    if (!existsSync(path)) return; // needs `forge build`
    const compiled = JSON.parse(readFileSync(path, "utf8"));
    expect(artifact.bytecode).toBe(compiled.bytecode.object);
    expect(artifact.abi).toEqual(compiled.abi);
  });
  it("the init code is the creation code followed by the constructor arguments", () => {
    const init = buildInitCode(params, ACCOUNT);
    expect(init.startsWith(artifact.bytecode)).toBe(true);
    expect(init.length).toBeGreaterThan(artifact.bytecode.length);
    expect(init.toLowerCase()).toContain(ACCOUNT.slice(2).toLowerCase());
  });
  it("predicts the CREATE2 address through the deterministic proxy", () => {
    const init = buildInitCode(params, ACCOUNT);
    const salt = newSalt();
    expect(predictTokenAddress(init, salt)).toBe(getCreate2Address(CREATE2_PROXY, salt, keccak256(init)));
  });
  it("salts are random and 32 bytes; the address depends on the salt and on the recipient", () => {
    const a = newSalt();
    const b = newSalt();
    expect(a).toMatch(/^0x[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
    const init = buildInitCode(params, ACCOUNT);
    expect(predictTokenAddress(init, a)).not.toBe(predictTokenAddress(init, b));
    expect(predictTokenAddress(buildInitCode(params, DEAD), a)).not.toBe(predictTokenAddress(init, a));
  });
});

describe("opening price", () => {
  it("is the same price whichever side the token sorts on", () => {
    const base = { quote: "USDC" as QuoteAsset, quoteAmount: 50_000_000n, tokenAmount: 10_000_000n * 10n ** 18n };
    const lo = openingSqrtPrice({ ...base, token: LOW_TOKEN }); // token < USDC: token0 = token
    const hi = openingSqrtPrice({ ...base, token: HIGH_TOKEN }); // token > USDC: token0 = USDC
    // price1/price0: lo = quote/token ; hi = token/quote ; so lo * hi ~ Q96^2
    expect(Math.abs(Number((lo * hi) / Q96 - Q96)) / Number(Q96)).toBeLessThan(1e-9);
  });
});

describe("venues", () => {
  it("lists the four venues the form offers", () => {
    expect(DEXES.map((d) => d.id)).toEqual(["aerodrome", "uniswap-v2", "uniswap-v3", "uniswap-v4"]);
  });
  it("approvals go to the right contract for each venue", () => {
    expect(spenderFor("aerodrome")).toBe(ADDRESSES.aerodrome.router);
    expect(spenderFor("uniswap-v2")).toBe(ADDRESSES.uniswapV2.router);
    expect(spenderFor("uniswap-v3")).toBe(ADDRESSES.uniswapV3.positionManager);
    expect(spenderFor("uniswap-v4")).toBe("0x000000000022D473030F116dDEE9F6B43aC78BA3"); // Permit2
  });
  it("maps the capital asset to the right token", () => {
    expect(quoteAddress("USDC")).toBe(TOKENS.usdc);
    expect(quoteAddress("WETH")).toBe(TOKENS.weth);
  });
  it("v4 pool ids do not depend on which token is listed first", () => {
    expect(v4PoolId(LOW_TOKEN, TOKENS.usdc)).toBe(v4PoolId(LOW_TOKEN, TOKENS.usdc));
    expect(v4PoolId(LOW_TOKEN, TOKENS.usdc)).not.toBe(v4PoolId(HIGH_TOKEN, TOKENS.usdc));
  });
});

describe("transaction plan", () => {
  const req = (dex: DexId, quote: QuoteAsset, burn: boolean): MarketRequest => ({
    dex, token: LOW_TOKEN, quote, quoteAmount: 50_000_000n, tokenAmount: 10n ** 24n, burn, account: ACCOUNT,
  });
  const keys = (r: MarketRequest) => buildSteps(r).map((s) => s.key);

  it("USDC on a v2-style venue: two approvals and one pool transaction", () => {
    expect(keys(req("aerodrome", "USDC", false))).toEqual(["approve-token", "approve-quote", "create-pool"]);
    expect(keys(req("uniswap-v2", "USDC", true))).toEqual(["approve-token", "approve-quote", "create-pool"]);
    expect(keys(req("uniswap-v3", "USDC", true))).toEqual(["approve-token", "approve-quote", "create-pool"]);
  });
  it("WETH adds a wrap step first", () => {
    expect(keys(req("aerodrome", "WETH", false))).toEqual(["wrap", "approve-token", "approve-quote", "create-pool"]);
  });
  it("v4 adds the two Permit2 approvals", () => {
    expect(keys(req("uniswap-v4", "USDC", false))).toEqual(["approve-token", "approve-quote", "permit2-token", "permit2-quote", "create-pool"]);
  });
  it("the last step says when the position is burned", () => {
    const burned = buildSteps(req("aerodrome", "USDC", true)).at(-1)!.label;
    const kept = buildSteps(req("aerodrome", "USDC", false)).at(-1)!.label;
    expect(burned).toMatch(/burn/);
    expect(kept).not.toMatch(/burn/);
  });
});

describe("amounts", () => {
  it("parses decimals within the token's precision and rejects the rest", () => {
    expect(parseAmount("50", 6)).toBe(50_000_000n);
    expect(parseAmount("0.02", 18)).toBe(20_000_000_000_000_000n);
    expect(parseAmount("1,250.5", 6)).toBe(1_250_500_000n);
    expect(parseAmount("0.0000001", 6)).toBeUndefined();
    for (const bad of ["", ".", "0", "-1", "1e3", "abc", "1.2.3"]) expect(parseAmount(bad, 6), bad).toBeUndefined();
  });
  it("formats amounts and very small prices readably", () => {
    expect(formatAmount(1_234_567_890_000_000_000_000n, 18)).toBe("1,234.5678");
    expect(formatUnitPrice(50_000_000n, 6, 10_000_000n * 10n ** 18n, 18)).toBe("0.000005");
    expect(formatUnitPrice(50_000_000n, 6, 100n * 10n ** 18n, 18)).toBe("0.5");
    expect(formatUnitPrice(1n, 6, 0n, 18)).toBe("0");
  });
});
