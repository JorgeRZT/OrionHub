// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {OrionSpread} from "../../src/OrionSpread.sol";

/// @notice Runs OrionSpread against the REAL USDC on Base. Skipped unless BASE_RPC_URL is set.
contract SpreadForkTest is Test {
    address internal constant USDC = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
    OrionSpread internal spread;
    address internal sender = makeAddr("sender");

    function setUp() public {
        string memory rpc = vm.envOr("BASE_RPC_URL", string(""));
        if (bytes(rpc).length == 0) vm.skip(true);
        vm.createSelectFork(rpc);
        spread = new OrionSpread();
        deal(USDC, sender, 10_000e6);
    }

    function _list(uint256 n) internal pure returns (address[] memory list) {
        list = new address[](n);
        for (uint256 i; i < n; ++i) list[i] = address(uint160(0x5000 + i));
    }

    function test_spreadsRealUsdcToFiftyWallets() public {
        address[] memory list = _list(50);
        vm.startPrank(sender);
        IERC20(USDC).approve(address(spread), 1_000e6);
        (uint256 per, uint256 spent) = spread.spreadToken(IERC20(USDC), 1_000e6, list);
        vm.stopPrank();

        assertEq(per, 20e6);
        assertEq(spent, 1_000e6);
        assertEq(IERC20(USDC).balanceOf(list[0]), 20e6);
        assertEq(IERC20(USDC).balanceOf(list[49]), 20e6);
        assertEq(IERC20(USDC).balanceOf(address(spread)), 0);
        assertEq(IERC20(USDC).balanceOf(sender), 9_000e6);
    }

    function test_remainderOfRealUsdcStaysWithTheSender() public {
        vm.startPrank(sender);
        IERC20(USDC).approve(address(spread), 100e6);
        spread.spreadToken(IERC20(USDC), 100e6, _list(3)); // 33.333333 each, 0.000001 left
        vm.stopPrank();
        assertEq(IERC20(USDC).balanceOf(address(0x5000)), 33_333_333);
        assertEq(IERC20(USDC).balanceOf(sender), 10_000e6 - 99_999_999);
    }

    function test_aFullBatchOfRealUsdcFitsInOneTransaction() public {
        address[] memory list = _list(300);
        vm.startPrank(sender);
        IERC20(USDC).approve(address(spread), 3_000e6);
        uint256 before = gasleft();
        spread.spreadToken(IERC20(USDC), 3_000e6, list);
        uint256 used = before - gasleft();
        vm.stopPrank();
        emit log_named_uint("gas for 300 USDC recipients", used);
        assertLt(used, 20_000_000);
        assertEq(IERC20(USDC).balanceOf(list[299]), 10e6);
    }

    function test_nativeEthOnBase() public {
        vm.deal(sender, 5 ether);
        vm.prank(sender);
        spread.spreadNative{value: 1 ether}(_list(10));
        assertEq(address(0x5000).balance, 0.1 ether);
        assertEq(sender.balance, 4 ether);
    }
}
