// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {OrionFixture} from "./OrionFixture.sol";
import {OrionPresale} from "../src/OrionPresale.sol";
import {GenesisLocker} from "../src/GenesisLocker.sol";
import {MockPool} from "./mocks/MockPositionManager.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract OrionPresaleTest is OrionFixture {
    OrionPresale internal presale;

    event Contributed(address indexed account, uint256 amount, uint256 totalRaised);
    event Withdrawn(address indexed account, uint256 amount, uint256 totalRaised);
    event Refunded(address indexed account, uint256 amount);
    event Claimed(address indexed account, uint256 orionAmount);

    function setUp() public virtual override {
        super.setUp();
        presale = d.presale;
    }

    function _config() internal view returns (OrionPresale.Config memory c) {
        c = OrionPresale.Config({
            usdc: address(usdc),
            orion: address(d.token),
            positionManager: address(pm),
            locker: address(d.locker),
            treasury: treasuryMultisig,
            unsoldRecipient: address(d.treasuryVesting),
            priceUsdcPerOrion: 2000,
            softCap: 100_000e6,
            hardCap: 300_000e6,
            minContribution: 50e6,
            maxContribution: 5_000e6,
            startTime: uint64(block.timestamp + 1 days),
            endTime: uint64(block.timestamp + 15 days),
            finalizationTimeout: 365 days,
            liquidityBps: 6000
        });
    }

    function _wrongState(OrionPresale.State s) internal pure returns (bytes memory) {
        return abi.encodeWithSelector(OrionPresale.WrongState.selector, s);
    }

    // ------------------------------------------------------------------ constructor

    function test_constructorStoresConfig() public view {
        assertEq(address(presale.usdc()), address(usdc));
        assertEq(address(presale.orion()), address(d.token));
        assertEq(address(presale.positionManager()), address(pm));
        assertEq(presale.locker(), address(d.locker));
        assertEq(presale.treasury(), treasuryMultisig);
        assertEq(presale.unsoldRecipient(), address(d.treasuryVesting));
        assertEq(presale.priceUsdcPerOrion(), 2000);
        assertEq(presale.softCap(), 100_000e6);
        assertEq(presale.hardCap(), 300_000e6);
        assertEq(presale.minContribution(), 50e6);
        assertEq(presale.maxContribution(), 5_000e6);
        assertEq(presale.startTime(), start);
        assertEq(presale.endTime(), end);
        assertEq(presale.liquidityBps(), 6000);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Pending));
    }

    function test_constructorRejectsZeroAddresses() public {
        for (uint256 i; i < 6; ++i) {
            OrionPresale.Config memory c = _config();
            if (i == 0) c.usdc = address(0);
            if (i == 1) c.orion = address(0);
            if (i == 2) c.positionManager = address(0);
            if (i == 3) c.locker = address(0);
            if (i == 4) c.treasury = address(0);
            if (i == 5) c.unsoldRecipient = address(0);
            vm.expectRevert(OrionPresale.ZeroAddress.selector);
            new OrionPresale(c);
        }
    }

    function test_constructorRejectsInvalidConfigs() public {
        for (uint256 i; i < 11; ++i) {
            OrionPresale.Config memory c = _config();
            if (i == 0) c.priceUsdcPerOrion = 0;
            if (i == 1) c.softCap = 0;
            if (i == 2) c.softCap = c.hardCap + 1;
            if (i == 3) c.minContribution = 0;
            if (i == 4) c.minContribution = c.maxContribution + 1;
            if (i == 5) c.startTime = uint64(block.timestamp); // not in the future
            if (i == 6) c.endTime = c.startTime; // empty window
            if (i == 7) c.liquidityBps = 0;
            if (i == 8) c.liquidityBps = 10_000;
            if (i == 9) c.finalizationTimeout = 7 days - 1; // too short for anyone to finalise
            if (i == 10) c.finalizationTimeout = 3_650 days + 1; // the safety valve must stay finite
            vm.expectRevert(OrionPresale.InvalidConfig.selector);
            new OrionPresale(c);
        }
    }

    function test_finalizationWindowIsConfigurableWithinBounds() public {
        OrionPresale.Config memory c = _config();
        c.finalizationTimeout = 7 days; // the shortest allowed
        assertEq(new OrionPresale(c).finalizationDeadline(), uint256(c.endTime) + 7 days);
        c.finalizationTimeout = 3_650 days; // the longest allowed
        assertEq(new OrionPresale(c).finalizationDeadline(), uint256(c.endTime) + 3_650 days);
        assertEq(presale.MIN_FINALIZATION_TIMEOUT(), 7 days);
        assertEq(presale.MAX_FINALIZATION_TIMEOUT(), 3_650 days);
    }

    function test_noTimePressureOnBuyersTheEmergencyWindowStartsOnlyAfterTheSaleEnds() public {
        _raise(100_000e6);
        // while the sale is open (even 300 days in, for a long sale) buyers can still join and withdraw
        vm.warp(end - 1);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Active));
        // after the end the sale is finalizable for a full year, not 30 days
        vm.warp(end);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Finalizable));
        vm.warp(uint256(end) + 30 days + 1);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Finalizable), "30 days is no longer a deadline");
        vm.warp(uint256(end) + 364 days);
        presale.finalizePresale();
        assertTrue(presale.finalized());
    }

    function test_theEmergencyValveStillOpensRefundsWhenFinalisationNeverHappens() public {
        _finalizable(100_000e6);
        vm.warp(presale.finalizationDeadline());
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Finalizable));
        vm.warp(presale.finalizationDeadline() + 1);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Failed));
        vm.prank(vm.addr(10_000));
        presale.refund();
    }

    // ------------------------------------------------------------------ pricing helpers

    function test_tokensForUsesPresalePrice() public view {
        assertEq(presale.tokensFor(1e6), 500 ether); // 1 USDC buys 500 ORION at 0.002
        assertEq(presale.tokensFor(300_000e6), 150_000_000 ether);
        assertEq(presale.tokensFor(1), 500_000_000_000_000); // rounds down, never up
    }

    function test_genesisPriceMatchesPresalePrice() public view {
        uint160 sqrtP = presale.genesisSqrtPriceX96();
        uint256 scaled = _scaledPrice(sqrtP);
        bool orionIsToken0 = address(d.token) < address(usdc);
        // token1 per token0, raw units, scaled by 1e36
        uint256 expected = orionIsToken0 ? (2000 * 1e36) / 1e18 : (1e18 * 1e36) / 2000;
        assertApproxEqRel(scaled, expected, 1e-9 ether);
    }

    // ------------------------------------------------------------------ contribute

    function test_cannotContributeBeforeStart() public {
        usdc.mint(alice, 100e6);
        vm.startPrank(alice);
        usdc.approve(address(presale), 100e6);
        vm.expectRevert(_wrongState(OrionPresale.State.Pending));
        presale.contribute(100e6);
        vm.stopPrank();
    }

    function test_contributeAccountsAndEmits() public {
        vm.warp(start);
        usdc.mint(alice, 1_000e6);
        vm.startPrank(alice);
        usdc.approve(address(presale), 1_000e6);
        vm.expectEmit(true, false, false, true);
        emit Contributed(alice, 1_000e6, 1_000e6);
        uint256 accepted = presale.contribute(1_000e6);
        vm.stopPrank();

        assertEq(accepted, 1_000e6);
        assertEq(presale.contributions(alice), 1_000e6);
        assertEq(presale.raised(), 1_000e6);
        assertEq(usdc.balanceOf(address(presale)), 1_000e6);
        assertEq(usdc.balanceOf(alice), 0);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Active));
    }

    function test_contributionsAccumulatePerWallet() public {
        vm.warp(start);
        _contribute(alice, 100e6);
        _contribute(alice, 200e6);
        assertEq(presale.contributions(alice), 300e6);
        assertEq(presale.raised(), 300e6);
    }

    function test_contributeRejectsZero() public {
        vm.warp(start);
        vm.prank(alice);
        vm.expectRevert(OrionPresale.ZeroAmount.selector);
        presale.contribute(0);
    }

    function test_contributeRejectsBelowMinimum() public {
        vm.warp(start);
        usdc.mint(alice, 100e6);
        vm.startPrank(alice);
        usdc.approve(address(presale), 100e6);
        vm.expectRevert(OrionPresale.BelowMinimum.selector);
        presale.contribute(49_999_999);
        presale.contribute(50e6); // exactly the minimum is fine
        vm.stopPrank();
    }

    function test_smallTopUpAllowedOnceAboveMinimum() public {
        vm.warp(start);
        _contribute(alice, 50e6);
        _contribute(alice, 1); // total already above the minimum
        assertEq(presale.contributions(alice), 50e6 + 1);
    }

    function test_contributeRejectsAboveWalletCap() public {
        vm.warp(start);
        _contribute(alice, 5_000e6);
        usdc.mint(alice, 1);
        vm.startPrank(alice);
        usdc.approve(address(presale), 1);
        vm.expectRevert(OrionPresale.ExceedsWalletCap.selector);
        presale.contribute(1);
        vm.stopPrank();
    }

    function test_contributeRejectsSingleAmountAboveWalletCap() public {
        vm.warp(start);
        usdc.mint(alice, 5_000e6 + 1);
        vm.startPrank(alice);
        usdc.approve(address(presale), type(uint256).max);
        vm.expectRevert(OrionPresale.ExceedsWalletCap.selector);
        presale.contribute(5_000e6 + 1);
        vm.stopPrank();
    }

    function test_contributeFailsWithoutAllowance() public {
        vm.warp(start);
        usdc.mint(alice, 100e6);
        vm.prank(alice);
        vm.expectRevert();
        presale.contribute(100e6);
    }

    function test_hardCapPartialFillAndEarlyEnd() public {
        _raise(299_980e6);
        // 20 USDC remaining, below the 50 USDC minimum, but it fills the cap so it is allowed
        usdc.mint(alice, 100e6);
        vm.startPrank(alice);
        usdc.approve(address(presale), 100e6);
        uint256 accepted = presale.contribute(100e6);
        vm.stopPrank();

        assertEq(accepted, 20e6, "only the remaining cap is taken");
        assertEq(usdc.balanceOf(alice), 80e6, "excess is not pulled");
        assertEq(presale.raised(), 300_000e6);
        // the sale ends as soon as the hard cap is hit, well before endTime
        assertLt(block.timestamp, end);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Finalizable));
    }

    function test_cannotContributeAfterHardCap() public {
        _raise(300_000e6);
        usdc.mint(alice, 100e6);
        vm.startPrank(alice);
        usdc.approve(address(presale), 100e6);
        vm.expectRevert(_wrongState(OrionPresale.State.Finalizable));
        presale.contribute(100e6);
        vm.stopPrank();
    }

    function test_cannotContributeAfterEnd() public {
        _raise(1_000e6);
        vm.warp(end);
        usdc.mint(alice, 100e6);
        vm.startPrank(alice);
        usdc.approve(address(presale), 100e6);
        vm.expectRevert(_wrongState(OrionPresale.State.Failed));
        presale.contribute(100e6);
        vm.stopPrank();
    }

    function test_contributeRevertsWhenOrionBackingIsMissing() public {
        // A presale whose ORION backing is too small must refuse contributions.
        OrionPresale.Config memory c = _config();
        OrionPresale unbacked = new OrionPresale(c);
        vm.warp(c.startTime);
        usdc.mint(alice, 100e6);
        vm.startPrank(alice);
        usdc.approve(address(unbacked), 100e6);
        vm.expectRevert(abi.encodeWithSelector(OrionPresale.InsufficientOrionBacking.selector, 0, 80_000 ether));
        unbacked.contribute(100e6);
        vm.stopPrank();
    }

    // ------------------------------------------------------------------ withdraw

    function test_withdrawReturnsFullContributionWhileActive() public {
        vm.warp(start);
        _contribute(alice, 1_000e6);
        _contribute(bob, 500e6);

        vm.expectEmit(true, false, false, true);
        emit Withdrawn(alice, 1_000e6, 500e6);
        vm.prank(alice);
        presale.withdrawContribution();

        assertEq(usdc.balanceOf(alice), 1_000e6);
        assertEq(presale.contributions(alice), 0);
        assertEq(presale.raised(), 500e6);
    }

    function test_withdrawThenContributeAgain() public {
        vm.warp(start);
        _contribute(alice, 1_000e6);
        vm.prank(alice);
        presale.withdrawContribution();
        _contribute(alice, 60e6);
        assertEq(presale.contributions(alice), 60e6);
    }

    function test_withdrawWithNothingReverts() public {
        vm.warp(start);
        vm.prank(alice);
        vm.expectRevert(OrionPresale.NothingToWithdraw.selector);
        presale.withdrawContribution();
    }

    function test_withdrawNotPossibleAfterEnd() public {
        _raise(100_000e6);
        vm.warp(end);
        vm.prank(vm.addr(10_000));
        vm.expectRevert(_wrongState(OrionPresale.State.Finalizable));
        presale.withdrawContribution();
    }

    function test_withdrawNotPossibleBeforeStart() public {
        vm.prank(alice);
        vm.expectRevert(_wrongState(OrionPresale.State.Pending));
        presale.withdrawContribution();
    }

    // ------------------------------------------------------------------ state boundaries

    function test_statePendingActiveBoundaries() public {
        vm.warp(start - 1);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Pending));
        vm.warp(start);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Active));
        vm.warp(end - 1);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Active));
    }

    function test_softCapBoundary_failedJustBelow() public {
        _raise(100_000e6 - 1);
        vm.warp(end - 1);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Active));
        vm.warp(end);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Failed));
    }

    function test_softCapBoundary_finalizableAtExactlySoftCap() public {
        _raise(100_000e6);
        vm.warp(end - 1);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Active), "reaching the softcap alone changes nothing");
        vm.warp(end);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Finalizable));
    }

    function test_emptySaleFails() public {
        vm.warp(end);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Failed));
    }

    // ------------------------------------------------------------------ refund

    function test_refundAfterFailure() public {
        vm.warp(start);
        _contribute(alice, 1_000e6);
        _contribute(bob, 2_000e6);
        vm.warp(end);

        vm.expectEmit(true, false, false, true);
        emit Refunded(alice, 1_000e6);
        vm.prank(alice);
        presale.refund();
        vm.prank(bob);
        presale.refund();

        assertEq(usdc.balanceOf(alice), 1_000e6);
        assertEq(usdc.balanceOf(bob), 2_000e6);
        assertEq(usdc.balanceOf(address(presale)), 0);
    }

    function test_refundHasNoDeadline() public {
        vm.warp(start);
        _contribute(alice, 1_000e6);
        vm.warp(end + 5 * 365 days);
        vm.prank(alice);
        presale.refund();
        assertEq(usdc.balanceOf(alice), 1_000e6);
    }

    function test_doubleRefundReverts() public {
        vm.warp(start);
        _contribute(alice, 1_000e6);
        vm.warp(end);
        vm.startPrank(alice);
        presale.refund();
        vm.expectRevert(OrionPresale.NothingToWithdraw.selector);
        presale.refund();
        vm.stopPrank();
    }

    function test_refundByNonContributorReverts() public {
        vm.warp(start);
        _contribute(alice, 1_000e6);
        vm.warp(end);
        vm.prank(bob);
        vm.expectRevert(OrionPresale.NothingToWithdraw.selector);
        presale.refund();
    }

    function test_refundNotAvailableWhileActiveOrAfterSuccess() public {
        vm.warp(start);
        _contribute(alice, 1_000e6);
        vm.prank(alice);
        vm.expectRevert(_wrongState(OrionPresale.State.Active));
        presale.refund();

        _finalizableFromActive(100_000e6 - 1_000e6);
        vm.prank(alice);
        vm.expectRevert(_wrongState(OrionPresale.State.Finalizable));
        presale.refund();

        presale.finalizePresale();
        vm.prank(alice);
        vm.expectRevert(_wrongState(OrionPresale.State.Finalized));
        presale.refund();
    }

    /// @dev Adds more contributions on top of existing ones, then jumps to endTime.
    function _finalizableFromActive(uint256 more) internal {
        uint256 remaining = more;
        uint256 i;
        while (remaining > 0) {
            uint256 chunk = remaining > cfg.maxContribution ? cfg.maxContribution : remaining;
            if (remaining - chunk > 0 && remaining - chunk < cfg.minContribution) chunk -= cfg.minContribution;
            _contribute(vm.addr(20_000 + i), chunk);
            remaining -= chunk;
            ++i;
        }
        vm.warp(end);
    }

    function test_recoverUnsoldOrionOnlyAfterFailure() public {
        vm.expectRevert(_wrongState(OrionPresale.State.Pending));
        presale.recoverUnsoldOrion();

        vm.warp(end);
        uint256 balance = d.token.balanceOf(address(presale));
        assertEq(balance, 250_000_000 ether);
        presale.recoverUnsoldOrion();
        assertEq(d.token.balanceOf(address(d.treasuryVesting)), 150_000_000 ether + 250_000_000 ether);
        assertEq(d.token.balanceOf(address(presale)), 0);

        vm.expectRevert(OrionPresale.ZeroAmount.selector);
        presale.recoverUnsoldOrion();
    }

    // ------------------------------------------------------------------ finalisation

    function test_finalizeBeforeEndReverts() public {
        _raise(100_000e6);
        vm.expectRevert(_wrongState(OrionPresale.State.Active));
        presale.finalizePresale();
    }

    function test_finalizeWhenFailedReverts() public {
        _raise(99_000e6);
        vm.warp(end);
        vm.expectRevert(_wrongState(OrionPresale.State.Failed));
        presale.finalizePresale();
    }

    function test_finalizeAtHardCapMovesFundsAndLocksLiquidity() public {
        _raise(300_000e6);
        address anyone = makeAddr("anyone");
        vm.prank(anyone); // permissionless, no privileged caller needed
        presale.finalizePresale();

        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Finalized));
        assertTrue(presale.finalized());

        // 60% to liquidity, 40% to treasury
        assertEq(usdc.balanceOf(treasuryMultisig), 120_000e6);
        assertEq(usdc.balanceOf(address(pm)), 180_000e6);
        assertEq(usdc.balanceOf(address(presale)), 0);

        // ORION: 90M in the pool, 150M reserved for claims, 10M returned to treasury vesting
        assertEq(d.token.balanceOf(address(pm)), 90_000_000 ether);
        assertEq(d.token.balanceOf(address(presale)), 150_000_000 ether);
        assertEq(d.token.balanceOf(address(d.treasuryVesting)), 150_000_000 ether + 10_000_000 ether);

        // The position NFT sits in the locker and is registered there.
        uint256 tokenId = presale.genesisTokenId();
        assertGt(tokenId, 0);
        assertEq(pm.ownerOf(tokenId), address(d.locker));
        assertTrue(d.locker.isLocked(tokenId));

        // Pool exists at the presale price and approvals are cleared.
        assertEq(MockPool(presale.genesisPool()).sqrtPriceX96(), presale.genesisSqrtPriceX96());
        assertEq(usdc.allowance(address(presale), address(pm)), 0);
        assertEq(d.token.allowance(address(presale), address(pm)), 0);
    }

    function test_finalizeAtSoftCapAmounts() public {
        _finalizable(100_000e6);
        presale.finalizePresale();
        assertEq(usdc.balanceOf(treasuryMultisig), 40_000e6);
        assertEq(usdc.balanceOf(address(pm)), 60_000e6);
        assertEq(d.token.balanceOf(address(pm)), 30_000_000 ether);
        assertEq(d.token.balanceOf(address(presale)), 50_000_000 ether);
        // everything not needed returns to the community treasury vesting
        assertEq(d.token.balanceOf(address(d.treasuryVesting)), 150_000_000 ether + 170_000_000 ether);
    }

    function test_finalizeTwiceReverts() public {
        _finalizable(100_000e6);
        presale.finalizePresale();
        vm.expectRevert(_wrongState(OrionPresale.State.Finalized));
        presale.finalizePresale();
    }

    function test_finalizeEmitsEvent() public {
        _finalizable(100_000e6);
        vm.expectEmit(true, false, false, false);
        emit OrionPresale.Finalized(alice, 0, 0, 0, 0, 0);
        vm.prank(alice);
        presale.finalizePresale();
    }

    function test_finalizeDoesNotUseAnyCallerControlledInput() public {
        // Two different callers produce the exact same economic outcome.
        _finalizable(100_000e6);
        uint256 snap = vm.snapshotState();
        vm.prank(alice);
        presale.finalizePresale();
        uint256 treasuryA = usdc.balanceOf(treasuryMultisig);
        uint256 pmA = d.token.balanceOf(address(pm));
        vm.revertToState(snap);
        vm.prank(bob);
        presale.finalizePresale();
        assertEq(usdc.balanceOf(treasuryMultisig), treasuryA);
        assertEq(d.token.balanceOf(address(pm)), pmA);
    }

    function test_finalizeRevertsIfPoolInitialisedAtWrongPrice() public {
        // Simulate a pool that ended up initialised at a different price (storage slot 0 holds the price).
        address pool = presale.preparePool();
        vm.store(pool, bytes32(uint256(0)), bytes32(uint256(presale.genesisSqrtPriceX96()) + 1));
        _finalizable(100_000e6);

        uint160 expected = presale.genesisSqrtPriceX96();
        vm.expectRevert(abi.encodeWithSelector(OrionPresale.PoolPriceMismatch.selector, expected, expected + 1));
        presale.finalizePresale();

        // state is untouched, so it stays Finalizable and funds remain refundable after the timeout
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Finalizable));
        assertFalse(presale.finalized());
        assertEq(usdc.balanceOf(address(presale)), 100_000e6);

        vm.warp(presale.finalizationDeadline() + 1);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Failed));
        vm.prank(vm.addr(10_000));
        presale.refund();
    }

    function test_finalizeRevertsAndIsRetryableWhenLiquiditySlippageTooHigh() public {
        _finalizable(100_000e6);
        pm.setUsageBps(9_000); // pool only consumes 90% of the desired amounts
        vm.expectRevert(bytes("Price slippage check"));
        presale.finalizePresale();
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Finalizable));
        assertEq(usdc.balanceOf(address(presale)), 100_000e6, "nothing moved");

        pm.setUsageBps(10_000); // conditions recover, anyone retries
        presale.finalizePresale();
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Finalized));
    }

    function test_finalizeSweepsLeftoversWhenPoolUsesSlightlyLess() public {
        _finalizable(100_000e6);
        pm.setUsageBps(9_950); // within the 1% tolerance
        presale.finalizePresale();

        uint256 usedUsdc = usdc.balanceOf(address(pm));
        assertEq(usedUsdc, (60_000e6 * 9_950) / 10_000);
        // leftover USDC goes to treasury: 40% share plus the part the pool did not consume
        assertEq(usdc.balanceOf(treasuryMultisig), 100_000e6 - usedUsdc);
        assertEq(usdc.balanceOf(address(presale)), 0);
        // claims are still fully backed
        assertEq(d.token.balanceOf(address(presale)), 50_000_000 ether);
    }

    function test_finalizeRevertsCleanlyIfFundsAreMissingAndStaysRetryable() public {
        _finalizable(100_000e6);
        // Simulate missing USDC (e.g. a seized balance): the liquidity mint cannot be funded.
        vm.prank(address(presale));
        usdc.transfer(address(1), 50_000e6);
        vm.expectRevert();
        presale.finalizePresale();
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Finalizable));
        assertFalse(presale.finalized());
        assertEq(presale.genesisTokenId(), 0);
        assertEq(d.token.balanceOf(address(presale)), 250_000_000 ether, "ORION untouched");
    }

    // ------------------------------------------------------------------ timeout

    function test_timeoutBoundary() public {
        _finalizable(100_000e6);
        uint256 deadline = presale.finalizationDeadline();
        assertEq(deadline, uint256(end) + 365 days);
        assertEq(presale.finalizationTimeout(), 365 days);

        vm.warp(deadline);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Finalizable), "last valid second");
        vm.warp(deadline + 1);
        assertEq(uint256(presale.state()), uint256(OrionPresale.State.Failed));
    }

    function test_afterTimeoutFinalizeRevertsAndRefundsWork() public {
        _finalizable(100_000e6);
        vm.warp(presale.finalizationDeadline() + 1);
        vm.expectRevert(_wrongState(OrionPresale.State.Failed));
        presale.finalizePresale();

        address first = vm.addr(10_000);
        uint256 amount = presale.contributions(first);
        vm.prank(first);
        presale.refund();
        assertEq(usdc.balanceOf(first), amount);
    }

    function test_finalizeOnLastValidSecond() public {
        _finalizable(100_000e6);
        vm.warp(presale.finalizationDeadline());
        presale.finalizePresale();
        assertTrue(presale.finalized());
    }

    // ------------------------------------------------------------------ claim

    function test_claimGivesExactTokens() public {
        vm.warp(start);
        _contribute(alice, 1_000e6);
        _contribute(bob, 2_500e6);
        _finalizableFromActive(100_000e6 - 3_500e6);
        presale.finalizePresale();

        assertEq(presale.claimable(alice), 500_000 ether);
        vm.expectEmit(true, false, false, true);
        emit Claimed(alice, 500_000 ether);
        vm.prank(alice);
        presale.claim();
        vm.prank(bob);
        presale.claim();

        assertEq(d.token.balanceOf(alice), 500_000 ether);
        assertEq(d.token.balanceOf(bob), 1_250_000 ether);
        assertEq(presale.claimable(alice), 0);
        assertTrue(presale.claimed(alice));
    }

    function test_claimBeforeFinalizationReverts() public {
        vm.warp(start);
        _contribute(alice, 1_000e6);
        vm.prank(alice);
        vm.expectRevert(_wrongState(OrionPresale.State.Active));
        presale.claim();
    }

    function test_claimTwiceReverts() public {
        vm.warp(start);
        _contribute(alice, 1_000e6);
        _finalizableFromActive(100_000e6 - 1_000e6);
        presale.finalizePresale();
        vm.startPrank(alice);
        presale.claim();
        vm.expectRevert(OrionPresale.AlreadyClaimed.selector);
        presale.claim();
        vm.stopPrank();
    }

    function test_claimByNonContributorReverts() public {
        _finalizable(100_000e6);
        presale.finalizePresale();
        vm.prank(bob);
        vm.expectRevert(OrionPresale.NothingToClaim.selector);
        presale.claim();
    }

    function test_claimHasNoDeadline() public {
        vm.warp(start);
        _contribute(alice, 1_000e6);
        _finalizableFromActive(100_000e6 - 1_000e6);
        presale.finalizePresale();
        vm.warp(block.timestamp + 10 * 365 days);
        vm.prank(alice);
        presale.claim();
        assertEq(d.token.balanceOf(alice), 500_000 ether);
    }

    function test_allClaimsAreFullyBacked() public {
        _finalizable(300_000e6);
        presale.finalizePresale();
        uint256 totalClaimed;
        for (uint256 i; i < 60; ++i) {
            address who = vm.addr(10_000 + i);
            vm.prank(who);
            presale.claim();
            totalClaimed += d.token.balanceOf(who);
        }
        assertEq(totalClaimed, 150_000_000 ether);
        assertEq(d.token.balanceOf(address(presale)), 0, "no dust left behind");
    }

    // ------------------------------------------------------------------ reentrancy

    function test_refundIsProtectedAgainstReentrancy() public {
        vm.warp(start);
        _contribute(alice, 1_000e6);
        vm.warp(end);
        usdc.setHook(address(presale), address(presale), abi.encodeCall(OrionPresale.refund, ()));
        vm.prank(alice);
        presale.refund();
        assertTrue(usdc.hookReverted());
        assertEq(usdc.hookRevertSelector(), ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
        assertEq(usdc.balanceOf(alice), 1_000e6, "paid exactly once");
    }

    function test_withdrawIsProtectedAgainstReentrancy() public {
        vm.warp(start);
        _contribute(alice, 1_000e6);
        usdc.setHook(address(presale), address(presale), abi.encodeCall(OrionPresale.withdrawContribution, ()));
        vm.prank(alice);
        presale.withdrawContribution();
        assertTrue(usdc.hookReverted());
        assertEq(usdc.hookRevertSelector(), ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
    }

    function test_contributeIsProtectedAgainstReentrancy() public {
        vm.warp(start);
        usdc.mint(alice, 1_000e6);
        vm.startPrank(alice);
        usdc.approve(address(presale), 1_000e6);
        vm.stopPrank();
        usdc.setHook(alice, address(presale), abi.encodeCall(OrionPresale.contribute, (100e6)));
        vm.prank(alice);
        presale.contribute(1_000e6);
        assertTrue(usdc.hookReverted());
        assertEq(usdc.hookRevertSelector(), ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
    }

    // ------------------------------------------------------------------ fuzz

    function testFuzz_tokensForNeverExceedsExactValue(uint256 amount) public view {
        amount = bound(amount, 0, 1e15);
        uint256 tokens = presale.tokensFor(amount);
        // tokens * price <= amount * 1e18 (rounded down, so buyers never receive more than paid for)
        assertLe(tokens * 2000, amount * 1e18);
        assertGt((tokens + 1) * 2000, amount * 1e18);
    }

    function testFuzz_contributionRespectsLimits(uint256 amount) public {
        vm.warp(start);
        amount = bound(amount, 1, 10_000e6);
        usdc.mint(alice, amount);
        vm.startPrank(alice);
        usdc.approve(address(presale), amount);
        if (amount < 50e6) {
            vm.expectRevert(OrionPresale.BelowMinimum.selector);
            presale.contribute(amount);
        } else if (amount > 5_000e6) {
            vm.expectRevert(OrionPresale.ExceedsWalletCap.selector);
            presale.contribute(amount);
        } else {
            presale.contribute(amount);
            assertEq(presale.contributions(alice), amount);
        }
        vm.stopPrank();
    }

    function testFuzz_fullSuccessConservesFunds(uint256 total) public {
        total = bound(total, 100_000e6, 300_000e6);
        _finalizable(total);
        presale.finalizePresale();

        uint256 lp = (total * 6000) / 10_000;
        assertEq(usdc.balanceOf(address(pm)), lp);
        assertEq(usdc.balanceOf(treasuryMultisig), total - lp);
        assertEq(usdc.balanceOf(address(presale)), 0);
        // ORION conservation: nothing is created or destroyed
        assertEq(
            d.token.balanceOf(address(pm)) + d.token.balanceOf(address(presale))
                + d.token.balanceOf(address(d.treasuryVesting)),
            250_000_000 ether + 150_000_000 ether
        );
        assertEq(d.token.balanceOf(address(presale)), presale.tokensFor(total));
    }

    function testFuzz_failureRefundsEveryone(uint256 total) public {
        total = bound(total, 50e6, 99_999e6);
        _raise(total);
        vm.warp(end);
        uint256 contributors = (total + 5_000e6 - 1) / 5_000e6;
        for (uint256 i; i < contributors; ++i) {
            address who = vm.addr(10_000 + i);
            uint256 owed = presale.contributions(who);
            vm.prank(who);
            presale.refund();
            assertEq(usdc.balanceOf(who), owed);
        }
        assertEq(usdc.balanceOf(address(presale)), 0);
    }
}

/// @dev Same suite with USDC sorted after ORION, so the pool token order is reversed.
contract OrionPresaleHighUsdcTest is OrionPresaleTest {
    function usdcAddress() internal pure override returns (address) {
        return HIGH_USDC;
    }

    function test_orderingIsReversed() public view {
        assertGt(uint160(address(usdc)), uint160(address(d.token)));
    }
}

/// @dev Sanity check for the low-USDC variant of the suite.
contract OrionPresaleLowUsdcOrderingTest is OrionFixture {
    function test_orderingIsAsExpected() public view {
        assertLt(uint160(address(usdc)), uint160(address(d.token)));
    }
}
