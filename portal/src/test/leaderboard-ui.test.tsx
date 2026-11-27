import { act, renderHook, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BASE, LOCAL } from "../lib/chains";
import type { Buyer } from "../lib/leaderboard";
import { Leaderboard } from "../components/Leaderboard";
import { ADDR } from "./helpers";

const A = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const B = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const C = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";

const buyers: Buyer[] = [
  { address: B, contribution: 5_000_000_000n },
  { address: C, contribution: 2_500_000_000n },
  { address: A, contribution: 100_000_000n },
];

const base = { raised: 7_600_000_000n, priceUsdcPerOrion: 2000n, chain: LOCAL, loading: false, ready: true };

describe("<Leaderboard />", () => {
  it("lists buyers in order with USDC, ORION allocation and share", () => {
    render(<Leaderboard {...base} buyers={buyers} />);
    const rows = screen.getAllByTestId("lb-row");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("5,000 USDC");
    expect(rows[0]).toHaveTextContent("2,500,000 ORION"); // 5,000 USDC at 0.002
    expect(rows[0]).toHaveTextContent("65.78%"); // 5,000 of 7,600
    expect(rows[1]).toHaveTextContent("2,500 USDC");
    expect(rows[2]).toHaveTextContent("100 USDC");
    expect(within(rows[0]).getByLabelText("Rank 1")).toBeInTheDocument();
  });

  it("marks the top three with medal classes and nobody else", () => {
    const many = Array.from({ length: 5 }, (_, i) => ({ address: getAddr(i), contribution: BigInt(5 - i) * 1_000_000n }));
    render(<Leaderboard {...base} buyers={many} />);
    const rows = screen.getAllByTestId("lb-row");
    expect(rows[0]).toHaveClass("lb-top-1"); expect(rows[1]).toHaveClass("lb-top-2"); expect(rows[2]).toHaveClass("lb-top-3");
    expect(rows[3]).not.toHaveClass("lb-top");
  });

  it("highlights the connected wallet", () => {
    render(<Leaderboard {...base} buyers={buyers} account={C.toLowerCase()} />);
    const rows = screen.getAllByTestId("lb-row");
    expect(rows[1]).toHaveClass("lb-me");
    expect(within(rows[1]).getByText("You")).toBeInTheDocument();
    expect(screen.getAllByText("You")).toHaveLength(1);
  });

  it("shows only the top 10, and the user's own row with a gap when they rank lower", () => {
    const many = Array.from({ length: 25 }, (_, i) => ({ address: getAddr(i), contribution: BigInt(100 - i) * 1_000_000n }));
    render(<Leaderboard {...base} buyers={many} account={getAddr(17)} />);
    const rows = screen.getAllByTestId("lb-row");
    expect(rows).toHaveLength(11); // 10 + the user
    expect(within(rows[10]).getByLabelText("Rank 18")).toBeInTheDocument();
    expect(within(rows[10]).getByText("You")).toBeInTheDocument();
    expect(screen.getByTestId("lb-count")).toHaveTextContent("25 buyers");
  });

  it("does not repeat the user's row when they are already in the top 10", () => {
    render(<Leaderboard {...base} buyers={buyers} account={B} />);
    expect(screen.getAllByTestId("lb-row")).toHaveLength(3);
  });

  it("explains the empty state", () => {
    render(<Leaderboard {...base} buyers={[]} />);
    expect(screen.getByTestId("lb-empty")).toHaveTextContent(/first buyer takes the number one spot/i);
    expect(screen.getByTestId("lb-count")).toHaveTextContent("0 buyers");
  });

  it("shows a loading hint and a non-alarming error", () => {
    const { rerender } = render(<Leaderboard {...base} buyers={[]} ready={false} loading />);
    expect(screen.getByText(/reading contributions/i)).toBeInTheDocument();
    rerender(<Leaderboard {...base} buyers={[]} error="The leaderboard could not be loaded right now." />);
    expect(screen.getByTestId("lb-error")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByTestId("lb-count")).not.toBeInTheDocument();
  });

  it("links wallets to the block explorer on public networks only", () => {
    const { rerender } = render(<Leaderboard {...base} chain={BASE} buyers={buyers} />);
    expect(screen.getByRole("link", { name: "0x7099…79C8" })).toHaveAttribute("href", `https://basescan.org/address/${B}`);
    rerender(<Leaderboard {...base} chain={LOCAL} buyers={buyers} />);
    expect(screen.queryByRole("link", { name: "0x7099…79C8" })).not.toBeInTheDocument();
  });

  it("states what the ranking means", () => {
    render(<Leaderboard {...base} buyers={buyers} />);
    expect(screen.getByText(/not necessarily a different person/i)).toBeInTheDocument();
    expect(screen.getByText(/withdrawn contributions drop out/i)).toBeInTheDocument();
  });
});

