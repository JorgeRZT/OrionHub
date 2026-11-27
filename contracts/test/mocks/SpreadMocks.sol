// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {OrionSpread} from "../../src/OrionSpread.sol";

contract TestToken is ERC20 {
    uint8 private immutable _decimals;

    constructor(string memory name_, uint8 decimals_) ERC20(name_, name_) {
        _decimals = decimals_;
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

/// @dev Burns 1% of every transfer, like fee-on-transfer tokens.
contract FeeOnTransferToken is TestToken {
    constructor() TestToken("FEE", 18) {}

    function _update(address from, address to, uint256 value) internal override {
        if (from != address(0) && to != address(0)) {
            uint256 fee = value / 100;
            super._update(from, address(0), fee);
            super._update(from, to, value - fee);
        } else {
            super._update(from, to, value);
        }
    }
}

/// @dev Reverts when the destination is the blocked address, like a token with a blacklist.
contract BlocklistToken is TestToken {
    address public blocked;

    constructor() TestToken("BLK", 6) {}

    function setBlocked(address who) external {
        blocked = who;
    }

    function _update(address from, address to, uint256 value) internal override {
        require(to != blocked || to == address(0), "blocked");
        super._update(from, to, value);
    }
}

/// @dev USDT-style token: `transferFrom` returns nothing at all.
contract NoReturnToken {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external {
        allowance[msg.sender][spender] = amount;
    }

    function transferFrom(address from, address to, uint256 amount) external {
        require(allowance[from][msg.sender] >= amount && balanceOf[from] >= amount, "NR");
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
    }
}

/// @dev Returns `false` instead of reverting.
contract FalseReturnToken {
    function transferFrom(address, address, uint256) external pure returns (bool) {
        return false;
    }
}

/// @dev On the first transfer it tries to re-enter the spreader and records how that attempt failed.
contract ReentrantToken is TestToken {
    OrionSpread public spread;
    address[] public attackList;
    bool public attacked;
    bytes4 public innerRevert;

    constructor() TestToken("RE", 18) {}

    function arm(OrionSpread s, address[] calldata list) external {
        spread = s;
        attackList = list;
    }

    function _update(address from, address to, uint256 value) internal override {
        super._update(from, to, value);
        if (address(spread) != address(0) && !attacked && from != address(0)) {
            attacked = true;
            try spread.spreadToken(this, 1000, attackList) {}
            catch (bytes memory reason) {
                if (reason.length >= 4) innerRevert = bytes4(reason);
            }
        }
    }
}

contract RejectingReceiver {
    receive() external payable {
        revert("no thanks");
    }
}

/// @dev Tries to start another native distribution from inside `receive`.
contract ReentrantReceiver {
    OrionSpread public spread;
    bool public attacked;
    bytes4 public innerRevert;

    constructor(OrionSpread s) {
        spread = s;
    }

    receive() external payable {
        if (!attacked) {
            attacked = true;
            address[] memory list = new address[](1);
            list[0] = address(0xBEEF);
            try spread.spreadNative{value: 0}(list) {}
            catch (bytes memory reason) {
                if (reason.length >= 4) innerRevert = bytes4(reason);
            }
        }
    }
}

/// @dev A sender that cannot receive the refund of a remainder.
contract NoRefundSender {
    function go(OrionSpread s, address[] calldata list) external payable {
        s.spreadNative{value: msg.value}(list);
    }
}

contract ForceSend {
    constructor(address payable target) payable {
        selfdestruct(target);
    }
}
