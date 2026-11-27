// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {DeployOrion} from "../../script/DeployOrion.s.sol";
import {INonfungiblePositionManager} from "../../src/interfaces/INonfungiblePositionManager.sol";
import {IUniswapV3Pool} from "../../src/interfaces/IUniswapV3Pool.sol";

interface ISwapRouter02 {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }

    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns (uint256 amountOut);
}

/// @notice End-to-end test against the REAL Uniswap v3 contracts and USDC on Base.
///         Skipped unless BASE_RPC_URL is set:  BASE_RPC_URL=https://mainnet.base.org forge test --match-path test/fork/*
contract GenesisForkTest is Test, DeployOrion {
    address internal constant POSITION_MANAGER = 0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1;
    address internal constant USDC = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
    address internal constant SWAP_ROUTER = 0x2626664c2603336E57B271c5C0b26F421741e481;

    Deployed internal d;
    address internal treasury = makeAddr("treasury");
    uint256 internal tokenId;

    function setUp() public {
        string memory rpc = vm.envOr("BASE_RPC_URL", string(""));
        if (bytes(rpc).length == 0) vm.skip(true);
        vm.createSelectFork(rpc);

        uint64 start = uint64(block.timestamp + 1 days);
        uint64 end = start + 14 days;
        DeployConfig memory cfg = DeployConfig({
            usdc: USDC,
            positionManager: POSITION_MANAGER,
            treasuryMultisig: treasury,
            teamBeneficiary: makeAddr("team"),
            rewardsBeneficiary: makeAddr("rewards"),
            ecosystemBeneficiary: makeAddr("ecosystem"),
            presaleStart: start,
            presaleEnd: end,
            finalizationTimeout: 365 days,
            priceUsdcPerOrion: 2000,
            softCap: 100_000e6,
            hardCap: 300_000e6,
            minContribution: 50e6,
            maxContribution: 5_000e6,
            liquidityBps: 6000
        });
        d = deploy(cfg, address(this));

        vm.warp(start);
        for (uint256 i; i < 20; ++i) {
            address who = vm.addr(70_000 + i);
            deal(USDC, who, 5_000e6);
            vm.startPrank(who);
            IERC20(USDC).approve(address(d.presale), 5_000e6);
            d.presale.contribute(5_000e6);
            vm.stopPrank();
        }
        vm.warp(end);
        d.presale.finalizePresale();
        tokenId = d.presale.genesisTokenId();
    }

    function test_realPositionIsFullRangeAndOwnedByLocker() public view {
        INonfungiblePositionManager pm = INonfungiblePositionManager(POSITION_MANAGER);
        assertEq(pm.ownerOf(tokenId), address(d.locker));
        (,,,, uint24 fee, int24 lower, int24 upper, uint128 liquidity,,,,) = pm.positions(tokenId);
        assertEq(fee, 3000);
        assertEq(lower, -887_220);
        assertEq(upper, 887_220);
        assertGt(liquidity, 0);
        assertEq(pm.getApproved(tokenId), address(0));
    }

    function test_realPoolStartsAtThePresalePrice() public view {
        (uint160 sqrtPrice,,,,,,) = IUniswapV3Pool(d.presale.genesisPool()).slot0();
        assertEq(sqrtPrice, d.presale.genesisSqrtPriceX96());
    }

    function test_realLiquidityAmountsMatchThePlan() public view {
        // 100,000 USDC raised: 60,000 USDC and 30,000,000 ORION go into the pool (within rounding).
        assertApproxEqRel(IERC20(USDC).balanceOf(d.presale.genesisPool()), 60_000e6, 0.001 ether);
        assertApproxEqRel(d.token.balanceOf(d.presale.genesisPool()), 30_000_000 ether, 0.001 ether);
        assertEq(IERC20(USDC).balanceOf(address(d.presale)), 0);
    }

    function test_noOneCanWithdrawThePrincipalFromTheRealPositionManager() public {
        INonfungiblePositionManager pm = INonfungiblePositionManager(POSITION_MANAGER);
        (,,,,,,, uint128 liquidity,,,,) = pm.positions(tokenId);
        address[5] memory actors =
            [address(this), treasury, address(d.presale), address(d.treasuryVesting), makeAddr("attacker")];
        for (uint256 i; i < actors.length; ++i) {
            vm.startPrank(actors[i]);
            vm.expectRevert();
            pm.decreaseLiquidity(
                INonfungiblePositionManager.DecreaseLiquidityParams(tokenId, liquidity, 0, 0, block.timestamp)
            );
            vm.expectRevert();
            pm.collect(INonfungiblePositionManager.CollectParams(tokenId, actors[i], type(uint128).max, type(uint128).max));
            vm.expectRevert();
            pm.burn(tokenId);
            vm.expectRevert();
            pm.transferFrom(address(d.locker), actors[i], tokenId);
            vm.stopPrank();
        }
        (,,,,,,, uint128 after_,,,,) = pm.positions(tokenId);
        assertEq(after_, liquidity);
        assertEq(pm.ownerOf(tokenId), address(d.locker));
    }

    function test_tradingFeesFlowToTheTreasuryWhilePrincipalStaysLocked() public {
        INonfungiblePositionManager pm = INonfungiblePositionManager(POSITION_MANAGER);
        (,,,,,,, uint128 liquidityBefore,,,,) = pm.positions(tokenId);

        // A trader swaps 1,000 USDC for ORION, which pays ~0.3% = 3 USDC to the position.
        address trader = makeAddr("trader");
        deal(USDC, trader, 1_000e6);
        vm.startPrank(trader);
        IERC20(USDC).approve(SWAP_ROUTER, 1_000e6);
        ISwapRouter02(SWAP_ROUTER).exactInputSingle(
            ISwapRouter02.ExactInputSingleParams(USDC, address(d.token), 3000, trader, 1_000e6, 0, 0)
        );
        vm.stopPrank();
        assertGt(d.token.balanceOf(trader), 0, "swap works against the Genesis pool");

        uint256 before = IERC20(USDC).balanceOf(treasury);
        vm.prank(makeAddr("anyone"));
        d.locker.collectFees(tokenId);
        uint256 collected = IERC20(USDC).balanceOf(treasury) - before;

        assertApproxEqRel(collected, 3e6, 0.01 ether);
        (,,,,,,, uint128 liquidityAfter,,,,) = pm.positions(tokenId);
        assertEq(liquidityAfter, liquidityBefore, "fees do not reduce the locked principal");
        assertEq(pm.ownerOf(tokenId), address(d.locker));
    }

    function test_holdersCanClaimAfterTheRealFinalisation() public {
        address who = vm.addr(70_000);
        vm.prank(who);
        d.presale.claim();
        assertEq(d.token.balanceOf(who), 2_500_000 ether);
    }
}
