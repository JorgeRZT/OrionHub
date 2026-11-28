/** Human-readable ABIs (ethers v6). Kept in sync with the compiled contracts by abi.test.ts. */

export const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
] as const;

export const LAUNCHER_ABI = [
  "function orion() view returns (address)",
  "function usdc() view returns (address)",
  "function factory() view returns (address)",
  "function beneficiary() view returns (address)",
  "function launched() view returns (bool)",
  "function pool() view returns (address)",
  "function launch(uint256 usdcAmount) returns (address pool, uint256 liquidity)",
  "event Launched(address indexed pool, uint256 usdcAmount, uint256 orionAmount, uint256 lpTokens)",
  "error NotBeneficiary()",
  "error AlreadyLaunched()",
  "error NothingToLaunch()",
  "error ZeroAddress()",
  "error PoolNotEmpty()",
  "error NoLiquidityMinted()",
] as const;

/** The only Aerodrome functions the site reads. */
export const AERODROME_FACTORY_ABI = [
  "function getPool(address tokenA, address tokenB, bool stable) view returns (address)",
] as const;

export const AERODROME_POOL_ABI = [
  "function token0() view returns (address)",
  "function token1() view returns (address)",
  "function stable() view returns (bool)",
  "function totalSupply() view returns (uint256)",
  "function getReserves() view returns (uint256 reserve0, uint256 reserve1, uint256 blockTimestampLast)",
] as const;
