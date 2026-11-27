import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BASE, LOCAL } from "../lib/chains";
import type { AppConfig } from "../lib/config";
import { PresaleState } from "../lib/state";
import { ADDR, makeFakeMetaMask, makeSnapshot } from "./helpers";

const api = vi.hoisted(() => ({
  snapshot: undefined as unknown,
  loadSnapshot: vi.fn(),
  approveUsdc: vi.fn(),
  contribute: vi.fn(),
  withdrawContribution: vi.fn(),
  refund: vi.fn(),
  claim: vi.fn(),
  finalizePresale: vi.fn(),
}));

vi.mock("../lib/presale", () => api);

// getSigner() is exercised through the BrowserProvider; only eth_accounts is needed for JsonRpcSigner.
import App from "../App";

vi.mock("../hooks/useLeaderboard", () => ({
  useLeaderboard: () => ({ buyers: [], loading: false, ready: true }),
}));

const config: AppConfig = { chain: LOCAL, rpcUrl: "http://127.0.0.1:8545", fromBlock: 0, presale: ADDR.presale };
const tx = (hash = "0xabc") => ({ hash, wait: vi.fn().mockResolvedValue({}) });

function userSnapshot(over: Record<string, unknown> = {}, user: Record<string, unknown> = {}) {
  return makeSnapshot({
    user: {
      address: ADDR.user, contribution: 0n, claimed: false, claimable: 0n,
      usdcBalance: 10_000_000_000n, allowance: 0n, ...user,
    },
    ...over,
  } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  api.loadSnapshot.mockImplementation(async () => api.snapshot);
});

async function renderConnected(snapshot: unknown, walletOpts = {}) {
  api.snapshot = snapshot;
  const wallet = makeFakeMetaMask({ authorised: true, ...walletOpts });
  // JsonRpcSigner needs eth_accounts / eth_sendTransaction; the presale API is mocked so none is sent.
  render(<App config={config} ethereum={wallet} pollMs={0} />);
  return wallet;
}

describe("without a wallet", () => {
  it("offers to install MetaMask but still shows public presale data", async () => {
    api.snapshot = makeSnapshot();
    render(<App config={config} ethereum={undefined} pollMs={0} />);
    // `window.ethereum` is absent in jsdom
    expect(screen.getByRole("link", { name: /install metamask/i })).toBeInTheDocument();
    expect(await screen.findByTestId("state-badge")).toHaveTextContent("Live");
    expect(screen.getByText(/connect your wallet to take part/i)).toBeInTheDocument();
    expect(screen.getByText(/75,000 USDC raised/)).toBeInTheDocument();
  });

  it("warns when the presale address is not configured", () => {
    render(<App config={{ ...config, presale: undefined }} pollMs={0} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/not configured/i);
  });
});

