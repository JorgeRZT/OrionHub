// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {INonfungiblePositionManager} from "../../src/interfaces/INonfungiblePositionManager.sol";

contract MockPool {
    uint160 public sqrtPriceX96;

    constructor(uint160 price) {
        sqrtPriceX96 = price;
    }

    function slot0() external view returns (uint160, int24, uint16, uint16, uint16, uint8, bool) {
        return (sqrtPriceX96, 0, 0, 0, 0, 0, true);
    }
}

/// @dev Behaves like the Uniswap v3 NonfungiblePositionManager for the calls ORION uses:
///      plain `_mint` (no receiver callback), owner/approved-only `collect`, `decreaseLiquidity`, `burn`.
contract MockPositionManager is ERC721 {
    struct Position {
        address token0;
        address token1;
        uint128 liquidity;
        uint256 amount0;
        uint256 amount1;
        uint256 fees0;
        uint256 fees1;
    }

    uint256 public nextTokenId = 1;
    /// @notice Share of the desired amounts that `mint` consumes, in basis points.
    uint256 public usageBps = 10_000;
    mapping(bytes32 key => address pool) public pools;
    mapping(uint256 tokenId => Position) public position;

    constructor() ERC721("Mock Uniswap V3 Positions", "MOCK-UNI-V3-POS") {}

    function setUsageBps(uint256 bps) external {
        usageBps = bps;
    }

    function _key(address a, address b, uint24 fee) private pure returns (bytes32) {
        return keccak256(abi.encode(a, b, fee));
    }

    function createAndInitializePoolIfNecessary(address token0, address token1, uint24 fee, uint160 sqrtPriceX96)
        external
        payable
        returns (address pool)
    {
        require(token0 < token1, "token order");
        bytes32 key = _key(token0, token1, fee);
        pool = pools[key];
        if (pool == address(0)) {
            pool = address(new MockPool(sqrtPriceX96));
            pools[key] = pool;
        }
    }

    function mint(INonfungiblePositionManager.MintParams calldata p)
        external
        payable
        returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)
    {
        require(pools[_key(p.token0, p.token1, p.fee)] != address(0), "no pool");
        require(p.deadline >= block.timestamp, "Transaction too old");
        amount0 = (p.amount0Desired * usageBps) / 10_000;
        amount1 = (p.amount1Desired * usageBps) / 10_000;
        require(amount0 >= p.amount0Min && amount1 >= p.amount1Min, "Price slippage check");

        IERC20(p.token0).transferFrom(msg.sender, address(this), amount0);
        IERC20(p.token1).transferFrom(msg.sender, address(this), amount1);

        tokenId = nextTokenId++;
        liquidity = uint128(amount0 < amount1 ? amount0 : amount1);
        position[tokenId] = Position(p.token0, p.token1, liquidity, amount0, amount1, 0, 0);
        _mint(p.recipient, tokenId); // like the real contract: no onERC721Received callback
    }

    function accrueFees(uint256 tokenId, uint256 fees0, uint256 fees1) external {
        position[tokenId].fees0 += fees0;
        position[tokenId].fees1 += fees1;
    }

    function collect(INonfungiblePositionManager.CollectParams calldata p)
        external
        payable
        returns (uint256 amount0, uint256 amount1)
    {
        _requireAuthorized(p.tokenId);
        Position storage pos = position[p.tokenId];
        amount0 = pos.fees0 < p.amount0Max ? pos.fees0 : p.amount0Max;
        amount1 = pos.fees1 < p.amount1Max ? pos.fees1 : p.amount1Max;
        pos.fees0 -= amount0;
        pos.fees1 -= amount1;
        IERC20(pos.token0).transfer(p.recipient, amount0);
        IERC20(pos.token1).transfer(p.recipient, amount1);
    }

    function decreaseLiquidity(INonfungiblePositionManager.DecreaseLiquidityParams calldata p)
        external
        payable
        returns (uint256 amount0, uint256 amount1)
    {
        _requireAuthorized(p.tokenId);
        Position storage pos = position[p.tokenId];
        require(p.liquidity <= pos.liquidity, "liquidity");
        amount0 = (pos.amount0 * p.liquidity) / pos.liquidity;
        amount1 = (pos.amount1 * p.liquidity) / pos.liquidity;
        pos.liquidity -= p.liquidity;
        pos.amount0 -= amount0;
        pos.amount1 -= amount1;
        IERC20(pos.token0).transfer(msg.sender, amount0);
        IERC20(pos.token1).transfer(msg.sender, amount1);
    }

    function burn(uint256 tokenId) external payable {
        _requireAuthorized(tokenId);
        require(position[tokenId].liquidity == 0, "Not cleared");
        _burn(tokenId);
    }

    function _requireAuthorized(uint256 tokenId) private view {
        require(_isAuthorized(_ownerOf(tokenId), msg.sender, tokenId), "Not approved");
    }
}