function getAddr(i: number): string {
  return "0x" + (i + 1).toString(16).padStart(40, "0");
}

// ------------------------------------------------------------------ the hook

const scan = vi.hoisted(() => ({ scanContributors: vi.fn(), rankBuyers: vi.fn() }));
const presaleApi = vi.hoisted(() => ({ presaleContract: vi.fn() }));

describe("useLeaderboard", () => {
  beforeEach(() => {
    vi.resetModules();
    scan.scanContributors.mockReset();
    scan.rankBuyers.mockReset();
    presaleApi.presaleContract.mockReset();
  });

  async function loadHook() {
    vi.doMock("../lib/leaderboard", async (orig) => ({ ...(await orig<typeof import("../lib/leaderboard")>()), ...scan }));
    vi.doMock("../lib/presale", () => presaleApi);
    return (await import("../hooks/useLeaderboard")).useLeaderboard;
  }

  const provider = {} as never;

  it("scans, ranks and exposes the buyers", async () => {
    scan.scanContributors.mockResolvedValue({ addresses: [A, B], scannedTo: 500 });
    scan.rankBuyers.mockResolvedValue(buyers);
    presaleApi.presaleContract.mockReturnValue({ contributions: vi.fn() });
    const useLeaderboard = await loadHook();
    const { result } = renderHook(() => useLeaderboard(provider, ADDR.presale, 0, "k1"));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.buyers).toEqual(buyers);
    expect(result.current.error).toBeUndefined();
    expect(scan.scanContributors).toHaveBeenCalledWith(provider, ADDR.presale, 0);
  });

  it("scans only new blocks (with a small overlap) when the key changes and keeps known buyers", async () => {
    scan.scanContributors.mockResolvedValueOnce({ addresses: [A], scannedTo: 500 }).mockResolvedValueOnce({ addresses: [B], scannedTo: 520 });
    scan.rankBuyers.mockImplementation(async (addrs: string[]) => addrs.map((address) => ({ address, contribution: 1n })));
    presaleApi.presaleContract.mockReturnValue({ contributions: vi.fn() });
    const useLeaderboard = await loadHook();
    const { result, rerender } = renderHook(({ k }) => useLeaderboard(provider, ADDR.presale, 0, k), { initialProps: { k: "a" } });
    await waitFor(() => expect(result.current.ready).toBe(true));
    rerender({ k: "b" });
    await waitFor(() => expect(scan.scanContributors).toHaveBeenCalledTimes(2));
    expect(scan.scanContributors.mock.calls[1][2]).toBe(481); // 500 + 1 - 20 overlap
    await waitFor(() => expect(result.current.buyers.map((b) => b.address).sort()).toEqual([A, B].sort()));
  });

  it("reports a friendly error and recovers on the next refresh", async () => {
    scan.scanContributors.mockRejectedValueOnce(new Error("rpc down")).mockResolvedValueOnce({ addresses: [A], scannedTo: 9 });
    scan.rankBuyers.mockResolvedValue(buyers);
    presaleApi.presaleContract.mockReturnValue({ contributions: vi.fn() });
    const useLeaderboard = await loadHook();
    const { result, rerender } = renderHook(({ k }) => useLeaderboard(provider, ADDR.presale, 0, k), { initialProps: { k: "a" } });
    await waitFor(() => expect(result.current.error).toMatch(/could not be loaded/i));
    expect(result.current.ready).toBe(true);
    rerender({ k: "b" });
    await waitFor(() => expect(result.current.error).toBeUndefined());
    expect(result.current.buyers).toEqual(buyers);
  });

  it("does nothing without a provider or a presale address", async () => {
    const useLeaderboard = await loadHook();
    const { result } = renderHook(() => useLeaderboard(undefined, undefined, 0, "k"));
    await act(async () => {});
    expect(scan.scanContributors).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ buyers: [], ready: false, loading: false });
  });
});
