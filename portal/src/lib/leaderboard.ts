import { Interface, getAddress, type Provider } from "ethers";
import { PRESALE_ABI } from "./abi";

export interface Buyer {
  address: string;
  /** Current contribution in USDC base units. */
  contribution: bigint;
}

const iface = new Interface(PRESALE_ABI as unknown as string[]);
const CONTRIBUTED_TOPIC = iface.getEvent("Contributed")!.topicHash;

type LogsProvider = Pick<Provider, "getLogs" | "getBlockNumber" | "call">;

export interface ScanResult {
  addresses: string[];
  /** Last block that was scanned. */
  scannedTo: number;
}

function addressFromTopic(topic: string): string {
  return getAddress("0x" + topic.slice(26));
}

async function logsIn(provider: LogsProvider, presale: string, from: number, to: number): Promise<string[]> {
  const logs = await provider.getLogs({ address: presale, topics: [CONTRIBUTED_TOPIC], fromBlock: from, toBlock: to });
  return logs.map((l) => addressFromTopic(l.topics[1]));
}

/**
 * Unique addresses that ever emitted `Contributed`, scanning [fromBlock, toBlock].
 * Tries one request first; many public RPCs cap the block range, so on failure it falls back to chunks.
 */
export async function scanContributors(
  provider: LogsProvider,
  presale: string,
  fromBlock: number,
  toBlock?: number,
  options: { chunkSize?: number; concurrency?: number } = {},
): Promise<ScanResult> {
  const { chunkSize = 9_000, concurrency = 4 } = options;
  const latest = toBlock ?? (await provider.getBlockNumber());
  if (latest < fromBlock) return { addresses: [], scannedTo: fromBlock - 1 };

  const found = new Set<string>();
  try {
    for (const a of await logsIn(provider, presale, fromBlock, latest)) found.add(a);
    return { addresses: [...found], scannedTo: latest };
  } catch (firstError) {
    if (latest - fromBlock + 1 <= chunkSize) throw firstError; // a single small range failed: not a range limit
  }

  const ranges: [number, number][] = [];
  for (let start = fromBlock; start <= latest; start += chunkSize) {
    ranges.push([start, Math.min(start + chunkSize - 1, latest)]);
  }
  let next = 0;
  async function worker() {
    while (next < ranges.length) {
      const [a, b] = ranges[next++];
      for (const addr of await logsIn(provider, presale, a, b)) found.add(addr);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, ranges.length) }, worker));
  return { addresses: [...found], scannedTo: latest };
}

type ContributionReader = (address: string) => Promise<bigint>;

/** Reads each address' current contribution, drops zeros and sorts biggest first (ties by address). */
export async function rankBuyers(addresses: string[], read: ContributionReader, batchSize = 50): Promise<Buyer[]> {
  const buyers: Buyer[] = [];
  for (let i = 0; i < addresses.length; i += batchSize) {
    const batch = addresses.slice(i, i + batchSize);
    const values = await Promise.all(batch.map(read));
    batch.forEach((address, j) => {
      if (values[j] > 0n) buyers.push({ address, contribution: values[j] });
    });
  }
  return sortBuyers(buyers);
}

export function sortBuyers(buyers: Buyer[]): Buyer[] {
  return [...buyers].sort((a, b) =>
    a.contribution === b.contribution
      ? a.address.toLowerCase().localeCompare(b.address.toLowerCase())
      : a.contribution > b.contribution ? -1 : 1,
  );
}

/** 1-based rank of an account among the buyers, or undefined if it has no contribution. */
export function rankOf(buyers: Buyer[], account: string | undefined): number | undefined {
  if (!account) return undefined;
  const i = buyers.findIndex((b) => b.address.toLowerCase() === account.toLowerCase());
  return i === -1 ? undefined : i + 1;
}
