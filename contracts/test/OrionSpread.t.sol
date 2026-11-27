// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {OrionSpread} from "../src/OrionSpread.sol";
import {
    TestToken, FeeOnTransferToken, BlocklistToken, NoReturnToken, FalseReturnToken, ReentrantToken, RejectingReceiver,
    ReentrantReceiver, NoRefundSender, ForceSend
} from "./mocks/SpreadMocks.sol";

contract OrionSpreadTest is Test {
    OrionSpread internal spread;
    TestToken internal token; // 18 decimals
    address internal alice = makeAddr("alice");

    event Spread(address indexed sender, address indexed token, uint256 recipients, uint256 amountPerRecipient, uint256 totalSent);

    function setUp() public {
        spread = new OrionSpread();
        token = new TestToken("TKN", 18);
        token.mint(alice, 1_000_000 ether);
    }

    function _list(uint256 n) internal pure returns (address[] memory list) {
        list = new address[](n);
        for (uint256 i; i < n; ++i) {
            list[i] = address(uint160(0x1000 + i));
        }
    }

    function _approve(address who, IERC20 t, uint256 amount) internal {
        vm.prank(who);
        t.approve(address(spread), amount);
    }

    // ------------------------------------------------------------------ preview

    function test_previewSplitsAndReportsRemainder() public view {
        (uint256 per, uint256 spent, uint256 rem) = spread.preview(100, 3);
        assertEq(per, 33);
        assertEq(spent, 99);
        assertEq(rem, 1);
        (per, spent, rem) = spread.preview(90, 3);
        assertEq(per, 30);
        assertEq(spent, 90);
        assertEq(rem, 0);
        (per, spent, rem) = spread.preview(2, 5);
        assertEq(per, 0);
        assertEq(spent, 0);
        assertEq(rem, 2);
    }

    function test_previewRejectsZeroRecipients() public {
        vm.expectRevert(OrionSpread.NoRecipients.selector);
        spread.preview(1, 0);
    }

    // ------------------------------------------------------------------ ERC-20

    function test_splitsEquallyAndTakesExactlyWhatItSends() public {
        address[] memory list = _list(7);
        _approve(alice, token, type(uint256).max);
        uint256 expectedPer = uint256(1_000 ether) / 7; // 142.857142857142857142 ether
        uint256 expectedSpent = expectedPer * 7;

        vm.expectEmit(true, true, false, true);
        emit Spread(alice, address(token), 7, expectedPer, expectedSpent);
        vm.prank(alice);
        (uint256 per, uint256 spent) = spread.spreadToken(token, 1_000 ether, list);

        assertEq(per, expectedPer);
        assertEq(spent, expectedSpent);
        for (uint256 i; i < 7; ++i) {
            assertEq(token.balanceOf(list[i]), expectedPer);
        }
        // the remainder (6 wei) never left the sender
        assertEq(1_000 ether - spent, 6);
        assertEq(token.balanceOf(alice), 1_000_000 ether - expectedSpent);
    }

    function test_theContractNeverHoldsTokens() public {
        _approve(alice, token, type(uint256).max);
        vm.prank(alice);
        spread.spreadToken(token, 12_345 ether, _list(11));
        assertEq(token.balanceOf(address(spread)), 0);
    }

    function test_onlyNeedsAllowanceForWhatIsSpent() public {
        // 100 / 3 -> 33 each, 99 spent: approving 99 is enough, the remainder is not needed
        _approve(alice, token, 99);
        vm.prank(alice);
        spread.spreadToken(token, 100, _list(3));
        assertEq(token.allowance(alice, address(spread)), 0);
    }

    function test_revertsWithoutEnoughAllowanceOrBalance() public {
        _approve(alice, token, 98);
        vm.prank(alice);
        vm.expectRevert();
        spread.spreadToken(token, 100, _list(3));

        token.mint(makeAddr("poor"), 10);
        _approve(makeAddr("poor"), token, type(uint256).max);
        vm.prank(makeAddr("poor"));
        vm.expectRevert();
        spread.spreadToken(token, 100, _list(3));
    }

    function test_oneRecipientGetsEverything() public {
        _approve(alice, token, 500);
        vm.prank(alice);
        spread.spreadToken(token, 500, _list(1));
        assertEq(token.balanceOf(address(0x1000)), 500);
    }

    function test_maximumBatchWorks() public {
        _approve(alice, token, type(uint256).max);
        address[] memory list = _list(300);
        vm.prank(alice);
        spread.spreadToken(token, 300_000 ether, list);
        assertEq(token.balanceOf(list[0]), 1_000 ether);
        assertEq(token.balanceOf(list[299]), 1_000 ether);
    }

    function test_gasForAFullBatchLeavesRoomInABlock() public {
        _approve(alice, token, type(uint256).max);
        address[] memory list = _list(300);
        uint256 before = gasleft();
        vm.prank(alice);
        spread.spreadToken(token, 300_000 ether, list);
        uint256 used = before - gasleft();
        // recipients receive tokens for the first time (cold, zero-to-nonzero storage): the worst case
        assertLt(used, 20_000_000, "a full batch must fit far below a block's gas limit");
    }

    function test_duplicatesReceiveOneShareEachOccurrence() public {
        address[] memory list = new address[](3);
        list[0] = address(0xA1);
        list[1] = address(0xA1);
        list[2] = address(0xB2);
        _approve(alice, token, type(uint256).max);
        vm.prank(alice);
        spread.spreadToken(token, 300, list);
        assertEq(token.balanceOf(address(0xA1)), 200);
        assertEq(token.balanceOf(address(0xB2)), 100);
    }

    function test_senderCanBeAmongTheRecipients() public {
        address[] memory list = new address[](2);
        list[0] = alice;
        list[1] = address(0xA1);
        _approve(alice, token, type(uint256).max);
        vm.prank(alice);
        spread.spreadToken(token, 100, list);
        assertEq(token.balanceOf(address(0xA1)), 50);
        assertEq(token.balanceOf(alice), 1_000_000 ether - 50);
    }

    // ---- validation

    function test_rejectsEmptyAndOversizedLists() public {
        _approve(alice, token, type(uint256).max);
        vm.startPrank(alice);
        vm.expectRevert(OrionSpread.NoRecipients.selector);
        spread.spreadToken(token, 100, new address[](0));
        vm.expectRevert(abi.encodeWithSelector(OrionSpread.TooManyRecipients.selector, 301));
        spread.spreadToken(token, 1_000_000, _list(301));
        vm.stopPrank();
    }

    function test_rejectsAmountsThatLeaveNothingForEachWallet() public {
        _approve(alice, token, type(uint256).max);
        vm.startPrank(alice);
        vm.expectRevert(OrionSpread.AmountTooSmall.selector);
        spread.spreadToken(token, 0, _list(3));
        vm.expectRevert(OrionSpread.AmountTooSmall.selector);
        spread.spreadToken(token, 2, _list(3));
        vm.stopPrank();
    }

    function test_rejectsZeroAddressAndTrapAddressesWithTheirIndex() public {
        _approve(alice, token, type(uint256).max);
        address[] memory list = _list(4);

        list[2] = address(0);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(OrionSpread.ZeroAddressRecipient.selector, 2));
        spread.spreadToken(token, 400, list);

        list[2] = address(spread);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(OrionSpread.InvalidRecipient.selector, 2));
        spread.spreadToken(token, 400, list);

        list[3] = address(token);
        list[2] = address(0x77);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(OrionSpread.InvalidRecipient.selector, 3));
        spread.spreadToken(token, 400, list);
    }

    function test_aBadEntryRevertsEverythingAtomically() public {
        _approve(alice, token, type(uint256).max);
        address[] memory list = _list(5);
        list[4] = address(0);
        vm.prank(alice);
        vm.expectRevert();
        spread.spreadToken(token, 500, list);
        for (uint256 i; i < 4; ++i) {
            assertEq(token.balanceOf(list[i]), 0, "earlier recipients must not keep anything");
        }
        assertEq(token.balanceOf(alice), 1_000_000 ether);
    }

    function test_rejectsATokenAddressThatIsNotAContract() public {
        vm.prank(alice);
        vm.expectRevert();
        spread.spreadToken(IERC20(makeAddr("eoa")), 100, _list(2));
    }

    // ---- unusual tokens

    function test_worksWithTokensThatReturnNothing() public {
        NoReturnToken usdt = new NoReturnToken();
        usdt.mint(alice, 1_000);
        vm.prank(alice);
        usdt.approve(address(spread), 1_000);
        vm.prank(alice);
        spread.spreadToken(IERC20(address(usdt)), 1_000, _list(4));
        assertEq(usdt.balanceOf(address(0x1000)), 250);
    }

    function test_revertsWithTokensThatReturnFalse() public {
        FalseReturnToken bad = new FalseReturnToken();
        vm.prank(alice);
        vm.expectRevert();
        spread.spreadToken(IERC20(address(bad)), 100, _list(2));
    }

    function test_feeOnTransferTokensDeliverLessButTheSenderPaysExactlyTheSplit() public {
        FeeOnTransferToken fee = new FeeOnTransferToken();
        fee.mint(alice, 1_000 ether);
        _approve(alice, fee, type(uint256).max);
        address[] memory list = _list(4);
        vm.prank(alice);
        (uint256 per, uint256 spent) = spread.spreadToken(fee, 1_000 ether, list);
        assertEq(per, 250 ether);
        assertEq(spent, 1_000 ether);
        assertEq(fee.balanceOf(alice), 0, "the sender paid the whole split");
        assertEq(fee.balanceOf(list[0]), 247.5 ether, "recipients receive less because of the token's own fee");
        assertEq(fee.balanceOf(address(spread)), 0);
    }

    function test_aBlockedRecipientRevertsTheWholeBatch() public {
        BlocklistToken blk = new BlocklistToken();
        blk.mint(alice, 1_000);
        _approve(alice, blk, type(uint256).max);
        address[] memory list = _list(5);
        blk.setBlocked(list[3]);
        vm.prank(alice);
        vm.expectRevert(bytes("blocked"));
        spread.spreadToken(blk, 1_000, list);
        assertEq(blk.balanceOf(list[0]), 0);
        assertEq(blk.balanceOf(alice), 1_000);
    }

    function test_tokenCallbacksCannotReenter() public {
        ReentrantToken re = new ReentrantToken();
        re.mint(alice, 10_000);
        address[] memory attackList = _list(2);
        re.arm(spread, attackList);
        _approve(alice, re, type(uint256).max);
        vm.prank(alice);
        spread.spreadToken(re, 1_000, _list(3));
        assertTrue(re.attacked());
        assertEq(re.innerRevert(), ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
        assertEq(re.balanceOf(address(0x1000)), 333, "the outer distribution completed normally");
    }

    // ------------------------------------------------------------------ native currency

    function test_nativeSplitsAndRefundsTheRemainder() public {
        address[] memory list = _list(3);
        vm.deal(alice, 10 ether);
        (uint256 p, uint256 spent, uint256 rem) = spread.preview(1 ether + 2, 3);
        assertEq(rem, (1 ether + 2) % 3);

        vm.expectEmit(true, true, false, true);
        emit Spread(alice, address(0), 3, p, spent);
        vm.prank(alice);
        (uint256 per2, uint256 spent2) = spread.spreadNative{value: 1 ether + 2}(list);

        assertEq(per2, p);
        assertEq(spent2, spent);
        for (uint256 i; i < 3; ++i) {
            assertEq(list[i].balance, p);
        }
        assertEq(alice.balance, 10 ether - spent, "the remainder came back");
        assertEq(address(spread).balance, 0);
    }

    function test_nativeExactSplitHasNoRefund() public {
        vm.deal(alice, 1 ether);
        vm.prank(alice);
        spread.spreadNative{value: 0.9 ether}(_list(3));
        assertEq(alice.balance, 0.1 ether);
        assertEq(address(0x1000).balance, 0.3 ether);
    }

    function test_nativeValidation() public {
        vm.deal(alice, 10 ether);
        vm.startPrank(alice);
        vm.expectRevert(OrionSpread.NoRecipients.selector);
        spread.spreadNative{value: 1}(new address[](0));
        vm.expectRevert(abi.encodeWithSelector(OrionSpread.TooManyRecipients.selector, 301));
        spread.spreadNative{value: 1 ether}(_list(301));
        vm.expectRevert(OrionSpread.AmountTooSmall.selector);
        spread.spreadNative{value: 0}(_list(2));
        vm.expectRevert(OrionSpread.AmountTooSmall.selector);
        spread.spreadNative{value: 2}(_list(3));
        address[] memory list = _list(3);
        list[1] = address(0);
        vm.expectRevert(abi.encodeWithSelector(OrionSpread.ZeroAddressRecipient.selector, 1));
        spread.spreadNative{value: 3}(list);
        list[1] = address(spread);
        vm.expectRevert(abi.encodeWithSelector(OrionSpread.InvalidRecipient.selector, 1));
        spread.spreadNative{value: 3}(list);
        vm.stopPrank();
    }

    function test_nativeRevertsAtomicallyWhenARecipientRejectsFunds() public {
        RejectingReceiver bad = new RejectingReceiver();
        address[] memory list = _list(3);
        list[2] = address(bad);
        vm.deal(alice, 3 ether);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(OrionSpread.NativeTransferFailed.selector, 2));
        spread.spreadNative{value: 3 ether}(list);
        assertEq(list[0].balance, 0);
        assertEq(alice.balance, 3 ether);
    }

    function test_nativeRecipientsCannotReenter() public {
        ReentrantReceiver evil = new ReentrantReceiver(spread);
        address[] memory list = new address[](2);
        list[0] = address(evil);
        list[1] = address(0x1000);
        vm.deal(alice, 2 ether);
        vm.prank(alice);
        spread.spreadNative{value: 2 ether}(list);
        assertTrue(evil.attacked());
        assertEq(evil.innerRevert(), ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
        assertEq(address(evil).balance, 1 ether);
    }

    function test_nativeFailsCleanlyIfTheSenderCannotReceiveTheRefund() public {
        NoRefundSender sender = new NoRefundSender();
        vm.deal(address(this), 10 ether);
        vm.expectRevert(OrionSpread.RefundFailed.selector);
        sender.go{value: 1 ether + 1}(spread, _list(3)); // leaves a remainder
        // with an exact split no refund is needed, so it succeeds
        sender.go{value: 0.9 ether}(spread, _list(3));
        assertEq(address(0x1000).balance, 0.3 ether);
    }

    // ------------------------------------------------------------------ no hidden powers

    function test_plainTransfersAreRejected() public {
        vm.deal(alice, 1 ether);
        vm.prank(alice);
        (bool ok,) = address(spread).call{value: 1 ether}("");
        assertFalse(ok);
        assertEq(address(spread).balance, 0);
    }

    function test_hasNoOwnerAdminFeeOrWithdrawFunctions() public {
        string[10] memory probes = [
            "owner()", "transferOwnership(address)", "withdraw()", "withdraw(address)", "rescue(address,uint256)",
            "setFee(uint256)", "pause()", "upgradeTo(address)", "sweep(address)", "fee()"
        ];
        for (uint256 i; i < probes.length; ++i) {
            (bool ok,) = address(spread).call(abi.encodeWithSignature(probes[i]));
            assertFalse(ok, probes[i]);
        }
    }

    function test_forcedEtherCannotBeTakenOrBreakAccounting() public {
        new ForceSend{value: 1 ether}(payable(address(spread)));
        assertEq(address(spread).balance, 1 ether);
        // a normal distribution is unaffected and does not touch the forced balance
        vm.deal(alice, 3 ether);
        vm.prank(alice);
        spread.spreadNative{value: 3 ether}(_list(3));
        assertEq(address(0x1000).balance, 1 ether);
        assertEq(address(spread).balance, 1 ether);
    }

    // ------------------------------------------------------------------ fuzz

    function testFuzz_tokenSplitConservesFundsAndIsEqual(uint256 total, uint8 countSeed) public {
        uint256 count = bound(countSeed, 1, 300);
        total = bound(total, count, 1_000_000 ether);
        address[] memory list = _list(count);
        _approve(alice, token, type(uint256).max);
        uint256 before = token.balanceOf(alice);

        vm.prank(alice);
        (uint256 per, uint256 spent) = spread.spreadToken(token, total, list);

        assertEq(per, total / count);
        assertEq(spent, per * count);
        assertLe(spent, total);
        assertLt(total - spent, count, "the remainder is always smaller than the number of recipients");
        assertEq(before - token.balanceOf(alice), spent);
        assertEq(token.balanceOf(list[0]), per);
        assertEq(token.balanceOf(list[count - 1]), per);
        assertEq(token.balanceOf(address(spread)), 0);
    }

    function testFuzz_nativeSplitConservesFunds(uint256 value, uint8 countSeed) public {
        uint256 count = bound(countSeed, 1, 300);
        value = bound(value, count, 1_000 ether);
        address[] memory list = _list(count);
        vm.deal(alice, value);

        vm.prank(alice);
        (uint256 per, uint256 spent) = spread.spreadNative{value: value}(list);

        assertEq(per, value / count);
        assertEq(alice.balance, value - spent, "everything not distributed came back");
        assertEq(list[count - 1].balance, per);
        assertEq(address(spread).balance, 0);
    }

    function testFuzz_previewMatchesWhatHappens(uint256 total, uint256 count) public {
        count = bound(count, 1, 300);
        total = bound(total, count, 1_000_000 ether);
        (uint256 per, uint256 spent, uint256 rem) = spread.preview(total, count);
        assertEq(spent + rem, total);
        assertEq(per * count, spent);
    }
}
