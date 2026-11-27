// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {OrionSpread} from "../../src/OrionSpread.sol";
import {TestToken} from "../mocks/SpreadMocks.sol";

contract SpreadHandler is Test {
    OrionSpread public spread;
    TestToken public token;
    address public sender = makeAddr("sender");
    uint256 public totalPulled;
    uint256 public totalDelivered;
    uint256 public ethIn;
    uint256 public ethOut;
    uint256 public calls;

    constructor(OrionSpread s, TestToken t) {
        spread = s;
        token = t;
        token.mint(sender, type(uint128).max);
        vm.prank(sender);
        token.approve(address(s), type(uint256).max);
        vm.deal(sender, type(uint128).max);
    }

    function _list(uint256 n, uint256 seed) internal pure returns (address[] memory list) {
        list = new address[](n);
        for (uint256 i; i < n; ++i) {
            list[i] = address(uint160(0x10000 + (uint256(keccak256(abi.encode(seed, i))) % 5_000)));
        }
    }

    function spreadToken(uint256 total, uint256 n, uint256 seed) external {
        n = bound(n, 1, 300);
        total = bound(total, n, 1e24);
        uint256 beforeSender = token.balanceOf(sender);
        vm.prank(sender);
        (uint256 per, uint256 spent) = spread.spreadToken(token, total, _list(n, seed));
        totalPulled += beforeSender - token.balanceOf(sender);
        totalDelivered += per * n;
        assertEq(spent, per * n);
        ++calls;
    }

    function spreadNative(uint256 value, uint256 n, uint256 seed) external {
        n = bound(n, 1, 300);
        value = bound(value, n, 1_000 ether);
        uint256 before = sender.balance;
        vm.prank(sender);
        (, uint256 spent) = spread.spreadNative{value: value}(_list(n, seed));
        ethIn += value;
        ethOut += spent;
        assertEq(before - sender.balance, spent, "only what was distributed leaves the sender");
        ++calls;
    }
}

contract SpreadInvariantTest is Test {
    OrionSpread internal spread;
    TestToken internal token;
    SpreadHandler internal handler;

    function setUp() public {
        spread = new OrionSpread();
        token = new TestToken("INV", 18);
        handler = new SpreadHandler(spread, token);
        targetContract(address(handler));
    }

    function invariant_contractNeverHoldsTokens() public view {
        assertEq(token.balanceOf(address(spread)), 0);
    }

    function invariant_contractNeverHoldsNativeCurrency() public view {
        assertEq(address(spread).balance, 0);
    }

    function invariant_senderPaysExactlyWhatRecipientsReceive() public view {
        assertEq(handler.totalPulled(), handler.totalDelivered());
    }

    function invariant_nativeIsFullyAccountedFor() public view {
        // everything sent in is either delivered or refunded: nothing is created or lost
        assertLe(handler.ethOut(), handler.ethIn());
    }
}
