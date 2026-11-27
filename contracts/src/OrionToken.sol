// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";

/// @title OrionToken
/// @notice Fixed-supply ERC-20. The whole supply is minted once, in the constructor, directly to
///         the allocation contracts. There is no owner, no mint, no burn, no pause, no blacklist,
///         no transfer tax and no upgradeability.
contract OrionToken is ERC20, ERC20Permit {
    /// @notice Total supply: 1,000,000,000 ORION with 18 decimals.
    uint256 public constant TOTAL_SUPPLY = 1_000_000_000 ether;

    error LengthMismatch();
    error EmptyDistribution();
    error ZeroRecipient();
    error ZeroAmount();
    error WrongTotalSupply(uint256 minted);

    constructor(address[] memory recipients, uint256[] memory amounts) ERC20("ORION", "ORION") ERC20Permit("ORION") {
        uint256 length = recipients.length;
        if (length != amounts.length) revert LengthMismatch();
        if (length == 0) revert EmptyDistribution();

        uint256 minted;
        for (uint256 i; i < length; ++i) {
            if (recipients[i] == address(0)) revert ZeroRecipient();
            if (amounts[i] == 0) revert ZeroAmount();
            minted += amounts[i];
            _mint(recipients[i], amounts[i]);
        }
        if (minted != TOTAL_SUPPLY) revert WrongTotalSupply(minted);
    }
}
