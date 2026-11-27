// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title OpsaleToken
/// @notice Announcement token for the ORION presale. It is NOT the ORION token and has no value, no utility and
///         no claim on anything: its only purpose is to carry the presale website in its name.
///
/// Standard ERC-20 with 0 decimals (whole units only) and a fixed supply of 1,000,000 minted once to `holder`.
/// No owner, no mint, no burn, no pause, no fee, no upgradeability.
contract OpsaleToken is ERC20 {
    /// @notice Total supply in whole tokens (the token has no decimals).
    uint256 public constant TOTAL_SUPPLY = 1_000_000;

    error ZeroHolder();

    constructor(address holder) ERC20("Orion Presale | Visit https://verifyorion.com", "OPSALE") {
        if (holder == address(0)) revert ZeroHolder();
        _mint(holder, TOTAL_SUPPLY);
    }

    /// @notice OPSALE has no decimals: 1 token is the smallest unit.
    function decimals() public pure override returns (uint8) {
        return 0;
    }
}
