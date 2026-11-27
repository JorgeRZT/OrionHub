// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {OrionFixture} from "./OrionFixture.sol";
import {OrionToken} from "../src/OrionToken.sol";
import {VestingWallet} from "@openzeppelin/contracts/finance/VestingWallet.sol";

contract DeploymentTest is OrionFixture {
    function test_totalSupplyAndAllocations() public view {
        OrionToken t = d.token;
        assertEq(t.totalSupply(), 1_000_000_000 ether);
        assertEq(t.balanceOf(address(d.presale)), 250_000_000 ether); // 150M presale + 100M liquidity ceiling
        assertEq(t.balanceOf(address(d.rewardsVesting)), 250_000_000 ether);
        assertEq(t.balanceOf(address(d.treasuryVesting)), 150_000_000 ether);
        assertEq(t.balanceOf(address(d.teamVesting)), 200_000_000 ether);
        assertEq(t.balanceOf(address(d.ecosystemVesting)), 150_000_000 ether);

        uint256 sum = t.balanceOf(address(d.presale)) + t.balanceOf(address(d.rewardsVesting))
            + t.balanceOf(address(d.treasuryVesting)) + t.balanceOf(address(d.teamVesting))
            + t.balanceOf(address(d.ecosystemVesting));
        assertEq(sum, t.totalSupply(), "every token is in a contract at deployment");
    }

    function test_noExternallyOwnedAccountHoldsTokensAtDeployment() public view {
        assertEq(d.token.balanceOf(address(this)), 0, "deployer holds nothing");
        assertEq(d.token.balanceOf(treasuryMultisig), 0);
        assertEq(d.token.balanceOf(teamBeneficiary), 0);
    }

    function test_presaleWiring() public view {
        assertEq(address(d.presale.orion()), address(d.token));
        assertEq(address(d.presale.usdc()), address(usdc));
        assertEq(address(d.presale.positionManager()), address(pm));
        assertEq(d.presale.locker(), address(d.locker));
        assertEq(d.presale.treasury(), treasuryMultisig);
        assertEq(d.presale.unsoldRecipient(), address(d.treasuryVesting));
        assertEq(d.locker.feeRecipient(), treasuryMultisig);
        assertEq(address(d.locker.positionManager()), address(pm));
    }

    function test_hardCapIsFullyBackedByPresaleBalance() public view {
        uint256 required = d.presale.requiredOrionFor(cfg.hardCap);
        assertLe(required, d.token.balanceOf(address(d.presale)));
        assertEq(d.presale.tokensFor(cfg.hardCap), PRESALE_ALLOCATION, "hard cap sells exactly the presale bucket");
    }

    function test_poolIsPreparedAtDeploymentAtTheCorrectPrice() public view {
        (address token0, address token1) =
            address(d.token) < address(usdc) ? (address(d.token), address(usdc)) : (address(usdc), address(d.token));
        bytes32 key = keccak256(abi.encode(token0, token1, uint24(3000)));
        address pool = pm.pools(key);
        assertTrue(pool != address(0));
        (bool ok, bytes memory ret) = pool.staticcall(abi.encodeWithSignature("sqrtPriceX96()"));
        assertTrue(ok);
        assertEq(abi.decode(ret, (uint160)), d.presale.genesisSqrtPriceX96());
    }

    function test_vestingBeneficiaries() public view {
        assertEq(d.rewardsVesting.owner(), rewardsBeneficiary);
        assertEq(d.treasuryVesting.owner(), treasuryMultisig);
        assertEq(d.teamVesting.owner(), teamBeneficiary);
        assertEq(d.ecosystemVesting.owner(), ecosystemBeneficiary);
    }

    function test_vestingSchedules() public view {
        assertEq(d.rewardsVesting.start(), end);
        assertEq(d.rewardsVesting.duration(), 4 * 365 days);
        assertEq(d.treasuryVesting.start(), end + 180 days);
        assertEq(d.treasuryVesting.duration(), 3 * 365 days);
        assertEq(d.teamVesting.start(), end + 365 days);
        assertEq(d.teamVesting.duration(), 3 * 365 days);
        assertEq(d.ecosystemVesting.start(), end);
        assertEq(d.ecosystemVesting.duration(), 2 * 365 days);
    }

    function test_teamTokensAreLockedDuringTheCliff() public {
        address token = address(d.token);
        vm.warp(end + 365 days - 1);
        assertEq(d.teamVesting.releasable(token), 0);
        vm.expectRevert(); // nothing to release is simply a zero transfer; ensure balances do not change
        this.releaseExpectingMovement(d.teamVesting);
        assertEq(d.token.balanceOf(teamBeneficiary), 0);
    }

    function releaseExpectingMovement(VestingWallet w) external {
        uint256 before = d.token.balanceOf(teamBeneficiary);
        w.release(address(d.token));
        require(d.token.balanceOf(teamBeneficiary) > before, "nothing released");
    }

    function test_teamVestsLinearlyAfterTheCliff() public {
        address token = address(d.token);
        uint256 cliffEnd = end + 365 days;
        vm.warp(cliffEnd);
        assertEq(d.teamVesting.releasable(token), 0);

        vm.warp(cliffEnd + (3 * 365 days) / 2);
        assertEq(d.teamVesting.releasable(token), 100_000_000 ether, "half after 18 months");

        d.teamVesting.release(token);
        assertEq(d.token.balanceOf(teamBeneficiary), 100_000_000 ether);

        vm.warp(cliffEnd + 3 * 365 days);
        d.teamVesting.release(token);
        assertEq(d.token.balanceOf(teamBeneficiary), 200_000_000 ether);
        assertEq(d.token.balanceOf(address(d.teamVesting)), 0);
    }

    function test_rewardsAndEcosystemVestFromThePresaleEnd() public {
        address token = address(d.token);
        vm.warp(end + 365 days);
        assertEq(d.rewardsVesting.releasable(token), 62_500_000 ether); // 1/4 of 250M
        assertEq(d.ecosystemVesting.releasable(token), 75_000_000 ether); // 1/2 of 150M
    }

    function test_treasuryCliffIsSixMonths() public {
        address token = address(d.token);
        vm.warp(end + 180 days);
        assertEq(d.treasuryVesting.releasable(token), 0);
        vm.warp(end + 180 days + 365 days);
        assertEq(d.treasuryVesting.releasable(token), 50_000_000 ether);
    }

    function test_deploymentFailsWhenHardCapCannotBeBacked() public {
        cfg.hardCap = 400_000e6; // would sell 200M ORION but only 150M + 100M reserved
        cfg.maxContribution = 5_000e6;
        vm.expectRevert(bytes("DeployOrion: hard cap not backed"));
        this.deployExternal(cfg);
    }

    function deployExternal(DeployConfig memory c) external returns (Deployed memory) {
        return deploy(c, address(this));
    }

    function test_tokenAddressIsPredictedCorrectlyOnEveryDeployment() public {
        // A second, independent deployment must also satisfy the address check.
        Deployed memory second = this.deployExternal(cfg);
        assertEq(address(second.presale.orion()), address(second.token));
        assertTrue(address(second.token) != address(d.token));
    }
}
