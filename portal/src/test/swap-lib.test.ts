// @vitest-environment node
import { describe, expect, it } from "vitest";
import { minimumOut, parseSwapParams, parseVenue, swapPath, swapSteps, venueOfPool, type Pool } from "../lib/swap/swap";
import { ADDRESSES, TOKENS } from "../lib/creator/constants";

const TOKEN = "0x2279B7A0a67DB372996a5FaB50D91eAA73d2eBe6";

describe("parseSwapParams", () => {
  it("reads token and dex", () => {
    expect(parseSwapParams(`?token=${TOKEN}&dex=uniswap`)).toEqual({ token: TOKEN, venue: "uniswap", tokenInvalid: false, venueInvalid: false });
    expect(parseSwapParams(`?dex=AERODROME&token=${TOKEN}`)).toMatchObject({ venue: "aerodrome" });
  });
  it("flags bad values instead of guessing", () => {
    expect(parseSwapParams("?token=0x123&dex=uniswap")).toMatchObject({ token: undefined, tokenInvalid: true });
    expect(parseSwapParams(`?token=${TOKEN}&dex=sushi`)).toMatchObject({ venue: undefined, venueInvalid: true });
    expect(parseSwapParams(`?token=${TOKEN.slice(0, -1)}z`)).toMatchObject({ tokenInvalid: true });
  });
  it("is quiet when nothing is given", () => {
    expect(parseSwapParams("")).toEqual({ token: undefined, venue: undefined, tokenInvalid: false, venueInvalid: false });
  });
  it("does not treat scripts or extra data as a token", () => {
    expect(parseSwapParams("?token=javascript:alert(1)").token).toBeUndefined();
    expect(parseSwapParams(`?token=${TOKEN}%0a`).token).toBe(TOKEN); // trimmed, still a valid address
    expect(parseVenue("uniswap ")).toBe("uniswap");
    expect(parseVenue("")).toBeUndefined();
  });
});

describe("links", () => {
  it("builds the shareable address and maps pools to the two venues", () => {
    expect(swapPath(TOKEN, "uniswap")).toBe(`/swap?token=${TOKEN}&dex=uniswap`);
    expect(venueOfPool("aerodrome")).toBe("aerodrome");
    for (const d of ["uniswap-v2", "uniswap-v3", "uniswap-v4"] as const) expect(venueOfPool(d)).toBe("uniswap");
  });
});

describe("slippage", () => {
  it("takes the percentage off the quote and rounds down", () => {
    expect(minimumOut(1_000_000n, 100)).toBe(990_000n);
    expect(minimumOut(1_000_000n, 0)).toBe(1_000_000n);
    expect(minimumOut(1n, 100)).toBe(0n);
    expect(minimumOut(10n ** 30n, 50)).toBe(10n ** 30n * 9950n / 10_000n);
  });
  it("refuses a nonsensical tolerance", () => {
    expect(() => minimumOut(1n, -1)).toThrow();
    expect(() => minimumOut(1n, 5001)).toThrow();
    expect(() => minimumOut(1n, 1.5)).toThrow();
  });
});

describe("swap steps", () => {
  const pool = (kind: Pool["kind"]): Pool => ({ kind, label: kind, fee: 3000, tickSpacing: 60 });
  const keys = (kind: Pool["kind"], tokenIn: string, wrap: boolean) =>
    swapSteps({ quote: { pool: pool(kind), amountIn: 10n, amountOut: 5n }, tokenIn, tokenOut: TOKEN, minOut: 4n, account: TOKEN, wrapIfNeeded: wrap }).map((s) => s.key);
  it("one approval and one swap for v2, v3 and Aerodrome", () => {
    for (const k of ["aerodrome-volatile", "aerodrome-stable", "uniswap-v2", "uniswap-v3"] as const) expect(keys(k, TOKENS.usdc, false), k).toEqual(["approve", "swap"]);
  });
  it("v4 also needs the Permit2 approval", () => {
    expect(keys("uniswap-v4", TOKENS.usdc, false)).toEqual(["approve", "permit2", "swap"]);
  });
  it("wrapping is only added when paying with WETH", () => {
    expect(keys("uniswap-v2", TOKENS.weth, true)).toEqual(["wrap", "approve", "swap"]);
    expect(keys("uniswap-v2", TOKENS.usdc, true)).toEqual(["approve", "swap"]);
    expect(keys("uniswap-v2", TOKENS.weth, false)).toEqual(["approve", "swap"]);
  });
  it("the contracts used are the ones the site lists", () => {
    expect(ADDRESSES.aerodrome.router).toBe("0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43");
  });
});
