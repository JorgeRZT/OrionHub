// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import {INonfungiblePositionManager} from "./interfaces/INonfungiblePositionManager.sol";

/// @title GenesisLocker
/// @notice Permanently holds the Uniswap v3 position NFT of the ORION Genesis liquidity.
///
/// Design constraints (the security properties of this contract):
///  - It has no owner and no admin.
///  - It never transfers, approves, burns, or otherwise moves a position NFT.
///  - It never calls `decreaseLiquidity`, `burn` or `permit`, and does not implement ERC-1271,
///    so no signature can authorise anyone else to move the NFT.
///  - The only action it can take on a position is `collect`, and the recipient of collected
///    trading fees is fixed at deployment. Collecting fees does not reduce liquidity.
contract GenesisLocker is IERC721Receiver {
    INonfungiblePositionManager public immutable positionManager;
    address public immutable feeRecipient;

    mapping(uint256 tokenId => bool) public isLocked;

    event Locked(uint256 indexed tokenId);
    event FeesCollected(uint256 indexed tokenId, address indexed recipient, uint256 amount0, uint256 amount1);

    error ZeroAddress();
    error NotPositionManager();
    error NotLocked();

    constructor(address positionManager_, address feeRecipient_) {
        if (positionManager_ == address(0) || feeRecipient_ == address(0)) revert ZeroAddress();
        positionManager = INonfungiblePositionManager(positionManager_);
        feeRecipient = feeRecipient_;
    }

    /// @inheritdoc IERC721Receiver
    function onERC721Received(address, address, uint256 tokenId, bytes calldata) external returns (bytes4) {
        if (msg.sender != address(positionManager)) revert NotPositionManager();
        isLocked[tokenId] = true;
        emit Locked(tokenId);
        return IERC721Receiver.onERC721Received.selector;
    }

    /// @notice Sends accrued trading fees of a locked position to the fixed fee recipient.
    /// @dev Permissionless: anyone may trigger it, nobody can change where the fees go.
    function collectFees(uint256 tokenId) external returns (uint256 amount0, uint256 amount1) {
        if (!isLocked[tokenId]) revert NotLocked();
        (amount0, amount1) = positionManager.collect(
            INonfungiblePositionManager.CollectParams({
                tokenId: tokenId,
                recipient: feeRecipient,
                amount0Max: type(uint128).max,
                amount1Max: type(uint128).max
            })
        );
        emit FeesCollected(tokenId, feeRecipient, amount0, amount1);
    }
}
