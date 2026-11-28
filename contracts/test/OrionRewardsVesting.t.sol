// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {OrionRewardsVesting} from "../src/OrionRewardsVesting.sol";
import {OrionToken} from "../src/OrionToken.sol";

contract OrionRewardsVestingTest is Test {
    uint256 internal constant ALLOC = 500_000_000 ether;
    uint256 internal constant YEAR = 365 days;
    OrionRewardsVesting internal v;
    OrionToken internal token;
    address internal beneficiary = makeAddr("beneficiary");
    uint64 internal t0 = 1_800_000_000;

    function setUp() public {
        vm.warp(t0);
        v = new OrionRewardsVesting(beneficiary, t0);
        address[] memory r = new address[](2);
        uint256[] memory a = new uint256[](2);
        (r[0], r[1]) = (address(v), makeAddr("rest"));
        (a[0], a[1]) = (ALLOC, 1_000_000_000 ether - ALLOC);
        token = new OrionToken(r, a);
    }

    function _vested(uint256 secondsAfterStart) internal returns (uint256) {
        vm.warp(t0 + secondsAfterStart);
        return v.vestedAmount(address(token), uint64(block.timestamp));
    }

    function test_nothingBeforeOrAtStart() public {
        assertEq(_vested(0), 0);
    }

    function test_followsTheSlowStartSchedule() public {
        assertEq(_vested(YEAR), ALLOC * 5 / 100, "5% after year 1");
        assertEq(_vested(2 * YEAR), ALLOC * 25 / 100, "25% after year 2");
        assertEq(_vested(3 * YEAR), ALLOC * 50 / 100, "50% after year 3");
        assertEq(_vested(4 * YEAR), ALLOC * 80 / 100, "80% after year 4");
        assertEq(_vested(5 * YEAR), ALLOC, "100% after year 5");
        assertEq(_vested(50 * YEAR), ALLOC, "stays at 100%");
    }

    function test_isLinearInsideEachYear() public {
        assertApproxEqAbs(_vested(YEAR / 2), ALLOC * 25 / 1000, 1, "2.5% at month 6");
        assertApproxEqAbs(_vested(YEAR + YEAR / 2), ALLOC * 15 / 100, 1, "15% at month 18");
    }

    function test_firstYearReleasesFarLessThanTheLaterYears() public {
        uint256 y1 = _vested(YEAR);
        uint256 y2 = _vested(2 * YEAR) - y1;
        assertEq(y2, y1 * 4);
    }

    function testFuzz_neverDecreasesAndNeverExceedsTheAllocation(uint256 a, uint256 b) public {
        a = bound(a, 0, 6 * YEAR);
        b = bound(b, a, 6 * YEAR);
        uint256 va = _vested(a);
        uint256 vb = _vested(b);
        assertLe(va, vb);
        assertLe(vb, ALLOC);
    }

    function test_onlyTheScheduleCanReleaseAndOnlyToTheBeneficiary() public {
        vm.warp(t0 + YEAR);
        v.release(address(token)); // anyone can trigger it
        assertEq(token.balanceOf(beneficiary), ALLOC * 5 / 100);
        assertEq(token.balanceOf(address(v)), ALLOC - ALLOC * 5 / 100);
        v.release(address(token));
        assertEq(token.balanceOf(beneficiary), ALLOC * 5 / 100, "nothing extra the second time");
    }
}
