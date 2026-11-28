// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {DeployAerodrome} from "../script/DeployAerodrome.s.sol";
import {MockUSDC} from "./mocks/MockUSDC.sol";
import {MockAerodromeFactory} from "./mocks/MockAerodrome.sol";

/// @dev Deploys through the real `DeployAerodrome.deploy` path so tests exercise the production wiring.
///      USDC sits at a fixed address, so the suite can run with ORION sorting before and after USDC.
abstract contract LaunchFixture is Test, DeployAerodrome {
    MockUSDC internal usdc;
    MockAerodromeFactory internal factory;
    Deployed internal d;
    DeployConfig internal cfg;

    address internal constant LOW_USDC = address(0x0000000000000000000000000000000000001001);
    address internal constant HIGH_USDC = address(0xFFfFfFffFFfffFFfFFfFFFFFffFFFffffFfFFFfF);

    address internal owner = makeAddr("owner");
    address internal teamBeneficiary = makeAddr("team");
    address internal treasuryBeneficiary = makeAddr("treasury");
    address internal rewardsBeneficiary = makeAddr("rewards");
    address internal liquidityBeneficiary = makeAddr("liquidity");
    address internal alice = makeAddr("alice");

    uint64 internal t0;

    function usdcAddress() internal pure virtual returns (address) {
        return LOW_USDC;
    }

    function setUp() public virtual {
        vm.warp(1_800_000_000);
        t0 = uint64(block.timestamp);
        deployCodeTo("MockUSDC.sol:MockUSDC", usdcAddress());
        usdc = MockUSDC(usdcAddress());
        factory = new MockAerodromeFactory();
        cfg = DeployConfig({
            usdc: address(usdc),
            poolFactory: address(factory),
            lpRecipient: owner,
            teamBeneficiary: teamBeneficiary,
            treasuryBeneficiary: treasuryBeneficiary,
            rewardsBeneficiary: rewardsBeneficiary,
            liquidityReserveBeneficiary: liquidityBeneficiary
        });
        d = deploy(cfg, address(this));
        usdc.mint(owner, 1_000e6);
    }
}
