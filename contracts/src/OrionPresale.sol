// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {INonfungiblePositionManager} from "./interfaces/INonfungiblePositionManager.sol";
import {IUniswapV3Pool} from "./interfaces/IUniswapV3Pool.sol";

/// @title OrionPresale
/// @notice Conditional, refundable USDC presale for ORION with permissionless finalisation.
///
/// Lifecycle (derived from time and totals, there is no admin and no privileged setter):
///
///   Pending --(startTime)--> Active
///   Active  --(hardCap reached OR endTime)--> ended
///   ended   --(raised <  softCap)--> Failed
///   ended   --(raised >= softCap)--> Finalizable --finalizePresale()--> Finalized
///   Finalizable --(endTime + finalizationTimeout passes)--> Failed
///
/// Refund rules:
///   - Active:  a contributor may withdraw their whole contribution at any time.
///   - Failed:  every contributor may refund their whole contribution, with no deadline and no fee.
///   - Finalizable / Finalized: no refunds. Contributors can still withdraw until the sale ends.
///
/// Finalisation splits the raised USDC between the Genesis liquidity and the treasury, creates a
/// full-range Uniswap v3 position at the presale price and hands the position NFT to the
/// GenesisLocker, which can never release it.
contract OrionPresale is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum State {
        Pending,
        Active,
        Finalizable,
        Finalized,
        Failed
    }

    struct Config {
        address usdc;
        address orion;
        address positionManager;
        address locker;
        /// @dev Receives the treasury share of the raised USDC and any USDC left over after minting liquidity.
        address treasury;
        /// @dev Receives ORION that is not needed for claims or liquidity (unsold, unused, or after a failed sale).
        address unsoldRecipient;
        /// @dev USDC base units (6 decimals) per 1 ORION (1e18 base units).
        uint256 priceUsdcPerOrion;
        uint256 softCap;
        uint256 hardCap;
        uint256 minContribution;
        uint256 maxContribution;
        uint64 startTime;
        uint64 endTime;
        /// @dev Emergency window after `endTime`. Buyers are never under time pressure to join (that is `endTime`);
        ///      this only matters once the sale has ended successfully: if finalisation is blocked or nobody
        ///      calls it for this long, refunds open so funds can never be locked.
        uint64 finalizationTimeout;
        /// @dev Share of raised USDC used for Genesis liquidity, in basis points.
        uint16 liquidityBps;
    }

    uint256 public constant ORION_UNIT = 1e18;
    uint256 public constant BPS = 10_000;
    /// @notice Shortest allowed emergency window: enough time for anyone to call `finalizePresale`.
    uint256 public constant MIN_FINALIZATION_TIMEOUT = 7 days;
    /// @notice Longest allowed emergency window. The safety valve must stay finite so funds can never be locked.
    uint256 public constant MAX_FINALIZATION_TIMEOUT = 3_650 days;
    /// @notice Uniswap v3 0.3% fee tier (tick spacing 60).
    uint24 public constant POOL_FEE = 3000;
    int24 public constant MIN_TICK = -887_220;
    int24 public constant MAX_TICK = 887_220;
    /// @notice The mint must consume at least this share of each desired amount.
    uint256 public constant MIN_LIQUIDITY_USAGE_BPS = 9900;

    IERC20 public immutable usdc;
    IERC20 public immutable orion;
    INonfungiblePositionManager public immutable positionManager;
    address public immutable locker;
    address public immutable treasury;
    address public immutable unsoldRecipient;
    uint256 public immutable priceUsdcPerOrion;
    uint256 public immutable softCap;
    uint256 public immutable hardCap;
    uint256 public immutable minContribution;
    uint256 public immutable maxContribution;
    uint64 public immutable startTime;
    uint64 public immutable endTime;
    /// @notice Emergency window after `endTime` (see `Config.finalizationTimeout`).
    uint64 public immutable finalizationTimeout;
    uint16 public immutable liquidityBps;

    /// @notice Total USDC currently contributed (reduced by withdrawals while active).
    uint256 public raised;
    bool public finalized;
    /// @notice Set once the Genesis position has been created.
    uint256 public genesisTokenId;
    address public genesisPool;

    mapping(address account => uint256) public contributions;
    mapping(address account => bool) public claimed;

    event Contributed(address indexed account, uint256 amount, uint256 totalRaised);
    event Withdrawn(address indexed account, uint256 amount, uint256 totalRaised);
    event Refunded(address indexed account, uint256 amount);
    event Claimed(address indexed account, uint256 orionAmount);
    event PoolPrepared(address indexed pool, uint160 sqrtPriceX96);
    event Finalized(
        address indexed caller,
        uint256 raised,
        uint256 liquidityUsdc,
        uint256 liquidityOrion,
        uint256 treasuryUsdc,
        uint256 genesisTokenId
    );
    event UnsoldRecovered(address indexed recipient, uint256 amount);

    error ZeroAddress();
    error InvalidConfig();
    error WrongState(State current);
    error ZeroAmount();
    error BelowMinimum();
    error ExceedsWalletCap();
    error NothingToWithdraw();
    error NothingToClaim();
    error AlreadyClaimed();
    error InsufficientOrionBacking(uint256 balance, uint256 required);
    error PoolPriceMismatch(uint160 expected, uint160 actual);

    constructor(Config memory c) {
        if (
            c.usdc == address(0) || c.orion == address(0) || c.positionManager == address(0) || c.locker == address(0)
                || c.treasury == address(0) || c.unsoldRecipient == address(0)
        ) revert ZeroAddress();
        if (
            c.priceUsdcPerOrion == 0 || c.softCap == 0 || c.softCap > c.hardCap || c.minContribution == 0
                || c.minContribution > c.maxContribution || c.startTime <= block.timestamp || c.endTime <= c.startTime
                || c.liquidityBps == 0 || c.liquidityBps >= BPS || c.finalizationTimeout < MIN_FINALIZATION_TIMEOUT
                || c.finalizationTimeout > MAX_FINALIZATION_TIMEOUT
        ) revert InvalidConfig();

        usdc = IERC20(c.usdc);
        orion = IERC20(c.orion);
        positionManager = INonfungiblePositionManager(c.positionManager);
        locker = c.locker;
        treasury = c.treasury;
        unsoldRecipient = c.unsoldRecipient;
        priceUsdcPerOrion = c.priceUsdcPerOrion;
        softCap = c.softCap;
        hardCap = c.hardCap;
        minContribution = c.minContribution;
        maxContribution = c.maxContribution;
        startTime = c.startTime;
        endTime = c.endTime;
        finalizationTimeout = c.finalizationTimeout;
        liquidityBps = c.liquidityBps;
    }

    // ---------------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------------

    /// @notice Current lifecycle state, derived from time and totals.
    function state() public view returns (State) {
        if (finalized) return State.Finalized;
        if (block.timestamp < startTime) return State.Pending;
        bool ended = block.timestamp >= endTime || raised >= hardCap;
        if (!ended) return State.Active;
        if (raised < softCap) return State.Failed;
        if (block.timestamp > finalizationDeadline()) return State.Failed;
        return State.Finalizable;
    }

    /// @notice Last timestamp at which `finalizePresale` can still be called.
    function finalizationDeadline() public view returns (uint256) {
        return uint256(endTime) + finalizationTimeout;
    }

    /// @notice ORION (18 decimals) bought by `usdcAmount` at the presale price, rounded down.
    function tokensFor(uint256 usdcAmount) public view returns (uint256) {
        return Math.mulDiv(usdcAmount, ORION_UNIT, priceUsdcPerOrion);
    }

    /// @notice Amount of ORION `account` can claim after finalisation (0 if already claimed).
    function claimable(address account) external view returns (uint256) {
        if (claimed[account]) return 0;
        return tokensFor(contributions[account]);
    }

    /// @notice USDC that would go to Genesis liquidity for a given raised amount.
    function liquidityUsdcFor(uint256 raisedAmount) public view returns (uint256) {
        return Math.mulDiv(raisedAmount, liquidityBps, BPS);
    }

    /// @notice ORION required to back claims plus Genesis liquidity for a given raised amount.
    function requiredOrionFor(uint256 raisedAmount) public view returns (uint256) {
        return tokensFor(raisedAmount) + tokensFor(liquidityUsdcFor(raisedAmount));
    }

    /// @notice Pool price (sqrt, Q64.96) implied by the presale price; independent of the amount raised.
    function genesisSqrtPriceX96() public view returns (uint160) {
        (uint256 amount0, uint256 amount1) = _sortedAmounts(ORION_UNIT, priceUsdcPerOrion);
        return SafeCast.toUint160(Math.sqrt(Math.mulDiv(amount1, 1 << 192, amount0)));
    }

    // ---------------------------------------------------------------------
    // Contribution flow
    // ---------------------------------------------------------------------

    /// @notice Contribute USDC. The contribution is capped to the remaining hard cap; the excess is not pulled.
    /// @return accepted The USDC amount actually taken from the caller.
    function contribute(uint256 amount) external nonReentrant returns (uint256 accepted) {
        State current = state();
        if (current != State.Active) revert WrongState(current);

        uint256 remaining = hardCap - raised;
        accepted = amount > remaining ? remaining : amount;
        if (accepted == 0) revert ZeroAmount();

        uint256 newTotal = contributions[msg.sender] + accepted;
        if (newTotal > maxContribution) revert ExceedsWalletCap();
        if (newTotal < minContribution && accepted != remaining) revert BelowMinimum();

        uint256 newRaised = raised + accepted;
        uint256 required = requiredOrionFor(newRaised);
        uint256 balance = orion.balanceOf(address(this));
        if (balance < required) revert InsufficientOrionBacking(balance, required);

        contributions[msg.sender] = newTotal;
        raised = newRaised;
        usdc.safeTransferFrom(msg.sender, address(this), accepted);
        emit Contributed(msg.sender, accepted, newRaised);
    }

    /// @notice Withdraw the full contribution while the sale is still active.
    function withdrawContribution() external nonReentrant {
        State current = state();
        if (current != State.Active) revert WrongState(current);
        uint256 amount = contributions[msg.sender];
        if (amount == 0) revert NothingToWithdraw();

        contributions[msg.sender] = 0;
        raised -= amount;
        usdc.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount, raised);
    }

    /// @notice Refund the full contribution after the sale failed. No fee and no deadline.
    function refund() external nonReentrant {
        State current = state();
        if (current != State.Failed) revert WrongState(current);
        uint256 amount = contributions[msg.sender];
        if (amount == 0) revert NothingToWithdraw();

        contributions[msg.sender] = 0;
        usdc.safeTransfer(msg.sender, amount);
        emit Refunded(msg.sender, amount);
    }

    /// @notice Claim purchased ORION after finalisation.
    function claim() external nonReentrant {
        State current = state();
        if (current != State.Finalized) revert WrongState(current);
        if (claimed[msg.sender]) revert AlreadyClaimed();
        uint256 owed = tokensFor(contributions[msg.sender]);
        if (owed == 0) revert NothingToClaim();

        claimed[msg.sender] = true;
        orion.safeTransfer(msg.sender, owed);
        emit Claimed(msg.sender, owed);
    }

    // ---------------------------------------------------------------------
    // Finalisation
    // ---------------------------------------------------------------------

    /// @notice Creates and initialises the Genesis pool at the presale price if it does not exist yet.
    /// @dev Permissionless and idempotent. Calling it right after deployment prevents anyone from
    ///      initialising the pool at a different price before finalisation.
    function preparePool() public returns (address pool) {
        (address token0, address token1) = _sortedTokens();
        uint160 sqrtPriceX96 = genesisSqrtPriceX96();
        pool = positionManager.createAndInitializePoolIfNecessary(token0, token1, POOL_FEE, sqrtPriceX96);
        emit PoolPrepared(pool, sqrtPriceX96);
    }

    /// @notice Completes the launch. Callable by anyone, takes no parameters.
    /// @dev All amounts derive from stored state. Any failure reverts the whole call, so the
    ///      sale stays Finalizable and can be retried until the finalisation deadline.
    function finalizePresale() external nonReentrant {
        State current = state();
        if (current != State.Finalizable) revert WrongState(current);

        finalized = true;

        uint256 total = raised;
        uint256 liquidityUsdc = liquidityUsdcFor(total);
        uint256 liquidityOrion = tokensFor(liquidityUsdc);
        uint256 treasuryUsdc = total - liquidityUsdc;
        uint256 sold = tokensFor(total);

        uint256 balance = orion.balanceOf(address(this));
        if (balance < sold + liquidityOrion) revert InsufficientOrionBacking(balance, sold + liquidityOrion);

        // 1. Pool at the canonical price; refuse to continue if it was initialised at another price.
        address pool = preparePool();
        uint160 expectedPrice = genesisSqrtPriceX96();
        (uint160 actualPrice,,,,,,) = IUniswapV3Pool(pool).slot0();
        if (actualPrice != expectedPrice) revert PoolPriceMismatch(expectedPrice, actualPrice);
        genesisPool = pool;

        // 2. Full-range Genesis position, then hand it to the locker. The locker cannot give it back.
        uint256 tokenId = _mintGenesisPosition(liquidityUsdc, liquidityOrion);
        genesisTokenId = tokenId;
        positionManager.safeTransferFrom(address(this), locker, tokenId);

        // 3. Treasury share and leftovers. Reserved ORION for claims stays in this contract.
        usdc.safeTransfer(treasury, usdc.balanceOf(address(this)));
        uint256 leftoverOrion = orion.balanceOf(address(this)) - sold;
        if (leftoverOrion > 0) orion.safeTransfer(unsoldRecipient, leftoverOrion);

        emit Finalized(msg.sender, total, liquidityUsdc, liquidityOrion, treasuryUsdc, tokenId);
    }

    /// @notice After a failed sale, sends all ORION held by this contract to the unsold recipient.
    /// @dev Permissionless. Refunds are in USDC and do not depend on this ORION.
    function recoverUnsoldOrion() external nonReentrant {
        State current = state();
        if (current != State.Failed) revert WrongState(current);
        uint256 amount = orion.balanceOf(address(this));
        if (amount == 0) revert ZeroAmount();
        orion.safeTransfer(unsoldRecipient, amount);
        emit UnsoldRecovered(unsoldRecipient, amount);
    }

    // ---------------------------------------------------------------------
    // Internals
    // ---------------------------------------------------------------------

    function _mintGenesisPosition(uint256 liquidityUsdc, uint256 liquidityOrion) private returns (uint256 tokenId) {
        (address token0, address token1) = _sortedTokens();
        (uint256 desired0, uint256 desired1) =
            address(orion) == token0 ? (liquidityOrion, liquidityUsdc) : (liquidityUsdc, liquidityOrion);

        orion.forceApprove(address(positionManager), liquidityOrion);
        usdc.forceApprove(address(positionManager), liquidityUsdc);

        (tokenId,,,) = positionManager.mint(
            INonfungiblePositionManager.MintParams({
                token0: token0,
                token1: token1,
                fee: POOL_FEE,
                tickLower: MIN_TICK,
                tickUpper: MAX_TICK,
                amount0Desired: desired0,
                amount1Desired: desired1,
                amount0Min: Math.mulDiv(desired0, MIN_LIQUIDITY_USAGE_BPS, BPS),
                amount1Min: Math.mulDiv(desired1, MIN_LIQUIDITY_USAGE_BPS, BPS),
                recipient: address(this),
                deadline: block.timestamp
            })
        );

        orion.forceApprove(address(positionManager), 0);
        usdc.forceApprove(address(positionManager), 0);
    }

    function _sortedTokens() private view returns (address token0, address token1) {
        (token0, token1) = address(orion) < address(usdc) ? (address(orion), address(usdc)) : (address(usdc), address(orion));
    }

    /// @dev Returns (amount0, amount1) for the pool ordering given an ORION and a USDC amount.
    function _sortedAmounts(uint256 orionAmount, uint256 usdcAmount) private view returns (uint256, uint256) {
        return address(orion) < address(usdc) ? (orionAmount, usdcAmount) : (usdcAmount, orionAmount);
    }
}
