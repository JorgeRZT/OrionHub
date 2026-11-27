// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title OrionSpread
/// @notice Splits an amount of an ERC-20 token, or of the native currency, equally between a list of wallets in a
///         single transaction.
///
/// Properties:
///  - Non-custodial. ERC-20 tokens move straight from the sender to each recipient, so the contract never holds
///    them. Native currency is forwarded inside the same call and any remainder is refunded in that call.
///  - No owner, no admin, no fee, no upgradeability, no pause. Nothing can redirect or block a distribution.
///  - Equal split. Each recipient receives `total / recipients` (rounded down). The remainder is never taken from
///    an ERC-20 sender, and is refunded to a native-currency sender.
///  - Atomic. If any single transfer fails, the whole distribution reverts and nothing moves.
///  - Duplicates are NOT filtered on-chain: a wallet listed twice receives two shares. Front-ends should dedupe.
///  - Tokens that take a fee on transfer deliver less than `amountPerRecipient` to each wallet; the event reports
///    what the sender paid.
contract OrionSpread is ReentrancyGuard {
    using SafeERC20 for IERC20;

    /// @notice Upper bound of recipients per transaction, so a distribution always fits comfortably in a block.
    uint256 public constant MAX_RECIPIENTS = 300;

    /// @param token The distributed token, or `address(0)` for the native currency.
    event Spread(
        address indexed sender,
        address indexed token,
        uint256 recipients,
        uint256 amountPerRecipient,
        uint256 totalSent
    );

    error NoRecipients();
    error TooManyRecipients(uint256 count);
    /// @dev The amount is zero, or smaller than the number of recipients (each would get nothing).
    error AmountTooSmall();
    error ZeroAddressRecipient(uint256 index);
    /// @dev The recipient is this contract or the token itself, where funds would be stuck for good.
    error InvalidRecipient(uint256 index);
    error NativeTransferFailed(uint256 index);
    error RefundFailed();
    error PlainTransfersNotAccepted();

    /// @notice What a distribution of `total` between `count` recipients would do.
    /// @return perRecipient Amount each recipient receives.
    /// @return spent Amount actually distributed (`perRecipient * count`).
    /// @return remainder Amount that stays with the sender (`total - spent`).
    function preview(uint256 total, uint256 count)
        public
        pure
        returns (uint256 perRecipient, uint256 spent, uint256 remainder)
    {
        if (count == 0) revert NoRecipients();
        perRecipient = total / count;
        spent = perRecipient * count;
        remainder = total - spent;
    }

    /// @notice Splits `totalAmount` of `token` equally between `recipients`. The caller must have approved this
    ///         contract for at least `perRecipient * recipients.length`.
    /// @return perRecipient Amount each recipient received.
    /// @return spent Total taken from the caller.
    function spreadToken(IERC20 token, uint256 totalAmount, address[] calldata recipients)
        external
        nonReentrant
        returns (uint256 perRecipient, uint256 spent)
    {
        uint256 count = _checkCount(recipients.length);
        (perRecipient, spent,) = preview(totalAmount, count);
        if (perRecipient == 0) revert AmountTooSmall();

        for (uint256 i; i < count;) {
            address to = recipients[i];
            if (to == address(0)) revert ZeroAddressRecipient(i);
            if (to == address(this) || to == address(token)) revert InvalidRecipient(i);
            token.safeTransferFrom(msg.sender, to, perRecipient);
            unchecked {
                ++i;
            }
        }

        emit Spread(msg.sender, address(token), count, perRecipient, spent);
    }

    /// @notice Splits `msg.value` equally between `recipients`. Any remainder is refunded to the caller.
    /// @return perRecipient Amount each recipient received.
    /// @return spent Total delivered to recipients.
    function spreadNative(address[] calldata recipients)
        external
        payable
        nonReentrant
        returns (uint256 perRecipient, uint256 spent)
    {
        uint256 count = _checkCount(recipients.length);
        uint256 remainder;
        (perRecipient, spent, remainder) = preview(msg.value, count);
        if (perRecipient == 0) revert AmountTooSmall();

        for (uint256 i; i < count;) {
            address to = recipients[i];
            if (to == address(0)) revert ZeroAddressRecipient(i);
            if (to == address(this)) revert InvalidRecipient(i);
            (bool ok,) = to.call{value: perRecipient}("");
            if (!ok) revert NativeTransferFailed(i);
            unchecked {
                ++i;
            }
        }

        if (remainder > 0) {
            (bool refunded,) = msg.sender.call{value: remainder}("");
            if (!refunded) revert RefundFailed();
        }

        emit Spread(msg.sender, address(0), count, perRecipient, spent);
    }

    /// @dev Funds sent without calling a function would be stuck, so they are rejected.
    receive() external payable {
        revert PlainTransfersNotAccepted();
    }

    function _checkCount(uint256 count) private pure returns (uint256) {
        if (count == 0) revert NoRecipients();
        if (count > MAX_RECIPIENTS) revert TooManyRecipients(count);
        return count;
    }
}
