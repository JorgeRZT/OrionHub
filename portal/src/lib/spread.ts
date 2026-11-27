import { Contract, getAddress, isAddress, ZeroAddress, type ContractRunner, type ContractTransactionResponse, type Provider, type Signer } from "ethers";
import { ERC20_ABI } from "./abi";

export const SPREAD_ABI = [
  "function MAX_RECIPIENTS() view returns (uint256)",
  "function preview(uint256 total, uint256 count) pure returns (uint256 perRecipient, uint256 spent, uint256 remainder)",
  "function spreadToken(address token, uint256 totalAmount, address[] recipients) returns (uint256 perRecipient, uint256 spent)",
  "function spreadNative(address[] recipients) payable returns (uint256 perRecipient, uint256 spent)",
  "event Spread(address indexed sender, address indexed token, uint256 recipients, uint256 amountPerRecipient, uint256 totalSent)",
  "error NoRecipients()",
  "error TooManyRecipients(uint256 count)",
  "error AmountTooSmall()",
  "error ZeroAddressRecipient(uint256 index)",
  "error InvalidRecipient(uint256 index)",
  "error NativeTransferFailed(uint256 index)",
  "error RefundFailed()",
  "error PlainTransfersNotAccepted()",
] as const;

/** Mirrors `OrionSpread.MAX_RECIPIENTS` (checked against the contract by the integration test). */
export const MAX_RECIPIENTS_PER_TX = 300;

// ------------------------------------------------------------------ recipients

export interface InvalidEntry {
  value: string;
  reason: string;
  /** 1-based position in the input. */
  position: number;
}

export interface ParsedRecipients {
  /** Valid addresses in input order, checksummed, duplicates included. */
  all: string[];
  /** Valid addresses without repeats, first occurrence kept. */
  unique: string[];
  invalid: InvalidEntry[];
  /** Number of repeated occurrences (all.length - unique.length). */
  duplicates: number;
}

/** Splits free text on whitespace, commas and semicolons and validates every entry. */
export function parseRecipients(text: string): ParsedRecipients {
  const all: string[] = [];
  const invalid: InvalidEntry[] = [];
  const entries = text.split(/[\s,;]+/).map((s) => s.replace(/^["']+|["']+$/g, "")).filter(Boolean);

  entries.forEach((entry, i) => {
    const position = i + 1;
    if (!isAddress(entry)) {
      const looksLikeAddress = /^0x[0-9a-fA-F]{40}$/.test(entry);
      invalid.push({
        value: entry,
        position,
        reason: looksLikeAddress ? "wrong checksum (check upper/lower case)" : "not a valid address",
      });
    } else if (getAddress(entry) === ZeroAddress) {
      invalid.push({ value: entry, position, reason: "the zero address cannot receive tokens" });
    } else {
      all.push(getAddress(entry));
    }
  });

  const unique = [...new Set(all)];
  return { all, unique, invalid, duplicates: all.length - unique.length };
}

// ------------------------------------------------------------------ amounts and plan

/** Parses "1,250.5" into base units. Undefined for empty, malformed or too-precise input. */
export function parseAmount(input: string, decimals: number): bigint | undefined {
  const cleaned = input.trim().replace(/,/g, "");
  if (!/^\d*\.?\d*$/.test(cleaned) || cleaned === "" || cleaned === ".") return undefined;
  const [whole, frac = ""] = cleaned.split(".");
  if (frac.length > decimals) return undefined;
  return BigInt(whole || "0") * 10n ** BigInt(decimals) + BigInt((frac + "0".repeat(decimals)).slice(0, decimals) || "0");
}

export interface Batch {
  index: number;
  recipients: string[];
  /** Exact amount handed to the contract for this batch (a multiple of `perWallet`). */
  amount: bigint;
}

export type Plan =
  | { ok: true; perWallet: bigint; spent: bigint; remainder: bigint; batches: Batch[] }
  | { ok: false; reason: string };

/**
 * Equal split. The remainder is kept by the sender: each batch is handed a total that is an exact multiple of
 * `perWallet`, so the contract never has anything left to refund and every wallet gets the same amount.
 */
export function planDistribution(total: bigint | undefined, recipients: string[], maxPerTx = MAX_RECIPIENTS_PER_TX): Plan {
  if (recipients.length === 0) return { ok: false, reason: "Add at least one recipient." };
  if (total === undefined || total <= 0n) return { ok: false, reason: "Enter an amount greater than zero." };
  const n = BigInt(recipients.length);
  const perWallet = total / n;
  if (perWallet === 0n) return { ok: false, reason: "The amount is too small to give every wallet something." };

  const batches: Batch[] = [];
  for (let start = 0; start < recipients.length; start += maxPerTx) {
    const slice = recipients.slice(start, start + maxPerTx);
    batches.push({ index: batches.length, recipients: slice, amount: perWallet * BigInt(slice.length) });
  }
  const spent = perWallet * n;
  return { ok: true, perWallet, spent, remainder: total - spent, batches };
}

/**
 * "Send exactly `perWallet` to every wallet." The total handed to the contract is `perWallet * recipients`, so
 * there is never a remainder and the split is exact.
 */
export function planPerWallet(perWallet: bigint | undefined, recipients: string[], maxPerTx = MAX_RECIPIENTS_PER_TX): Plan {
  if (recipients.length === 0) return { ok: false, reason: "Add at least one recipient." };
  if (perWallet === undefined || perWallet <= 0n) return { ok: false, reason: "Enter an amount greater than zero." };
  return planDistribution(perWallet * BigInt(recipients.length), recipients, maxPerTx);
}

// ------------------------------------------------------------------ chain access

export interface TokenInfo {
  address: string;
  symbol: string;
  decimals: number;
  balance: bigint;
  allowance: bigint;
}

export class NotATokenError extends Error {
  constructor() {
    super("That address does not look like an ERC-20 token on this network.");
    this.name = "NotATokenError";
  }
}

export function spreadContract(address: string, runner: ContractRunner): Contract {
  return new Contract(address, SPREAD_ABI as unknown as string[], runner);
}

export async function loadTokenInfo(provider: Provider, token: string, account: string, spender: string): Promise<TokenInfo> {
  const c = new Contract(token, ERC20_ABI as unknown as string[], provider);
  try {
    const [symbol, decimals, balance, allowance] = await Promise.all([
      c.symbol(), c.decimals(), c.balanceOf(account), c.allowance(account, spender),
    ]);
    const d = Number(decimals);
    if (!Number.isInteger(d) || d < 0 || d > 36) throw new Error("bad decimals");
    return { address: getAddress(token), symbol: String(symbol), decimals: d, balance, allowance };
  } catch {
    throw new NotATokenError();
  }
}

type Tx = ContractTransactionResponse;

/** Approves exactly `amount` (never an unlimited allowance). */
export async function approveToken(signer: Signer, token: string, spender: string, amount: bigint): Promise<Tx> {
  return new Contract(token, ERC20_ABI as unknown as string[], signer).approve(spender, amount);
}

export async function sendTokenBatch(signer: Signer, spread: string, token: string, batch: Batch): Promise<Tx> {
  return spreadContract(spread, signer).spreadToken(token, batch.amount, batch.recipients);
}

export async function sendNativeBatch(signer: Signer, spread: string, batch: Batch): Promise<Tx> {
  return spreadContract(spread, signer).spreadNative(batch.recipients, { value: batch.amount });
}
