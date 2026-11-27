// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {OrionFixture} from "./OrionFixture.sol";
import {GenesisLocker} from "../src/GenesisLocker.sol";
import {INonfungiblePositionManager} from "../src/interfaces/INonfungiblePositionManager.sol";
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";

contract GenesisLockerTest is OrionFixture {
    uint256 internal tokenId;

    function setUp() public override {
        super.setUp();
        _finalizable(100_000e6);
        d.presale.finalizePresale();
        tokenId = d.presale.genesisTokenId();
    }

    function test_constructorRejectsZeroAddresses() public {
        vm.expectRevert(GenesisLocker.ZeroAddress.selector);
        new GenesisLocker(address(0), treasuryMultisig);
        vm.expectRevert(GenesisLocker.ZeroAddress.selector);
        new GenesisLocker(address(pm), address(0));
    }

    function test_immutablesAndLock() public view {
        assertEq(address(d.locker.positionManager()), address(pm));
        assertEq(d.locker.feeRecipient(), treasuryMultisig);
        assertEq(pm.ownerOf(tokenId), address(d.locker));
        assertTrue(d.locker.isLocked(tokenId));
    }

    function test_onlyPositionManagerCanRegisterNfts() public {
        vm.expectRevert(GenesisLocker.NotPositionManager.selector);
        d.locker.onERC721Received(address(this), address(this), 999, "");
    }

    function test_receiverReturnsMagicValue() public {
        vm.prank(address(pm));
        bytes4 ret = d.locker.onERC721Received(address(this), address(this), 999, "");
        assertEq(ret, IERC721Receiver.onERC721Received.selector);
    }

    // ---- fees ------------------------------------------------------------

    function test_anyoneCanCollectFeesToFixedRecipient() public {
        // 1,000 USDC and 5,000 ORION of fees accrued
        deal(address(usdc), address(pm), usdc.balanceOf(address(pm)) + 1_000e6);
        deal(address(d.token), address(pm), d.token.balanceOf(address(pm)) + 5_000 ether);
        bool orionIsToken0 = _token0() == address(d.token);
        pm.accrueFees(tokenId, orionIsToken0 ? 5_000 ether : 1_000e6, orionIsToken0 ? 1_000e6 : 5_000 ether);

        uint256 usdcBefore = usdc.balanceOf(treasuryMultisig);
        uint256 orionBefore = d.token.balanceOf(treasuryMultisig);

        vm.prank(makeAddr("randomCaller"));
        d.locker.collectFees(tokenId);

        assertEq(usdc.balanceOf(treasuryMultisig) - usdcBefore, 1_000e6);
        assertEq(d.token.balanceOf(treasuryMultisig) - orionBefore, 5_000 ether);
        assertEq(pm.ownerOf(tokenId), address(d.locker), "position stays locked");
    }

    function test_collectFeesDoesNotTouchPrincipal() public {
        uint256 usdcInPoolBefore = usdc.balanceOf(address(pm));
        uint256 orionInPoolBefore = d.token.balanceOf(address(pm));
        d.locker.collectFees(tokenId); // zero fees accrued
        assertEq(usdc.balanceOf(address(pm)), usdcInPoolBefore);
        assertEq(d.token.balanceOf(address(pm)), orionInPoolBefore);
        assertGt(_liquidity(), 0);
    }

    function test_collectFeesForUnknownTokenReverts() public {
        vm.expectRevert(GenesisLocker.NotLocked.selector);
        d.locker.collectFees(tokenId + 1);
    }

    function test_feeRecipientCannotBeChanged() public {
        bytes[] memory calls = new bytes[](3);
        calls[0] = abi.encodeWithSignature("setFeeRecipient(address)", alice);
        calls[1] = abi.encodeWithSignature("transferOwnership(address)", alice);
        calls[2] = abi.encodeWithSignature("owner()");
        for (uint256 i; i < calls.length; ++i) {
            (bool ok,) = address(d.locker).call(calls[i]);
            assertFalse(ok);
        }
    }

    // ---- the principal can never be recovered ------------------------------

    function test_nobodyCanWithdrawPrincipal() public {
        address[5] memory actors = [
            address(this), // the deployer
            treasuryMultisig,
            address(d.presale),
            alice,
            address(d.treasuryVesting)
        ];
        uint128 liquidity = _liquidity();

        for (uint256 i; i < actors.length; ++i) {
            vm.startPrank(actors[i]);
            vm.expectRevert(bytes("Not approved"));
            pm.decreaseLiquidity(
                INonfungiblePositionManager.DecreaseLiquidityParams(tokenId, liquidity, 0, 0, block.timestamp)
            );
            vm.expectRevert(bytes("Not approved"));
            pm.collect(INonfungiblePositionManager.CollectParams(tokenId, actors[i], type(uint128).max, type(uint128).max));
            vm.expectRevert(bytes("Not approved"));
            pm.burn(tokenId);
            vm.stopPrank();
        }
    }

    function test_nobodyCanTransferTheNft() public {
        address[4] memory actors = [address(this), treasuryMultisig, address(d.presale), alice];
        for (uint256 i; i < actors.length; ++i) {
            vm.startPrank(actors[i]);
            vm.expectRevert();
            pm.transferFrom(address(d.locker), actors[i], tokenId);
            vm.expectRevert();
            pm.safeTransferFrom(address(d.locker), actors[i], tokenId);
            vm.stopPrank();
        }
        assertEq(pm.ownerOf(tokenId), address(d.locker));
    }

    function test_lockerNeverGrantsApprovals() public view {
        assertEq(pm.getApproved(tokenId), address(0));
        address[5] memory actors = [address(this), treasuryMultisig, address(d.presale), alice, address(d.token)];
        for (uint256 i; i < actors.length; ++i) {
            assertFalse(pm.isApprovedForAll(address(d.locker), actors[i]));
        }
    }

    function test_lockerHasNoWayToApproveOrTransfer() public {
        // Any call that is not one of its explicit functions must fail. Probe the dangerous ones.
        bytes[] memory calls = new bytes[](9);
        calls[0] = abi.encodeWithSignature("approve(address,uint256)", alice, tokenId);
        calls[1] = abi.encodeWithSignature("setApprovalForAll(address,bool)", alice, true);
        calls[2] = abi.encodeWithSignature("transfer(address,uint256)", alice, tokenId);
        calls[3] = abi.encodeWithSignature("withdraw(uint256)", tokenId);
        calls[4] = abi.encodeWithSignature("unlock(uint256)", tokenId);
        calls[5] = abi.encodeWithSignature("rescue(address,uint256)", alice, tokenId);
        calls[6] = abi.encodeWithSignature("execute(address,bytes)", address(pm), "");
        calls[7] = abi.encodeWithSignature("isValidSignature(bytes32,bytes)", bytes32(0), "");
        calls[8] = abi.encodeWithSignature("multicall(bytes[])", new bytes[](0));
        for (uint256 i; i < calls.length; ++i) {
            vm.prank(treasuryMultisig);
            (bool ok,) = address(d.locker).call(calls[i]);
            assertFalse(ok, "locker must not expose this");
        }
        assertEq(pm.ownerOf(tokenId), address(d.locker));
        assertEq(pm.getApproved(tokenId), address(0));
    }

    function test_lockerReceivesNoEther() public {
        vm.deal(address(this), 1 ether);
        (bool ok,) = address(d.locker).call{value: 1 ether}("");
        assertFalse(ok);
    }

    function _liquidity() internal view returns (uint128 liquidity) {
        (,, liquidity,,,,) = pm.position(tokenId);
    }

    function _token0() internal view returns (address token0) {
        (token0,,,,,,) = pm.position(tokenId);
    }
}
