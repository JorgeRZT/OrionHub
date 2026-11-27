import { describe, expect, it } from "vitest";
import { presaleTimeline } from "../lib/timeline";
import { orionAllocation, positionStatus, shareOfRaise } from "../lib/position";
import { PresaleState } from "../lib/state";

const SOFT = 100_000_000_000n;
const states = (s: PresaleState, raised = 0n) => presaleTimeline({ state: s, raised, softCap: SOFT }).map((x) => x.state);

describe("presaleTimeline", () => {
  it("has five ordered steps", () => {
    expect(presaleTimeline({ state: PresaleState.Pending, raised: 0n, softCap: SOFT }).map((s) => s.id)).toEqual([
      "open", "contributions", "minimum", "ended", "final",
    ]);
  });
  it("pending: the opening is the current step", () => {
    expect(states(PresaleState.Pending)).toEqual(["current", "todo", "todo", "todo", "todo"]);
  });
  it("active below the minimum", () => {
    expect(states(PresaleState.Active, 10n)).toEqual(["done", "current", "todo", "todo", "todo"]);
  });
  it("active above the minimum marks it done but keeps the sale open", () => {
    expect(states(PresaleState.Active, SOFT)).toEqual(["done", "current", "done", "todo", "todo"]);
  });
  it("finalizable: waiting for someone to finalise", () => {
    expect(states(PresaleState.Finalizable, SOFT)).toEqual(["done", "done", "done", "done", "current"]);
  });
  it("finalized: everything done", () => {
    expect(states(PresaleState.Finalized, SOFT)).toEqual(["done", "done", "done", "done", "done"]);
  });
  it("failed: the minimum and the finalisation steps are marked failed and the label says refunds", () => {
    expect(states(PresaleState.Failed, 5n)).toEqual(["done", "done", "failed", "done", "failed"]);
    expect(presaleTimeline({ state: PresaleState.Failed, raised: 5n, softCap: SOFT })[4].label).toBe("Refunds open");
  });
  it("failed by timeout after reaching the minimum does not mark the minimum as failed", () => {
    expect(states(PresaleState.Failed, SOFT)[2]).toBe("done");
  });
});

describe("orionAllocation / shareOfRaise (mirror the contract)", () => {
  it("converts USDC to ORION at the presale price, rounded down", () => {
    expect(orionAllocation(1_000_000n, 2000n)).toBe(500n * 10n ** 18n);
    expect(orionAllocation(1n, 2000n)).toBe(500_000_000_000_000n);
    expect(orionAllocation(0n, 2000n)).toBe(0n);
  });
  it("computes the share of the raise", () => {
    expect(shareOfRaise(25n, 100n)).toBe(25);
    expect(shareOfRaise(1n, 3n)).toBe(33.33);
    expect(shareOfRaise(0n, 100n)).toBe(0);
    expect(shareOfRaise(5n, 0n)).toBe(0);
  });
});

describe("positionStatus", () => {
  const funded = { contribution: 1n, claimed: false };
  it("explains each phase for a contributor", () => {
    expect(positionStatus(PresaleState.Pending, funded).tone).toBe("muted");
    expect(positionStatus(PresaleState.Active, funded)).toMatchObject({ tone: "info", label: expect.stringMatching(/withdraw/i) });
    expect(positionStatus(PresaleState.Finalizable, funded).label).toMatch(/locked in/i);
    expect(positionStatus(PresaleState.Finalized, funded).label).toBe("Ready to claim");
    expect(positionStatus(PresaleState.Finalized, { ...funded, claimed: true }).label).toMatch(/claimed/i);
    expect(positionStatus(PresaleState.Failed, funded)).toMatchObject({ tone: "bad", label: expect.stringMatching(/refund/i) });
  });
  it("handles users without a contribution", () => {
    expect(positionStatus(PresaleState.Active, undefined).label).toMatch(/no contribution yet/i);
    expect(positionStatus(PresaleState.Failed, { contribution: 0n, claimed: false }).tone).toBe("muted");
  });
});
