import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BASE } from "../lib/chains";
import type { AppConfig } from "../lib/config";
import { ADDR, makeFakeMetaMask } from "./helpers";

const mocks = vi.hoisted(() => ({
  deployToken: vi.fn(),
  verifyDeployedToken: vi.fn(),
  preflight: vi.fn(),
  buildSteps: vi.fn(),
  describeResult: vi.fn(),
  loadTokenInfo: vi.fn(),
}));

vi.mock("../lib/creator/token", async (orig) => ({
  ...(await orig<typeof import("../lib/creator/token")>()), deployToken: mocks.deployToken, verifyDeployedToken: mocks.verifyDeployedToken,
}));
vi.mock("../lib/creator/markets", async (orig) => ({
  ...(await orig<typeof import("../lib/creator/markets")>()),
  preflight: mocks.preflight, buildSteps: mocks.buildSteps, describeResult: mocks.describeResult,
}));
vi.mock("../lib/creator/info", async (orig) => ({ ...(await orig<typeof import("../lib/creator/info")>()), loadTokenInfo: mocks.loadTokenInfo }));

import App from "../App";

const config: AppConfig = { chain: BASE, rpcUrl: BASE.rpcUrl };
const TOKEN = "0x2279B7A0a67DB372996a5FaB50D91eAA73d2eBe6";
const info = (over = {}) => ({
  address: TOKEN, name: "My Token", symbol: "MYT", decimals: 18, totalSupply: 1_000_000_000n * 10n ** 18n, balance: 1_000_000_000n * 10n ** 18n, ...over,
});
const okPre = { ok: true, issues: [], warnings: [], wrapAmount: 0n };
const tx = (hash = "0xabc") => ({ hash, wait: vi.fn().mockResolvedValue({ status: 1 }) });

async function openAt(path: string, heading: RegExp, wallet = makeFakeMetaMask({ authorised: true, chainId: "0x2105" })) {
  window.history.pushState({}, "", path);
  render(<App config={config} ethereum={wallet} pollMs={0} />);
  await screen.findByRole("heading", { level: 1, name: heading });
  return wallet;
}
const open = (wallet?: ReturnType<typeof makeFakeMetaMask>) => openAt("/token-creator", /create a token/i, wallet);
const openMarket = (path = "/market-maker") => openAt(path, /open a market for a token/i);

beforeEach(() => {
  vi.resetAllMocks();
  window.history.pushState({}, "", "/");
});

