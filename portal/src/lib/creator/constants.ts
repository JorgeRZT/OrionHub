/** Addresses on Base mainnet (chain id 8453). Each one was checked against the chain: see test/creator-fork.test.ts. */
export const BASE_CHAIN_ID = 8453;

export const TOKENS = {
  weth: "0x4200000000000000000000000000000000000006",
  usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
} as const;

/** Arachnid's deterministic deployment proxy: deploys init code at an address that depends on a salt. */
export const CREATE2_PROXY = "0x4e59b44847b379578588920ca78fbf26c0b4956c";
export const DEAD = "0x000000000000000000000000000000000000dEaD";
export const PERMIT2 = "0x000000000022D473030F116dDEE9F6B43aC78BA3";

export type DexId = "uniswap-v2" | "uniswap-v3" | "uniswap-v4" | "aerodrome";
export type QuoteAsset = "USDC" | "WETH";

export interface DexInfo {
  id: DexId;
  label: string;
  /** One honest line about what this venue is. */
  blurb: string;
}

export const DEXES: readonly DexInfo[] = [
  { id: "aerodrome", label: "Aerodrome (volatile pool)", blurb: "The main exchange on Base. Constant-product pool, 0.3% fee. LP tokens are ERC-20." },
  { id: "uniswap-v2", label: "Uniswap v2", blurb: "Classic constant-product pool, 0.3% fee. LP tokens are ERC-20." },
  { id: "uniswap-v3", label: "Uniswap v3", blurb: "Full-range position, 0.3% fee tier. The position is an NFT." },
  { id: "uniswap-v4", label: "Uniswap v4", blurb: "Full-range position, 0.3% fee, no hooks. The position is an NFT." },
] as const;

export const ADDRESSES = {
  uniswapV2: {
    factory: "0x8909Dc15e40173Ff4699343b6eB8132c65e18eC6",
    router: "0x4752ba5DBc23f44D87826276BF6Fd6b1C372aD24",
  },
  aerodrome: {
    factory: "0x420DD381b31aEf6683db6B902084cB0FFECe40Da",
    router: "0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43",
  },
  uniswapV3: {
    factory: "0x33128a8fC17869897dcE68Ed026d694621f6FDfD",
    positionManager: "0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1",
  },
  uniswapV4: {
    poolManager: "0x498581fF718922c3f8e6A244956aF099B2652b2b",
    positionManager: "0x7C5f5A4bBd8fD63184577525326123B519429bDc",
    stateView: "0xA3c0c9b65baD0b08107Aa264b0f3dB444b867A71",
  },
} as const;

/** 0.3% fee tier, tick spacing 60: the default, full-range choice for v3 and v4. */
export const FEE = 3000;
export const TICK_SPACING = 60;
export const MAX_SUPPLY_TOKENS = 1_000_000_000_000_000n;
export const MAX_DECIMALS = 18;
export const MAX_NAME_LENGTH = 64;
export const MAX_SYMBOL_LENGTH = 16;

/** Swap-only contracts on Base (checked against the chain: see test/swap-fork.test.ts). */
export const SWAP_ADDRESSES = {
  uniswapV3: {
    swapRouter: "0x2626664c2603336E57B271c5C0b26F421741e481",
    quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a",
    factory: "0x33128a8fC17869897dcE68Ed026d694621f6FDfD",
  },
  uniswapV4: {
    universalRouter: "0x6fF5693b99212Da76ad316178A184AB56D299b43",
    quoter: "0x0d5e0f971ed27fbff6c2837bf31316121532048d",
    stateView: "0xA3c0c9b65baD0b08107Aa264b0f3dB444b867A71",
  },
} as const;
