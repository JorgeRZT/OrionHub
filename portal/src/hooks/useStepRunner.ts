import { useCallback, useRef, useState } from "react";
import type { Signer, TransactionReceipt } from "ethers";
import type { Step } from "../lib/creator/markets";
import { describeError, isUserRejection } from "../lib/errors";

export type StepStatus = "pending" | "wallet" | "confirming" | "done" | "skipped" | "failed";

export interface StepState {
  key: string;
  label: string;
  status: StepStatus;
  hash?: string;
  error?: string;
}

export interface StepRunner {
  steps: StepState[];
  running: boolean;
  /** True when every step is done or skipped. */
  finished: boolean;
  /**
   * Runs the steps in order. Calling it again with the same steps resumes at the first one that is not done, so a
   * failed or rejected step can be retried without repeating the ones before it. Resolves with the receipt of the
   * last transaction that was sent.
   */
  run(steps: Step[], signer: Signer): Promise<TransactionReceipt | undefined>;
  reset(): void;
}

export function useStepRunner(): StepRunner {
  const [steps, setSteps] = useState<StepState[]>([]);
  const [running, setRunning] = useState(false);
  const ref = useRef<StepState[]>([]);
  const lastReceipt = useRef<TransactionReceipt | undefined>(undefined);

  const patch = useCallback((i: number, p: Partial<StepState>) => {
    ref.current = ref.current.map((s, j) => (j === i ? { ...s, ...p } : s));
    setSteps(ref.current);
  }, []);

  const run = useCallback<StepRunner["run"]>(async (plan, signer) => {
    if (ref.current.length !== plan.length || ref.current.some((s, i) => s.key !== plan[i].key)) {
      ref.current = plan.map((s) => ({ key: s.key, label: s.label, status: "pending" as StepStatus }));
      lastReceipt.current = undefined;
      setSteps(ref.current);
    }
    setRunning(true);
    try {
      for (let i = 0; i < plan.length; i++) {
        const current = ref.current[i];
        if (current.status === "done" || current.status === "skipped") continue;
        patch(i, { status: "wallet", error: undefined, hash: undefined });
        try {
          const tx = await plan[i].run(signer);
          if (!tx) {
            patch(i, { status: "skipped" });
            continue;
          }
          patch(i, { status: "confirming", hash: tx.hash });
          const receipt = await tx.wait();
          if (receipt && receipt.status === 0) throw new Error("The transaction failed on-chain.");
          lastReceipt.current = receipt ?? undefined;
          patch(i, { status: "done" });
        } catch (e) {
          patch(i, { status: "failed", error: isUserRejection(e) ? "Cancelled in your wallet." : describeError(e) });
          return undefined;
        }
      }
      return lastReceipt.current;
    } finally {
      setRunning(false);
    }
  }, [patch]);

  const reset = useCallback(() => {
    ref.current = [];
    lastReceipt.current = undefined;
    setSteps([]);
  }, []);

  const finished = steps.length > 0 && steps.every((s) => s.status === "done" || s.status === "skipped");
  return { steps, running, finished, run, reset };
}
