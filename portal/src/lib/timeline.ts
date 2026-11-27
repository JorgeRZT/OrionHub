import { PresaleState } from "./state";

export type StepState = "done" | "current" | "todo" | "failed";

export interface TimelineStep {
  id: "open" | "contributions" | "minimum" | "ended" | "final";
  label: string;
  state: StepState;
}

interface Input {
  state: PresaleState;
  raised: bigint;
  softCap: bigint;
}

/** Progress of the presale as five steps, derived from the contract state. */
export function presaleTimeline({ state, raised, softCap }: Input): TimelineStep[] {
  const pending = state === PresaleState.Pending;
  const active = state === PresaleState.Active;
  const ended = !pending && !active;
  const failed = state === PresaleState.Failed;
  const minimumMet = raised >= softCap;

  return [
    { id: "open", label: "Presale opens", state: pending ? "current" : "done" },
    { id: "contributions", label: "Contributions", state: pending ? "todo" : active ? "current" : "done" },
    {
      id: "minimum",
      label: "Minimum met",
      state: minimumMet ? "done" : failed ? "failed" : "todo",
    },
    { id: "ended", label: "Sale ends", state: ended ? "done" : "todo" },
    {
      id: "final",
      label: failed ? "Refunds open" : "Finalised & locked",
      state:
        state === PresaleState.Finalized
          ? "done"
          : state === PresaleState.Finalizable
            ? "current"
            : failed
              ? "failed"
              : "todo",
    },
  ];
}
