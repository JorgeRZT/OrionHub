import { useCallback, useRef, useState } from "react";
import type { Batch } from "../lib/spread";
import { describeError, isUserRejection } from "../lib/errors";

export type BatchStatus = "pending" | "sending" | "confirming" | "done" | "failed";

export interface BatchState {
  status: BatchStatus;
  hash?: string;
  error?: string;
}

type Sent = { hash: string; wait(): Promise<unknown> };

export interface DistributionRun {
  batches: BatchState[];
  running: boolean;
  /** True when every batch is confirmed. */
  done: boolean;
  /** Index of the first batch that has not been confirmed, or undefined when done. */
  nextIndex: number | undefined;
  start(batches: Batch[], send: (batch: Batch) => Promise<Sent>, onBatchDone?: () => void | Promise<void>): Promise<void>;
  reset(): void;
}

/**
 * Sends batches one after the other. A failure stops the run; calling `start` again with the same batches
 * resumes from the first unconfirmed one, so confirmed batches are never sent twice.
 */
export function useDistribution(): DistributionRun {
  const [batches, setBatches] = useState<BatchState[]>([]);
  const [running, setRunning] = useState(false);
  const state = useRef<BatchState[]>([]);

  const update = useCallback((i: number, patch: BatchState) => {
    state.current = state.current.map((b, j) => (j === i ? { ...b, ...patch } : b));
    setBatches(state.current);
  }, []);

  const start = useCallback<DistributionRun["start"]>(
    async (plan, send, onBatchDone) => {
      if (state.current.length !== plan.length) {
        state.current = plan.map(() => ({ status: "pending" as BatchStatus }));
        setBatches(state.current);
      }
      setRunning(true);
      try {
        for (let i = 0; i < plan.length; i++) {
          if (state.current[i].status === "done") continue;
          update(i, { status: "sending", error: undefined, hash: undefined });
          try {
            const tx = await send(plan[i]);
            update(i, { status: "confirming", hash: tx.hash });
            await tx.wait();
            update(i, { status: "done" });
            await onBatchDone?.();
          } catch (e) {
            update(i, { status: "failed", error: isUserRejection(e) ? "Cancelled in your wallet." : describeError(e) });
            return;
          }
        }
      } finally {
        setRunning(false);
      }
    },
    [update],
  );

  const reset = useCallback(() => {
    state.current = [];
    setBatches([]);
    setRunning(false);
  }, []);

  const firstOpen = batches.findIndex((b) => b.status !== "done");
  return {
    batches,
    running,
    done: batches.length > 0 && firstOpen === -1,
    nextIndex: batches.length === 0 || firstOpen === -1 ? undefined : firstOpen,
    start,
    reset,
  };
}
