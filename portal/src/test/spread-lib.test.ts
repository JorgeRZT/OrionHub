import { describe, expect, it } from "vitest";
import { getAddress } from "ethers";
import { MAX_RECIPIENTS_PER_TX, parseAmount, parseRecipients, planDistribution, planPerWallet } from "../lib/spread";
import { formatAmount } from "../lib/format";
import { routeFromPath } from "../lib/route";

const A = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const B = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const C = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
const addr = (i: number) => getAddress("0x" + (i + 1).toString(16).padStart(40, "0"));

describe("parseRecipients", () => {
  it("accepts newlines, commas, semicolons, spaces and tabs in any mix", () => {
    const r = parseRecipients(`${A}\n${B},${C}; ${A}\t${B}`);
    expect(r.all).toEqual([A, B, C, A, B]);
    expect(r.invalid).toEqual([]);
  });

  it("checksums lowercase input", () => {
    expect(parseRecipients(A.toLowerCase()).all).toEqual([A]);
  });

  it("keeps duplicates in `all`, removes them in `unique` and counts them", () => {
    const r = parseRecipients(`${A} ${B} ${A.toLowerCase()} ${A}`);
    expect(r.all).toHaveLength(4);
    expect(r.unique).toEqual([A, B]);
    expect(r.duplicates).toBe(2);
  });

  it("flags invalid entries with a reason and their position", () => {
    const r = parseRecipients(`${A}\nhello\n0x123\n${B.slice(0, 41)}`);
    expect(r.all).toEqual([A]);
    expect(r.invalid.map((x) => x.position)).toEqual([2, 3, 4]);
    expect(r.invalid.every((x) => /not a valid address/.test(x.reason))).toBe(true);
  });

  it("explains a wrong checksum instead of silently accepting it", () => {
    const i = [...A.slice(2)].findIndex((c) => /[a-f]/i.test(c)) + 2; // first letter of the address
    const flipped = A[i] === A[i].toUpperCase() ? A[i].toLowerCase() : A[i].toUpperCase();
    const wrong = A.slice(0, i) + flipped + A.slice(i + 1);
    const r = parseRecipients(wrong);
    expect(r.invalid).toHaveLength(1);
    expect(r.invalid[0].reason).toMatch(/checksum/);
  });

  it("rejects the zero address", () => {
    const r = parseRecipients("0x0000000000000000000000000000000000000000");
    expect(r.all).toEqual([]);
    expect(r.invalid[0].reason).toMatch(/zero address/);
  });

  it("ignores quotes and blank input, so pasted CSV columns work", () => {
    expect(parseRecipients(`"${A}","${B}"`).all).toEqual([A, B]);
    expect(parseRecipients("  \n\n ,; ").all).toEqual([]);
    expect(parseRecipients("")).toEqual({ all: [], unique: [], invalid: [], duplicates: 0 });
  });

  it("treats the amount column of an address,amount CSV as invalid, so nobody sends to a wrong list by accident", () => {
    const r = parseRecipients(`${A},100\n${B},250`);
    expect(r.all).toEqual([A, B]);
    expect(r.invalid.map((x) => x.value)).toEqual(["100", "250"]);
  });
});

describe("parseAmount", () => {
  it("parses decimals for any token precision", () => {
    expect(parseAmount("1", 6)).toBe(1_000_000n);
    expect(parseAmount("1,250.5", 6)).toBe(1_250_500_000n);
    expect(parseAmount("0.000001", 6)).toBe(1n);
    expect(parseAmount(".5", 18)).toBe(5n * 10n ** 17n);
    expect(parseAmount("5.", 2)).toBe(500n);
    expect(parseAmount("7", 0)).toBe(7n);
  });
  it("rejects invalid or too precise input", () => {
    for (const bad of ["", ".", "abc", "-1", "1e3", "1.2.3", "1 000"]) expect(parseAmount(bad, 18), bad).toBeUndefined();
    expect(parseAmount("0.0000001", 6)).toBeUndefined();
    expect(parseAmount("1.5", 0)).toBeUndefined();
  });
});

