// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script} from "forge-std/Script.sol";
import {OrionSpread} from "../src/OrionSpread.sol";

/// @notice Deploys OrionSpread. The contract has no constructor arguments, no owner and no configuration.
contract DeploySpread is Script {
    function run() external returns (OrionSpread spread) {
        vm.startBroadcast();
        spread = new OrionSpread();
        vm.stopBroadcast();
    }
}
