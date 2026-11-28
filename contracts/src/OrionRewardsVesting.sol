// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {VestingWallet} from "@openzeppelin/contracts/finance/VestingWallet.sol";

/// @title OrionRewardsVesting
/// @notice Holds the community rewards allocation and releases it on a fixed, slow-start schedule:
///         5%, 20%, 25%, 30% and 20% of the allocation in years 1 to 5 (linear inside each year).
///         The beneficiary can only receive what the schedule has released; nothing can speed it up.
///         The slow first year is deliberate: while the pool is tiny, a large early release could only be sold
///         into it. See docs/AERODROME-LAUNCH.md.
contract OrionRewardsVesting is VestingWallet {
    uint256 internal constant YEAR = 365 days;

    constructor(address beneficiary_, uint64 start_) VestingWallet(beneficiary_, start_, uint64(5 * YEAR)) {}

    function _vestingSchedule(uint256 totalAllocation, uint64 timestamp) internal view override returns (uint256) {
        if (timestamp <= start()) return 0;
        uint256 elapsed = timestamp - start();
        if (elapsed >= 5 * YEAR) return totalAllocation;

        // cumulative share at the end of each year, in percent
        uint256[5] memory cumulative = [uint256(5), 25, 50, 80, 100];
        uint256 year = elapsed / YEAR;
        uint256 from = year == 0 ? 0 : cumulative[year - 1];
        uint256 to = cumulative[year];
        uint256 intoYear = elapsed - year * YEAR;
        uint256 pct1e18 = from * 1e18 + ((to - from) * 1e18 * intoYear) / YEAR;
        return (totalAllocation * pct1e18) / (100 * 1e18);
    }
}
