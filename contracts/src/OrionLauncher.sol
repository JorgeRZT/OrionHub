// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IAerodromePool, IAerodromePoolFactory} from "./interfaces/IAerodrome.sol";

/// @title OrionLauncher
/// @notice One-shot contract that opens the ORION/USDC pool on Aerodrome. It exists so that the ORION for the
///         pool is never held by a personal wallet, and so the pool is created and filled in a single
///         transaction that nobody can wedge in between.
///
///         How it works: the token's constructor mints the pool allocation to this contract. The beneficiary
///         then calls `launch(usdcAmount)` once. The launcher creates the volatile pool (or reuses an empty one),
///         sends it every ORION it holds plus the USDC pulled from the beneficiary, and mints the LP tokens
///         straight to the beneficiary. After that it holds nothing and cannot be used again.
///
///         What it does NOT do: it does not lock the LP tokens. The beneficiary receives them and can remove
///         the liquidity at any time. This is a deliberate first stage and is stated on the website and in the
///         whitepaper.
contract OrionLauncher {
    using SafeERC20 for IERC20;

    IERC20 public immutable orion;
    IERC20 public immutable usdc;
    IAerodromePoolFactory public immutable factory;
    /// @notice The only account that can launch, and the receiver of the LP tokens.
    address public immutable beneficiary;

    bool public launched;
    address public pool;

    event Launched(address indexed pool, uint256 usdcAmount, uint256 orionAmount, uint256 lpTokens);

    error NotBeneficiary();
    error AlreadyLaunched();
    error NothingToLaunch();
    error ZeroAddress();
    error PoolNotEmpty();
    error NoLiquidityMinted();

    constructor(IERC20 orion_, IERC20 usdc_, IAerodromePoolFactory factory_, address beneficiary_) {
        if (address(orion_) == address(0) || address(usdc_) == address(0) || address(factory_) == address(0) || beneficiary_ == address(0)) {
            revert ZeroAddress();
        }
        orion = orion_;
        usdc = usdc_;
        factory = factory_;
        beneficiary = beneficiary_;
    }

    /// @notice Opens the pool with `usdcAmount` USDC (6 decimals) and all the ORION this contract holds.
    ///         The opening price is therefore `usdcAmount / orionBalance`.
    /// @dev    The beneficiary must have approved this contract for `usdcAmount` USDC first.
    ///         If somebody sent USDC to the pool beforehand, it is counted as part of the liquidity (it can
    ///         only raise the price and the LP tokens are the beneficiary's); nobody can have ORION to send
    ///         because all of it was minted to this contract and the vesting wallets.
    function launch(uint256 usdcAmount) external returns (address pool_, uint256 liquidity) {
        if (msg.sender != beneficiary) revert NotBeneficiary();
        if (launched) revert AlreadyLaunched();
        uint256 orionAmount = orion.balanceOf(address(this));
        if (orionAmount == 0 || usdcAmount == 0) revert NothingToLaunch();
        launched = true;

        pool_ = factory.getPool(address(orion), address(usdc), false);
        if (pool_ == address(0)) pool_ = factory.createPool(address(orion), address(usdc), false);
        if (IAerodromePool(pool_).totalSupply() != 0 || orion.balanceOf(pool_) != 0) revert PoolNotEmpty();
        pool = pool_;

        usdc.safeTransferFrom(msg.sender, pool_, usdcAmount);
        orion.safeTransfer(pool_, orionAmount);
        liquidity = IAerodromePool(pool_).mint(beneficiary);
        if (liquidity == 0) revert NoLiquidityMinted();

        emit Launched(pool_, usdcAmount, orionAmount, liquidity);
    }
}
