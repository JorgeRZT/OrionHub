// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {OrionToken} from "../src/OrionToken.sol";

contract OrionTokenTest is Test {
    uint256 internal constant SUPPLY = 1_000_000_000 ether;
    address internal a = makeAddr("a");
    address internal b = makeAddr("b");

    function _arrays(address r0, uint256 a0, address r1, uint256 a1)
        internal
        pure
        returns (address[] memory r, uint256[] memory amt)
    {
        r = new address[](2);
        amt = new uint256[](2);
        (r[0], r[1]) = (r0, r1);
        (amt[0], amt[1]) = (a0, a1);
    }

    function _token() internal returns (OrionToken) {
        (address[] memory r, uint256[] memory amt) = _arrays(a, 400_000_000 ether, b, 600_000_000 ether);
        return new OrionToken(r, amt);
    }

    function test_metadataAndSupply() public {
        OrionToken t = _token();
        assertEq(t.name(), "ORION");
        assertEq(t.symbol(), "ORION");
        assertEq(t.decimals(), 18);
        assertEq(t.totalSupply(), SUPPLY);
        assertEq(t.TOTAL_SUPPLY(), SUPPLY);
        assertEq(t.balanceOf(a), 400_000_000 ether);
        assertEq(t.balanceOf(b), 600_000_000 ether);
    }

    function test_noPrivilegedFunctionsExist() public {
        OrionToken t = _token();
        bytes[] memory calls = new bytes[](9);
        calls[0] = abi.encodeWithSignature("mint(address,uint256)", a, 1);
        calls[1] = abi.encodeWithSignature("burn(uint256)", 1);
        calls[2] = abi.encodeWithSignature("burnFrom(address,uint256)", a, 1);
        calls[3] = abi.encodeWithSignature("pause()");
        calls[4] = abi.encodeWithSignature("owner()");
        calls[5] = abi.encodeWithSignature("blacklist(address)", a);
        calls[6] = abi.encodeWithSignature("setTax(uint256)", 1);
        calls[7] = abi.encodeWithSignature("upgradeTo(address)", a);
        calls[8] = abi.encodeWithSignature("transferOwnership(address)", a);
        for (uint256 i; i < calls.length; ++i) {
            (bool ok,) = address(t).call(calls[i]);
            assertFalse(ok, "privileged function must not exist");
        }
    }

    function test_transfersMoveExactAmountsWithoutTax() public {
        OrionToken t = _token();
        vm.prank(a);
        t.transfer(b, 123 ether);
        assertEq(t.balanceOf(a), 400_000_000 ether - 123 ether);
        assertEq(t.balanceOf(b), 600_000_000 ether + 123 ether);
        assertEq(t.totalSupply(), SUPPLY);
    }

    function test_permitAllowsGaslessApproval() public {
        OrionToken t = _token();
        (address owner, uint256 pk) = makeAddrAndKey("permitOwner");
        vm.prank(a);
        t.transfer(owner, 10 ether);

        uint256 deadline = block.timestamp + 1 hours;
        bytes32 structHash = keccak256(
            abi.encode(
                keccak256("Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)"),
                owner,
                b,
                5 ether,
                t.nonces(owner),
                deadline
            )
        );
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", t.DOMAIN_SEPARATOR(), structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        t.permit(owner, b, 5 ether, deadline, v, r, s);
        assertEq(t.allowance(owner, b), 5 ether);
    }

    function test_revertsOnLengthMismatch() public {
        address[] memory r = new address[](2);
        uint256[] memory amt = new uint256[](1);
        vm.expectRevert(OrionToken.LengthMismatch.selector);
        new OrionToken(r, amt);
    }

    function test_revertsOnEmptyDistribution() public {
        vm.expectRevert(OrionToken.EmptyDistribution.selector);
        new OrionToken(new address[](0), new uint256[](0));
    }

    function test_revertsOnZeroRecipient() public {
        (address[] memory r, uint256[] memory amt) = _arrays(address(0), 1 ether, b, SUPPLY - 1 ether);
        vm.expectRevert(OrionToken.ZeroRecipient.selector);
        new OrionToken(r, amt);
    }

    function test_revertsOnZeroAmount() public {
        (address[] memory r, uint256[] memory amt) = _arrays(a, 0, b, SUPPLY);
        vm.expectRevert(OrionToken.ZeroAmount.selector);
        new OrionToken(r, amt);
    }

    function test_revertsWhenTotalIsNotExactlyTheSupply() public {
        (address[] memory r, uint256[] memory amt) = _arrays(a, 1 ether, b, SUPPLY);
        vm.expectRevert(abi.encodeWithSelector(OrionToken.WrongTotalSupply.selector, SUPPLY + 1 ether));
        new OrionToken(r, amt);

        (r, amt) = _arrays(a, 1 ether, b, SUPPLY - 2 ether);
        vm.expectRevert(abi.encodeWithSelector(OrionToken.WrongTotalSupply.selector, SUPPLY - 1 ether));
        new OrionToken(r, amt);
    }

    function testFuzz_supplyIsConstantAfterTransfers(uint256 amount, uint8 direction) public {
        OrionToken t = _token();
        (address from, address to) = direction % 2 == 0 ? (a, b) : (b, a);
        amount = bound(amount, 0, t.balanceOf(from));
        vm.prank(from);
        t.transfer(to, amount);
        assertEq(t.totalSupply(), SUPPLY);
        assertEq(t.balanceOf(a) + t.balanceOf(b), SUPPLY);
    }
}
