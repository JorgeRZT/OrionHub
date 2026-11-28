// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {VestingWallet} from "@openzeppelin/contracts/finance/VestingWallet.sol";
import {LaunchFixture} from "./LaunchFixture.sol";
import {OrionToken} from "../src/OrionToken.sol";

abstract contract DeploymentBase is LaunchFixture {
    uint256 internal constant SUPPLY = 1_000_000_000 ether;

    function test_allocationAddsUpToTheFixedSupply() public view {
        assertEq(
            POOL_ALLOCATION + LIQUIDITY_RESERVE_ALLOCATION + REWARDS_ALLOCATION + TREASURY_ALLOCATION + TEAM_ALLOCATION,
            SUPPLY
        );
        assertEq(d.token.totalSupply(), SUPPLY);
    }

    function test_percentagesAreTheOnesPublished() public pure {
        assertEq(POOL_ALLOCATION * 100 / SUPPLY, 1);
        assertEq(LIQUIDITY_RESERVE_ALLOCATION * 100 / SUPPLY, 9);
        assertEq(REWARDS_ALLOCATION * 100 / SUPPLY, 50);
        assertEq(TREASURY_ALLOCATION * 100 / SUPPLY, 25);
        assertEq(TEAM_ALLOCATION * 100 / SUPPLY, 15);
    }

    function test_noPersonalWalletHoldsAnyOrionAtDeployment() public view {
        address[5] memory holders = [
            address(d.launcher), address(d.rewardsVesting), address(d.treasuryVesting), address(d.teamVesting),
            address(d.liquidityReserveVesting)
        ];
        uint256 sum;
        for (uint256 i; i < holders.length; ++i) {
            assertGt(holders[i].code.length, 0, "every holder is a contract");
            sum += d.token.balanceOf(holders[i]);
        }
        assertEq(sum, SUPPLY);
        assertEq(d.token.balanceOf(address(this)), 0);
        assertEq(d.token.balanceOf(owner), 0);
    }

    function test_eachBucketHoldsExactlyItsAllocation() public view {
        assertEq(d.token.balanceOf(address(d.launcher)), POOL_ALLOCATION);
        assertEq(d.token.balanceOf(address(d.liquidityReserveVesting)), LIQUIDITY_RESERVE_ALLOCATION);
        assertEq(d.token.balanceOf(address(d.rewardsVesting)), REWARDS_ALLOCATION);
        assertEq(d.token.balanceOf(address(d.treasuryVesting)), TREASURY_ALLOCATION);
        assertEq(d.token.balanceOf(address(d.teamVesting)), TEAM_ALLOCATION);
    }

    function test_beneficiariesAreWhoTheConfigSays() public view {
        assertEq(d.launcher.beneficiary(), owner);
        assertEq(d.rewardsVesting.owner(), rewardsBeneficiary);
        assertEq(d.treasuryVesting.owner(), treasuryBeneficiary);
        assertEq(d.teamVesting.owner(), teamBeneficiary);
        assertEq(d.liquidityReserveVesting.owner(), liquidityBeneficiary);
    }

    function test_launcherIsWiredToTheRealTokenAndUsdc() public view {
        assertEq(address(d.launcher.orion()), address(d.token));
        assertEq(address(d.launcher.usdc()), address(usdc));
        assertEq(address(d.launcher.factory()), address(factory));
    }

    function _vested(VestingWallet w, uint256 afterSeconds) internal view returns (uint256) {
        return w.vestedAmount(address(d.token), uint64(t0 + afterSeconds));
    }

    function test_teamAndTreasuryReleaseNothingDuringTheFirstYear() public view {
        assertEq(_vested(d.teamVesting, 365 days), 0);
        assertEq(_vested(d.treasuryVesting, 365 days), 0);
        assertEq(_vested(d.teamVesting, 365 days + 1 days) > 0, true);
    }

    function test_teamAndTreasuryAreFullyVestedAfterFiveYears() public view {
        assertEq(_vested(d.teamVesting, 5 * 365 days), TEAM_ALLOCATION);
        assertEq(_vested(d.treasuryVesting, 5 * 365 days), TREASURY_ALLOCATION);
        assertEq(_vested(d.teamVesting, 3 * 365 days), TEAM_ALLOCATION / 2, "half after year 3 (12 m cliff + 24 of 48)");
    }

    function test_liquidityReserveVestsOverThreeYearsFromLaunch() public view {
        assertEq(_vested(d.liquidityReserveVesting, 0), 0);
        assertEq(_vested(d.liquidityReserveVesting, 3 * 365 days), LIQUIDITY_RESERVE_ALLOCATION);
        assertApproxEqAbs(_vested(d.liquidityReserveVesting, 3 * 365 days / 2), LIQUIDITY_RESERVE_ALLOCATION / 2, 1);
    }

    function test_noOneCanTakeVestedTokensEarlyEvenTheBeneficiary() public {
        vm.prank(teamBeneficiary);
        d.teamVesting.release(address(d.token));
        assertEq(d.token.balanceOf(teamBeneficiary), 0);
    }
}

contract DeploymentLowUsdcTest is DeploymentBase {}

contract DeploymentHighUsdcTest is DeploymentBase {
    function usdcAddress() internal pure override returns (address) {
        return HIGH_USDC;
    }
}
