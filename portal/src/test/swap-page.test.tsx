import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BASE } from "../lib/chains";
import type { AppConfig } from "../lib/config";
import { ADDR, makeFakeMetaMask } from "./helpers";

const mocks = vi.hoisted(() => ({
  findPools: vi.fn(), bestQuote: vi.fn(), priceImpactBps: vi.fn(), swapPreflight: vi.fn(), swapSteps: vi.fn(), loadBalances: vi.fn(), loadTokenInfo: vi.fn(),
}));
vi.mock("../lib/swap/swap", async (orig) => ({ ...(await orig<typeof import("../lib/swap/swap")>()), ...{
  findPools: mocks.findPools, bestQuote: mocks.bestQuote, priceImpactBps: mocks.priceImpactBps, swapPreflight: mocks.swapPreflight,
  swapSteps: mocks.swapSteps, loadBalances: mocks.loadBalances,
} }));
vi.mock("../lib/creator/info", async (orig) => ({ ...(await orig<typeof import("../lib/creator/info")>()), loadTokenInfo: mocks.loadTokenInfo }));

import App from "../App";

const config: AppConfig = { chain: BASE, rpcUrl: BASE.rpcUrl };
const TOKEN = "0x2279B7A0a67DB372996a5FaB50D91eAA73d2eBe6";
const POOL = { kind: "aerodrome-volatile", label: "Aerodrome volatile", address: ADDR.pool };
const info = { address: TOKEN, name: "My Token", symbol: "MYT", decimals: 12, totalSupply: 469_000_000_000n * 10n ** 12n, balance: 0n };
const quote = (amountIn: bigint, amountOut: bigint) => ({ pool: POOL, amountIn, amountOut });
const tx = (hash = "0xabc") => ({ hash, wait: vi.fn().mockResolvedValue({ status: 1, hash }) });

async function openSwap(search = `?token=${TOKEN}&dex=aerodrome`, wallet = makeFakeMetaMask({ authorised: true, chainId: "0x2105" })) {
  window.history.pushState({}, "", `/swap${search}`);
  render(<App config={config} ethereum={wallet} pollMs={0} />);
  await screen.findByRole("heading", { level: 1 });
  return wallet;
}

beforeEach(() => {
  vi.resetAllMocks();
  window.history.pushState({}, "", "/");
  mocks.loadTokenInfo.mockResolvedValue(info);
  mocks.findPools.mockResolvedValue([POOL]);
  mocks.loadBalances.mockResolvedValue({ token: 5_000n * 10n ** 12n, asset: 100_000_000n });
  mocks.priceImpactBps.mockResolvedValue(30);
  mocks.swapPreflight.mockResolvedValue({ ok: true, issues: [], warnings: [] });
});

