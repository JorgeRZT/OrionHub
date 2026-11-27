import { formatUnits, parseUnits } from "ethers";

export const USDC_DECIMALS = 6;
export const ORION_DECIMALS = 18;

function group(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function formatFixed(value: bigint, decimals: number, maxFraction: number): string {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const [intPart, frac = ""] = formatUnits(abs, decimals).split(".");
  const trimmed = frac.slice(0, maxFraction).replace(/0+$/, "");
  return `${negative ? "-" : ""}${group(intPart)}${trimmed ? "." + trimmed : ""}`;
}

export function formatUsdc(value: bigint, maxFraction = 2): string {
  return formatFixed(value, USDC_DECIMALS, maxFraction);
}

export function formatOrion(value: bigint, maxFraction = 2): string {
  return formatFixed(value, ORION_DECIMALS, maxFraction);
}

/** Parses user input like "1,250.50" into USDC base units. Returns undefined for invalid input. */
export function parseUsdcInput(input: string): bigint | undefined {
  const cleaned = input.trim().replace(/,/g, "");
  if (!/^\d*\.?\d*$/.test(cleaned) || cleaned === "" || cleaned === ".") return undefined;
  const [, frac = ""] = cleaned.split(".");
  if (frac.length > USDC_DECIMALS) return undefined;
  try {
    return parseUnits(cleaned, USDC_DECIMALS);
  } catch {
    return undefined;
  }
}

export function shortAddress(address: string): string {
  return address.length < 12 ? address : `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/** Price shown to users: USDC per ORION, from base-unit price (USDC units per 1e18 ORION). */
export function formatPrice(priceUsdcPerOrion: bigint): string {
  return `${formatUnits(priceUsdcPerOrion * 10n ** 12n, 18).replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "")} USDC`;
}

export function formatDuration(totalSeconds: number): string {
  if (totalSeconds <= 0) return "0s";
  const d = Math.floor(totalSeconds / 86_400);
  const h = Math.floor((totalSeconds % 86_400) / 3_600);
  const m = Math.floor((totalSeconds % 3_600) / 60);
  const s = Math.floor(totalSeconds % 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function formatDate(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

/** Progress as an integer percentage clamped to [0, 100]. */
export function percent(part: bigint, whole: bigint): number {
  if (whole <= 0n) return 0;
  const p = Number((part * 10_000n) / whole) / 100;
  return Math.min(100, Math.max(0, p));
}

/** Any-decimals amount with grouping, never rounding up. */
export function formatAmount(value: bigint, decimals: number, maxFraction = 6): string {
  return formatFixed(value, decimals, maxFraction);
}
