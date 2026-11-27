import { describe, expect, it } from "vitest";
import { checkContribution, type ContributionLimits } from "../lib/validation";

const base: ContributionLimits = {
  min: 50_000_000n,
  max: 5_000_000_000n,
  hardCap: 300_000_000_000n,
  raised: 0n,
  currentContribution: 0n,
  usdcBalance: 10_000_000_000n,
};

describe("checkContribution (mirrors OrionPresale.contribute)", () => {
  it("accepts a valid amount", () => {
    expect(checkContribution(100_000_000n, base)).toEqual({ ok: true, accepted: 100_000_000n, partial: false });
  });
  it("accepts exact boundaries", () => {
    expect(checkContribution(50_000_000n, base).ok).toBe(true);
    expect(checkContribution(5_000_000_000n, base).ok).toBe(true);
  });
  it("rejects empty, zero and undefined", () => {
    expect(checkContribution(undefined, base).ok).toBe(false);
    expect(checkContribution(0n, base).ok).toBe(false);
  });
  it("rejects below minimum, one unit under", () => {
    const r = checkContribution(49_999_999n, base);
    expect(r).toMatchObject({ ok: false });
    expect((r as { reason: string }).reason).toContain("Minimum");
  });
  it("rejects above the wallet cap and explains the room left", () => {
    const r = checkContribution(5_000_000_001n, base);
    expect(r.ok).toBe(false);
    const r2 = checkContribution(1_000_000n, { ...base, currentContribution: 4_999_500_000n });
    expect(r2.ok).toBe(false);
    expect((r2 as { reason: string }).reason).toContain("0.5 USDC");
  });
  it("allows a small top-up when the total is already above the minimum", () => {
    expect(checkContribution(1n, { ...base, currentContribution: 60_000_000n }).ok).toBe(true);
  });
  it("caps to the remaining hard cap and flags it as partial", () => {
    const l = { ...base, raised: 299_980_000_000n };
    expect(checkContribution(100_000_000n, l)).toEqual({ ok: true, accepted: 20_000_000n, partial: true });
  });
  it("accepts a final fill below the minimum", () => {
    const l = { ...base, raised: 299_999_999_000n };
    expect(checkContribution(5_000_000n, l)).toEqual({ ok: true, accepted: 1_000n, partial: true });
  });
  it("rejects when the hard cap is already reached", () => {
    expect(checkContribution(100_000_000n, { ...base, raised: base.hardCap }).ok).toBe(false);
  });
  it("rejects when the balance is too low", () => {
    const r = checkContribution(100_000_000n, { ...base, usdcBalance: 99_999_999n });
    expect(r.ok).toBe(false);
    expect((r as { reason: string }).reason).toContain("balance");
  });
});
