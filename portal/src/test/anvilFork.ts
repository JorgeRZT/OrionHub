import { spawn, type ChildProcess } from "node:child_process";
import { JsonRpcProvider, Wallet, keccak256, AbiCoder, toBeHex, zeroPadValue } from "ethers";

/** anvil's first default account. A well-known TEST key, never used on a real network. */
export const ANVIL_KEY_0 = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
export const ANVIL_KEY_1 = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d";

export interface Fork {
  provider: JsonRpcProvider;
  url: string;
  stop: () => void;
}

/** Starts anvil forking Base mainnet on a random port. */
export async function startFork(rpc: string): Promise<Fork> {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const proc: ChildProcess = spawn("anvil", ["--fork-url", rpc, "--port", String(port), "--silent", "--chain-id", "8453"], { stdio: "ignore" });
  const url = `http://127.0.0.1:${port}`;
  const provider = new JsonRpcProvider(url, 8453, { staticNetwork: true, cacheTimeout: -1, pollingInterval: 100 });
  for (let i = 0; i < 100; i++) {
    try {
      await provider.getBlockNumber();
      return { provider, url, stop: () => proc.kill() };
    } catch {
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  proc.kill();
  throw new Error("anvil did not start");
}

export function wallet(provider: JsonRpcProvider, key = ANVIL_KEY_0): Wallet {
  return new Wallet(key, provider);
}

/** Gives `account` USDC on the fork by writing the FiatToken balance mapping (slot 9) directly. */
export async function setUsdcBalance(provider: JsonRpcProvider, usdc: string, account: string, amount: bigint): Promise<void> {
  const slot = keccak256(AbiCoder.defaultAbiCoder().encode(["address", "uint256"], [account, 9]));
  await provider.send("anvil_setStorageAt", [usdc, slot, zeroPadValue(toBeHex(amount), 32)]);
}

/** A brand-new funded account, so a test never inherits balances from an earlier one. */
export async function freshAccount(provider: JsonRpcProvider): Promise<Wallet> {
  const w = new Wallet(Wallet.createRandom().privateKey, provider);
  await provider.send("anvil_setBalance", [w.address, toBeHex(10n ** 21n)]);
  return w;
}
