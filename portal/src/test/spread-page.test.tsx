import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Interface, getAddress } from "ethers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LOCAL } from "../lib/chains";
import type { AppConfig } from "../lib/config";
import { SPREAD_ABI } from "../lib/spread";
import { ADDR, makeFakeMetaMask } from "./helpers";

const net = vi.hoisted(() => ({
  loadTokenInfo: vi.fn(),
  approveToken: vi.fn(),
  sendTokenBatch: vi.fn(),
  sendNativeBatch: vi.fn(),
}));

vi.mock("../lib/spread", async (orig) => ({ ...(await orig<typeof import("../lib/spread")>()), ...net }));
vi.mock("../hooks/useLeaderboard", () => ({ useLeaderboard: () => ({ buyers: [], loading: false, ready: true }) }));
vi.mock("../lib/presale", () => ({ loadSnapshot: vi.fn() }));

import App from "../App";
import { NotATokenError } from "../lib/spread";

const SPREAD = "0x8464135c8F25Da09e49BC8782676a84730C318bC";
const USDC = ADDR.usdc;
const config: AppConfig = {
  chain: LOCAL, rpcUrl: "http://127.0.0.1:8545", fromBlock: 0, spread: SPREAD, usdc: USDC, orion: ADDR.orion, opsale: ADDR.locker,
};
const addr = (i: number) => getAddress("0x" + (i + 1).toString(16).padStart(40, "0"));
const list = (n: number) => Array.from({ length: n }, (_, i) => addr(i)).join("\n");
const tx = (hash = "0xaaa") => ({ hash, wait: vi.fn().mockResolvedValue({}) });

function token(over: Partial<{ balance: bigint; allowance: bigint; symbol: string; decimals: number }> = {}) {
  return { address: USDC, symbol: "USDC", decimals: 6, balance: 10_000_000_000n, allowance: 0n, ...over };
}

function goTo(path: string) {
  window.history.pushState({}, "", path);
}

async function open(opts: { wallet?: ReturnType<typeof makeFakeMetaMask> | null; cfg?: Partial<AppConfig> } = {}) {
  goTo("/spread");
  const wallet = opts.wallet === undefined ? makeFakeMetaMask({ authorised: true }) : opts.wallet;
  render(<App config={{ ...config, ...opts.cfg }} ethereum={wallet ?? undefined} pollMs={0} />);
  await screen.findByRole("heading", { level: 1, name: /spread tokens/i });
  return wallet;
}

async function fillToken(amount: string, recipients: string, tokenInfo = token()) {
  net.loadTokenInfo.mockResolvedValue(tokenInfo);
  await userEvent.click(await screen.findByRole("button", { name: "USDC" }));
  await screen.findByTestId("token-info");
  await userEvent.type(screen.getByLabelText(/total amount/i), amount);
  await userEvent.click(screen.getByLabelText(/wallet addresses/i));
  await userEvent.paste(recipients);
}

beforeEach(() => {
  vi.clearAllMocks();
  goTo("/");
});

