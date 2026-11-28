// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

/// @dev Minimal Solidly/Uniswap-v2-style pool: `mint` converts the balance surplus into LP tokens, the first
///      deposit burns MINIMUM_LIQUIDITY. Matches how Aerodrome's volatile pool mints its first liquidity.
contract MockAerodromePool is ERC20 {
    uint256 public constant MINIMUM_LIQUIDITY = 1000;
    address public token0;
    address public token1;
    uint256 public reserve0;
    uint256 public reserve1;

    constructor(address a, address b) ERC20("Mock LP", "mLP") {
        (token0, token1) = a < b ? (a, b) : (b, a);
    }

    function getReserves() external view returns (uint256, uint256, uint256) {
        return (reserve0, reserve1, block.timestamp);
    }

    function mint(address to) external returns (uint256 liquidity) {
        uint256 b0 = IERC20(token0).balanceOf(address(this));
        uint256 b1 = IERC20(token1).balanceOf(address(this));
        uint256 a0 = b0 - reserve0;
        uint256 a1 = b1 - reserve1;
        uint256 supply = totalSupply();
        if (supply == 0) {
            liquidity = Math.sqrt(a0 * a1) - MINIMUM_LIQUIDITY;
            _mint(address(0xdead), MINIMUM_LIQUIDITY);
        } else {
            liquidity = Math.min((a0 * supply) / reserve0, (a1 * supply) / reserve1);
        }
        _mint(to, liquidity);
        reserve0 = b0;
        reserve1 = b1;
    }

    /// @dev Lets a test donate to the pool and make the reserves lag behind the balance, as on a real pool.
    function sync() external {
        reserve0 = IERC20(token0).balanceOf(address(this));
        reserve1 = IERC20(token1).balanceOf(address(this));
    }
}

contract MockAerodromeFactory {
    mapping(address => mapping(address => mapping(bool => address))) public getPool;

    function createPool(address a, address b, bool stable) external returns (address pool) {
        require(getPool[a][b][stable] == address(0), "exists");
        pool = address(new MockAerodromePool(a, b));
        getPool[a][b][stable] = pool;
        getPool[b][a][stable] = pool;
    }
}
