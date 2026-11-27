import { describe, expect, it } from "vitest";
import {
  formatDate, formatDuration, formatOrion, formatPrice, formatUsdc, parseUsdcInput, percent, shortAddress,
} from "../lib/format";

describe("formatUsdc", () => {
  it("formats with grouping and trims zeros", () => {
    expect(formatUsdc(0n)).toBe("0");
    expect(formatUsdc(1_000_000n)).toBe("1");
    expect(formatUsdc(1_500_000n)).toBe("1.5");
    expect(formatUsdc(300_000_000_000n)).toBe("300,000");
    expect(formatUsdc(123_456_789n)).toBe("123.45");
  });
  it("never rounds up", () => {
    expect(formatUsdc(1_999_999n)).toBe("1.99");
  });
  it("handles negatives", () => {
    expect(formatUsdc(-2_500_000n)).toBe("-2.5");
  });
});

describe("formatOrion", () => {
  it("formats 18-decimal amounts", () => {
    expect(formatOrion(1_000_000_000n * 10n ** 18n)).toBe("1,000,000,000");
    expect(formatOrion(5n * 10n ** 17n)).toBe("0.5");
    expect(formatOrion(0n)).toBe("0");
  });
});

describe("parseUsdcInput", () => {
  it("parses plain, decimal and grouped input", () => {
    expect(parseUsdcInput("100")).toBe(100_000_000n);
    expect(parseUsdcInput("1,250.50")).toBe(1_250_500_000n);
    expect(parseUsdcInput(" 0.000001 ")).toBe(1n);
    expect(parseUsdcInput(".5")).toBe(500_000n);
    expect(parseUsdcInput("5.")).toBe(5_000_000n);
  });
  it("rejects invalid input", () => {
    for (const bad of ["", " ", ".", "abc", "1e6", "-5", "1.2.3", "0.0000001", "1 000"]) {
      expect(parseUsdcInput(bad), bad).toBeUndefined();
    }
  });
});

describe("misc formatting", () => {
  it("shortens addresses", () => {
    expect(shortAddress("0x1234567890abcdef1234567890abcdef12345678")).toBe("0x1234…5678");
    expect(shortAddress("0x1234")).toBe("0x1234");
  });
  it("formats the presale price from base units", () => {
    expect(formatPrice(2000n)).toBe("0.002 USDC");
    expect(formatPrice(1_000_000n)).toBe("1 USDC");
  });
  it("formats durations", () => {
    expect(formatDuration(-5)).toBe("0s");
    expect(formatDuration(45)).toBe("45s");
    expect(formatDuration(125)).toBe("2m 5s");
    expect(formatDuration(3_725)).toBe("1h 2m 5s");
    expect(formatDuration(90_061)).toBe("1d 1h 1m");
  });
  it("formats dates in UTC", () => {
    expect(formatDate(0)).toBe("1970-01-01 00:00 UTC");
  });
  it("computes clamped percentages", () => {
    expect(percent(50n, 100n)).toBe(50);
    expect(percent(1n, 3n)).toBe(33.33);
    expect(percent(200n, 100n)).toBe(100);
    expect(percent(5n, 0n)).toBe(0);
    expect(percent(0n, 100n)).toBe(0);
  });
});