describe("navigation", () => {
  it("opens from the home page, updates the URL and the title, and goes back", async () => {
    render(<App config={config} ethereum={makeFakeMetaMask({ authorised: true })} pollMs={0} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/rules you can verify/i);

    await userEvent.click(within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", { name: "Spread" }));
    expect(await screen.findByRole("heading", { level: 1, name: /spread tokens/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/spread");
    expect(document.title).toMatch(/orion spread/i);
    expect(screen.queryByRole("heading", { name: /join the orion presale/i })).not.toBeInTheDocument();

    act(() => {
      goTo("/");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(await screen.findByRole("heading", { level: 1, name: /rules you can verify/i })).toBeInTheDocument();
    expect(document.title).toMatch(/presale/i);
  });

  it("can be opened directly by URL, with the header link marked as the current page", async () => {
    await open();
    expect(within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", { name: "Spread" })).toHaveAttribute("aria-current", "page");
  });

  it("section links of the header lead back to the home page sections", async () => {
    await open();
    expect(within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", { name: "Roadmap" })).toHaveAttribute("href", "/#roadmap");
  });

  it("the home page product card opens the app", async () => {
    render(<App config={config} pollMs={0} />);
    const card = screen.getByRole("heading", { name: "Orion Spread" }).closest("article")!;
    await userEvent.click(within(card).getByRole("link", { name: /open the app/i }));
    expect(await screen.findByRole("heading", { level: 1, name: /spread tokens/i })).toBeInTheDocument();
  });
});

describe("states before sending", () => {
  it("has no warning banner at the top, but still discloses the unaudited status at the contract and in the label", async () => {
    await open();
    expect(screen.queryByTestId("spread-warning")).not.toBeInTheDocument();
    expect(screen.queryByText(/test with a small amount first/i)).not.toBeInTheDocument();
    expect(screen.getByText(/in development/i)).toBeInTheDocument();
    expect(screen.getByTestId("spread-contract")).toHaveTextContent(/not been independently audited/i);
  });

  it("asks for a contract address when it is not configured", async () => {
    await open({ cfg: { spread: undefined } });
    expect(screen.getByRole("alert")).toHaveTextContent(/not configured/i);
  });

  it("offers to install MetaMask when there is no wallet", async () => {
    await open({ wallet: null });
    expect(screen.getAllByRole("link", { name: /install metamask/i }).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByRole("button", { name: /review distribution/i })).not.toBeInTheDocument();
  });

  it("asks to connect a wallet that is not authorised yet", async () => {
    const wallet = makeFakeMetaMask({ authorised: false });
    await open({ wallet });
    await userEvent.click(screen.getByRole("button", { name: "Connect wallet" }));
    expect(await screen.findByRole("button", { name: /review distribution/i })).toBeInTheDocument();
  });

  it("asks to switch network when the wallet is on another chain", async () => {
    await open({ wallet: makeFakeMetaMask({ authorised: true, chainId: "0x1" }) });
    expect(await screen.findAllByRole("button", { name: /switch to local/i })).not.toHaveLength(0);
    expect(screen.queryByRole("button", { name: /review distribution/i })).not.toBeInTheDocument();
  });
});

describe("filling the form", () => {
  it("shows the equal split with the remainder that stays with the sender", async () => {
    await open();
    await fillToken("100", list(3));
    expect(screen.getByTestId("sum-recipients")).toHaveTextContent("3");
    expect(screen.getByTestId("sum-each")).toHaveTextContent("33.333333 USDC");
    expect(screen.getByTestId("sum-total")).toHaveTextContent("99.999999 USDC");
    expect(screen.getByTestId("sum-remainder")).toHaveTextContent("0.000001 USDC");
    expect(screen.getByTestId("sum-batches")).toHaveTextContent("1");
    expect(screen.getByRole("button", { name: /review distribution/i })).toBeEnabled();
  });

  it("blocks the review until the list is clean and explains each problem", async () => {
    await open();
    await fillToken("100", `${list(2)}\nnot-an-address`);
    expect(screen.getByTestId("problems")).toHaveTextContent("Fix or remove 1 invalid entry.");
    expect(screen.getByTestId("invalid-list")).toHaveTextContent(/#3.*not a valid address/);
    expect(screen.getByTestId("recipient-counts")).toHaveTextContent("2 wallets · 1 invalid");
    expect(screen.getByRole("button", { name: /review distribution/i })).toBeDisabled();
  });

  it("removes duplicates by default and can keep them", async () => {
    await open();
    await fillToken("100", `${addr(0)}\n${addr(1)}\n${addr(0)}`);
    expect(screen.getByTestId("recipient-counts")).toHaveTextContent("2 wallets · 1 duplicate removed");
    await userEvent.click(screen.getByLabelText(/remove duplicates/i));
    expect(screen.getByTestId("recipient-counts")).toHaveTextContent("3 wallets · 1 duplicate will receive extra shares");
    expect(screen.getByTestId("sum-recipients")).toHaveTextContent("3");
  });

  it("rejects an amount above the balance and an amount too small for the list", async () => {
    await open();
    await fillToken("20000", list(3));
    expect(screen.getByTestId("problems")).toHaveTextContent(/balance is too low/i);
    expect(screen.getByRole("button", { name: /review distribution/i })).toBeDisabled();

    const amount = screen.getByLabelText(/total amount/i);
    await userEvent.clear(amount);
    await userEvent.type(amount, "0.000002");
    expect(screen.getByTestId("problems")).toHaveTextContent(/too small/i);
  });

  it("Max fills the whole balance", async () => {
    await open();
    await fillToken("1", list(2));
    await userEvent.click(screen.getByRole("button", { name: "Max" }));
    expect((screen.getByLabelText(/total amount/i) as HTMLInputElement).value).toBe("10000");
  });

  it("explains that a long list is sent in several transactions", async () => {
    await open();
    await fillToken("6500", list(650));
    expect(screen.getByTestId("sum-batches")).toHaveTextContent("3");
    expect(screen.getByTestId("batch-note")).toHaveTextContent(/up to 300 wallets.*3 transactions/i);
  });

  it("validates the token address and reports something that is not a token", async () => {
    await open();
    await userEvent.type(screen.getByLabelText(/token address/i), "0x123");
    expect(await screen.findByTestId("token-error")).toHaveTextContent(/valid token address/i);

    net.loadTokenInfo.mockRejectedValue(new NotATokenError());
    await userEvent.clear(screen.getByLabelText(/token address/i));
    await userEvent.type(screen.getByLabelText(/token address/i), ADDR.treasury);
    expect(await screen.findByTestId("token-error")).toHaveTextContent(/does not look like an erc-20/i);
  });

  it("loads a list from a .csv or .txt file", async () => {
    await open();
    const file = new File([`${addr(0)},${addr(1)}\n${addr(2)}`], "list.csv", { type: "text/csv" });
    await userEvent.upload(screen.getByLabelText("Upload a list"), file);
    await waitFor(() => expect(screen.getByTestId("recipient-counts")).toHaveTextContent("3 wallets"));
  });
});

describe("sending an ERC-20", () => {
  async function reachReview(tokenInfo = token()) {
    await open();
    await fillToken("100", list(3), tokenInfo);
    await userEvent.click(screen.getByRole("button", { name: /review distribution/i }));
    return screen.getByTestId("review");
  }

  it("needs an explicit confirmation before anything can be sent", async () => {
    const review = await reachReview();
    expect(review).toHaveTextContent(/99\.999999 USDC.*3 wallets.*33\.333333 USDC each.*1 transaction/i);
    expect(within(review).getByRole("button", { name: /approve/i })).toBeDisabled();
    await userEvent.click(within(review).getByLabelText(/cannot be reversed/i));
    expect(within(review).getByRole("button", { name: /approve/i })).toBeEnabled();
  });

  it("can go back from the review without sending", async () => {
    const review = await reachReview();
    await userEvent.click(within(review).getByRole("button", { name: "Back" }));
    expect(screen.queryByTestId("review")).not.toBeInTheDocument();
    expect(net.approveToken).not.toHaveBeenCalled();
  });

  it("approves exactly the amount that will be spent, then sends", async () => {
    const review = await reachReview();
    net.approveToken.mockResolvedValue(tx("0x01"));
    // after the approval the next read returns the new allowance
    net.loadTokenInfo.mockResolvedValue(token({ allowance: 99_999_999n }));
    net.sendTokenBatch.mockResolvedValue(tx("0x02"));

    await userEvent.click(within(review).getByLabelText(/cannot be reversed/i));
    await userEvent.click(within(review).getByRole("button", { name: /1\. approve 99\.999999 usdc/i }));
    expect(net.approveToken).toHaveBeenCalledWith(expect.anything(), USDC, SPREAD, 99_999_999n);
    expect(net.approveToken.mock.calls[0][3]).not.toBe(2n ** 256n - 1n);

    await userEvent.click(await within(review).findByRole("button", { name: /2\. send distribution/i }));
    expect(net.sendTokenBatch).toHaveBeenCalledTimes(1);
    const [, spreadAddr, tokenAddr, batch] = net.sendTokenBatch.mock.calls[0];
    expect(spreadAddr).toBe(SPREAD);
    expect(tokenAddr).toBe(USDC);
    expect(batch.amount).toBe(99_999_999n);
    expect(batch.recipients).toEqual([addr(0), addr(1), addr(2)]);

    const rows = await screen.findAllByTestId("batch-row");
    await waitFor(() => expect(rows[0]).toHaveTextContent("Confirmed ✓"));
    expect(screen.getByTestId("spread-done")).toHaveTextContent(/Sent 99\.999999 USDC to 3 wallets\. 0\.000001 USDC stayed in your wallet/);
  });

  it("skips the approval when the allowance already covers it", async () => {
    const review = await reachReview(token({ allowance: 1_000_000_000n }));
    net.sendTokenBatch.mockResolvedValue(tx());
    await userEvent.click(within(review).getByLabelText(/cannot be reversed/i));
    expect(within(review).queryByRole("button", { name: /approve/i })).not.toBeInTheDocument();
    await userEvent.click(within(review).getByRole("button", { name: /^send distribution/i }));
    await waitFor(() => expect(net.sendTokenBatch).toHaveBeenCalledTimes(1));
    expect(net.approveToken).not.toHaveBeenCalled();
  });

  it("shows a friendly message when the user rejects the approval", async () => {
    const review = await reachReview();
    net.approveToken.mockRejectedValue({ code: 4001 });
    await userEvent.click(within(review).getByLabelText(/cannot be reversed/i));
    await userEvent.click(within(review).getByRole("button", { name: /approve/i }));
    expect(await screen.findByTestId("spread-notice")).toHaveTextContent(/cancelled in your wallet/i);
    expect(within(review).getByRole("button", { name: /approve/i })).toBeEnabled();
  });

  it("starts over after a completed distribution", async () => {
    const review = await reachReview(token({ allowance: 1_000_000_000n }));
    net.sendTokenBatch.mockResolvedValue(tx());
    await userEvent.click(within(review).getByLabelText(/cannot be reversed/i));
    await userEvent.click(within(review).getByRole("button", { name: /^send distribution/i }));
    await userEvent.click(await screen.findByRole("button", { name: /start a new distribution/i }));
    expect(screen.queryByTestId("batch-progress")).not.toBeInTheDocument();
    expect((screen.getByLabelText(/wallet addresses/i) as HTMLTextAreaElement).value).toBe("");
  });
});

describe("long lists in several transactions", () => {
  async function review650() {
    await open();
    await fillToken("6500", list(650), token({ allowance: 10_000_000_000n }));
    await userEvent.click(screen.getByRole("button", { name: /review distribution/i }));
    const review = screen.getByTestId("review");
    await userEvent.click(within(review).getByLabelText(/cannot be reversed/i));
    return review;
  }

  it("sends every batch in order with the same amount per wallet", async () => {
    const review = await review650();
    net.sendTokenBatch.mockImplementation(async () => tx());
    await userEvent.click(within(review).getByRole("button", { name: /^send distribution/i }));
    await waitFor(() => expect(net.sendTokenBatch).toHaveBeenCalledTimes(3));
    const batches = net.sendTokenBatch.mock.calls.map((c) => c[3]);
    expect(batches.map((b) => b.recipients.length)).toEqual([300, 300, 50]);
    expect(batches.map((b) => b.amount)).toEqual([3_000_000_000n, 3_000_000_000n, 500_000_000n]);
    await waitFor(() => expect(screen.getAllByTestId("batch-row").every((r) => /Confirmed/.test(r.textContent ?? ""))).toBe(true));
  });

  it("stops at a failure, shows why, and resumes without sending confirmed batches twice", async () => {
    const review = await review650();
    net.sendTokenBatch
      .mockResolvedValueOnce(tx("0x01"))
      .mockRejectedValueOnce({ code: 4001 })
      .mockResolvedValue(tx("0x03"));

    await userEvent.click(within(review).getByRole("button", { name: /^send distribution/i }));
    await screen.findByRole("button", { name: /retry transaction 2/i });
    const rows = screen.getAllByTestId("batch-row");
    expect(rows[0]).toHaveTextContent("Confirmed ✓");
    expect(rows[1]).toHaveTextContent("Failed");
    expect(rows[1]).toHaveTextContent(/cancelled in your wallet/i);
    expect(rows[2]).toHaveTextContent("Waiting");
    expect(net.sendTokenBatch).toHaveBeenCalledTimes(2);

    await userEvent.click(screen.getByRole("button", { name: /retry transaction 2/i }));
    await waitFor(() => expect(net.sendTokenBatch).toHaveBeenCalledTimes(4)); // 2 more: batches 2 and 3 only
    const second = net.sendTokenBatch.mock.calls[2][3];
    expect(second.recipients[0]).toBe(addr(300));
    await waitFor(() => expect(screen.getByTestId("spread-done")).toBeInTheDocument());
  });

  it("decodes a contract revert into a readable reason", async () => {
    const review = await review650();
    const data = new Interface(SPREAD_ABI as unknown as string[]).encodeErrorResult("ZeroAddressRecipient", [4]);
    net.sendTokenBatch.mockRejectedValue({ data });
    await userEvent.click(within(review).getByRole("button", { name: /^send distribution/i }));
    expect(await screen.findByText(/recipient number 5 of this batch is the zero address/i)).toBeInTheDocument();
  });
});

describe("sending the native currency", () => {
  async function nativeReview(balanceWei: string) {
    await open({ wallet: makeFakeMetaMask({ authorised: true, balance: balanceWei }) });
    await userEvent.click(screen.getByRole("button", { name: /eth \(native\)/i }));
    await screen.findByTestId("native-balance");
    await userEvent.type(screen.getByLabelText(/total amount/i), "0.9");
    await userEvent.click(screen.getByLabelText(/wallet addresses/i));
    await userEvent.paste(list(3));
  }

  it("shows the balance, needs no approval and sends exact multiples", async () => {
    await nativeReview("0x" + (2n * 10n ** 18n).toString(16));
    expect(screen.getByTestId("native-balance")).toHaveTextContent("Balance 2 ETH");
    expect(screen.getByTestId("sum-each")).toHaveTextContent("0.3 ETH");
    net.sendNativeBatch.mockResolvedValue(tx());

    await userEvent.click(screen.getByRole("button", { name: /review distribution/i }));
    const review = screen.getByTestId("review");
    await userEvent.click(within(review).getByLabelText(/cannot be reversed/i));
    expect(within(review).queryByRole("button", { name: /approve/i })).not.toBeInTheDocument();
    await userEvent.click(within(review).getByRole("button", { name: /send distribution/i }));

    await waitFor(() => expect(net.sendNativeBatch).toHaveBeenCalledTimes(1));
    const batch = net.sendNativeBatch.mock.calls[0][2];
    expect(batch.amount).toBe(900_000_000_000_000_000n);
    expect(net.loadTokenInfo).not.toHaveBeenCalled();
  });

  it("refuses to send more than the balance", async () => {
    await nativeReview("0x" + (5n * 10n ** 17n).toString(16)); // 0.5 ETH
    expect(screen.getByTestId("problems")).toHaveTextContent(/balance is too low/i);
    expect(screen.getByRole("button", { name: /review distribution/i })).toBeDisabled();
  });
});

describe("a fixed amount for every wallet (the OPSALE announcement use case)", () => {
  const opsale = (over: Partial<{ balance: bigint; allowance: bigint }> = {}) => ({
    address: ADDR.locker, symbol: "OPSALE", decimals: 0, balance: 1_000_000n, allowance: 0n, ...over,
  });

  async function setup(recipients: string, perWallet = "1", info = opsale()) {
    await open();
    net.loadTokenInfo.mockResolvedValue(info);
    await userEvent.click(await screen.findByRole("button", { name: "OPSALE" }));
    await screen.findByTestId("token-info");
    await userEvent.click(screen.getByRole("button", { name: /fixed amount per wallet/i }));
    await userEvent.type(screen.getByLabelText(/amount for each wallet/i), perWallet);
    await userEvent.click(screen.getByLabelText(/wallet addresses/i));
    await userEvent.paste(recipients);
  }

  it("shows the quick button for the configured token and its balance without decimals", async () => {
    await setup(list(5));
    expect(screen.getByTestId("token-info")).toHaveTextContent("OPSALE · balance 1,000,000");
  });

  it("sends 1 token to each wallet: total = amount × wallets, nothing left over", async () => {
    await setup(list(5));
    expect(screen.getByTestId("each-hint")).toHaveTextContent(/amount × number of wallets/i);
    expect(screen.getByTestId("sum-each")).toHaveTextContent("1 OPSALE");
    expect(screen.getByTestId("sum-total")).toHaveTextContent("5 OPSALE");
    expect(screen.getByTestId("sum-remainder")).toHaveTextContent("0 OPSALE");
    expect(screen.getByTestId("sum-batches")).toHaveTextContent("1");
  });

  it("approves exactly the total and hands the contract an exact multiple", async () => {
    await setup(list(5));
    net.approveToken.mockResolvedValue(tx("0x01"));
    net.loadTokenInfo.mockResolvedValue(opsale({ allowance: 5n }));
    net.sendTokenBatch.mockResolvedValue(tx("0x02"));

    await userEvent.click(screen.getByRole("button", { name: /review distribution/i }));
    const review = screen.getByTestId("review");
    expect(review).toHaveTextContent(/5 OPSALE.*5 wallets.*1 OPSALE each/i);
    await userEvent.click(within(review).getByLabelText(/cannot be reversed/i));
    await userEvent.click(within(review).getByRole("button", { name: /1\. approve 5 opsale/i }));
    expect(net.approveToken).toHaveBeenCalledWith(expect.anything(), ADDR.locker, SPREAD, 5n);

    await userEvent.click(await within(review).findByRole("button", { name: /2\. send distribution/i }));
    const batch = net.sendTokenBatch.mock.calls[0][3];
    expect(batch.amount).toBe(5n);
    expect(batch.recipients).toHaveLength(5);
  });

  it("splits a long list into batches of 300 wallets with the same amount each", async () => {
    await setup(list(650), "2", opsale({ allowance: 5_000n }));
    expect(screen.getByTestId("sum-total")).toHaveTextContent("1,300 OPSALE");
    expect(screen.getByTestId("sum-batches")).toHaveTextContent("3");
    await userEvent.click(screen.getByRole("button", { name: /review distribution/i }));
    const review = screen.getByTestId("review");
    net.sendTokenBatch.mockImplementation(async () => tx());
    await userEvent.click(within(review).getByLabelText(/cannot be reversed/i));
    await userEvent.click(within(review).getByRole("button", { name: /^send distribution/i }));
    await waitFor(() => expect(net.sendTokenBatch).toHaveBeenCalledTimes(3));
    expect(net.sendTokenBatch.mock.calls.map((c) => c[3].amount)).toEqual([600n, 600n, 100n]);
  });

  it("rejects a fraction of a token and an amount the balance cannot cover", async () => {
    await setup(list(3), "1.5");
    expect(screen.getByTestId("problems")).toHaveTextContent(/amount is not valid for this token/i);

    const amount = screen.getByLabelText(/amount for each wallet/i);
    await userEvent.clear(amount);
    await userEvent.type(amount, "400000"); // 3 wallets x 400,000 = 1.2M > 1M balance
    expect(screen.getByTestId("problems")).toHaveTextContent(/balance is too low/i);
    expect(screen.getByRole("button", { name: /review distribution/i })).toBeDisabled();
  });

  it("Max gives each wallet as much as the balance allows", async () => {
    await setup(list(3), "1");
    await userEvent.click(screen.getByRole("button", { name: "Max" }));
    expect((screen.getByLabelText(/amount for each wallet/i) as HTMLInputElement).value).toBe("333333"); // floor(1,000,000 / 3)
  });

  it("can switch back to splitting a total", async () => {
    await setup(list(4), "1");
    await userEvent.click(screen.getByRole("button", { name: /split a total/i }));
    expect(screen.getByLabelText(/total amount to distribute/i)).toBeInTheDocument();
    expect(screen.queryByTestId("each-hint")).not.toBeInTheDocument();
    // the typed "1" is now a TOTAL for 4 wallets, which is too small to give each one a whole token
    expect(screen.getByTestId("problems")).toHaveTextContent(/too small/i);
    await userEvent.clear(screen.getByLabelText(/total amount to distribute/i));
    await userEvent.type(screen.getByLabelText(/total amount to distribute/i), "8");
    expect(screen.getByTestId("sum-each")).toHaveTextContent("2 OPSALE");
  });
});
