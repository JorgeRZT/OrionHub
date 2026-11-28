// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script} from "forge-std/Script.sol";
import {VestingWallet} from "@openzeppelin/contracts/finance/VestingWallet.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {OrionToken} from "../src/OrionToken.sol";
import {OrionLauncher} from "../src/OrionLauncher.sol";
import {OrionRewardsVesting} from "../src/OrionRewardsVesting.sol";
import {IAerodromePoolFactory} from "../src/interfaces/IAerodrome.sol";

/// @notice Deploys ORION for the "no presale, seed an Aerodrome pool" launch.
///         No externally owned account ever holds ORION: the token's constructor mints straight into the
///         launcher (pool seed) and the vesting wallets. The pool itself is opened afterwards by the
///         beneficiary with `SeedPool.s.sol` (a separate transaction, because it spends their USDC).
contract DeployAerodrome is Script {
    uint256 internal constant YEAR = 365 days;

    // Allocation (tokens, 18 decimals). Must add up to OrionToken.TOTAL_SUPPLY. See docs/AERODROME-LAUNCH.md.
    uint256 public constant POOL_ALLOCATION = 10_000_000 ether; //     1%  seeds the pool with the owner's USDC
    uint256 public constant LIQUIDITY_RESERVE_ALLOCATION = 90_000_000 ether; // 9%  36 months linear, to deepen the pool
    uint256 public constant REWARDS_ALLOCATION = 500_000_000 ether; // 50% slow-start schedule, 5 years
    uint256 public constant TREASURY_ALLOCATION = 250_000_000 ether; // 25% 12-month cliff, then 48 months linear
    uint256 public constant TEAM_ALLOCATION = 150_000_000 ether; //     15% 12-month cliff, then 48 months linear

    /// @dev Aerodrome PoolFactory and native USDC on Base mainnet.
    address public constant AERODROME_POOL_FACTORY = 0x420DD381b31aEf6683db6B902084cB0FFECe40Da;
    address public constant BASE_USDC = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;

    struct DeployConfig {
        address usdc;
        address poolFactory;
        address lpRecipient; // launches the pool and receives the LP tokens
        address teamBeneficiary;
        address treasuryBeneficiary;
        address rewardsBeneficiary;
        address liquidityReserveBeneficiary;
    }

    struct Deployed {
        OrionToken token;
        OrionLauncher launcher;
        OrionRewardsVesting rewardsVesting;
        VestingWallet treasuryVesting;
        VestingWallet teamVesting;
        VestingWallet liquidityReserveVesting;
    }

    function run() external virtual returns (Deployed memory d) {
        DeployConfig memory cfg = DeployConfig({
            usdc: vm.envOr("USDC", BASE_USDC),
            poolFactory: vm.envOr("AERODROME_POOL_FACTORY", AERODROME_POOL_FACTORY),
            lpRecipient: vm.envAddress("LP_RECIPIENT"),
            teamBeneficiary: vm.envAddress("TEAM_BENEFICIARY"),
            treasuryBeneficiary: vm.envAddress("TREASURY_BENEFICIARY"),
            rewardsBeneficiary: vm.envAddress("REWARDS_BENEFICIARY"),
            liquidityReserveBeneficiary: vm.envAddress("LIQUIDITY_RESERVE_BENEFICIARY")
        });
        vm.startBroadcast();
        (, address deployer,) = vm.readCallers();
        d = deploy(cfg, deployer);
        vm.stopBroadcast();
    }

    /// @param creator Address whose nonce is used by `new` (the broadcaster, or the test contract).
    function deploy(DeployConfig memory cfg, address creator) public returns (Deployed memory d) {
        uint64 launchTime = uint64(block.timestamp);

        d.rewardsVesting = new OrionRewardsVesting(cfg.rewardsBeneficiary, launchTime);
        d.treasuryVesting = new VestingWallet(cfg.treasuryBeneficiary, launchTime + uint64(YEAR), uint64(4 * YEAR));
        d.teamVesting = new VestingWallet(cfg.teamBeneficiary, launchTime + uint64(YEAR), uint64(4 * YEAR));
        d.liquidityReserveVesting = new VestingWallet(cfg.liquidityReserveBeneficiary, launchTime, uint64(3 * YEAR));

        // The launcher needs the token address and the token needs the launcher address.
        // The launcher is created first; the token is the very next contract this account creates.
        address predictedToken = vm.computeCreateAddress(creator, vm.getNonce(creator) + 1);
        d.launcher = new OrionLauncher(
            IERC20(predictedToken), IERC20(cfg.usdc), IAerodromePoolFactory(cfg.poolFactory), cfg.lpRecipient
        );

        address[] memory recipients = new address[](5);
        uint256[] memory amounts = new uint256[](5);
        recipients[0] = address(d.launcher);
        amounts[0] = POOL_ALLOCATION;
        recipients[1] = address(d.liquidityReserveVesting);
        amounts[1] = LIQUIDITY_RESERVE_ALLOCATION;
        recipients[2] = address(d.rewardsVesting);
        amounts[2] = REWARDS_ALLOCATION;
        recipients[3] = address(d.treasuryVesting);
        amounts[3] = TREASURY_ALLOCATION;
        recipients[4] = address(d.teamVesting);
        amounts[4] = TEAM_ALLOCATION;

        d.token = new OrionToken(recipients, amounts);
        require(address(d.token) == predictedToken, "DeployAerodrome: token address mismatch");
    }
}