describe("planDistribution", () => {
  it("splits equally and keeps the remainder with the sender", () => {
    const p = planDistribution(100n, [A, B, C]);
    expect(p).toMatchObject({ ok: true, perWallet: 33n, spent: 99n, remainder: 1n });
    if (p.ok) {
      expect(p.batches).toHaveLength(1);
      expect(p.batches[0].amount).toBe(99n);
    }
  });

  it("hands each batch an exact multiple so the contract never has a remainder to refund", () => {
    const list = Array.from({ length: 650 }, (_, i) => addr(i));
    const p = planDistribution(10_000_003n, list);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.perWallet).toBe(10_000_003n / 650n);
    expect(p.batches.map((b) => b.recipients.length)).toEqual([300, 300, 50]);
    for (const b of p.batches) expect(b.amount % p.perWallet).toBe(0n);
    expect(p.batches.reduce((a, b) => a + b.amount, 0n)).toBe(p.spent);
    expect(p.spent + p.remainder).toBe(10_000_003n);
  });

  it("uses one batch up to the limit and two just above it", () => {
    expect(MAX_RECIPIENTS_PER_TX).toBe(300);
    const one = planDistribution(1_000_000n, Array.from({ length: 300 }, (_, i) => addr(i)));
    const two = planDistribution(1_000_000n, Array.from({ length: 301 }, (_, i) => addr(i)));
    expect(one.ok && one.batches).toHaveLength(1);
    expect(two.ok && two.batches.map((b) => b.recipients.length)).toEqual([300, 1]);
  });

  it("never splits a wallet across batches or loses anyone", () => {
    const list = Array.from({ length: 701 }, (_, i) => addr(i));
    const p = planDistribution(701n * 5n, list);
    expect(p.ok && p.batches.flatMap((b) => b.recipients)).toEqual(list);
  });

  it("explains why a plan is impossible", () => {
    expect(planDistribution(100n, [])).toEqual({ ok: false, reason: "Add at least one recipient." });
    expect(planDistribution(undefined, [A])).toMatchObject({ ok: false, reason: expect.stringMatching(/greater than zero/) });
    expect(planDistribution(0n, [A])).toMatchObject({ ok: false });
    expect(planDistribution(2n, [A, B, C])).toMatchObject({ ok: false, reason: expect.stringMatching(/too small/) });
  });

  it("one wallet gets everything", () => {
    expect(planDistribution(12_345n, [A])).toMatchObject({ ok: true, perWallet: 12_345n, remainder: 0n });
  });
});

describe("planPerWallet (a fixed amount for every wallet)", () => {
  it("multiplies the amount by the number of wallets, with no remainder", () => {
    const p = planPerWallet(1n, [A, B, C]);
    expect(p).toMatchObject({ ok: true, perWallet: 1n, spent: 3n, remainder: 0n });
    if (p.ok) expect(p.batches[0].amount).toBe(3n);
  });

  it("gives every wallet exactly the same amount across several batches", () => {
    const list = Array.from({ length: 650 }, (_, i) => addr(i));
    const p = planPerWallet(7n, list);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.perWallet).toBe(7n);
    expect(p.spent).toBe(650n * 7n);
    expect(p.remainder).toBe(0n);
    expect(p.batches.map((b) => b.amount)).toEqual([2_100n, 2_100n, 350n]);
  });

  it("works with the 0-decimals token: one token to each wallet of a list", () => {
    const amount = parseAmount("1", 0);
    expect(amount).toBe(1n);
    const p = planPerWallet(amount, Array.from({ length: 300 }, (_, i) => addr(i)));
    expect(p).toMatchObject({ ok: true, perWallet: 1n, spent: 300n, remainder: 0n });
  });

  it("explains impossible inputs", () => {
    expect(planPerWallet(1n, [])).toMatchObject({ ok: false, reason: expect.stringMatching(/at least one/) });
    expect(planPerWallet(undefined, [A])).toMatchObject({ ok: false });
    expect(planPerWallet(0n, [A])).toMatchObject({ ok: false });
  });

  it("agrees with the equal-split plan when the total is an exact multiple", () => {
    const list = [A, B, C];
    expect(planPerWallet(40n, list)).toEqual(planDistribution(120n, list));
  });
});

describe("formatAmount", () => {
  it("formats any precision with grouping and trims zeros", () => {
    expect(formatAmount(1_234_567_890_000_000_000_000n, 18)).toBe("1,234.56789");
    expect(formatAmount(33_333_333n, 6)).toBe("33.333333");
    expect(formatAmount(0n, 6)).toBe("0");
    expect(formatAmount(1n, 18, 18)).toBe("0.000000000000000001");
    expect(formatAmount(1_000_000n, 0)).toBe("1,000,000"); // a token with no decimals
  });
});

describe("routeFromPath", () => {
  it("maps the spread page with or without a trailing slash and everything else to home", () => {
    expect(routeFromPath("/spread")).toBe("spread");
    expect(routeFromPath("/spread/")).toBe("spread");
    expect(routeFromPath("/")).toBe("home");
    expect(routeFromPath("")).toBe("home");
    expect(routeFromPath("/spreadsheet")).toBe("home");
    expect(routeFromPath("/whitepaper.pdf")).toBe("home");
    expect(routeFromPath("/token-creator")).toBe("creator");
    expect(routeFromPath("/token-creator/")).toBe("creator");
    expect(routeFromPath("/token-creators")).toBe("home");
    expect(routeFromPath("/market-maker")).toBe("market");
    expect(routeFromPath("/swap")).toBe("swap");
    expect(routeFromPath("/swap/")).toBe("swap");
    expect(routeFromPath("/swaps")).toBe("home");
  });
});
