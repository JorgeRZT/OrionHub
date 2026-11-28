import { formatUnits, parseUnits } from "ethers";

/** Parses a decimal string ("1,250.5") into base units. Undefined for anything that is not a plain positive number. */
export function parseAmount(input: string, decimals: number): bigint | undefined {
  const cleaned = input.trim().replace(/,/g, "");
  if (!/^\d*\.?\d*$/.test(cleaned) || cleaned === "" || cleaned === ".") return undefined;
  const [, frac = ""] = cleaned.split(".");
  if (frac.length > decimals) return undefined;
  try {
    const v = parseUnits(cleaned, decimals);
    return v > 0n ? v : undefined;
  } catch {
    return undefined;
  }
}

function group(int: string): string {
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function formatAmount(value: bigint, decimals: number, maxFraction = 4): string {
  const [int, frac = ""] = formatUnits(value, decimals).split(".");
  const trimmed = frac.slice(0, maxFraction).replace(/0+$/, "");
  return `${group(int)}${trimmed ? "." + trimmed : ""}`;
}

/** Quote units per token as a readable number, with enough digits for very small prices. */
export function formatUnitPrice(quoteAmount: bigint, quoteDecimals: number, tokenAmount: bigint, tokenDecimals: number): string {
  if (tokenAmount === 0n) return "0";
  const scaled = (quoteAmount * 10n ** BigInt(tokenDecimals + 18)) / (tokenAmount * 10n ** BigInt(quoteDecimals));
  const n = Number(formatUnits(scaled, 18));
  if (n === 0) return "less than 0.000000000000000001";
  if (n >= 1) return n.toLocaleString("en-US", { maximumFractionDigits: 4 });
  const digits = Math.min(18, Math.max(2, 2 - Math.floor(Math.log10(n))));
  return n.toFixed(digits).replace(/0+$/, "");
}
