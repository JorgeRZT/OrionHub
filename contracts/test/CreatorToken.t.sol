// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {CreatorToken} from "../src/CreatorToken.sol";

contract CreatorTokenTest is Test {
    address internal creator = makeAddr("creator");
    address internal alice = makeAddr("alice");

    function test_mintsTheWholeSupplyOnceToTheRecipient() public {
        CreatorToken t = new CreatorToken("My Token", "MYT", 1_000_000, 18, creator);
        assertEq(t.name(), "My Token");
        assertEq(t.symbol(), "MYT");
        assertEq(t.decimals(), 18);
        assertEq(t.totalSupply(), 1_000_000 ether);
        assertEq(t.balanceOf(creator), 1_000_000 ether);
        assertEq(t.balanceOf(address(this)), 0, "the deployer gets nothing");
    }

    function test_decimalsAreConfigurableUpTo18AndScaleTheSupply() public {
        CreatorToken t12 = new CreatorToken("D", "D", 469_000_000_000, 12, creator);
        assertEq(t12.decimals(), 12);
        assertEq(t12.totalSupply(), 469_000_000_000 * 1e12);
        assertEq(t12.balanceOf(creator), 469_000_000_000 * 1e12);
        assertEq(new CreatorToken("D", "D", 5, 0, creator).totalSupply(), 5);
        assertEq(new CreatorToken("D", "D", 5, 18, creator).totalSupply(), 5 ether);
        vm.expectRevert(CreatorToken.InvalidDecimals.selector);
        new CreatorToken("D", "D", 5, 19, creator);
    }

    function testFuzz_rawSupplyAlwaysFitsInAUint128(uint256 supply, uint8 decimals) public {
        supply = bound(supply, 1, 1_000_000_000_000_000);
        decimals = uint8(bound(decimals, 0, 18));
        CreatorToken t = new CreatorToken("A", "A", supply, decimals, creator);
        assertLe(t.totalSupply(), type(uint128).max);
        assertEq(t.totalSupply(), supply * 10 ** decimals);
    }

    function test_supplyBoundsAreEnforced() public {
        new CreatorToken("A", "A", 1, 18, creator);
        new CreatorToken("A", "A", 1_000_000_000_000_000, 18, creator);
        vm.expectRevert(CreatorToken.InvalidSupply.selector);
        new CreatorToken("A", "A", 0, 18, creator);
        vm.expectRevert(CreatorToken.InvalidSupply.selector);
        new CreatorToken("A", "A", 1_000_000_000_000_001, 18, creator);
    }

    function test_rejectsEmptyOrOversizedNamesAndZeroRecipient() public {
        vm.expectRevert(CreatorToken.EmptyName.selector);
        new CreatorToken("", "A", 1, 18, creator);
        vm.expectRevert(CreatorToken.EmptySymbol.selector);
        new CreatorToken("A", "", 1, 18, creator);
        vm.expectRevert(CreatorToken.NameTooLong.selector);
        new CreatorToken(string(new bytes(65)), "A", 1, 18, creator);
        vm.expectRevert(CreatorToken.SymbolTooLong.selector);
        new CreatorToken("A", string(new bytes(17)), 1, 18, creator);
        vm.expectRevert(CreatorToken.ZeroRecipient.selector);
        new CreatorToken("A", "A", 1, 18, address(0));
    }

    function test_hasNoPrivilegedFunction() public {
        CreatorToken t = new CreatorToken("A", "A", 1, 18, creator);
        string[16] memory forbidden = [
            "mint(address,uint256)", "mint(uint256)", "burn(uint256)", "burn(address,uint256)", "burnFrom(address,uint256)",
            "owner()", "transferOwnership(address)", "renounceOwnership()", "pause()", "unpause()", "paused()",
            "blacklist(address)", "setTax(uint256)", "upgradeTo(address)", "upgradeToAndCall(address,bytes)",
            "implementation()"
        ];
        for (uint256 i; i < forbidden.length; ++i) {
            (bool ok,) = address(t).call(abi.encodeWithSignature(forbidden[i]));
            // a call to an absent selector reverts (no fallback); a present one could succeed or revert with a reason
            assertFalse(ok, forbidden[i]);
        }
        assertEq(t.totalSupply(), 1 ether);
    }

    function testFuzz_transfersNeverChangeTheSupply(uint256 supply, uint256 amount) public {
        supply = bound(supply, 1, 1_000_000_000_000_000);
        CreatorToken t = new CreatorToken("A", "A", supply, 18, creator);
        amount = bound(amount, 0, t.balanceOf(creator));
        vm.prank(creator);
        t.transfer(alice, amount);
        assertEq(t.totalSupply(), supply * 1e18);
        assertEq(t.balanceOf(creator) + t.balanceOf(alice), supply * 1e18);
    }
}
