import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LOCAL } from "../lib/chains";
import type { AppConfig } from "../lib/config";
import { PresaleState } from "../lib/state";
import { ADDR, makeFakeMetaMask, makeSnapshot } from "./helpers";

const api = vi.hoisted(() => ({
  snapshot: undefined as unknown, loadSnapshot: vi.fn(), approveUsdc: vi.fn(), contribute: vi.fn(),
  withdrawContribution: vi.fn(), refund: vi.fn(), claim: vi.fn(), finalizePresale: vi.fn(),
}));
vi.mock("../lib/presale", () => api);
import App from "../App";

vi.mock("../hooks/useLeaderboard", () => ({
  useLeaderboard: () => ({ buyers: [], loading: false, ready: true }),
}));

const config: AppConfig = { chain: LOCAL, rpcUrl: "http://127.0.0.1:8545", fromBlock: 0, presale: ADDR.presale };

function snap(over: Record<string, unknown> = {}, user: Record<string, unknown> = {}) {
  return makeSnapshot({
    user: { address: ADDR.user, contribution: 0n, claimed: false, claimable: 0n, usdcBalance: 10_000_000_000n, allowance: 0n, ...user },
    ...over,
  } as never);
}

async function open(snapshot: unknown) {
  api.snapshot = snapshot;
  render(<App config={config} ethereum={makeFakeMetaMask({ authorised: true })} pollMs={0} />);
  await screen.findByTestId("my-contribution");
}

beforeEach(() => {
  vi.clearAllMocks();
  api.loadSnapshot.mockImplementation(async () => api.snapshot);
});

describe("position card", () => {
  it("shows contribution, ORION allocation, share and the wallet limit left", async () => {
    await open(snap({ raised: 100_000_000_000n }, { contribution: 1_000_000_000n })); // 1,000 of 100,000 USDC
    expect(screen.getByTestId("my-contribution")).toHaveTextContent("1,000 USDC");
    expect(screen.getByTestId("my-allocation")).toHaveTextContent("500,000 ORION");
    expect(screen.getByTestId("my-share")).toHaveTextContent("1%");
    expect(screen.getByText("4,000 USDC")).toBeInTheDocument(); // wallet limit left: 5,000 - 1,000
    expect(screen.getByTestId("position-status")).toHaveTextContent(/still withdraw/i);
  });

  it("shows zero allocation for a new wallet and invites to contribute", async () => {
    await open(snap());
    expect(screen.getByTestId("my-allocation")).toHaveTextContent("0 ORION");
    expect(screen.getByTestId("position-status")).toHaveTextContent(/no contribution yet/i);
    expect(screen.getByLabelText(/amount to contribute/i)).toBeInTheDocument();
  });

  it("keeps showing the allocation after claiming and says it was claimed", async () => {
    await open(snap({ state: PresaleState.Finalized }, { contribution: 100_000_000n, claimed: true, claimable: 0n }));
    expect(screen.getByTestId("my-allocation")).toHaveTextContent("50,000 ORION");
    expect(screen.getByTestId("position-status")).toHaveTextContent(/claimed/i);
    expect(screen.queryByRole("button", { name: /claim/i })).not.toBeInTheDocument();
  });

  it("tells a contributor of a failed presale to refund", async () => {
    await open(snap({ state: PresaleState.Failed }, { contribution: 100_000_000n }));
    expect(screen.getByTestId("position-status")).toHaveTextContent(/refund your usdc/i);
  });

  it("previews the new total allocation when adding to an existing contribution", async () => {
    await open(snap({}, { contribution: 1_000_000_000n, allowance: 5_000_000_000n }));
    await userEvent.type(screen.getByLabelText(/amount to contribute/i), "500");
    const preview = await screen.findByTestId("preview");
    expect(preview).toHaveTextContent("You will receive 250,000 ORION");
    expect(preview).toHaveTextContent("total allocation would be 750,000 ORION");
  });
});

describe("quick amount buttons", () => {
  it("fill the input with the minimum, preset amounts and the maximum possible", async () => {
    await open(snap({}, { contribution: 1_000_000_000n })); // 4,000 left in the wallet limit
    const input = screen.getByLabelText(/amount to contribute/i) as HTMLInputElement;
    await userEvent.click(screen.getByRole("button", { name: "Min" }));
    expect(input.value).toBe("50");
    await userEvent.click(screen.getByRole("button", { name: "500" }));
    expect(input.value).toBe("500");
    await userEvent.click(screen.getByRole("button", { name: "Max" }));
    expect(input.value).toBe("4000");
  });

  it("Max never exceeds the USDC balance", async () => {
    await open(snap({}, { usdcBalance: 120_000_000n }));
    await userEvent.click(screen.getByRole("button", { name: "Max" }));
    expect((screen.getByLabelText(/amount to contribute/i) as HTMLInputElement).value).toBe("120");
  });

  it("presets are capped to the space left under the hard cap", async () => {
    await open(snap({ raised: 299_900_000_000n }));
    await userEvent.click(screen.getByRole("button", { name: "1,000" }));
    expect((screen.getByLabelText(/amount to contribute/i) as HTMLInputElement).value).toBe("100");
  });
});

describe("presale progress", () => {
  it("shows the five-step timeline with the current step", async () => {
    await open(snap({ raised: 150_000_000_000n }));
    const tl = screen.getByRole("list", { name: /presale progress/i });
    const items = within(tl).getAllByRole("listitem");
    expect(items).toHaveLength(5);
    expect(items[1]).toHaveAttribute("aria-current", "step"); // contributions are live
    expect(items[2]).toHaveClass("tl-done"); // minimum met
    expect(items[3]).toHaveClass("tl-todo");
  });

  it("marks the end of a failed sale", async () => {
    await open(snap({ state: PresaleState.Failed, raised: 5_000_000_000n }));
    const items = within(screen.getByRole("list", { name: /presale progress/i })).getAllByRole("listitem");
    expect(items[2]).toHaveClass("tl-failed");
    expect(items[4]).toHaveTextContent("Refunds open");
  });

  it("shows ORION sold and the amount left to the maximum", async () => {
    await open(snap({ raised: 75_000_000_000n })); // 75,000 USDC at 0.002 = 37.5M ORION
    expect(screen.getByTestId("orion-sold")).toHaveTextContent("37,500,000");
    expect(screen.getByText("225,000 USDC")).toBeInTheDocument();
  });

  it("shows no 'left' amount below zero when the cap is reached", async () => {
    await open(snap({ raised: 300_000_000_000n, state: PresaleState.Finalizable }));
    const stat = screen.getByText("Left to maximum").closest(".stat") as HTMLElement;
    expect(stat).toHaveTextContent("0 USDC");
  });
});

describe("without a wallet", () => {
  it("still shows the progress, timeline and stats to visitors", async () => {
    api.snapshot = makeSnapshot({ raised: 75_000_000_000n });
    render(<App config={config} pollMs={0} />);
    expect(await screen.findByRole("list", { name: /presale progress/i })).toBeInTheDocument();
    expect(screen.getByTestId("orion-sold")).toHaveTextContent("37,500,000");
    expect(screen.getByText(/connect your wallet to take part/i)).toHaveTextContent(/0\.002 USDC each/);
  });
});
