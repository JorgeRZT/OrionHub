// @vitest-environment node
/**
 * End-to-end test of the portal's contract layer against the REAL ORION contracts running on a local anvil node.
 * MetaMask is emulated by an EIP-1193 provider that forwards to anvil (whose accounts are unlocked), so the same
 * code path as the browser (BrowserProvider -> signer -> contract) is exercised.
 *
 * Requires `anvil` and `forge` on the PATH (skipped otherwise).
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { BrowserProvider, Contract, JsonRpcProvider, Wallet, getAddress, type Signer } from "ethers";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { describeError } from "../lib/errors";
import {
  approveUsdc, claim, contribute, finalizePresale, loadSnapshot, refund, withdrawContribution,
} from "../lib/presale";
import { PresaleState } from "../lib/state";
import { rankBuyers, rankOf, scanContributors } from "../lib/leaderboard";
import { presaleContract } from "../lib/presale";
import {
  approveToken, loadTokenInfo, MAX_RECIPIENTS_PER_TX, NotATokenError, planDistribution, sendNativeBatch, sendTokenBatch,
  spreadContract,
} from "../lib/spread";
import { ensureChain, type Eip1193Provider } from "../lib/wallet";
import { LOCAL } from "../lib/chains";

const PORT = 8598;
const RPC = `http://127.0.0.1:${PORT}`;
const CONTRACTS = resolve(__dirname, "../../../contracts");
// The public, well-known private key of anvil account #0 (a local test chain; it never holds real funds).
const DEPLOYER_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

const hasTools =
  spawnSync("anvil", ["--version"]).status === 0 && spawnSync("forge", ["--version"]).status === 0;

let anvil: ChildProcess | undefined;
let rpc: JsonRpcProvider;
let dep: Record<string, any>;

async function jsonRpc(method: string, params: unknown[] = []): Promise<any> {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const body = await res.json();
  if (body.error) throw Object.assign(new Error(body.error.message), { code: body.error.code, data: body.error.data });
  return body.result;
}

/** MetaMask look-alike backed by anvil. `from` accounts must be unlocked or impersonated. */
function metamaskFor(account: string): Eip1193Provider {
  return {
    request: async ({ method, params }) => {
      switch (method) {
        case "eth_requestAccounts":
        case "eth_accounts":
          return [account];
        case "wallet_switchEthereumChain":
          return null;
        default:
          return jsonRpc(method, (params as unknown[]) ?? []);
      }
    },
  };
}

async function signerFor(account: string): Promise<Signer> {
  await jsonRpc("anvil_impersonateAccount", [account]);
  await jsonRpc("anvil_setBalance", [account, "0x56BC75E2D63100000"]); // 100 ETH
  const provider = new BrowserProvider(metamaskFor(account), "any", { cacheTimeout: -1 });
  provider.pollingInterval = 25; // ethers polls every 4s by default; anvil mines instantly
  return provider.getSigner();
}

/**
 * anvil only mines when a transaction arrives, while ethers waits for a NEW block to confirm a transaction whose
 * receipt it cached as "latest". On a real chain blocks keep coming; here we mine one explicitly.
 */
async function mined(sent: Promise<{ wait(): Promise<unknown> }>) {
  const tx = await sent;
  await jsonRpc("evm_mine");
  return tx.wait();
}

async function warpTo(timestamp: number) {
  await jsonRpc("evm_setNextBlockTimestamp", [timestamp]);
  await jsonRpc("evm_mine");
}

async function fundAndApprove(signer: Signer, amount: bigint) {
  const usdc = new Contract(dep.usdc, ["function mint(address,uint256)", "function approve(address,uint256) returns (bool)"], signer);
  await mined(usdc.mint(await signer.getAddress(), amount));
  await mined(approveUsdc(signer, dep.usdc, dep.presale, amount));
}

