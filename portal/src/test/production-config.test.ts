// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getAddress } from "ethers";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS build script
import { buildHeaders } from "../../scripts/headers.mjs";
import { loadConfig } from "../lib/config";
import { DEPLOYED } from "../content";

const root = resolve(__dirname, "../..");
// `.env.production` is a local, untracked copy; the tracked, public reference is `.env.example`.
const file = existsSync(resolve(root, ".env.production")) ? ".env.production" : ".env.example";
const raw = readFileSync(resolve(root, file), "utf8");
const env: Record<string, string> = Object.fromEntries(
  raw.split("\n").filter((l) => l.trim() && !l.trim().startsWith("#")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);

describe(`production configuration (portal/${file})`, () => {
  it("contains only public VITE_ variables and no secret", () => {
    expect(Object.keys(env).length).toBeGreaterThan(0);
    for (const k of Object.keys(env)) expect(k).toMatch(/^VITE_[A-Z_]+$/);
    const settings = raw.split("\n").filter((l) => l.trim() && !l.trim().startsWith("#")).join("\n"); // ignore comments
    expect(settings).not.toMatch(/INFURA|PRIVATE|SECRET|DEPLOYER|API_?KEY|mnemonic/i);
    expect(settings).not.toMatch(/0x[0-9a-fA-F]{64}\b/); // nothing shaped like a private key
    expect(settings).not.toMatch(/infura|alchemy|quicknode/i); // no paid RPC (and its key) in a public bundle
  });

  it("targets Base mainnet and loads as a valid app configuration", () => {
    const c = loadConfig(env);
    expect(c.chain.id).toBe(8453);
    expect(c.spread).toBe(getAddress(DEPLOYED.spread.address));
    expect(c.usdc).toBe("0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913");
    expect(c.rpcUrl).toBe("https://mainnet.base.org"); // the public RPC, so no key is exposed
  });

  it("the deployed address is a checksummed, non-zero address on the same chain", () => {
    expect(DEPLOYED.spread.chainId).toBe(8453);
    expect(DEPLOYED.spread.address).toBe(getAddress(DEPLOYED.spread.address));
    expect(DEPLOYED.spread.tx).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it("the Content Security Policy allows exactly the RPC the site uses", () => {
    expect(buildHeaders(env)).toContain("connect-src 'self' https://mainnet.base.org");
  });

  it("the root .gitignore keeps every .env out and only tracks the .env.example files", () => {
    const ignore = readFileSync(resolve(root, "../.gitignore"), "utf8").split("\n");
    expect(ignore).toContain(".env");
    expect(ignore).toContain(".env.*");
    expect(ignore).toContain("!.env.example");
    expect(ignore).not.toContain("!portal/.env.production");
  });

  it("the root .env.example documents the deploy variables without any value", () => {
    const rootExample = readFileSync(resolve(root, "../.env.example"), "utf8");
    const lines = rootExample.split("\n").filter((l) => l.trim() && !l.startsWith("#"));
    expect(lines.map((l) => l.split("=")[0])).toEqual(["TOOLS_DEPLOYER", "INFURA_API_KEY"]);
    expect(lines.find((l) => l.startsWith("TOOLS_DEPLOYER"))).toBe("TOOLS_DEPLOYER=0x");
    expect(lines.find((l) => l.startsWith("INFURA_API_KEY"))).toBe("INFURA_API_KEY=");
    expect(rootExample).not.toMatch(/0x[0-9a-fA-F]{64}/);
  });
});

/**
 * Optional, needs the network: `RUN_ONLINE=1 npx vitest run src/test/production-config.test.ts`.
 * Confirms the code at the published address is exactly the build in contracts/out.
 */
describe.skipIf(!process.env.RUN_ONLINE)("the deployed contract on Base (online)", () => {
  async function rpc(method: string, params: unknown[]) {
    const r = await fetch("https://mainnet.base.org", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    return (await r.json()).result as string;
  }

  it("runs the same bytecode as the build and exposes the documented limit", async () => {
    const artifact = JSON.parse(readFileSync(resolve(root, "../contracts/out/OrionSpread.sol/OrionSpread.json"), "utf8"));
    const onChain = await rpc("eth_getCode", [DEPLOYED.spread.address, "latest"]);
    expect(onChain.toLowerCase()).toBe(artifact.deployedBytecode.object.toLowerCase());
    const limit = await rpc("eth_call", [{ to: DEPLOYED.spread.address, data: "0xa6980ce2" }, "latest"]);
    expect(BigInt(limit)).toBe(300n);
  });
});
