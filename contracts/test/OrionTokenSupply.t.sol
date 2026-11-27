// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {OrionToken} from "../src/OrionToken.sol";

/// @notice Proves that ORION's supply cannot be inflated, reduced or otherwise altered after deployment, and that
///         the token has no owner or privileged role. These tests are written so that adding any such function in
///         the future (a mint, a burn, an owner, a proxy hook...) makes them fail.
contract OrionTokenSupplyTest is Test {
    uint256 internal constant SUPPLY = 1_000_000_000 ether;
    OrionToken internal token;
    address internal a = makeAddr("a");
    address internal b = makeAddr("b");

    function setUp() public {
        address[] memory r = new address[](2);
        uint256[] memory amt = new uint256[](2);
        (r[0], r[1]) = (a, b);
        (amt[0], amt[1]) = (400_000_000 ether, 600_000_000 ether);
        token = new OrionToken(r, amt);
    }

    /// @dev True if the runtime code can dispatch `selector` (every callable function appears as PUSH4 <selector>).
    function _dispatches(address target, bytes4 selector) internal view returns (bool) {
        bytes memory code = target.code;
        for (uint256 i; i + 4 < code.length; ++i) {
            if (
                code[i] == 0x63 && code[i + 1] == selector[0] && code[i + 2] == selector[1]
                    && code[i + 3] == selector[2] && code[i + 4] == selector[3]
            ) return true;
        }
        return false;
    }

    function test_theSearchMethodFindsRealFunctions() public view {
        // positive controls: if these were not found, the "absent" assertions below would prove nothing
        assertTrue(_dispatches(address(token), bytes4(keccak256("transfer(address,uint256)"))));
        assertTrue(_dispatches(address(token), bytes4(keccak256("totalSupply()"))));
        assertTrue(_dispatches(address(token), bytes4(keccak256("permit(address,address,uint256,uint256,uint8,bytes32,bytes32)"))));
    }

    function test_noFunctionThatCouldMintBurnOrAlterTheSupplyExists() public view {
        string[34] memory forbidden = [
            // minting
            "mint(address,uint256)", "mint(uint256)", "mintTo(address,uint256)", "mintBatch(address[],uint256[])",
            "issue(address,uint256)", "setMinter(address)", "addMinter(address)", "isMinter(address)", "minter()",
            // burning / supply changes
            "burn(uint256)", "burn(address,uint256)", "burnFrom(address,uint256)", "rebase(uint256)", "setTotalSupply(uint256)",
            "snapshot()", "flashMint(address,address,uint256,bytes)",
            // ownership and roles
            "owner()", "transferOwnership(address)", "renounceOwnership()", "setOwner(address)", "grantRole(bytes32,address)",
            "hasRole(bytes32,address)", "DEFAULT_ADMIN_ROLE()",
            // upgrades
            "upgradeTo(address)", "upgradeToAndCall(address,bytes)", "initialize()", "initialize(address)", "implementation()",
            // control over holders
            "pause()", "unpause()", "paused()", "blacklist(address)", "setTax(uint256)", "setFee(uint256)"
        ];
        for (uint256 i; i < forbidden.length; ++i) {
            assertFalse(_dispatches(address(token), bytes4(keccak256(bytes(forbidden[i])))), forbidden[i]);
        }
    }

    function test_noneOfThoseCallsSucceedsEither() public {
        bytes[5] memory calls = [
            abi.encodeWithSignature("mint(address,uint256)", a, 1 ether),
            abi.encodeWithSignature("burn(uint256)", 1 ether),
            abi.encodeWithSignature("owner()"),
            abi.encodeWithSignature("upgradeTo(address)", a),
            abi.encodeWithSignature("transferOwnership(address)", a)
        ];
        for (uint256 i; i < calls.length; ++i) {
            vm.prank(a);
            (bool ok,) = address(token).call(calls[i]);
            assertFalse(ok);
        }
        assertEq(token.totalSupply(), SUPPLY);
    }

    function test_theWholeSupplyIsMintedOnceInTheConstructorAndNeverAgain() public view {
        assertEq(token.totalSupply(), SUPPLY);
        assertEq(token.balanceOf(a) + token.balanceOf(b), SUPPLY);
    }

    function test_theTokenHoldsNoEtherAndCannotReceiveIt() public {
        assertEq(address(token).balance, 0);
        vm.deal(a, 1 ether);
        vm.prank(a);
        (bool ok,) = address(token).call{value: 1 ether}("");
        assertFalse(ok);
        assertEq(address(token).balance, 0);
    }

    function test_theCodeAtTheAddressHasNoProxyFootprint() public view {
        // an EIP-1967 implementation slot would be non-zero for a proxy; for a plain token all are empty
        bytes32 implSlot = 0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc;
        bytes32 adminSlot = 0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103;
        assertEq(vm.load(address(token), implSlot), bytes32(0));
        assertEq(vm.load(address(token), adminSlot), bytes32(0));
    }

    function testFuzz_supplyCannotChangeThroughAnyStandardOperation(uint256 amount, uint256 pk, uint8 op) public {
        pk = bound(pk, 1, type(uint128).max);
        address spender = makeAddr("spender");
        amount = bound(amount, 0, 400_000_000 ether);
        op = uint8(bound(op, 0, 3));

        if (op == 0) {
            vm.prank(a);
            token.transfer(b, amount);
        } else if (op == 1) {
            vm.prank(a);
            token.approve(spender, amount);
            vm.prank(spender);
            token.transferFrom(a, b, amount);
        } else if (op == 2) {
            vm.prank(a);
            token.approve(spender, type(uint256).max);
            vm.prank(spender);
            token.transferFrom(a, spender, amount);
        } else {
            address owner = vm.addr(pk);
            uint256 deadline = block.timestamp + 1 hours;
            bytes32 structHash = keccak256(
                abi.encode(
                    keccak256("Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)"),
                    owner, spender, amount, token.nonces(owner), deadline
                )
            );
            bytes32 digest = keccak256(abi.encodePacked("\x19\x01", token.DOMAIN_SEPARATOR(), structHash));
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
            token.permit(owner, spender, amount, deadline, v, r, s);
        }
        assertEq(token.totalSupply(), SUPPLY);
    }
}

