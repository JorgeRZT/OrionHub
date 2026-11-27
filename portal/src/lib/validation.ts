import { formatUsdc } from "./format";

export interface ContributionLimits {
  min: bigint;
  max: bigint;
  hardCap: bigint;
  raised: bigint;
  currentContribution: bigint;
  usdcBalance: bigint;
}

export type ContributionCheck =
  | { ok: true; accepted: bigint; partial: boolean }
  | { ok: false; reason: string };

/**
 * Mirrors the on-chain checks of `OrionPresale.contribute` so the user gets a clear message before signing.
 * The contract remains the source of truth.
 */
export function checkContribution(amount: bigint | undefined, l: ContributionLimits): ContributionCheck {
  if (amount === undefined || amount <= 0n) return { ok: false, reason: "Enter an amount greater than zero." };

  const remaining = l.hardCap > l.raised ? l.hardCap - l.raised : 0n;
  if (remaining === 0n) return { ok: false, reason: "The hard cap has been reached." };

  const accepted = amount > remaining ? remaining : amount;
  const newTotal = l.currentContribution + accepted;

  if (newTotal > l.max) {
    const room = l.max > l.currentContribution ? l.max - l.currentContribution : 0n;
    return {
      ok: false,
      reason: `Per-wallet limit is ${formatUsdc(l.max)} USDC. You can add up to ${formatUsdc(room)} USDC.`,
    };
  }
  if (newTotal < l.min && accepted !== remaining) {
    return { ok: false, reason: `Minimum contribution is ${formatUsdc(l.min)} USDC.` };
  }
  if (accepted > l.usdcBalance) {
    return { ok: false, reason: "Your USDC balance is too low." };
  }
  return { ok: true, accepted, partial: accepted < amount };
}
