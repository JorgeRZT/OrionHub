// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {OrionFixture} from "../OrionFixture.sol";
import {OrionPresale} from "../../src/OrionPresale.sol";
import {MockUSDC} from "../mocks/MockUSDC.sol";
import {Test, console} from "forge-std/Test.sol";

contract PresaleHandler is Test {
    OrionPresale public presale;
    MockUSDC public usdc;
    address[] public actors;
    uint256 public ghostFinalized;
    uint256 public ghostContributes;
    uint256 public ghostRefunds;
    uint256 public ghostClaims;

    constructor(OrionPresale presale_, MockUSDC usdc_) {
        presale = presale_;
        usdc = usdc_;
        for (uint256 i; i < 40; ++i) {
            actors.push(vm.addr(50_000 + i));
        }
    }

    function actorCount() external view returns (uint256) {
        return actors.length;
    }

    function _actor(uint256 seed) internal view returns (address) {
        return actors[seed % actors.length];
    }

    function contribute(uint256 seed, uint256 amount) external {
        address a = _actor(seed);
        amount = bound(amount, 50e6, 5_000e6);
        usdc.mint(a, amount);
        vm.startPrank(a);
        usdc.approve(address(presale), amount);
        try presale.contribute(amount) {
            ++ghostContributes;
        } catch {}
        vm.stopPrank();
    }

    /// @dev Lets the fuzzer reach the soft cap quickly so the finalised/failed phases are explored.
    function bulkContribute(uint256 count, uint256 amount) external {
        count = bound(count, 1, actors.length);
        amount = bound(amount, 50e6, 5_000e6);
        for (uint256 i; i < count; ++i) {
            address a = actors[i];
            usdc.mint(a, amount);
            vm.startPrank(a);
            usdc.approve(address(presale), amount);
            try presale.contribute(amount) {
                ++ghostContributes;
            } catch {}
            vm.stopPrank();
        }
    }

    function withdraw(uint256 seed) external {
        vm.prank(_actor(seed));
        try presale.withdrawContribution() {} catch {}
    }

    function refund(uint256 seed) external {
        vm.prank(_actor(seed));
        try presale.refund() {
            ++ghostRefunds;
        } catch {}
    }

    function claim(uint256 seed) external {
        vm.prank(_actor(seed));
        try presale.claim() {
            ++ghostClaims;
        } catch {}
    }

    function finalize() external {
        try presale.finalizePresale() {
            ++ghostFinalized;
        } catch {}
    }

    function warp(uint256 secondsForward) external {
        vm.warp(block.timestamp + bound(secondsForward, 0, 12 days));
    }

    function sumContributions() external view returns (uint256 total) {
        for (uint256 i; i < actors.length; ++i) {
            total += presale.contributions(actors[i]);
        }
    }

    function sumClaimable() external view returns (uint256 total) {
        for (uint256 i; i < actors.length; ++i) {
            total += presale.claimable(actors[i]);
        }
    }
}

contract PresaleInvariantTest is OrionFixture {
    PresaleHandler internal handler;

    function setUp() public override {
        super.setUp();
        handler = new PresaleHandler(d.presale, usdc);
        targetContract(address(handler));
        bytes4[] memory selectors = new bytes4[](7);
        selectors[0] = PresaleHandler.contribute.selector;
        selectors[1] = PresaleHandler.withdraw.selector;
        selectors[2] = PresaleHandler.refund.selector;
        selectors[3] = PresaleHandler.claim.selector;
        selectors[4] = PresaleHandler.finalize.selector;
        selectors[5] = PresaleHandler.warp.selector;
        selectors[6] = PresaleHandler.bulkContribute.selector;
        targetSelector(FuzzSelector({addr: address(handler), selectors: selectors}));
    }

    /// Supply is constant, nothing can mint or burn.
    function invariant_supplyIsConstant() public view {
        assertEq(d.token.totalSupply(), 1_000_000_000 ether);
    }

    /// Until finalisation every USDC held equals the sum of what contributors can still take out.
    function invariant_usdcBalanceEqualsLiabilitiesBeforeFinalisation() public view {
        if (d.presale.finalized()) return;
        assertEq(usdc.balanceOf(address(d.presale)), handler.sumContributions());
    }

    /// `raised` matches the contributions while the sale is live and the contributions are intact.
    function invariant_raisedMatchesContributionsWhileLive() public view {
        OrionPresale.State s = d.presale.state();
        if (s == OrionPresale.State.Active || s == OrionPresale.State.Finalizable || s == OrionPresale.State.Pending) {
            assertEq(d.presale.raised(), handler.sumContributions());
        }
    }

    /// The raise never exceeds the hard cap or any per-wallet cap.
    function invariant_capsAreRespected() public view {
        assertLe(d.presale.raised(), cfg.hardCap);
        for (uint256 i; i < handler.actorCount(); ++i) {
            assertLe(d.presale.contributions(handler.actors(i)), cfg.maxContribution);
        }
    }

    /// While sale is live, ORION held always backs the claims plus the liquidity.
    function invariant_orionBackingWhileLive() public view {
        OrionPresale.State s = d.presale.state();
        if (s == OrionPresale.State.Active || s == OrionPresale.State.Finalizable) {
            assertGe(d.token.balanceOf(address(d.presale)), d.presale.requiredOrionFor(d.presale.raised()));
        }
    }

    /// After finalisation, every unclaimed purchase is still backed by ORION in the presale.
    function invariant_claimsAreBackedAfterFinalisation() public view {
        if (!d.presale.finalized()) return;
        assertGe(d.token.balanceOf(address(d.presale)), handler.sumClaimable());
    }

    /// Finalisation can only happen once.
    function invariant_finalizedAtMostOnce() public view {
        assertLe(handler.ghostFinalized(), 1);
    }

    /// Refunds and finalisation are mutually exclusive.
    function invariant_noRefundsAfterSuccess() public view {
        if (handler.ghostFinalized() == 1) assertEq(handler.ghostRefunds(), 0);
    }

    /// Coverage guard: prints how often each phase was reached in a run (grep "RUN").
    function afterInvariant() public view {
        console.log("RUN finalized", handler.ghostFinalized(), "refunds", handler.ghostRefunds());
    }
}
