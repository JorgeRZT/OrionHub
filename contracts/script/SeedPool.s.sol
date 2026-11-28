// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script, console} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {OrionLauncher} from "../src/OrionLauncher.sol";

/// @notice Opens the ORION/USDC pool on Aerodrome. Must be run by the launcher's beneficiary, who pays the USDC
///         and receives the LP tokens. `LAUNCHER` is the launcher address printed by DeployAerodrome and
///         `SEED_USDC` the USDC amount in 6 decimals (50 USDC = 50000000). It is a one-time action.
contract SeedPool is Script {
    function run() external {
        OrionLauncher launcher = OrionLauncher(vm.envAddress("LAUNCHER"));
        uint256 usdcAmount = vm.envOr("SEED_USDC", uint256(50e6));
        vm.startBroadcast();
        IERC20(address(launcher.usdc())).approve(address(launcher), usdcAmount);
        (address pool, uint256 lp) = launcher.launch(usdcAmount);
        vm.stopBroadcast();
        console.log("pool", pool);
        console.log("lp tokens", lp);
    }
}
