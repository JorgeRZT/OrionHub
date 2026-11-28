// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {LaunchFixture} from "./LaunchFixture.sol";
import {OrionLauncher} from "../src/OrionLauncher.sol";
import {MockAerodromePool} from "./mocks/MockAerodrome.sol";

abstract contract OrionLauncherBase is LaunchFixture {
    function _launch(uint256 usdcAmount) internal returns (address pool, uint256 lp) {
        vm.startPrank(owner);
        usdc.approve(address(d.launcher), usdcAmount);
        (pool, lp) = d.launcher.launch(usdcAmount);
        vm.stopPrank();
    }

    function test_launchOpensThePoolAtTheIntendedPrice() public {
        (address pool,) = _launch(50e6);
        MockAerodromePool p = MockAerodromePool(pool);
        (uint256 r0, uint256 r1,) = p.getReserves();
        (uint256 usdcReserve, uint256 orionReserve) = p.token0() == address(usdc) ? (r0, r1) : (r1, r0);
        assertEq(usdcReserve, 50e6);
        assertEq(orionReserve, POOL_ALLOCATION);
        // 50 USDC / 10,000,000 ORION = 0.000005 USDC per ORION
        assertEq(usdcReserve * 1e18 / orionReserve, 5, "price in 1e-6 USDC per ORION is 5 (0.000005 USDC)");
        assertEq(d.launcher.pool(), pool);
        assertTrue(d.launcher.launched());
    }

    function test_lpTokensGoToTheBeneficiaryAndTheLauncherIsLeftEmpty() public {
        (address pool, uint256 lp) = _launch(50e6);
        assertGt(lp, 0);
        assertEq(IERC20(pool).balanceOf(owner), lp);
        assertEq(IERC20(pool).balanceOf(address(d.launcher)), 0);
        assertEq(d.token.balanceOf(address(d.launcher)), 0);
        assertEq(usdc.balanceOf(address(d.launcher)), 0);
        assertEq(usdc.balanceOf(owner), 1_000e6 - 50e6);
    }

    function test_onlyTheBeneficiaryCanLaunch() public {
        usdc.mint(alice, 50e6);
        vm.startPrank(alice);
        usdc.approve(address(d.launcher), 50e6);
        vm.expectRevert(OrionLauncher.NotBeneficiary.selector);
        d.launcher.launch(50e6);
        vm.stopPrank();
    }

    function test_canOnlyLaunchOnce() public {
        _launch(50e6);
        vm.startPrank(owner);
        usdc.approve(address(d.launcher), 50e6);
        vm.expectRevert(OrionLauncher.AlreadyLaunched.selector);
        d.launcher.launch(50e6);
        vm.stopPrank();
    }

    function test_zeroUsdcIsRejected() public {
        vm.prank(owner);
        vm.expectRevert(OrionLauncher.NothingToLaunch.selector);
        d.launcher.launch(0);
    }

    function test_failsIfTheBeneficiaryHasNotApprovedTheUsdc() public {
        vm.prank(owner);
        vm.expectRevert();
        d.launcher.launch(50e6);
        assertFalse(d.launcher.launched(), "a failed launch must not mark the launcher as used");
    }

    function test_reusesAnEmptyPoolThatSomeoneCreatedFirst() public {
        address pre = factory.createPool(address(d.token), address(usdc), false);
        (address pool,) = _launch(50e6);
        assertEq(pool, pre);
    }

    function test_usdcDonatedToThePoolBeforehandOnlyRaisesThePriceAndIsAbsorbedByTheBeneficiaryLp() public {
        address pre = factory.createPool(address(d.token), address(usdc), false);
        usdc.mint(alice, 10e6);
        vm.prank(alice);
        usdc.transfer(pre, 10e6); // a griefer gives away 10 USDC
        (address pool, uint256 lp) = _launch(50e6);
        MockAerodromePool p = MockAerodromePool(pool);
        (uint256 r0, uint256 r1,) = p.getReserves();
        uint256 usdcReserve = p.token0() == address(usdc) ? r0 : r1;
        assertEq(usdcReserve, 60e6, "the gift is part of the liquidity");
        assertGt(lp, 0);
        assertEq(IERC20(pool).balanceOf(owner), lp);
    }

    function test_cannotOpenOnAPoolThatAlreadyHasLiquidity() public {
        // Only reachable if ORION leaked to someone before the launch, which the deployment prevents;
        // simulated here by moving ORION out of the launcher into a pre-created pool.
        address pre = factory.createPool(address(d.token), address(usdc), false);
        vm.prank(address(d.launcher));
        d.token.transfer(pre, 1 ether);
        vm.startPrank(owner);
        usdc.approve(address(d.launcher), 50e6);
        vm.expectRevert(OrionLauncher.PoolNotEmpty.selector);
        d.launcher.launch(50e6);
        vm.stopPrank();
    }

    function testFuzz_priceIsExactlyUsdcOverOrion(uint256 usdcAmount) public {
        usdcAmount = bound(usdcAmount, 1e6, 1_000e6);
        (address pool,) = _launch(usdcAmount);
        MockAerodromePool p = MockAerodromePool(pool);
        (uint256 r0, uint256 r1,) = p.getReserves();
        (uint256 u, uint256 o) = p.token0() == address(usdc) ? (r0, r1) : (r1, r0);
        assertEq(u, usdcAmount);
        assertEq(o, POOL_ALLOCATION);
    }

    function test_constructorRejectsZeroAddresses() public {
        vm.expectRevert(OrionLauncher.ZeroAddress.selector);
        new OrionLauncher(IERC20(address(0)), IERC20(address(usdc)), IAerodromePoolFactoryAlias(address(factory)), owner);
        vm.expectRevert(OrionLauncher.ZeroAddress.selector);
        new OrionLauncher(IERC20(address(d.token)), IERC20(address(usdc)), IAerodromePoolFactoryAlias(address(factory)), address(0));
    }
}

import {IAerodromePoolFactory as IAerodromePoolFactoryAlias} from "../src/interfaces/IAerodrome.sol";

contract OrionLauncherLowUsdcTest is OrionLauncherBase {}

contract OrionLauncherHighUsdcTest is OrionLauncherBase {
    function usdcAddress() internal pure override returns (address) {
        return HIGH_USDC;
    }
}