describe("connecting", () => {
  it("connects through MetaMask when the user clicks the button", async () => {
    api.snapshot = makeSnapshot();
    const wallet = makeFakeMetaMask({ authorised: false });
    render(<App config={config} ethereum={wallet} pollMs={0} />);
    await userEvent.click(await screen.findByRole("button", { name: /connect metamask/i }));
    expect(await screen.findByTitle(ADDR.user)).toHaveTextContent("0x3C44…93BC");
    expect(wallet.calls.map((c) => c.method)).toContain("eth_requestAccounts");
  });

  it("restores an authorised wallet without prompting", async () => {
    const wallet = await renderConnected(userSnapshot());
    expect(await screen.findByTitle(ADDR.user)).toBeInTheDocument();
    expect(wallet.calls.map((c) => c.method)).not.toContain("eth_requestAccounts");
  });

  it("asks to switch network and switches on click", async () => {
    const wallet = await renderConnected(userSnapshot(), { chainId: "0x1" });
    expect(await screen.findByRole("status")).toHaveTextContent(/wrong network/i);
    await userEvent.click(screen.getByRole("button", { name: /switch to local/i }));
    await waitFor(() => expect(wallet.calls.some((c) => c.method === "wallet_switchEthereumChain")).toBe(true));
    await waitFor(() => expect(screen.queryByText(/wrong network/i)).not.toBeInTheDocument());
  });

  it("reacts to account and network changes made in MetaMask", async () => {
    const wallet = await renderConnected(userSnapshot());
    await screen.findByTitle(ADDR.user);
    act(() => wallet.emit("accountsChanged", ["0x90F79bf6EB2c4f870365E785982E1f101E93b906"]));
    expect(await screen.findByTitle("0x90F79bf6EB2c4f870365E785982E1f101E93b906")).toBeInTheDocument();
    act(() => wallet.emit("chainChanged", "0x2105"));
    expect(await screen.findByRole("button", { name: /switch to local/i })).toBeInTheDocument();
    act(() => wallet.emit("accountsChanged", []));
    expect(await screen.findByRole("button", { name: /connect metamask/i })).toBeInTheDocument();
  });

  it("targets the configured chain (Base) when switching", async () => {
    api.snapshot = userSnapshot();
    const wallet = makeFakeMetaMask({ authorised: true, chainId: "0x1" });
    render(<App config={{ ...config, chain: BASE }} ethereum={wallet} pollMs={0} />);
    expect(await screen.findByRole("button", { name: /switch to base/i })).toBeInTheDocument();
  });
});