describe("the two tools live at their own addresses", () => {
  it("Token Creator is at /token-creator and Market Maker at /market-maker, both in the menu", async () => {
    window.history.pushState({}, "", "/");
    render(<App config={config} ethereum={makeFakeMetaMask({ authorised: true, chainId: "0x2105" })} pollMs={0} />);
    const nav = within(screen.getByRole("navigation", { name: "Main" }));
    expect(nav.getByRole("link", { name: "Create token" })).toHaveAttribute("href", "/token-creator");
    expect(nav.getByRole("link", { name: "Market maker" })).toHaveAttribute("href", "/market-maker");
    await userEvent.click(nav.getByRole("link", { name: "Market maker" }));
    expect(await screen.findByRole("heading", { level: 1, name: /open a market for a token/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/market-maker");
    expect(document.title).toMatch(/market maker/i);
    expect(screen.queryByRole("heading", { name: /token creator/i })).not.toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", { name: "Create token" }));
    expect(await screen.findByRole("heading", { level: 1, name: /create a token/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/token-creator");
    expect(screen.queryByRole("heading", { name: /market maker/i })).not.toBeInTheDocument();
  });

  it("each page opens with the warning that nothing here is audited or reversible", async () => {
    await open();
    expect(screen.getByRole("note")).toHaveTextContent(/not audited/i);
    expect(screen.getByRole("note")).toHaveTextContent(/burning the liquidity cannot be undone/i);
  });

  it("the home product card for Orion Launch links to the token creator", async () => {
    window.history.pushState({}, "", "/");
    render(<App config={config} ethereum={makeFakeMetaMask({ authorised: true, chainId: "0x2105" })} pollMs={0} />);
    const card = screen.getByRole("heading", { name: "Orion Launch" }).closest("article")!;
    expect(within(card).getByText("In development")).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: /open the app/i })).toHaveAttribute("href", "/token-creator");
  });
});

describe("Token Creator", () => {
  it("starts with a supply of 469,000,000,000 and 12 decimals", async () => {
    await open();
    expect(screen.getByLabelText(/total supply/i)).toHaveValue("469000000000");
    expect(screen.getByLabelText("Decimals")).toHaveValue("12");
  });

  it("shows a readable error for each invalid field and sends nothing", async () => {
    await open();
    await userEvent.clear(screen.getByLabelText(/total supply/i));
    await userEvent.clear(screen.getByLabelText("Decimals"));
    await userEvent.click(await screen.findByRole("button", { name: /create token/i }));
    expect(screen.getByText("Enter a name.")).toBeInTheDocument();
    expect(screen.getByText("Enter a symbol.")).toBeInTheDocument();
    expect(screen.getByText("Enter the total supply.")).toBeInTheDocument();
    expect(screen.getByText(/whole number from 0 to 18/i)).toBeInTheDocument();
    expect(mocks.deployToken).not.toHaveBeenCalled();
  });

  it("rejects decimals above 18", async () => {
    await open();
    await userEvent.type(screen.getByLabelText("Name"), "A");
    await userEvent.type(screen.getByLabelText("Symbol"), "A");
    await userEvent.clear(screen.getByLabelText("Decimals"));
    await userEvent.type(screen.getByLabelText("Decimals"), "19");
    await userEvent.click(await screen.findByRole("button", { name: /create token/i }));
    expect(screen.getByText(/whole number from 0 to 18/i)).toBeInTheDocument();
    expect(mocks.deployToken).not.toHaveBeenCalled();
  });

  it("rejects an emoji name and a fractional supply", async () => {
    await open();
    await userEvent.type(screen.getByLabelText("Name"), "Rocket 🚀");
    await userEvent.type(screen.getByLabelText("Symbol"), "RKT");
    await userEvent.clear(screen.getByLabelText(/total supply/i));
    await userEvent.type(screen.getByLabelText(/total supply/i), "1.5");
    await userEvent.click(await screen.findByRole("button", { name: /create token/i }));
    expect(screen.getByText(/plain letters, numbers/i)).toBeInTheDocument();
    expect(screen.getByText(/whole tokens only/i)).toBeInTheDocument();
    expect(mocks.deployToken).not.toHaveBeenCalled();
  });

  it("deploys, verifies the result and shows the new address", async () => {
    mocks.deployToken.mockResolvedValue({ address: TOKEN, salt: "0x01", tx: tx("0xdead") });
    mocks.verifyDeployedToken.mockResolvedValue(undefined);
    mocks.loadTokenInfo.mockResolvedValue(info());
    await open();
    await userEvent.type(screen.getByLabelText("Name"), "My Token");
    await userEvent.type(screen.getByLabelText("Symbol"), "MYT");
    await userEvent.click(await screen.findByRole("button", { name: /create token/i }));
    const box = await screen.findByTestId("token-created");
    expect(box).toHaveTextContent(TOKEN);
    // the defaults went through: 469,000,000,000 tokens, 12 decimals
    expect(mocks.deployToken).toHaveBeenCalledWith(expect.anything(), { name: "My Token", symbol: "MYT", supplyTokens: 469_000_000_000n, decimals: 12 });
    expect(mocks.verifyDeployedToken).toHaveBeenCalledWith(expect.anything(), TOKEN, expect.objectContaining({ decimals: 12 }));
    // a link takes the new token to the Market Maker, which has its own address
    expect(within(box).getByRole("link", { name: /open its market/i })).toHaveAttribute("href", `/market-maker?token=${TOKEN}`);
  });

  it("deploys with custom decimals and supply", async () => {
    mocks.deployToken.mockResolvedValue({ address: TOKEN, salt: "0x01", tx: tx("0xdead") });
    mocks.verifyDeployedToken.mockResolvedValue(undefined);
    await open();
    await userEvent.type(screen.getByLabelText("Name"), "Six");
    await userEvent.type(screen.getByLabelText("Symbol"), "SIX");
    await userEvent.clear(screen.getByLabelText(/total supply/i));
    await userEvent.type(screen.getByLabelText(/total supply/i), "1000");
    await userEvent.clear(screen.getByLabelText("Decimals"));
    await userEvent.type(screen.getByLabelText("Decimals"), "6");
    await userEvent.click(await screen.findByRole("button", { name: /create token/i }));
    await screen.findByTestId("token-created");
    expect(mocks.deployToken).toHaveBeenCalledWith(expect.anything(), { name: "Six", symbol: "SIX", supplyTokens: 1000n, decimals: 6 });
  });

  it("shows a friendly message when the user cancels in the wallet", async () => {
    mocks.deployToken.mockRejectedValue({ code: 4001 });
    await open();
    await userEvent.type(screen.getByLabelText("Name"), "A");
    await userEvent.type(screen.getByLabelText("Symbol"), "A");
    await userEvent.click(await screen.findByRole("button", { name: /create token/i }));
    expect(await screen.findByTestId("token-notice")).toHaveTextContent(/cancelled in your wallet/i);
    expect(screen.queryByTestId("token-created")).not.toBeInTheDocument();
  });

  it("does not let you create a token on the wrong network", async () => {
    await open(makeFakeMetaMask({ authorised: true, chainId: "0x1" }));
    expect((await screen.findAllByRole("button", { name: /switch to base/i })).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /create token/i })).toBeDisabled();
  });
});

describe("Market Maker", () => {
  async function fillMarket(opts: { burn?: "burn" | "keep"; quote?: string; tokens?: string } = {}) {
    mocks.loadTokenInfo.mockResolvedValue(info());
    await userEvent.type(screen.getByLabelText("Token address"), TOKEN);
    await screen.findByTestId("mm-token-info");
    await userEvent.type(screen.getByLabelText(/initial capital/i), opts.quote ?? "50");
    await userEvent.type(screen.getByLabelText(/tokens that go into the pool/i), opts.tokens ?? "10000000");
    if (opts.burn === "burn") await userEvent.click(screen.getByRole("radio", { name: /burn the liquidity/i }));
    if (opts.burn === "keep") await userEvent.click(screen.getByRole("radio", { name: /keep the liquidity/i }));
  }

  it("is pre-filled from the address: ?token= and ?dex=", async () => {
    mocks.loadTokenInfo.mockResolvedValue(info());
    await openMarket(`/market-maker?token=${TOKEN}&dex=uniswap-v3`);
    expect(screen.getByLabelText("Token address")).toHaveValue(TOKEN);
    expect(screen.getByRole("radio", { name: /uniswap v3/i })).toBeChecked();
    await screen.findByTestId("mm-token-info");
  });

  it("ignores a bad token or exchange in the address instead of guessing", async () => {
    await openMarket("/market-maker?token=0x123&dex=sushi");
    expect(screen.getByLabelText("Token address")).toHaveValue("");
    expect(screen.getByRole("radio", { name: /aerodrome/i })).toBeChecked();
  });

  it("offers the four venues and both capital assets", async () => {
    await openMarket();
    const group = screen.getByRole("radiogroup", { name: "Exchange" });
    expect(within(group).getAllByRole("radio").map((r) => (r as HTMLInputElement).value)).toEqual(["aerodrome", "uniswap-v2", "uniswap-v3", "uniswap-v4"]);
    expect(screen.getByRole("button", { name: "USDC" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "WETH" })).toBeInTheDocument();
  });

  it("makes the creator choose between burning and keeping: nothing is pre-selected", async () => {
    mocks.preflight.mockResolvedValue(okPre);
    await openMarket();
    await fillMarket();
    expect(screen.getByRole("radio", { name: /burn the liquidity/i })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: /keep the liquidity/i })).not.toBeChecked();
    expect(screen.getByRole("button", { name: /create the pool/i })).toBeDisabled();
  });

  it("explains both options honestly", async () => {
    await openMarket();
    const burn = screen.getByRole("radio", { name: /burn the liquidity/i }).closest("label")!;
    expect(burn).toHaveTextContent(/nobody, including you, can ever withdraw it/i);
    const keep = screen.getByRole("radio", { name: /keep the liquidity/i }).closest("label")!;
    expect(keep).toHaveTextContent(/remove the pool at any time/i);
    expect(keep).toHaveTextContent(/treat the liquidity as revocable/i);
  });

  it("shows the opening price and the implied value computed from the user's own amounts", async () => {
    mocks.preflight.mockResolvedValue(okPre);
    await openMarket();
    await fillMarket({ burn: "keep" });
    const box = await screen.findByTestId("mm-summary");
    expect(box).toHaveTextContent("0.000005 USDC per MYT");
    expect(box).toHaveTextContent(/5,000 USDC for the whole supply/);
    expect(box).toHaveTextContent("Kept by your wallet");
    expect(screen.getByText(/1% of the total supply/)).toBeInTheDocument();
  });

  it("lists every reason the pool cannot be opened and keeps the button disabled", async () => {
    mocks.preflight.mockResolvedValue({ ok: false, issues: ["You do not hold enough USDC for that capital.", "A pool for this pair already exists on this venue, so a new one cannot be opened here."], warnings: [], wrapAmount: 0n });
    await openMarket();
    await fillMarket({ burn: "burn" });
    const issues = await screen.findByTestId("mm-issues");
    expect(issues).toHaveTextContent(/enough USDC/);
    expect(issues).toHaveTextContent(/already exists/);
    expect(screen.getByRole("button", { name: /create the pool and burn it/i })).toBeDisabled();
  });

  it("runs every step, shows progress and reports a burned position", async () => {
    mocks.preflight.mockResolvedValue(okPre);
    mocks.buildSteps.mockReturnValue([
      { key: "approve-token", label: "Approve the token", run: vi.fn().mockResolvedValue(tx("0x1")) },
      { key: "approve-quote", label: "Approve USDC", run: vi.fn().mockResolvedValue(undefined) }, // already approved
      { key: "create-pool", label: "Create the Aerodrome pool and burn the position", run: vi.fn().mockResolvedValue(tx("0x3")) },
    ]);
    mocks.describeResult.mockResolvedValue({ venue: ADDR.pool, holder: "0x000000000000000000000000000000000000dEaD" });
    await openMarket();
    await fillMarket({ burn: "burn" });
    await userEvent.click(await screen.findByRole("button", { name: /create the pool and burn it/i }));
    const steps = await screen.findByTestId("mm-steps");
    await waitFor(() => expect(within(steps).getAllByRole("listitem")).toHaveLength(3));
    const result = await screen.findByTestId("mm-result");
    expect(result).toHaveTextContent(/held by the dead address/i);
    expect(result).toHaveTextContent(/cannot be withdrawn/i);
    expect(within(result).getByRole("link", { name: /swap page for this token/i })).toHaveAttribute("href", `/swap?token=${TOKEN}&dex=aerodrome`);
    expect(within(steps).getByText("Not needed")).toBeInTheDocument();
    expect(within(steps).getAllByText("Done")).toHaveLength(2);
    const request = mocks.buildSteps.mock.calls[0][0];
    expect(request).toMatchObject({ dex: "aerodrome", quote: "USDC", quoteAmount: 50_000_000n, tokenAmount: 10_000_000n * 10n ** 18n, burn: true, token: TOKEN });
  });

  it("stops at a failed step, keeps the finished ones, and resumes from the failure", async () => {
    mocks.preflight.mockResolvedValue(okPre);
    const approve = vi.fn().mockResolvedValue(tx("0x1"));
    const create = vi.fn().mockRejectedValueOnce({ code: 4001 }).mockResolvedValueOnce(tx("0x2"));
    mocks.buildSteps.mockReturnValue([
      { key: "approve-token", label: "Approve the token", run: approve },
      { key: "create-pool", label: "Create the pool", run: create },
    ]);
    mocks.describeResult.mockResolvedValue({ venue: ADDR.pool });
    await openMarket();
    await fillMarket({ burn: "keep" });
    await userEvent.click(await screen.findByRole("button", { name: /create the pool/i }));
    expect(await screen.findByText(/cancelled in your wallet/i)).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: /resume/i }));
    expect(await screen.findByTestId("mm-result")).toBeInTheDocument();
    expect(approve).toHaveBeenCalledTimes(1); // the finished step is not repeated
    expect(create).toHaveBeenCalledTimes(2);
  });

  it("says plainly when the address is not a token", async () => {
    mocks.loadTokenInfo.mockRejectedValue(new Error("no"));
    await openMarket();
    await userEvent.type(screen.getByLabelText("Token address"), TOKEN);
    expect(await screen.findByTestId("mm-token-error")).toHaveTextContent(/not a token on this network/i);
    await userEvent.clear(screen.getByLabelText("Token address"));
    await userEvent.type(screen.getByLabelText("Token address"), "0x123");
    expect(await screen.findByTestId("mm-token-error")).toHaveTextContent(/not a valid address/i);
  });

  it("the percentage buttons fill the amount from the user's balance", async () => {
    await openMarket();
    mocks.loadTokenInfo.mockResolvedValue(info({ balance: 2_000n * 10n ** 18n }));
    await userEvent.type(screen.getByLabelText("Token address"), TOKEN);
    await screen.findByTestId("mm-token-info");
    await userEvent.click(screen.getByRole("button", { name: "50% of my balance" }));
    expect(screen.getByLabelText(/tokens that go into the pool/i)).toHaveValue("1000");
  });
});
