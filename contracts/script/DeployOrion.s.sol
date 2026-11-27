// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script} from "forge-std/Script.sol";
import {VestingWallet} from "@openzeppelin/contracts/finance/VestingWallet.sol";
import {OrionToken} from "../src/OrionToken.sol";
import {OrionPresale} from "../src/OrionPresale.sol";
import {GenesisLocker} from "../src/GenesisLocker.sol";

/// @notice Deploys the whole ORION launch stack in a single, verifiable sequence.
///         No externally owned account ever holds ORION: the constructor of the token mints
///         straight into the presale and the vesting wallets.
contract DeployOrion is Script {
    uint256 internal constant ONE_YEAR = 365 days;

    // Allocation (tokens, 18 decimals). Must add up to OrionToken.TOTAL_SUPPLY.
    uint256 public constant PRESALE_ALLOCATION = 150_000_000 ether; // sold in the presale
    uint256 public constant LIQUIDITY_ALLOCATION = 100_000_000 ether; // ceiling for Genesis liquidity
    uint256 public constant REWARDS_ALLOCATION = 250_000_000 ether;
    uint256 public constant TREASURY_ALLOCATION = 150_000_000 ether;
    uint256 public constant TEAM_ALLOCATION = 200_000_000 ether;
    uint256 public constant ECOSYSTEM_ALLOCATION = 150_000_000 ether;

    struct DeployConfig {
        address usdc;
        address positionManager;
        address treasuryMultisig; // USDC treasury share, Genesis fees, treasury vesting beneficiary
        address teamBeneficiary;
        address rewardsBeneficiary;
        address ecosystemBeneficiary;
        uint64 presaleStart;
        uint64 presaleEnd;
        uint64 finalizationTimeout;
        uint256 priceUsdcPerOrion;
        uint256 softCap;
        uint256 hardCap;
        uint256 minContribution;
        uint256 maxContribution;
        uint16 liquidityBps;
    }

    struct Deployed {
        OrionToken token;
        OrionPresale presale;
        GenesisLocker locker;
        VestingWallet rewardsVesting;
        VestingWallet treasuryVesting;
        VestingWallet teamVesting;
        VestingWallet ecosystemVesting;
    }

    /// @dev Entry point for `forge script`. Reads the configuration from environment variables.
    function run() external virtual returns (Deployed memory d) {
        DeployConfig memory cfg = DeployConfig({
            usdc: vm.envAddress("USDC"),
            positionManager: vm.envAddress("POSITION_MANAGER"),
            treasuryMultisig: vm.envAddress("TREASURY_MULTISIG"),
            teamBeneficiary: vm.envAddress("TEAM_BENEFICIARY"),
            rewardsBeneficiary: vm.envAddress("REWARDS_BENEFICIARY"),
            ecosystemBeneficiary: vm.envAddress("ECOSYSTEM_BENEFICIARY"),
            presaleStart: uint64(vm.envUint("PRESALE_START")),
            presaleEnd: uint64(vm.envUint("PRESALE_END")),
            finalizationTimeout: uint64(vm.envOr("FINALIZATION_TIMEOUT", uint256(365 days))),
            priceUsdcPerOrion: vm.envOr("PRICE_USDC_PER_ORION", uint256(2000)), // 0.002 USDC
            softCap: vm.envOr("SOFT_CAP", uint256(100_000e6)),
            hardCap: vm.envOr("HARD_CAP", uint256(300_000e6)),
            minContribution: vm.envOr("MIN_CONTRIBUTION", uint256(50e6)),
            maxContribution: vm.envOr("MAX_CONTRIBUTION", uint256(5_000e6)),
            liquidityBps: uint16(vm.envOr("LIQUIDITY_BPS", uint256(6000)))
        });

        vm.startBroadcast();
        (, address deployer,) = vm.readCallers();
        d = deploy(cfg, deployer);
        vm.stopBroadcast();
    }

    /// @param creator Address whose nonce is used by `new` (the broadcaster, or the test contract).
    function deploy(DeployConfig memory cfg, address creator) public returns (Deployed memory d) {
        d.locker = new GenesisLocker(cfg.positionManager, cfg.treasuryMultisig);

        // Vesting schedules. "Cliff" means nothing vests before `start`, then linear over `duration`.
        uint64 tge = cfg.presaleEnd;
        d.rewardsVesting = new VestingWallet(cfg.rewardsBeneficiary, tge, uint64(4 * ONE_YEAR));
        d.treasuryVesting = new VestingWallet(cfg.treasuryMultisig, tge + uint64(180 days), uint64(3 * ONE_YEAR));
        d.teamVesting = new VestingWallet(cfg.teamBeneficiary, tge + uint64(ONE_YEAR), uint64(3 * ONE_YEAR));
        d.ecosystemVesting = new VestingWallet(cfg.ecosystemBeneficiary, tge, uint64(2 * ONE_YEAR));

        // The presale needs the token address and the token needs the presale address.
        // The presale is created first; the token is the very next contract this account creates.
        address predictedToken = vm.computeCreateAddress(creator, vm.getNonce(creator) + 1);

        d.presale = new OrionPresale(
            OrionPresale.Config({
                usdc: cfg.usdc,
                orion: predictedToken,
                positionManager: cfg.positionManager,
                locker: address(d.locker),
                treasury: cfg.treasuryMultisig,
                unsoldRecipient: address(d.treasuryVesting),
                priceUsdcPerOrion: cfg.priceUsdcPerOrion,
                softCap: cfg.softCap,
                hardCap: cfg.hardCap,
                minContribution: cfg.minContribution,
                maxContribution: cfg.maxContribution,
                startTime: cfg.presaleStart,
                endTime: cfg.presaleEnd,
                finalizationTimeout: cfg.finalizationTimeout,
                liquidityBps: cfg.liquidityBps
            })
        );

        address[] memory recipients = new address[](5);
        uint256[] memory amounts = new uint256[](5);
        recipients[0] = address(d.presale);
        amounts[0] = PRESALE_ALLOCATION + LIQUIDITY_ALLOCATION;
        recipients[1] = address(d.rewardsVesting);
        amounts[1] = REWARDS_ALLOCATION;
        recipients[2] = address(d.treasuryVesting);
        amounts[2] = TREASURY_ALLOCATION;
        recipients[3] = address(d.teamVesting);
        amounts[3] = TEAM_ALLOCATION;
        recipients[4] = address(d.ecosystemVesting);
        amounts[4] = ECOSYSTEM_ALLOCATION;

        d.token = new OrionToken(recipients, amounts);
        require(address(d.token) == predictedToken, "DeployOrion: token address mismatch");

        // The presale must be able to back its hard cap with the ORION it received.
        require(d.presale.requiredOrionFor(cfg.hardCap) <= amounts[0], "DeployOrion: hard cap not backed");

        // Initialise the Genesis pool at the presale price before anyone else can pick a price.
        d.presale.preparePool();
    }
}