describe("contributing", () => {
  it("validates input before any transaction", async () => {
    await renderConnected(userSnapshot());
    const input = await screen.findByLabelText(/amount/i);
    await userEvent.type(input, "10");
    expect(await screen.findByRole("alert")).toHaveTextContent(/minimum contribution is 50/i);
    await userEvent.clear(input);
    await userEvent.type(input, "6000");
    expect(await screen.findByRole("alert")).toHaveTextContent(/per-wallet limit/i);
    expect(screen.getByRole("button", { name: /contribute/i })).toBeDisabled();
    expect(api.contribute).not.toHaveBeenCalled();
  });

  it("previews the ORION to receive", async () => {
    await renderConnected(userSnapshot({}, { allowance: 10_000_000_000n }));
    await userEvent.type(await screen.findByLabelText(/amount/i), "100");
    expect(await screen.findByTestId("preview")).toHaveTextContent("50,000 ORION");
  });

  it("requires an exact approval first when the allowance is too low, then contributes", async () => {
    await renderConnected(userSnapshot());
    // once the approval is mined, the next read returns the new allowance
    api.approveUsdc.mockImplementation(async () => {
      api.snapshot = userSnapshot({}, { allowance: 250_000_000n });
      return tx("0x01");
    });
    api.contribute.mockResolvedValue(tx("0x02"));

    await userEvent.type(await screen.findByLabelText(/amount/i), "250");
    expect(screen.queryByRole("button", { name: /contribute/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /approve 250 usdc/i }));
    expect(api.approveUsdc).toHaveBeenCalledWith(expect.anything(), ADDR.usdc, ADDR.presale, 250_000_000n);

    await userEvent.click(await screen.findByRole("button", { name: /contribute/i }));
    expect(api.contribute).toHaveBeenCalledWith(expect.anything(), ADDR.presale, 250_000_000n);
  });

  it("sends the contribution when the allowance is already enough", async () => {
    await renderConnected(userSnapshot({}, { allowance: 1_000_000_000n }));
    api.contribute.mockResolvedValue(tx());
    await userEvent.type(await screen.findByLabelText(/amount/i), "250");
    await userEvent.click(screen.getByRole("button", { name: /contribute/i }));
    expect(api.contribute).toHaveBeenCalledWith(expect.anything(), ADDR.presale, 250_000_000n);
    expect(await screen.findByTestId("notice")).toHaveTextContent(/contribution: confirmed/i);
    expect(api.loadSnapshot.mock.calls.length).toBeGreaterThan(1); // refreshed after confirmation
  });

  it("caps a contribution that overshoots the hard cap and tells the user", async () => {
    await renderConnected(
      userSnapshot({ raised: 299_980_000_000n }, { allowance: 1_000_000_000n }),
    );
    api.contribute.mockResolvedValue(tx());
    await userEvent.type(await screen.findByLabelText(/amount/i), "100");
    expect(await screen.findByTestId("preview")).toHaveTextContent(/only 20 usdc fits/i);
    await userEvent.click(screen.getByRole("button", { name: /contribute/i }));
    expect(api.contribute).toHaveBeenCalledWith(expect.anything(), ADDR.presale, 20_000_000n);
  });

  it("shows a friendly message when the user rejects in MetaMask", async () => {
    await renderConnected(userSnapshot({}, { allowance: 1_000_000_000n }));
    api.contribute.mockRejectedValue({ code: 4001 });
    await userEvent.type(await screen.findByLabelText(/amount/i), "100");
    await userEvent.click(screen.getByRole("button", { name: /contribute/i }));
    expect(await screen.findByTestId("notice")).toHaveTextContent(/cancelled in wallet/i);
    expect(screen.getByRole("button", { name: /contribute/i })).toBeEnabled();
  });

  it("decodes contract errors into readable text", async () => {
    const { Interface } = await import("ethers");
    const { PRESALE_ABI } = await import("../lib/abi");
    const data = new Interface(PRESALE_ABI as unknown as string[]).encodeErrorResult("ExceedsWalletCap");
    await renderConnected(userSnapshot({}, { allowance: 1_000_000_000n }));
    api.contribute.mockRejectedValue({ data });
    await userEvent.type(await screen.findByLabelText(/amount/i), "100");
    await userEvent.click(screen.getByRole("button", { name: /contribute/i }));
    expect(await screen.findByTestId("notice")).toHaveTextContent(/per-wallet limit/i);
  });

  it("disables inputs while a transaction is pending", async () => {
    await renderConnected(userSnapshot({}, { allowance: 1_000_000_000n }));
    let release!: () => void;
    api.contribute.mockResolvedValue({ hash: "0x1", wait: () => new Promise<void>((r) => (release = r)) });
    await userEvent.type(await screen.findByLabelText(/amount/i), "100");
    await userEvent.click(screen.getByRole("button", { name: /contribute/i }));
    await waitFor(() => expect(screen.getByLabelText(/amount/i)).toBeDisabled());
    expect(screen.getByRole("button", { name: /contribute/i })).toBeDisabled();
    await act(async () => release());
    await waitFor(() => expect(screen.getByLabelText(/amount/i)).toBeEnabled());
  });
});

