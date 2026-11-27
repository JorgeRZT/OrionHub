import { describe, expect, it } from "vitest";
import { PresaleState, STATE_DESCRIPTION, STATE_LABEL, availableActions, toPresaleState } from "../lib/state";

const none = { contribution: 0n, claimed: false };
const funded = { contribution: 100n, claimed: false };

describe("toPresaleState", () => {
  it("maps contract values 0..4", () => {
    expect(toPresaleState(0n)).toBe(PresaleState.Pending);
    expect(toPresaleState(1)).toBe(PresaleState.Active);
    expect(toPresaleState(2n)).toBe(PresaleState.Finalizable);
    expect(toPresaleState(3n)).toBe(PresaleState.Finalized);
    expect(toPresaleState(4n)).toBe(PresaleState.Failed);
  });
  it("rejects unknown values", () => {
    expect(() => toPresaleState(5n)).toThrow();
    expect(() => toPresaleState(-1)).toThrow();
  });
  it("matches the Solidity enum order", () => {
    expect(PresaleState).toMatchObject({ Pending: 0, Active: 1, Finalizable: 2, Finalized: 3, Failed: 4 });
  });
});

describe("labels", () => {
  it("has a label and description for every state", () => {
    for (const s of [0, 1, 2, 3, 4] as const) {
      expect(STATE_LABEL[s]).toBeTruthy();
      expect(STATE_DESCRIPTION[s]).toBeTruthy();
    }
  });
});

describe("availableActions", () => {
  it("pending: nothing", () => {
    expect(availableActions(PresaleState.Pending, funded)).toEqual({
      contribute: false, withdraw: false, refund: false, claim: false, finalize: false,
    });
  });
  it("active: contribute always, withdraw only with a contribution", () => {
    expect(availableActions(PresaleState.Active, none)).toMatchObject({ contribute: true, withdraw: false });
    expect(availableActions(PresaleState.Active, funded)).toMatchObject({ contribute: true, withdraw: true });
  });
  it("finalizable: only finalise, no withdraw and no refund", () => {
    expect(availableActions(PresaleState.Finalizable, funded)).toEqual({
      contribute: false, withdraw: false, refund: false, claim: false, finalize: true,
    });
  });
  it("finalized: claim only if contributed and not yet claimed", () => {
    expect(availableActions(PresaleState.Finalized, funded).claim).toBe(true);
    expect(availableActions(PresaleState.Finalized, { ...funded, claimed: true }).claim).toBe(false);
    expect(availableActions(PresaleState.Finalized, none).claim).toBe(false);
    expect(availableActions(PresaleState.Finalized, funded).refund).toBe(false);
  });
  it("failed: refund only with a contribution", () => {
    expect(availableActions(PresaleState.Failed, funded)).toMatchObject({ refund: true, claim: false, finalize: false });
    expect(availableActions(PresaleState.Failed, none).refund).toBe(false);
  });
  it("works without a connected user", () => {
    expect(availableActions(PresaleState.Active, undefined)).toMatchObject({ contribute: true, withdraw: false });
    expect(availableActions(PresaleState.Finalizable, undefined).finalize).toBe(true);
  });
});