describe("/swap parameters", () => {
  it("reads the token and the exchange from the address", async () => {
    await openSwap(`?token=${TOKEN}&dex=uniswap`);
    expect(await screen.findByRole("heading", { level: 1, name: /swap myt/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Uniswap (v2, v3, v4)" })).toHaveAttribute("aria-pressed", "true");
    expect(mocks.findPools).toHaveBeenCalledWith(expect.anything(), "uniswap", TOKEN, "USDC");
    expect(document.title).toMatch(/swap/i);
  });

  it("aerodrome is selected by dex=aerodrome", async () => {
    await openSwap(`?token=${TOKEN}&dex=aerodrome`);
    await screen.findByRole("heading", { level: 1, name: /swap myt/i });
    expect(screen.getByRole("button", { name: "Aerodrome" })).toHaveAttribute("aria-pressed", "true");
    expect(mocks.findPools).toHaveBeenCalledWith(expect.anything(), "aerodrome", TOKEN, "USDC");
  });

  it("explains how to use the page when there is no token or it is not an address", async () => {
    await openSwap("");
    expect(screen.getByTestId("swap-param-error")).toHaveTextContent(/no token was given/i);
    expect(screen.getByRole("heading", { level: 1, name: /swap a token/i })).toBeInTheDocument();
    expect(mocks.findPools).not.toHaveBeenCalled();
  });

  it("rejects a bad token address without querying anything", async () => {
    document.body.innerHTML = "";
    await openSwap("?token=0x123&dex=aerodrome");
    expect(screen.getByTestId("swap-param-error")).toHaveTextContent(/not a valid address/i);
    expect(mocks.findPools).not.toHaveBeenCalled();
  });

  it("warns about an unknown exchange and falls back to Aerodrome instead of guessing", async () => {
    await openSwap(`?token=${TOKEN}&dex=sushi`);
    expect(await screen.findByTestId("swap-param-error")).toHaveTextContent(/not "uniswap" or "aerodrome"/);
    expect(screen.getByRole("button", { name: "Aerodrome" })).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps the address in step with the exchange the user picks, so the link can be shared", async () => {
    await openSwap(`?token=${TOKEN}&dex=aerodrome`);
    await screen.findByRole("heading", { level: 1, name: /swap myt/i });
    await userEvent.click(screen.getByRole("button", { name: "Uniswap (v2, v3, v4)" }));
    expect(window.location.search).toBe(`?token=${TOKEN}&dex=uniswap`);
  });
});

describe("swapping", () => {
  async function typeAmount(text: string) {
    await screen.findByRole("heading", { level: 1, name: /swap myt/i });
    await userEvent.type(screen.getByLabelText(/amount of usdc to pay/i), text);
  }

  it("shows a quote with the minimum received, the route and the price impact", async () => {
    mocks.bestQuote.mockResolvedValue(quote(10_000_000n, 2_000_000n * 10n ** 12n));
    await openSwap();
    await typeAmount("10");
    const box = await screen.findByTestId("swap-quote");
    expect(box).toHaveTextContent("2,000,000 MYT");
    expect(box).toHaveTextContent(/1,980,000 MYT \(with 1% slippage\)/);
    expect(box).toHaveTextContent("Aerodrome volatile");
    expect(box).toHaveTextContent("0.000005 USDC per MYT");
    expect(await within(box).findByText("0.30%")).toBeInTheDocument();
  });

  it("warns when the trade would move the price a lot, and strongly when it is extreme", async () => {
    mocks.bestQuote.mockResolvedValue(quote(10_000_000n, 1n * 10n ** 12n));
    mocks.priceImpactBps.mockResolvedValue(900);
    await openSwap();
    await typeAmount("10");
    expect(await screen.findByTestId("swap-impact")).toHaveTextContent(/moves the price by about 9\.0%/);
    mocks.priceImpactBps.mockResolvedValue(4500);
    await userEvent.clear(screen.getByLabelText(/amount of usdc to pay/i));
    await userEvent.type(screen.getByLabelText(/amount of usdc to pay/i), "11");
    expect(await screen.findByText(/about 45%\. The pool is very small/)).toBeInTheDocument();
  });

  it("says when there is no pool on that exchange", async () => {
    mocks.findPools.mockResolvedValue([]);
    await openSwap();
    expect(await screen.findByTestId("swap-no-pool")).toHaveTextContent(/no pool with liquidity for MYT\/USDC/i);
  });

  it("says when the pool cannot fill the amount", async () => {
    mocks.bestQuote.mockResolvedValue(undefined);
    await openSwap();
    await typeAmount("10");
    expect(await screen.findByTestId("swap-no-quote")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /swap usdc for myt/i })).toBeDisabled();
  });

  it("buys: runs every step, passes the slippage to the router and reports the result", async () => {
    mocks.bestQuote.mockResolvedValue(quote(10_000_000n, 2_000_000n * 10n ** 12n));
    mocks.swapSteps.mockReturnValue([
      { key: "approve", label: "Approve the token", run: vi.fn().mockResolvedValue(tx("0x1")) },
      { key: "swap", label: "Swap on Aerodrome", run: vi.fn().mockResolvedValue(tx("0x2")) },
    ]);
    await openSwap();
    await typeAmount("10");
    await userEvent.click(await screen.findByRole("button", { name: "3%" }));
    await screen.findByTestId("swap-quote");
    await userEvent.click(await screen.findByRole("button", { name: /swap (usdc|weth) for myt/i }));
    expect(await screen.findByTestId("swap-done")).toHaveTextContent(/swap complete/i);
    const req = mocks.swapSteps.mock.calls[0][0];
    expect(req.tokenIn).toBe("0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913");
    expect(req.tokenOut).toBe(TOKEN);
    expect(req.minOut).toBe(2_000_000n * 10n ** 12n * 97n / 100n);
    expect(req.wrapIfNeeded).toBe(false);
  });

  it("sells: the sides are reversed and Max uses the balance", async () => {
    mocks.bestQuote.mockResolvedValue(quote(5_000n * 10n ** 12n, 20_000_000n));
    mocks.swapSteps.mockReturnValue([{ key: "swap", label: "Swap on Aerodrome", run: vi.fn().mockResolvedValue(tx("0x2")) }]);
    await openSwap();
    await screen.findByRole("heading", { level: 1, name: /swap myt/i });
    await userEvent.click(screen.getByRole("button", { name: "Sell MYT" }));
    await screen.findByText(/^5,000 MYT$/);
    await userEvent.click(screen.getByRole("button", { name: "Max" }));
    expect(screen.getByLabelText(/amount of myt to sell/i)).toHaveValue("5000");
    await screen.findByTestId("swap-quote");
    await userEvent.click(await screen.findByRole("button", { name: /swap myt for usdc/i }));
    await screen.findByTestId("swap-done");
    const req = mocks.swapSteps.mock.calls[0][0];
    expect(req.tokenIn).toBe(TOKEN);
    expect(req.tokenOut).toBe("0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913");
    expect(req.quote.amountIn).toBe(5_000n * 10n ** 12n);
  });

  it("paying with WETH lets the swap wrap the missing ETH", async () => {
    mocks.bestQuote.mockResolvedValue(quote(10n ** 16n, 10n ** 12n));
    mocks.swapSteps.mockReturnValue([{ key: "swap", label: "Swap", run: vi.fn().mockResolvedValue(tx()) }]);
    await openSwap();
    await screen.findByRole("heading", { level: 1, name: /swap myt/i });
    await userEvent.click(screen.getByRole("button", { name: "WETH" }));
    await userEvent.type(screen.getByLabelText(/amount of weth to pay/i), "0.01");
    await screen.findByTestId("swap-quote");
    const button = await screen.findByRole("button", { name: /swap weth for myt/i });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    await screen.findByTestId("swap-done");
    expect(mocks.swapSteps.mock.calls[0][0].wrapIfNeeded).toBe(true);
  });

  it("shows why it cannot proceed when the balance is not enough", async () => {
    mocks.bestQuote.mockResolvedValue(quote(10_000_000n, 1n));
    mocks.swapPreflight.mockResolvedValue({ ok: false, issues: ["You do not hold enough of the token you are paying with."], warnings: [] });
    await openSwap();
    await typeAmount("10");
    expect(await screen.findByTestId("swap-issues")).toHaveTextContent(/do not hold enough/i);
    expect(screen.getByRole("button", { name: /swap usdc for myt/i })).toBeDisabled();
  });

  it("tells the user to check the token and never promises anything", async () => {
    await openSwap();
    await screen.findByRole("heading", { level: 1, name: /swap myt/i });
    expect(screen.getByRole("note")).toHaveTextContent(/check the token/i);
    expect(screen.getByRole("note")).toHaveTextContent(/nothing here is financial advice/i);
    expect(document.body.textContent).not.toMatch(/guaranteed|risk[- ]free|100% safe/i);
  });
});
