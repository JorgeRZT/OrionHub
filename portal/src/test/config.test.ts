import { describe, expect, it } from "vitest";
import { isConfigured, loadConfig } from "../lib/config";
import { BASE, BASE_SEPOLIA } from "../lib/chains";

const A = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

describe("loadConfig", () => {
  it("defaults to Base with its public RPC and no addresses", () => {
    const c = loadConfig({});
    expect(c.chain).toBe(BASE);
    expect(c.rpcUrl).toBe(BASE.rpcUrl);
    expect(c.presale).toBeUndefined();
    expect(isConfigured(c)).toBe(false);
  });
  it("reads chain, rpc and addresses (checksummed)", () => {
    const c = loadConfig({
      VITE_CHAIN_ID: "84532",
      VITE_RPC_URL: " https://rpc.example ",
      VITE_PRESALE_ADDRESS: A.toLowerCase(),
      VITE_USDC_ADDRESS: A,
    });
    expect(c.chain).toBe(BASE_SEPOLIA);
    expect(c.rpcUrl).toBe("https://rpc.example");
    expect(c.presale).toBe(A);
    expect(c.usdc).toBe(A);
    expect(isConfigured(c)).toBe(true);
  });
  it("treats blank values as unset", () => {
    expect(loadConfig({ VITE_PRESALE_ADDRESS: "  ", VITE_CHAIN_ID: "" }).presale).toBeUndefined();
  });
  it("reads the optional spread and OPSALE addresses", () => {
    expect(loadConfig({}).spread).toBeUndefined();
    expect(loadConfig({}).opsale).toBeUndefined();
    const c = loadConfig({ VITE_SPREAD_ADDRESS: A.toLowerCase(), VITE_OPSALE_ADDRESS: A });
    expect(c.spread).toBe(A);
    expect(c.opsale).toBe(A);
    expect(() => loadConfig({ VITE_OPSALE_ADDRESS: "nope" })).toThrow(/Invalid address/);
  });

  it("reads the optional deployment block", () => {
    expect(loadConfig({}).fromBlock).toBe(0);
    expect(loadConfig({ VITE_PRESALE_DEPLOY_BLOCK: " 123456 " }).fromBlock).toBe(123456);
    expect(() => loadConfig({ VITE_PRESALE_DEPLOY_BLOCK: "-5" })).toThrow(/Invalid block/);
    expect(() => loadConfig({ VITE_PRESALE_DEPLOY_BLOCK: "12abc" })).toThrow(/Invalid block/);
  });

  it("rejects invalid addresses and unsupported chains", () => {
    expect(() => loadConfig({ VITE_PRESALE_ADDRESS: "0x123" })).toThrow(/Invalid address/);
    expect(() => loadConfig({ VITE_CHAIN_ID: "1" })).toThrow(/Unsupported chain/);
  });
});
