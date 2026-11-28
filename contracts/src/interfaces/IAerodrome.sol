// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

/// @notice The Aerodrome (Base) functions the launcher uses. Aerodrome is a Solidly-style AMM: a pool is
///         an ERC-20 (its LP token), and `mint` turns the tokens already sent to the pool into LP tokens.
interface IAerodromePoolFactory {
    function getPool(address tokenA, address tokenB, bool stable) external view returns (address);
    function createPool(address tokenA, address tokenB, bool stable) external returns (address);
}

interface IAerodromePool {
    function mint(address to) external returns (uint256 liquidity);
    function getReserves() external view returns (uint256 reserve0, uint256 reserve1, uint256 blockTimestampLast);
    function token0() external view returns (address);
    function totalSupply() external view returns (uint256);
}