describe("state-specific actions", () => {
  it("active with a contribution: can withdraw", async () => {
    await renderConnected(userSnapshot({}, { contribution: 500_000_000n, claimable: 250_000n * 10n ** 18n }));
    api.withdrawContribution.mockResolvedValue(tx());
    expect(await screen.findByTestId("my-contribution")).toHaveTextContent("500 USDC");
    await userEvent.click(screen.getByRole("button", { name: /withdraw contribution/i }));
    expect(api.withdrawContribution).toHaveBeenCalledWith(expect.anything(), ADDR.presale);
  });

  it("failed: shows the refund button and calls refund", async () => {
    await renderConnected(userSnapshot({ state: PresaleState.Failed }, { contribution: 500_000_000n }));
    api.refund.mockResolvedValue(tx());
    expect(await screen.findByTestId("state-badge")).toHaveTextContent(/refunds open/i);
    expect(screen.queryByLabelText(/amount/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /refund 500 usdc/i }));
    expect(api.refund).toHaveBeenCalled();
  });

  it("failed without a contribution: no refund button", async () => {
    await renderConnected(userSnapshot({ state: PresaleState.Failed }));
    await screen.findByTestId("state-badge");
    expect(screen.queryByRole("button", { name: /refund/i })).not.toBeInTheDocument();
  });

  it("finalised: shows claim, calls claim, and hides it once claimed", async () => {
    await renderConnected(
      userSnapshot({ state: PresaleState.Finalized, genesisTokenId: 7n, genesisPool: ADDR.treasury },
        { contribution: 100_000_000n, claimable: 50_000n * 10n ** 18n }),
    );
    api.claim.mockResolvedValue(tx());
    await userEvent.click(await screen.findByRole("button", { name: /claim 50,000 orion/i }));
    expect(api.claim).toHaveBeenCalled();
  });

  it("finalised and already claimed: no claim button", async () => {
    await renderConnected(
      userSnapshot({ state: PresaleState.Finalized }, { contribution: 100_000_000n, claimed: true }),
    );
    await screen.findByTestId("state-badge");
    expect(screen.queryByRole("button", { name: /claim/i })).not.toBeInTheDocument();
  });

  it("finalizable: anyone connected can finalise; withdraw and contribute are gone", async () => {
    await renderConnected(userSnapshot({ state: PresaleState.Finalizable }, { contribution: 100_000_000n }));
    api.finalizePresale.mockResolvedValue(tx());
    expect(screen.queryByRole("button", { name: /withdraw/i })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: /finalise presale/i }));
    expect(api.finalizePresale).toHaveBeenCalledWith(expect.anything(), ADDR.presale);
  });

  it("pending: no actions and a countdown to the start", async () => {
    const now = Math.floor(Date.now() / 1000);
    await renderConnected(userSnapshot({ state: PresaleState.Pending, startTime: now + 3_700, chainTime: now }));
    expect(await screen.findByTestId("countdown")).toHaveTextContent(/starts in 1h 1m/i);
    expect(screen.queryByLabelText(/amount/i)).not.toBeInTheDocument();
  });

  it("active: countdown to the end", async () => {
    const now = Math.floor(Date.now() / 1000);
    await renderConnected(userSnapshot({ endTime: now + 90_000, chainTime: now }));
    expect(await screen.findByTestId("countdown")).toHaveTextContent(/ends in 1d/i);
  });
});

describe("transparency", () => {
  it("lists the contracts and the lock disclosure", async () => {
    await renderConnected(
      userSnapshot({ state: PresaleState.Finalized, genesisTokenId: 42n, genesisPool: ADDR.treasury }),
    );
    const section = (await screen.findByRole("heading", { name: /transparency/i })).closest("section")!;
    expect(within(section).getByText("Presale contract")).toBeInTheDocument();
    expect(within(section).getByText("#42")).toBeInTheDocument();
    expect(within(section).getByText("60%")).toBeInTheDocument();
    expect(within(section).getByText(/does not guarantee the price/i)).toBeInTheDocument();
  });

  it("links to the block explorer on public networks", async () => {
    api.snapshot = makeSnapshot();
    render(<App config={{ ...config, chain: BASE }} ethereum={undefined} pollMs={0} />);
    const link = await screen.findByRole("link", { name: /0xa513…C853/ });
    expect(link).toHaveAttribute("href", `https://basescan.org/address/${ADDR.presale}`);
  });

  it("never claims the project is risk-free", async () => {
    api.snapshot = makeSnapshot();
    const { container } = render(<App config={config} pollMs={0} />);
    await screen.findByTestId("state-badge");
    expect(container.textContent).not.toMatch(/100% safe|risk-free|rug-proof|guaranteed return/i);
    expect(container.textContent).toMatch(/lose your entire contribution/i);
  });
});

describe("loading failures", () => {
  it("shows an error when the presale cannot be read", async () => {
    api.loadSnapshot.mockRejectedValue({ code: "NETWORK_ERROR" });
    render(<App config={config} pollMs={0} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/network error/i);
  });
});
