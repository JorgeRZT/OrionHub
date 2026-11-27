import { describe, expect, it, vi } from "vitest";
import { BASE, BASE_SEPOLIA, LOCAL, chainById, explorerAddressUrl, explorerTxUrl } from "../lib/chains";
import {
  ensureChain, getAccounts, getChainId, getInjectedProvider, requestAccounts, type Eip1193Provider,
} from "../lib/wallet";

function fake(handler: (method: string, params?: unknown) => unknown): Eip1193Provider & { calls: [string, unknown][] } {
  const calls: [string, unknown][] = [];
  return {
    calls,
    request: vi.fn(async ({ method, params }) => {
      calls.push([method, params]);
      return handler(method, params);
    }),
  };
}

describe("chains", () => {
  it("has the right Base parameters (MetaMask requires lowercase hex)", () => {
    expect(BASE.id).toBe(8453);
    expect(BASE.hexId).toBe("0x2105");
    expect(BASE_SEPOLIA.hexId).toBe("0x14a34");
    expect(LOCAL.hexId).toBe("0x7a69");
    for (const c of [BASE, BASE_SEPOLIA, LOCAL]) expect(c.hexId).toBe("0x" + c.id.toString(16));
  });
  it("looks chains up and builds explorer links", () => {
    expect(chainById(8453)).toBe(BASE);
    expect(chainById(1)).toBeUndefined();
    expect(explorerAddressUrl(BASE, "0xabc")).toBe("https://basescan.org/address/0xabc");
    expect(explorerTxUrl(BASE, "0xdef")).toBe("https://basescan.org/tx/0xdef");
    expect(explorerAddressUrl(LOCAL, "0xabc")).toBeUndefined();
  });
});

describe("getInjectedProvider", () => {
  it("returns undefined without a wallet", () => {
    expect(getInjectedProvider({})).toBeUndefined();
    expect(getInjectedProvider(undefined)).toBeUndefined();
  });
  it("returns window.ethereum", () => {
    const eth = fake(() => null);
    expect(getInjectedProvider({ ethereum: eth })).toBe(eth);
  });
  it("prefers MetaMask when several wallets are injected", () => {
    const other = fake(() => null);
    const mm = Object.assign(fake(() => null), { isMetaMask: true });
    const eth = Object.assign(fake(() => null), { providers: [other, mm] });
    expect(getInjectedProvider({ ethereum: eth })).toBe(mm);
  });
  it("falls back to the first wallet when none is MetaMask", () => {
    const a = fake(() => null);
    const b = fake(() => null);
    const eth = Object.assign(fake(() => null), { providers: [a, b] });
    expect(getInjectedProvider({ ethereum: eth })).toBe(a);
  });
});

describe("accounts and chain id", () => {
  it("reads accounts without prompting", async () => {
    const p = fake((m) => (m === "eth_accounts" ? ["0xabc"] : null));
    expect(await getAccounts(p)).toEqual(["0xabc"]);
    expect(p.calls[0][0]).toBe("eth_accounts");
  });
  it("requests accounts", async () => {
    const p = fake(() => ["0xabc", "0xdef"]);
    expect(await requestAccounts(p)).toEqual(["0xabc", "0xdef"]);
    expect(p.calls[0][0]).toBe("eth_requestAccounts");
  });
  it("throws when the wallet exposes no account", async () => {
    await expect(requestAccounts(fake(() => []))).rejects.toThrow(/No account/);
  });
  it("parses the hex chain id", async () => {
    expect(await getChainId(fake(() => "0x2105"))).toBe(8453);
  });
});

describe("ensureChain", () => {
  it("switches directly when the wallet knows the chain", async () => {
    const p = fake(() => null);
    await ensureChain(p, BASE);
    expect(p.calls).toEqual([["wallet_switchEthereumChain", [{ chainId: "0x2105" }]]]);
  });

  it("adds the chain on 4902 and then switches", async () => {
    let first = true;
    const p = fake((m) => {
      if (m === "wallet_switchEthereumChain" && first) {
        first = false;
        throw { code: 4902 };
      }
      return null;
    });
    await ensureChain(p, BASE);
    expect(p.calls.map((c) => c[0])).toEqual([
      "wallet_switchEthereumChain", "wallet_addEthereumChain", "wallet_switchEthereumChain",
    ]);
    const add = p.calls[1][1] as [Record<string, unknown>];
    expect(add[0]).toMatchObject({
      chainId: "0x2105",
      chainName: "Base",
      rpcUrls: ["https://mainnet.base.org"],
      blockExplorerUrls: ["https://basescan.org"],
      nativeCurrency: { symbol: "ETH", decimals: 18 },
    });
  });

  it("recognises the nested MetaMask 4902 shape", async () => {
    let first = true;
    const p = fake((m) => {
      if (m === "wallet_switchEthereumChain" && first) {
        first = false;
        throw { data: { originalError: { code: 4902 } } };
      }
      return null;
    });
    await ensureChain(p, BASE_SEPOLIA);
    expect(p.calls.map((c) => c[0])).toContain("wallet_addEthereumChain");
  });

  it("omits explorer URLs for chains without one", async () => {
    let first = true;
    const p = fake((m) => {
      if (m === "wallet_switchEthereumChain" && first) {
        first = false;
        throw { code: 4902 };
      }
      return null;
    });
    await ensureChain(p, LOCAL);
    const add = p.calls[1][1] as [Record<string, unknown>];
    expect(add[0].blockExplorerUrls).toBeUndefined();
  });

  it("propagates a user rejection without adding the chain", async () => {
    const p = fake(() => {
      throw { code: 4001 };
    });
    await expect(ensureChain(p, BASE)).rejects.toMatchObject({ code: 4001 });
    expect(p.calls).toHaveLength(1);
  });

  it("propagates a rejection of the add request", async () => {
    const p = fake((m) => {
      if (m === "wallet_switchEthereumChain") throw { code: 4902 };
      throw { code: 4001 };
    });
    await expect(ensureChain(p, BASE)).rejects.toMatchObject({ code: 4001 });
  });
});
