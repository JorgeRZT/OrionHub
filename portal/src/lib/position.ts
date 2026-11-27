import { PresaleState } from "./state";

export type Tone = "ok" | "info" | "warn" | "bad" | "muted";

export interface PositionStatus {
  label: string;
  tone: Tone;
}

/** One-line explanation of what the user's contribution is doing right now. */
export function positionStatus(
  state: PresaleState,
  user: { contribution: bigint; claimed: boolean } | undefined,
): PositionStatus {
  if (!user || user.contribution === 0n) {
    return state === PresaleState.Active
      ? { label: "No contribution yet", tone: "muted" }
      : { label: "You have no contribution in this presale", tone: "muted" };
  }
  switch (state) {
    case PresaleState.Pending:
      return { label: "Waiting for the presale to open", tone: "muted" };
    case PresaleState.Active:
      return { label: "Provisional: you can still withdraw everything", tone: "info" };
    case PresaleState.Finalizable:
      return { label: "Locked in: claim your ORION after finalisation", tone: "warn" };
    case PresaleState.Finalized:
      return user.claimed ? { label: "Claimed ✓", tone: "ok" } : { label: "Ready to claim", tone: "ok" };
    case PresaleState.Failed:
      return { label: "Presale failed: refund your USDC", tone: "bad" };
  }
}

/** ORION owed for a contribution, mirroring `OrionPresale.tokensFor` (rounded down). */
export function orionAllocation(contribution: bigint, priceUsdcPerOrion: bigint): bigint {
  return (contribution * 10n ** 18n) / priceUsdcPerOrion;
}

/** Share of the amount raised that belongs to the user, as a percentage with two decimals. */
export function shareOfRaise(contribution: bigint, raised: bigint): number {
  if (raised <= 0n || contribution <= 0n) return 0;
  return Number((contribution * 10_000n) / raised) / 100;
}
