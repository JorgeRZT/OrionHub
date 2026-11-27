// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {OpsaleToken} from "../src/OpsaleToken.sol";
import {OrionSpread} from "../src/OrionSpread.sol";

contract OpsaleTokenTest is Test {
    OpsaleToken internal token;
    address internal holder = makeAddr("holder");

    function setUp() public {
        token = new OpsaleToken(holder);
    }

    function test_metadata() public view {
        assertEq(token.symbol(), "OPSALE");
        assertEq(token.name(), "Orion Presale | Visit https://verifyorion.com");
        assertEq(token.decimals(), 0);
    }

    function test_supplyIsOneMillionWholeTokensAllMintedToTheHolder() public view {
        assertEq(token.totalSupply(), 1_000_000);
        assertEq(token.TOTAL_SUPPLY(), 1_000_000);
        assertEq(token.balanceOf(holder), 1_000_000);
    }

    function test_rejectsAZeroHolder() public {
        vm.expectRevert(OpsaleToken.ZeroHolder.selector);
        new OpsaleToken(address(0));
    }

    function test_transfersMoveWholeTokens() public {
        vm.prank(holder);
        token.transfer(address(0xA1), 1);
        assertEq(token.balanceOf(address(0xA1)), 1);
        assertEq(token.balanceOf(holder), 999_999);
        assertEq(token.totalSupply(), 1_000_000);
    }

    function test_hasNoPrivilegedFunctions() public {
        string[8] memory probes = [
            "owner()", "mint(address,uint256)", "burn(uint256)", "pause()", "setName(string)", "transferOwnership(address)",
            "upgradeTo(address)", "blacklist(address)"
        ];
        for (uint256 i; i < probes.length; ++i) {
            (bool ok,) = address(token).call(abi.encodeWithSignature(probes[i], address(1), 1));
            assertFalse(ok, probes[i]);
        }
    }

    function testFuzz_supplyNeverChanges(uint256 amount, address to) public {
        vm.assume(to != address(0));
        amount = bound(amount, 0, 1_000_000);
        vm.prank(holder);
        token.transfer(to, amount);
        assertEq(token.totalSupply(), 1_000_000);
    }

    // ---- the intended use: one token to every wallet of a list, through Orion Spread

    function test_oneTokenToEachOf300WalletsInASingleTransaction() public {
        OrionSpread spread = new OrionSpread();
        address[] memory list = new address[](300);
        for (uint256 i; i < 300; ++i) list[i] = address(uint160(0x9000 + i));

        vm.startPrank(holder);
        token.approve(address(spread), 300);
        // the whole amount is 300 tokens for 300 wallets: exactly 1 each, nothing left over
        (uint256 per, uint256 spent) = spread.spreadToken(IERC20(address(token)), 300, list);
        vm.stopPrank();

        assertEq(per, 1);
        assertEq(spent, 300);
        assertEq(token.balanceOf(list[0]), 1);
        assertEq(token.balanceOf(list[299]), 1);
        assertEq(token.balanceOf(holder), 1_000_000 - 300);
        assertEq(token.balanceOf(address(spread)), 0);
    }

    function test_theWholeSupplyReachesAMillionWalletsInBatches() public {
        // 1,000,000 tokens at 1 per wallet is 3,334 batches of at most 300. Check the arithmetic of the plan.
        uint256 maxPerTx = new OrionSpread().MAX_RECIPIENTS();
        assertEq((1_000_000 + maxPerTx - 1) / maxPerTx, 3_334);
    }
}
