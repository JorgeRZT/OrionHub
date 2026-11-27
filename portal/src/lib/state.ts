/** Mirrors `OrionPresale.State`. */
export enum PresaleState {
  Pending = 0,
  Active = 1,
  Finalizable = 2,
  Finalized = 3,
  Failed = 4,
}

export const STATE_LABEL: Record<PresaleState, string> = {
  [PresaleState.Pending]: "Not started",
  [PresaleState.Active]: "Live",
  [PresaleState.Finalizable]: "Ready to finalise",
  [PresaleState.Finalized]: "Completed",
  [PresaleState.Failed]: "Failed — refunds open",
};

export const STATE_DESCRIPTION: Record<PresaleState, string> = {
  [PresaleState.Pending]: "The presale has not started yet.",
  [PresaleState.Active]:
    "Contributions are open. You can withdraw your full contribution until the sale ends.",
  [PresaleState.Finalizable]:
    "The sale reached its minimum target. Anyone can finalise it to create the locked Genesis liquidity. Withdrawals are closed.",
  [PresaleState.Finalized]:
    "The presale is complete and the Genesis liquidity is permanently locked. Contributors can claim their ORION.",
  [PresaleState.Failed]:
    "The presale did not complete. Every contributor can refund their full contribution, with no fee and no deadline.",
};

export function toPresaleState(value: bigint | number): PresaleState {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 4) throw new Error(`Unknown presale state: ${value}`);
  return n as PresaleState;
}

export interface AvailableActions {
  contribute: boolean;
  withdraw: boolean;
  refund: boolean;
  claim: boolean;
  finalize: boolean;
}

/** Which buttons make sense for a user in a given state. Contract is still the source of truth. */
export function availableActions(
  state: PresaleState,
  user: { contribution: bigint; claimed: boolean } | undefined,
): AvailableActions {
  const has = (user?.contribution ?? 0n) > 0n;
  return {
    contribute: state === PresaleState.Active,
    withdraw: state === PresaleState.Active && has,
    refund: state === PresaleState.Failed && has,
    claim: state === PresaleState.Finalized && has && !user?.claimed,
    finalize: state === PresaleState.Finalizable,
  };
}
