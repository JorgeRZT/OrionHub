import { describe, expect, it } from "vitest";
import {
  MAX_TICK, MIN_TICK, Q96, amountsForLiquidity, encodeSqrtRatioX96, fullRangeTicks, getSqrtRatioAtTick, liquidityForAmounts, sortsBefore, sqrt,
} from "../lib/creator/math";

describe("integer sqrt", () => {
  it("is exact on squares and floors otherwise", () => {
    expect(sqrt(0n)).toBe(0n);
    expect(sqrt(1n)).toBe(1n);
    expect(sqrt(144n)).toBe(12n);
    expect(sqrt(145n)).toBe(12n);
    expect(sqrt(10n ** 40n)).toBe(10n ** 20n);
    expect(() => sqrt(-1n)).toThrow();
  });
});

describe("TickMath.getSqrtRatioAtTick (values from the Uniswap v3 library)", () => {
  it("matches the known extremes and the centre", () => {
    expect(getSqrtRatioAtTick(0)).toBe(Q96);
    expect(getSqrtRatioAtTick(MIN_TICK)).toBe(4295128739n);
    expect(getSqrtRatioAtTick(MAX_TICK)).toBe(1461446703485210103287273052203988822378723970342n);
  });
  it("is strictly increasing and symmetric around tick 0 to within rounding", () => {
    let prev = 0n;
    for (const t of [-887272, -500000, -60, -1, 0, 1, 60, 500000, 887272]) {
      const v = getSqrtRatioAtTick(t);
      expect(v > prev).toBe(true);
      prev = v;
    }
    const a = getSqrtRatioAtTick(1234) * getSqrtRatioAtTick(-1234);
    expect(a / Q96 - Q96 < 2n * 10n ** 6n && Q96 - a / Q96 < 2n * 10n ** 6n).toBe(true);
  });
  it("rejects ticks outside the range", () => {
    expect(() => getSqrtRatioAtTick(MAX_TICK + 1)).toThrow();
    expect(() => getSqrtRatioAtTick(1.5)).toThrow();
  });
});

describe("price encoding and liquidity", () => {
  it("encodes equal amounts as price 1", () => {
    expect(encodeSqrtRatioX96(1n, 1n)).toBe(Q96);
    expect(encodeSqrtRatioX96(4n, 1n)).toBe(2n * Q96);
  });
  it("full-range ticks are multiples of the spacing and inside the range", () => {
    const t = fullRangeTicks(60);
    expect(t).toEqual({ lower: -887220, upper: 887220 });
    expect(fullRangeTicks(10).upper % 10).toBe(0);
  });
  it("liquidity from amounts and back never asks for more than was offered (up to rounding)", () => {
    const t = fullRangeTicks(60);
    const a = getSqrtRatioAtTick(t.lower);
    const b = getSqrtRatioAtTick(t.upper);
    for (const [a0, a1] of [[10_000_000n * 10n ** 18n, 50_000_000n], [123456789n * 10n ** 18n, 987654321n * 10n ** 12n], [10n ** 24n, 10n ** 18n]] as const) {
      const p = encodeSqrtRatioX96(a1, a0);
      const l = liquidityForAmounts(p, a, b, a0, a1);
      expect(l > 0n).toBe(true);
      const used = amountsForLiquidity(p, a, b, l);
      // the amounts the pool charges are at most the offered ones plus 1 wei of rounding
      expect(used.amount0 <= a0 + 1n).toBe(true);
      expect(used.amount1 <= a1 + 1n).toBe(true);
      // and use almost all of the limiting side (the other side is within 0.0001%)
      expect(used.amount0 * 1_000_000n >= a0 * 999_999n || used.amount1 * 1_000_000n >= a1 * 999_999n).toBe(true);
    }
  });
  it("sorts addresses numerically, like Uniswap", () => {
    expect(sortsBefore("0x0000000000000000000000000000000000000001", "0x0000000000000000000000000000000000000002")).toBe(true);
    expect(sortsBefore("0x4200000000000000000000000000000000000006", "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913")).toBe(true);
  });
});
