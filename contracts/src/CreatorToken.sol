// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title CreatorToken
/// @notice The simplest honest token: a standard ERC-20 whose whole supply is minted once, in the
///         constructor, to `recipient`. No owner, no mint, no burn, no pause, no blacklist, no tax, no proxy, no
///         hooks. It is what the "Token Creator" page of the ORION website deploys.
/// @dev    `recipient` is an explicit argument (not `msg.sender`) so the token can be deployed through a CREATE2
///         proxy at an address nobody can predict in advance. See `docs/TOKEN-CREATOR.md`.
contract CreatorToken is ERC20 {
    /// @notice Largest supply allowed, in whole tokens: 1e15, so every raw amount (at most 1e33) fits in a uint128.
    uint256 public constant MAX_SUPPLY_TOKENS = 1_000_000_000_000_000;
    uint256 public constant MAX_NAME_LENGTH = 64;
    uint256 public constant MAX_SYMBOL_LENGTH = 16;
    /// @notice Most decimals allowed. With at most 1e15 whole tokens the raw supply stays below 1e33.
    uint8 public constant MAX_DECIMALS = 18;

    uint8 private immutable _decimals;

    error EmptyName();
    error EmptySymbol();
    error NameTooLong();
    error SymbolTooLong();
    error ZeroRecipient();
    error InvalidSupply();
    error InvalidDecimals();

    constructor(string memory name_, string memory symbol_, uint256 supplyTokens, uint8 decimals_, address recipient)
        ERC20(name_, symbol_)
    {
        uint256 nameLength = bytes(name_).length;
        uint256 symbolLength = bytes(symbol_).length;
        if (nameLength == 0) revert EmptyName();
        if (symbolLength == 0) revert EmptySymbol();
        if (nameLength > MAX_NAME_LENGTH) revert NameTooLong();
        if (symbolLength > MAX_SYMBOL_LENGTH) revert SymbolTooLong();
        if (recipient == address(0)) revert ZeroRecipient();
        if (supplyTokens == 0 || supplyTokens > MAX_SUPPLY_TOKENS) revert InvalidSupply();
        if (decimals_ > MAX_DECIMALS) revert InvalidDecimals();
        _decimals = decimals_;
        _mint(recipient, supplyTokens * 10 ** decimals_);
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }
}
