// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script} from "forge-std/Script.sol";
import {OpsaleToken} from "../src/OpsaleToken.sol";

/// @notice Deploys OPSALE and mints the whole supply to HOLDER (defaults to the deployer).
contract DeployOpsale is Script {
    function run() external returns (OpsaleToken token) {
        vm.startBroadcast();
        (, address deployer,) = vm.readCallers();
        address holder = vm.envOr("HOLDER", deployer);
        token = new OpsaleToken(holder);
        vm.stopBroadcast();
    }
}
