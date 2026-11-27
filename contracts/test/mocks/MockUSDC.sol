// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @dev 6-decimals USDC stand-in. Optionally calls a target whenever tokens leave a watched account,
///      which lets tests simulate a malicious token trying to re-enter the presale.
contract MockUSDC is ERC20 {
    address public hookTarget;
    bytes public hookData;
    address public watched;
    bool public hookReverted;
    bytes4 public hookRevertSelector;
    bool public hookFired;

    constructor() ERC20("USD Coin", "USDC") {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function setHook(address watched_, address target, bytes calldata data) external {
        watched = watched_;
        hookTarget = target;
        hookData = data;
        hookFired = false;
        hookReverted = false;
        hookRevertSelector = bytes4(0);
    }

    function _update(address from, address to, uint256 value) internal override {
        super._update(from, to, value);
        if (hookTarget != address(0) && from == watched && !hookFired) {
            hookFired = true;
            (bool ok, bytes memory ret) = hookTarget.call(hookData);
            if (!ok) {
                hookReverted = true;
                if (ret.length >= 4) hookRevertSelector = bytes4(ret);
            }
        }
    }
}