/** Raises `total` USDC from fresh wallets (max 5,000 each). */
async function raiseFromCrowd(total: bigint) {
  let remaining = total;
  while (remaining > 0n) {
    const chunk = remaining > 5_000_000_000n ? 5_000_000_000n : remaining;
    const signer = await signerFor(Wallet.createRandom().address);
    await fundAndApprove(signer, chunk);
    await mined(contribute(signer, dep.presale, chunk));
    remaining -= chunk;
  }
}

/** Asserts that `sent` fails and that the portal's error decoder turns it into a message matching `pattern`. */
async function expectFriendlyError(sent: Promise<unknown>, pattern: RegExp) {
  let message: string | undefined;
  let lastRaw: unknown;
  try {
    await sent;
  } catch (e) {
    message = describeError(e);
    lastRaw = e;
  }
  expect(message, "the call should have been rejected").toBeDefined();
  expect(message, `raw error: ${JSON.stringify(lastRaw, (_k, v) => (typeof v === "bigint" ? v.toString() : v)).slice(0, 400)}`).toMatch(pattern);
}

const snapshot = (account?: string) => loadSnapshot(rpc, dep.presale, account);

describe.skipIf(!hasTools)("portal ↔ real contracts on anvil", () => {
  let user: Signer;
  let userAddr: string;
  let cleanState: string;

  beforeAll(async () => {
    anvil = spawn("anvil", ["--port", String(PORT), "--silent"], { stdio: "ignore" });
    for (let i = 0; i < 50; i++) {
      try { await jsonRpc("eth_chainId"); break; } catch { await new Promise((r) => setTimeout(r, 200)); }
    }
    const out = spawnSync(
      "forge",
      ["script", "script/DeployLocal.s.sol:DeployLocal", "--rpc-url", RPC, "--broadcast", "--private-key", DEPLOYER_KEY],
      { cwd: CONTRACTS, encoding: "utf8" },
    );
    if (out.status !== 0) throw new Error(`deploy failed:\n${out.stdout}\n${out.stderr}`);
    dep = JSON.parse(readFileSync(resolve(CONTRACTS, "deployments/local.json"), "utf8"));
    rpc = new JsonRpcProvider(RPC, undefined, { staticNetwork: true, cacheTimeout: -1 });
    rpc.pollingInterval = 25;

    userAddr = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
    user = await signerFor(userAddr);
    cleanState = await jsonRpc("evm_snapshot");
  }, 180_000);

  afterAll(() => {
    anvil?.kill();
  });

  async function reset() {
    await jsonRpc("evm_revert", [cleanState]);
    cleanState = await jsonRpc("evm_snapshot");
  }

  it("reads the deployed configuration", async () => {
    const s = await snapshot(userAddr);
    expect(s.state).toBe(PresaleState.Pending);
    expect(s.softCap).toBe(100_000_000_000n);
    expect(s.hardCap).toBe(300_000_000_000n);
    expect(s.minContribution).toBe(50_000_000n);
    expect(s.maxContribution).toBe(5_000_000_000n);
    expect(s.priceUsdcPerOrion).toBe(2000n);
    expect(s.liquidityBps).toBe(6000);
    expect(s.usdc.toLowerCase()).toBe(dep.usdc.toLowerCase());
    expect(s.orion.toLowerCase()).toBe(dep.orion.toLowerCase());
    expect(s.locker.toLowerCase()).toBe(dep.locker.toLowerCase());
    expect(s.user).toMatchObject({ contribution: 0n, claimed: false, claimable: 0n });
    expect(s.startTime).toBe(dep.startTime);
    expect(s.endTime).toBe(dep.endTime);
  });

  it("emulated MetaMask can switch chain through the wallet helper", async () => {
    await expect(ensureChain(metamaskFor(userAddr), LOCAL)).resolves.toBeUndefined();
  });

  it("rejects contributions before the start with a readable message", async () => {
    await fundAndApprove(user, 100_000_000n);
    await expectFriendlyError(contribute(user, dep.presale, 100_000_000n), /not available right now.*Not started/i);
  });

  it("happy path: contribute, withdraw, contribute, finalise, claim", async () => {
    await warpTo(dep.startTime + 1);
    let s = await snapshot(userAddr);
    expect(s.state).toBe(PresaleState.Active);

    // below the minimum / above the wallet cap map to friendly errors
    await expectFriendlyError(contribute(user, dep.presale, 49_999_999n), /below the minimum/i);
    await fundAndApprove(user, 6_000_000_000n);
    await expectFriendlyError(contribute(user, dep.presale, 5_000_000_001n), /per-wallet limit/i);

    await mined(contribute(user, dep.presale, 1_000_000_000n));
    s = await snapshot(userAddr);
    expect(s.raised).toBe(1_000_000_000n);
    expect(s.user).toMatchObject({ contribution: 1_000_000_000n, claimable: 500_000n * 10n ** 18n });

    await mined(withdrawContribution(user, dep.presale));
    s = await snapshot(userAddr);
    expect(s.raised).toBe(0n);
    expect(s.user?.contribution).toBe(0n);

    await mined(contribute(user, dep.presale, 1_000_000_000n));
    await raiseFromCrowd(99_000_000_000n); // reach the 100,000 USDC soft cap exactly

    // reaching the soft cap does not end the sale early
    expect((await snapshot()).state).toBe(PresaleState.Active);
    await expectFriendlyError(finalizePresale(user, dep.presale), /not available right now/i);

    await warpTo(dep.endTime + 1);
    s = await snapshot(userAddr);
    expect(s.state).toBe(PresaleState.Finalizable);
    await expectFriendlyError(withdrawContribution(user, dep.presale), /not available right now/i);

    // anyone can finalise: a random account with no stake does it
    const stranger = await signerFor(Wallet.createRandom().address);
    await mined(finalizePresale(stranger, dep.presale));

    s = await snapshot(userAddr);
    expect(s.state).toBe(PresaleState.Finalized);
    expect(s.genesisTokenId).toBeGreaterThan(0n);
    expect(s.genesisPool).not.toBe("0x0000000000000000000000000000000000000000");

    // the position NFT is in the locker
    const pm = new Contract(dep.positionManager, ["function ownerOf(uint256) view returns (address)"], rpc);
    expect((await pm.ownerOf(s.genesisTokenId)).toLowerCase()).toBe(dep.locker.toLowerCase());
    const locker = new Contract(dep.locker, ["function isLocked(uint256) view returns (bool)"], rpc);
    expect(await locker.isLocked(s.genesisTokenId)).toBe(true);

    // treasury got 40% of the raise
    const usdc = new Contract(dep.usdc, ["function balanceOf(address) view returns (uint256)"], rpc);
    expect(await usdc.balanceOf("0x70997970C51812dc3A010C7d01b50e0d17dc79C8")).toBe(40_000_000_000n);

    // refund is not possible after success
    await expectFriendlyError(refund(user, dep.presale), /not available right now.*Completed/i);

    // claim
    await mined(claim(user, dep.presale));
    const orion = new Contract(dep.orion, ["function balanceOf(address) view returns (uint256)"], rpc);
    expect(await orion.balanceOf(userAddr)).toBe(500_000n * 10n ** 18n);
    s = await snapshot(userAddr);
    expect(s.user).toMatchObject({ claimed: true, claimable: 0n });
    await expectFriendlyError(claim(user, dep.presale), /already claimed/i);
  });

  it("failure path: below the soft cap everyone can refund", async () => {
    await reset();
    await warpTo(dep.startTime + 1);
    await fundAndApprove(user, 2_000_000_000n);
    await mined(contribute(user, dep.presale, 2_000_000_000n));

    await warpTo(dep.endTime + 1);
    let s = await snapshot(userAddr);
    expect(s.state).toBe(PresaleState.Failed);

    await expectFriendlyError(finalizePresale(user, dep.presale), /not available right now.*Failed/i);

    await mined(refund(user, dep.presale));
    const usdc = new Contract(dep.usdc, ["function balanceOf(address) view returns (uint256)"], rpc);
    expect(await usdc.balanceOf(userAddr)).toBe(2_000_000_000n);
    s = await snapshot(userAddr);
    expect(s.user?.contribution).toBe(0n);
    await expectFriendlyError(refund(user, dep.presale), /no contribution/i);
  });

  it("emergency window: a sale nobody finalises stays finalisable for a full year, then becomes refundable", async () => {
    await reset();
    await warpTo(dep.startTime + 1);
    await raiseFromCrowd(100_000_000_000n);
    const fan = await signerFor(Wallet.createRandom().address);
    await fundAndApprove(fan, 100_000_000n);
    await mined(contribute(fan, dep.presale, 100_000_000n));

    await warpTo(dep.endTime + 1);
    const s = await snapshot();
    expect(s.state).toBe(PresaleState.Finalizable);
    expect(s.finalizationDeadline - s.endTime).toBe(365 * 86_400); // the window is a year, not 30 days

    await warpTo(dep.endTime + 31 * 86_400);
    expect((await snapshot()).state).toBe(PresaleState.Finalizable); // 30 days is no longer a deadline
    await warpTo(s.finalizationDeadline + 1);
    expect((await snapshot()).state).toBe(PresaleState.Failed);

    await mined(refund(fan, dep.presale));
    const usdc = new Contract(dep.usdc, ["function balanceOf(address) view returns (uint256)"], rpc);
    expect(await usdc.balanceOf(await fan.getAddress())).toBe(100_000_000n);
  });

  it("the live ORION supply read by the portal is the fixed supply", async () => {
    await reset();
    expect((await snapshot()).orionSupply).toBe(1_000_000_000n * 10n ** 18n);
  });

  it("hard cap ends the sale early and caps the last contribution", async () => {
    await reset();
    await warpTo(dep.startTime + 1);
    await raiseFromCrowd(299_980_000_000n);
    const last = await signerFor(Wallet.createRandom().address);
    await fundAndApprove(last, 100_000_000n);
    await mined(contribute(last, dep.presale, 100_000_000n));

    const s = await snapshot(await last.getAddress());
    expect(s.raised).toBe(300_000_000_000n);
    expect(s.user?.contribution).toBe(20_000_000n);
    expect(s.state).toBe(PresaleState.Finalizable); // before endTime
    expect(s.user?.usdcBalance).toBe(80_000_000n); // the excess was never pulled
  });

  it("the allowance the portal requests is exactly the amount, never unlimited", async () => {
    await reset();
    await warpTo(dep.startTime + 1);
    const u = await signerFor(Wallet.createRandom().address);
    await fundAndApprove(u, 123_000_000n);
    const s = await snapshot(await u.getAddress());
    expect(s.user?.allowance).toBe(123_000_000n);
  });

  it("leaderboard: ranks real buyers from on-chain events and reacts to withdrawals and top-ups", async () => {
    await reset();
    await warpTo(dep.startTime + 1);
    const whale = await signerFor(Wallet.createRandom().address);
    const mid = await signerFor(Wallet.createRandom().address);
    const small = await signerFor(Wallet.createRandom().address);
    const quitter = await signerFor(Wallet.createRandom().address);
    const [whaleAddr, midAddr, smallAddr, quitterAddr] = await Promise.all([whale, mid, small, quitter].map((s) => s.getAddress()));

    for (const [signer, amount] of [[whale, 4_000_000_000n], [mid, 1_000_000_000n], [small, 60_000_000n], [quitter, 3_000_000_000n]] as const) {
      await fundAndApprove(signer, 5_000_000_000n);
      await mined(contribute(signer, dep.presale, amount));
    }
    // mid contributes a second time (one buyer, two events) and the quitter withdraws everything
    await mined(contribute(mid, dep.presale, 1_500_000_000n));
    await mined(withdrawContribution(quitter, dep.presale));

    const scan = await scanContributors(rpc, dep.presale, 0);
    expect(scan.addresses).toHaveLength(4); // one entry per wallet, no duplicates
    expect(scan.scannedTo).toBe(await rpc.getBlockNumber());

    const contract = presaleContract(dep.presale, rpc);
    const ranking = await rankBuyers(scan.addresses, (a) => contract.contributions(a) as Promise<bigint>);

    expect(ranking.map((b) => b.address)).toEqual([whaleAddr, midAddr, smallAddr]); // the quitter dropped out
    expect(ranking.map((b) => b.contribution)).toEqual([4_000_000_000n, 2_500_000_000n, 60_000_000n]);
    expect(rankOf(ranking, midAddr.toLowerCase())).toBe(2);
    expect(rankOf(ranking, quitterAddr)).toBeUndefined();

    // the ranking follows the contract: mid tops up beyond the whale
    await mined(contribute(mid, dep.presale, 2_000_000_000n));
    const again = await scanContributors(rpc, dep.presale, scan.scannedTo - 20);
    expect(again.addresses).toContain(midAddr);
    const reranked = await rankBuyers(scan.addresses, (a) => contract.contributions(a) as Promise<bigint>);
    expect(reranked[0]).toEqual({ address: midAddr, contribution: 4_500_000_000n });
  });

  // ------------------------------------------------------------------ Orion Spread on the real contract

  const wallets = (n: number, offset = 0) => Array.from({ length: n }, (_, i) => getAddress("0x" + (0x7000 + offset + i).toString(16).padStart(40, "0")));
  const balanceOf = (token: string, who: string) => new Contract(token, ["function balanceOf(address) view returns (uint256)"], rpc).balanceOf(who) as Promise<bigint>;

  it("spread: the limit in the portal equals the limit of the deployed contract", async () => {
    expect(await spreadContract(dep.spread, rpc).MAX_RECIPIENTS()).toBe(BigInt(MAX_RECIPIENTS_PER_TX));
  });

  it("spread: reads token info and refuses something that is not a token", async () => {
    const info = await loadTokenInfo(rpc, dep.usdc, userAddr, dep.spread);
    expect(info).toMatchObject({ symbol: "USDC", decimals: 6, allowance: 0n });
    await expect(loadTokenInfo(rpc, userAddr, userAddr, dep.spread)).rejects.toBeInstanceOf(NotATokenError);
  });

  it("spread: splits a real ERC-20 equally, takes only what it sends and never holds funds", async () => {
    await reset();
    const sender = await signerFor(Wallet.createRandom().address);
    const senderAddr = await sender.getAddress();
    const usdc = new Contract(dep.usdc, ["function mint(address,uint256)"], sender);
    await mined(usdc.mint(senderAddr, 1_000_000_000n)); // 1,000 USDC

    const list = wallets(7);
    const plan = planDistribution(100_000_000n, list); // 100 USDC / 7
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;

    await mined(approveToken(sender, dep.usdc, dep.spread, plan.spent));
    expect((await loadTokenInfo(rpc, dep.usdc, senderAddr, dep.spread)).allowance).toBe(plan.spent); // exact, not unlimited
    await mined(sendTokenBatch(sender, dep.spread, dep.usdc, plan.batches[0]));

    for (const w of list) expect(await balanceOf(dep.usdc, w)).toBe(plan.perWallet);
    expect(await balanceOf(dep.usdc, senderAddr)).toBe(1_000_000_000n - plan.spent);
    expect(plan.remainder).toBe(100_000_000n % 7n);
    expect(await balanceOf(dep.usdc, dep.spread)).toBe(0n);
    expect((await loadTokenInfo(rpc, dep.usdc, senderAddr, dep.spread)).allowance).toBe(0n); // consumed
  });

  it("spread: sends 650 wallets as three real transactions with the same amount for everyone", async () => {
    await reset();
    const sender = await signerFor(Wallet.createRandom().address);
    const senderAddr = await sender.getAddress();
    await mined(new Contract(dep.usdc, ["function mint(address,uint256)"], sender).mint(senderAddr, 10_000_000_000n));

    const list = wallets(650, 5_000);
    const plan = planDistribution(6_500_000_003n, list);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.batches.map((b) => b.recipients.length)).toEqual([300, 300, 50]);

    await mined(approveToken(sender, dep.usdc, dep.spread, plan.spent));
    for (const batch of plan.batches) await mined(sendTokenBatch(sender, dep.spread, dep.usdc, batch));

    for (const w of [list[0], list[299], list[300], list[599], list[600], list[649]]) {
      expect(await balanceOf(dep.usdc, w)).toBe(plan.perWallet);
    }
    expect(await balanceOf(dep.usdc, senderAddr)).toBe(10_000_000_000n - plan.spent);
    expect(await balanceOf(dep.usdc, dep.spread)).toBe(0n);
  });

  it("spread: splits the native currency and refunds nothing because the portal sends exact multiples", async () => {
    await reset();
    const sender = await signerFor(Wallet.createRandom().address);
    const list = wallets(4, 9_000);
    const plan = planDistribution(1_000_000_000_000_000_003n, list); // not divisible by 4
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const before = await rpc.getBalance(await sender.getAddress());

    const receipt = await (await mined(sendNativeBatch(sender, dep.spread, plan.batches[0]))) as { gasUsed: bigint; gasPrice: bigint } | null;
    for (const w of list) expect(await rpc.getBalance(w)).toBe(plan.perWallet);
    const after = await rpc.getBalance(await sender.getAddress());
    expect(before - after - (receipt ? receipt.gasUsed * receipt.gasPrice : 0n)).toBe(plan.spent);
    expect(await rpc.getBalance(dep.spread)).toBe(0n);
  });

  it("spread: turns real contract reverts into readable messages", async () => {
    await reset();
    const sender = await signerFor(Wallet.createRandom().address);
    const senderAddr = await sender.getAddress();
    await mined(new Contract(dep.usdc, ["function mint(address,uint256)"], sender).mint(senderAddr, 1_000_000_000n));
    const good = wallets(3, 20_000);

    // not approved
    await expectFriendlyError(sendTokenBatch(sender, dep.spread, dep.usdc, { index: 0, recipients: good, amount: 3_000_000n }), /allowance is too low/i);

    await mined(approveToken(sender, dep.usdc, dep.spread, 1_000_000_000n));
    // zero address inside the list, reported with a 1-based position
    const withZero = [good[0], "0x0000000000000000000000000000000000000000", good[2]];
    await expectFriendlyError(sendTokenBatch(sender, dep.spread, dep.usdc, { index: 0, recipients: withZero, amount: 3_000_000n }), /recipient number 2 of this batch is the zero address/i);
    // too many recipients for one transaction
    await expectFriendlyError(sendTokenBatch(sender, dep.spread, dep.usdc, { index: 0, recipients: wallets(301, 30_000), amount: 301_000_000n }), /too many recipients.*301/i);
    // the contract itself as a recipient
    await expectFriendlyError(sendTokenBatch(sender, dep.spread, dep.usdc, { index: 0, recipients: [dep.spread, good[0]], amount: 2_000_000n }), /number 1 of this batch cannot receive/i);
    // nothing moved
    expect(await balanceOf(dep.usdc, good[0])).toBe(0n);
    expect(await balanceOf(dep.usdc, senderAddr)).toBe(1_000_000_000n);
  });
}, 300_000);
