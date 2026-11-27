// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {DeployOrion} from "./DeployOrion.s.sol";
import {MockUSDC} from "../test/mocks/MockUSDC.sol";
import {MockPositionManager} from "../test/mocks/MockPositionManager.sol";
import {OrionSpread} from "../src/OrionSpread.sol";

/// @notice LOCAL DEVELOPMENT ONLY. Deploys mock USDC and a mock Uniswap position manager plus the real
///         ORION stack to a local anvil node, and writes the addresses to deployments/local.json
///         so the portal and its integration tests can use them. Never use on a public network.
contract DeployLocal is DeployOrion {
    function run() external override returns (Deployed memory d) {
        vm.startBroadcast();
        (, address deployer,) = vm.readCallers();

        MockUSDC usdc = new MockUSDC();
        MockPositionManager pm = new MockPositionManager();

        DeployConfig memory cfg = DeployConfig({
            usdc: address(usdc),
            positionManager: address(pm),
            treasuryMultisig: vm.envOr("TREASURY_MULTISIG", address(0x70997970C51812dc3A010C7d01b50e0d17dc79C8)),
            teamBeneficiary: address(0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC),
            rewardsBeneficiary: address(0x90F79bf6EB2c4f870365E785982E1f101E93b906),
            ecosystemBeneficiary: address(0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65),
            presaleStart: uint64(block.timestamp + 60),
            presaleEnd: uint64(block.timestamp + 60 + 7 days),
            finalizationTimeout: uint64(365 days),
            priceUsdcPerOrion: 2000,
            softCap: 100_000e6,
            hardCap: 300_000e6,
            minContribution: 50e6,
            maxContribution: 5_000e6,
            liquidityBps: 6000
        });
        d = deploy(cfg, deployer);
        OrionSpread spread = new OrionSpread();
        vm.stopBroadcast();

        string memory key = "local";
        vm.serializeUint(key, "chainId", block.chainid);
        vm.serializeAddress(key, "usdc", address(usdc));
        vm.serializeAddress(key, "positionManager", address(pm));
        vm.serializeAddress(key, "orion", address(d.token));
        vm.serializeAddress(key, "presale", address(d.presale));
        vm.serializeAddress(key, "locker", address(d.locker));
        vm.serializeAddress(key, "treasuryVesting", address(d.treasuryVesting));
        vm.serializeAddress(key, "spread", address(spread));
        vm.serializeUint(key, "startTime", cfg.presaleStart);
        string memory json = vm.serializeUint(key, "endTime", cfg.presaleEnd);
        vm.writeJson(json, "./deployments/local.json");
    }
}
