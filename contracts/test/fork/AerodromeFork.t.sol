// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {DeployAerodrome} from "../../script/DeployAerodrome.s.sol";
import {IAerodromePool, IAerodromePoolFactory} from "../../src/interfaces/IAerodrome.sol";

interface IAeroPoolExtra {
    function stable() external view returns (bool);
    function burn(address to) external returns (uint256 amount0, uint256 amount1);
    function factory() external view returns (address);
}

interface IAeroRouter {
    struct Route {
        address from;
        address to;
        bool stable;
        address factory;
    }

    function swapExactTokensForTokens(uint256 amountIn, uint256 amountOutMin, Route[] calldata routes, address to, uint256 deadline)
        external
        returns (uint256[] memory amounts);
    function defaultFactory() external view returns (address);
}

/// @notice Runs the real launch path against the REAL Aerodrome factory, router and USDC on Base.
///         Skipped unless BASE_RPC_URL is set:  BASE_RPC_URL=https://mainnet.base.org forge test --match-path test/fork/Aerodrome*
contract AerodromeForkTest is Test, DeployAerodrome {
    address internal constant AERO_ROUTER = 0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43;

    Deployed internal d;
    address internal owner = makeAddr("owner");
    address internal trader = makeAddr("trader");

    function setUp() public {
        string memory rpc = vm.envOr("BASE_RPC_URL", string(""));
        if (bytes(rpc).length == 0) vm.skip(true);
        vm.createSelectFork(rpc);
        DeployConfig memory cfg = DeployConfig({
            usdc: BASE_USDC,
            poolFactory: AERODROME_POOL_FACTORY,
            lpRecipient: owner,
            teamBeneficiary: makeAddr("team"),
            treasuryBeneficiary: makeAddr("treasury"),
            rewardsBeneficiary: makeAddr("rewards"),
            liquidityReserveBeneficiary: makeAddr("liquidity")
        });
        d = deploy(cfg, address(this));
        deal(BASE_USDC, owner, 100e6);
        deal(BASE_USDC, trader, 100e6);
    }

    function _seed(uint256 usdcAmount) internal returns (address pool, uint256 lp) {
        vm.startPrank(owner);
        IERC20(BASE_USDC).approve(address(d.launcher), usdcAmount);
        (pool, lp) = d.launcher.launch(usdcAmount);
        vm.stopPrank();
    }

    function _reserves(address pool) internal view returns (uint256 usdcReserve, uint256 orionReserve) {
        (uint256 r0, uint256 r1,) = IAerodromePool(pool).getReserves();
        return IAerodromePool(pool).token0() == BASE_USDC ? (r0, r1) : (r1, r0);
    }

    function test_theRouterAndFactoryAreTheOnesThisProjectAssumes() public view {
        assertEq(IAeroRouter(AERO_ROUTER).defaultFactory(), AERODROME_POOL_FACTORY);
    }

    function test_launchCreatesARealVolatilePoolAt0_000005Usdc() public {
        (address pool, uint256 lp) = _seed(50e6);
        assertEq(IAerodromePoolFactory(AERODROME_POOL_FACTORY).getPool(address(d.token), BASE_USDC, false), pool);
        assertFalse(IAeroPoolExtra(pool).stable(), "volatile (x*y=k) pool");
        assertEq(IAeroPoolExtra(pool).factory(), AERODROME_POOL_FACTORY);
        (uint256 u, uint256 o) = _reserves(pool);
        assertEq(u, 50e6);
        assertEq(o, POOL_ALLOCATION);
        assertEq(IERC20(pool).balanceOf(owner), lp);
        assertEq(d.token.balanceOf(address(d.launcher)), 0);
    }

    function test_aRealFiveDollarBuyMovesThePriceAboutTwentyOnePercent() public {
        (address pool,) = _seed(50e6);
        vm.startPrank(trader);
        IERC20(BASE_USDC).approve(AERO_ROUTER, 5e6);
        IAeroRouter.Route[] memory routes = new IAeroRouter.Route[](1);
        routes[0] = IAeroRouter.Route(BASE_USDC, address(d.token), false, AERODROME_POOL_FACTORY);
        uint256[] memory out = IAeroRouter(AERO_ROUTER).swapExactTokensForTokens(5e6, 1, routes, trader, block.timestamp);
        vm.stopPrank();

        (uint256 u, uint256 o) = _reserves(pool);
        uint256 priceBefore = (50e6 * 1e18) / POOL_ALLOCATION; // 1e-6 USDC per ORION, x1e18/1e18
        uint256 priceAfterScaled = (u * 1e18 * 1000) / o; // x1000 for resolution
        // x*y=k with a 0.3% fee: price multiple (1 + 5/50)^2 = 1.21 (a hair lower: the fee is not added to the swap)
        assertGt(priceAfterScaled, priceBefore * 1000 * 119 / 100);
        assertLt(priceAfterScaled, priceBefore * 1000 * 123 / 100);
        // about 0.0909% of the pool's ORION, minus the 0.3% fee
        assertApproxEqRel(out[1], POOL_ALLOCATION * 5 / 55, 0.01e18);
        assertEq(d.token.balanceOf(trader), out[1]);
    }

    function test_anAttackerCannotPreCreateThePoolToBlockOrSkewTheLaunch() public {
        // front-run: create the pool and donate USDC before the owner launches
        address pre = IAerodromePoolFactory(AERODROME_POOL_FACTORY).createPool(address(d.token), BASE_USDC, false);
        vm.prank(trader);
        IERC20(BASE_USDC).transfer(pre, 3e6);
        (address pool,) = _seed(50e6);
        assertEq(pool, pre);
        (uint256 u,) = _reserves(pool);
        assertEq(u, 53e6, "the 3 USDC gift became liquidity owned by the owner's LP tokens");
    }

    function test_theLpTokensAreNotLockedSoTheOwnerCouldWithdrawEverything() public {
        // Documents the first-stage trade-off stated on the website: this is NOT a locked pool.
        (address pool, uint256 lp) = _seed(50e6);
        vm.startPrank(owner);
        IERC20(pool).transfer(pool, lp);
        (uint256 a0, uint256 a1) = IAeroPoolExtra(pool).burn(owner);
        vm.stopPrank();
        assertGt(a0 + a1, 0);
        assertGt(IERC20(BASE_USDC).balanceOf(owner), 99e6, "the owner gets almost all the USDC back (pool keeps 1000 wei LP)");
    }
}
