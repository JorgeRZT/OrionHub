// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {DeployOrion} from "../script/DeployOrion.s.sol";
import {MockUSDC} from "./mocks/MockUSDC.sol";
import {MockPositionManager} from "./mocks/MockPositionManager.sol";

/// @dev Shared fixture. It deploys through the real `DeployOrion.deploy` path so tests exercise the
///      production wiring. USDC is placed at a fixed address so every suite can be run with ORION
///      sorting both before and after USDC in the Uniswap pool.
abstract contract OrionFixture is Test, DeployOrion {
    MockUSDC internal usdc;
    MockPositionManager internal pm;
    Deployed internal d;
    DeployConfig internal cfg;

    address internal constant LOW_USDC = address(0x0000000000000000000000000000000000001001);
    address internal constant HIGH_USDC = address(0xFFfFfFffFFfffFFfFFfFFFFFffFFFffffFfFFFfF);

    address internal treasuryMultisig = makeAddr("treasuryMultisig");
    address internal teamBeneficiary = makeAddr("team");
    address internal rewardsBeneficiary = makeAddr("rewards");
    address internal ecosystemBeneficiary = makeAddr("ecosystem");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal carol = makeAddr("carol");

    uint64 internal start;
    uint64 internal end;

    function usdcAddress() internal pure virtual returns (address) {
        return LOW_USDC;
    }

    function setUp() public virtual {
        vm.warp(1_800_000_000);
        deployCodeTo("MockUSDC.sol:MockUSDC", usdcAddress());
        usdc = MockUSDC(usdcAddress());
        pm = new MockPositionManager();

        start = uint64(block.timestamp + 1 days);
        end = start + 14 days;

        cfg = DeployConfig({
            usdc: address(usdc),
            positionManager: address(pm),
            treasuryMultisig: treasuryMultisig,
            teamBeneficiary: teamBeneficiary,
            rewardsBeneficiary: rewardsBeneficiary,
            ecosystemBeneficiary: ecosystemBeneficiary,
            presaleStart: start,
            presaleEnd: end,
            finalizationTimeout: 365 days,
            priceUsdcPerOrion: 2000,
            softCap: 100_000e6,
            hardCap: 300_000e6,
            minContribution: 50e6,
            maxContribution: 5_000e6,
            liquidityBps: 6000
        });
        d = deploy(cfg, address(this));
    }

    // ---- helpers ----------------------------------------------------------

    function _contribute(address who, uint256 amount) internal returns (uint256 accepted) {
        usdc.mint(who, amount);
        vm.startPrank(who);
        usdc.approve(address(d.presale), amount);
        accepted = d.presale.contribute(amount);
        vm.stopPrank();
    }

    /// @dev Raises exactly `total` USDC using as many fresh wallets as needed.
    function _raise(uint256 total) internal {
        vm.warp(start);
        uint256 remaining = total;
        uint256 i;
        while (remaining > 0) {
            uint256 chunk = remaining > cfg.maxContribution ? cfg.maxContribution : remaining;
            // avoid a trailing chunk below the minimum
            if (remaining - chunk > 0 && remaining - chunk < cfg.minContribution) chunk -= cfg.minContribution;
            _contribute(vm.addr(10_000 + i), chunk);
            remaining -= chunk;
            ++i;
        }
        assertEq(d.presale.raised(), total, "raise helper");
    }

    function _finalizable(uint256 total) internal {
        _raise(total);
        vm.warp(end);
    }

    /// @dev price (token1 per token0) scaled by 1e36 from a Q64.96 sqrt price.
    function _scaledPrice(uint160 sqrtPriceX96) internal pure returns (uint256) {
        uint256 priceX128 = uint256(sqrtPriceX96) * uint256(sqrtPriceX96) / (1 << 64);
        return Math.mulDiv(priceX128, 1e36, 1 << 128);
    }
}