contract SupplyHandler is Test {
    OrionToken public token;
    address[] public actors;

    constructor(OrionToken t, address a, address b) {
        token = t;
        actors.push(a);
        actors.push(b);
        for (uint256 i; i < 4; ++i) actors.push(makeAddr(string(abi.encodePacked("actor", i))));
    }

    function actorCount() external view returns (uint256) {
        return actors.length;
    }

    function transfer(uint256 from, uint256 to, uint256 amount) external {
        address f = actors[from % actors.length];
        address t = actors[to % actors.length];
        amount = bound(amount, 0, token.balanceOf(f));
        vm.prank(f);
        token.transfer(t, amount);
    }

    function approveAndPull(uint256 owner, uint256 spender, uint256 to, uint256 amount) external {
        address o = actors[owner % actors.length];
        address s = actors[spender % actors.length];
        address t = actors[to % actors.length];
        amount = bound(amount, 0, token.balanceOf(o));
        vm.prank(o);
        token.approve(s, amount);
        vm.prank(s);
        token.transferFrom(o, t, amount);
    }

    function transferToTheTokenItself(uint256 from, uint256 amount) external {
        address f = actors[from % actors.length];
        amount = bound(amount, 0, token.balanceOf(f));
        vm.prank(f);
        token.transfer(address(token), amount); // tokens sent to the contract are stuck, but never destroyed or created
    }
}

contract OrionTokenSupplyInvariantTest is Test {
    uint256 internal constant SUPPLY = 1_000_000_000 ether;
    OrionToken internal token;
    SupplyHandler internal handler;
    address internal a = makeAddr("a");
    address internal b = makeAddr("b");

    function setUp() public {
        address[] memory r = new address[](2);
        uint256[] memory amt = new uint256[](2);
        (r[0], r[1]) = (a, b);
        (amt[0], amt[1]) = (400_000_000 ether, 600_000_000 ether);
        token = new OrionToken(r, amt);
        handler = new SupplyHandler(token, a, b);
        targetContract(address(handler));
    }

    function invariant_totalSupplyNeverChanges() public view {
        assertEq(token.totalSupply(), SUPPLY);
    }

    function invariant_balancesAlwaysAddUpToTheSupply() public view {
        uint256 sum = token.balanceOf(address(token));
        for (uint256 i; i < handler.actorCount(); ++i) sum += token.balanceOf(handler.actors(i));
        assertEq(sum, SUPPLY, "no token is created or destroyed by any sequence of transfers");
    }
}
