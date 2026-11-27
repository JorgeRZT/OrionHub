import { Interface, getAddress, zeroPadValue } from "ethers";
import { describe, expect, it, vi } from "vitest";
import { PRESALE_ABI } from "../lib/abi";
import { rankBuyers, rankOf, scanContributors, sortBuyers, type Buyer } from "../lib/leaderboard";

const PRESALE = "0xa513E6E4b8f2a923D98304ec87F64353C4D5C853";
const A = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const B = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const C = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
const topic = new Interface(PRESALE_ABI as unknown as string[]).getEvent("Contributed")!.topicHash;

const log = (account: string) => ({ topics: [topic, zeroPadValue(account, 32)] });

function fakeProvider(logsFor: (from: number, to: number) => { topics: string[] }[], latest = 1_000) {
  return {
    getBlockNumber: vi.fn(async () => latest),
    getLogs: vi.fn(async (f: { fromBlock: number; toBlock: number }) => logsFor(f.fromBlock, f.toBlock)),
    call: vi.fn(),
  } as never;
}

describe("scanContributors", () => {
  it("returns each contributor once, checksummed, even if they contributed several times", async () => {
    const p = fakeProvider(() => [log(A.toLowerCase()), log(B), log(A), log(A)]);
    const r = await scanContributors(p, PRESALE, 0);
    expect(r.addresses.sort()).toEqual([A, B].sort());
    expect(r.addresses.every((a) => a === getAddress(a))).toBe(true);
    expect(r.scannedTo).toBe(1_000);
  });

  it("filters by the presale address and the Contributed topic only", async () => {
    const p = fakeProvider(() => []);
    await scanContributors(p, PRESALE, 5, 50);
    expect((p as unknown as { getLogs: ReturnType<typeof vi.fn> }).getLogs).toHaveBeenCalledWith({
      address: PRESALE, topics: [topic], fromBlock: 5, toBlock: 50,
    });
  });

  it("falls back to block chunks when the RPC rejects a wide range", async () => {
    const p = fakeProvider((from, to) => {
      if (to - from + 1 > 9_000) throw new Error("query exceeds max block range");
      return from <= 12_000 && 12_000 <= to ? [log(C)] : from === 0 ? [log(A)] : [];
    }, 25_000);
    const r = await scanContributors(p, PRESALE, 0);
    expect(r.addresses.sort()).toEqual([A, C].sort());
    const calls = (p as unknown as { getLogs: ReturnType<typeof vi.fn> }).getLogs.mock.calls.map((c) => c[0] as { fromBlock: number; toBlock: number });
    expect(calls.length).toBe(1 + 3); // the rejected wide query plus 25,001 blocks in chunks of 9,000
    expect(Math.max(...calls.slice(1).map((c) => c.toBlock - c.fromBlock + 1))).toBeLessThanOrEqual(9_000);
    expect(calls.at(-1)!.toBlock).toBe(25_000);
  });

  it("does not hide a real failure of a small range behind chunking", async () => {
    const p = fakeProvider(() => { throw new Error("boom"); }, 100);
    await expect(scanContributors(p, PRESALE, 0)).rejects.toThrow("boom");
  });

  it("propagates a failure inside a chunk", async () => {
    const p = fakeProvider((from, to) => {
      if (to - from + 1 > 9_000) throw new Error("range");
      if (from > 9_000) throw new Error("chunk failed");
      return [];
    }, 30_000);
    await expect(scanContributors(p, PRESALE, 0)).rejects.toThrow("chunk failed");
  });

  it("returns nothing when the start is after the latest block", async () => {
    const p = fakeProvider(() => [log(A)], 10);
    expect(await scanContributors(p, PRESALE, 50)).toEqual({ addresses: [], scannedTo: 49 });
  });
});

describe("rankBuyers", () => {
  const amounts: Record<string, bigint> = { [A]: 500n, [B]: 1_500n, [C]: 0n };

  it("reads current contributions, drops zero holders and sorts biggest first", async () => {
    const read = vi.fn(async (a: string) => amounts[a]);
    const r = await rankBuyers([A, B, C], read);
    expect(r).toEqual([{ address: B, contribution: 1_500n }, { address: A, contribution: 500n }]);
  });

  it("reads in batches without losing anyone", async () => {
    const many = Array.from({ length: 130 }, (_, i) => getAddress("0x" + (i + 1).toString(16).padStart(40, "0")));
    const read = vi.fn(async (a: string) => BigInt(parseInt(a.slice(2), 16)));
    const r = await rankBuyers(many, read, 50);
    expect(r).toHaveLength(130);
    expect(r[0].contribution).toBe(130n);
    expect(r.at(-1)!.contribution).toBe(1n);
  });

  it("returns an empty ranking for no addresses", async () => {
    expect(await rankBuyers([], vi.fn())).toEqual([]);
  });
});

describe("sortBuyers / rankOf", () => {
  const buyers: Buyer[] = [
    { address: B, contribution: 100n },
    { address: A, contribution: 100n },
    { address: C, contribution: 900n },
  ];

  it("orders by contribution and breaks ties deterministically by address", () => {
    const sorted = sortBuyers(buyers);
    expect(sorted[0].address).toBe(C);
    expect(sorted.slice(1).map((b) => b.address)).toEqual([A, B].sort((x, y) => x.toLowerCase().localeCompare(y.toLowerCase())));
  });

  it("does not mutate its input", () => {
    const copy = [...buyers];
    sortBuyers(buyers);
    expect(buyers).toEqual(copy);
  });

  it("finds a rank case-insensitively", () => {
    const sorted = sortBuyers(buyers);
    expect(rankOf(sorted, C.toLowerCase())).toBe(1);
    expect(rankOf(sorted, "0x0000000000000000000000000000000000000001")).toBeUndefined();
    expect(rankOf(sorted, undefined)).toBeUndefined();
  });
});
