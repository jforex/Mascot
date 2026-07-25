// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {MascotVault} from "../src/MascotVault.sol";
import {PolicyRegistry} from "../src/PolicyRegistry.sol";
import {ClaimAnchor} from "../src/ClaimAnchor.sol";

/// @notice Deploys the shared registry + anchor, and one demo vault for the deployer.
/// In production each insurer deploys their own MascotVault; here we deploy one for testing.
contract Deploy is Script {
    function run() external {
        uint256 pk = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address usdc = vm.envAddress("USDC_ADDRESS"); // Arc testnet USDC (ERC-20)
        address teller = vm.envAddress("USYC_TELLER_ADDRESS"); // Arc testnet USYC Teller
        address agent = vm.envAddress("AGENT_ADDRESS"); // Mascot agent operator

        vm.startBroadcast(pk);

        PolicyRegistry registry = new PolicyRegistry();
        ClaimAnchor anchor = new ClaimAnchor(agent);
        MascotVault vault = new MascotVault(vm.addr(pk), usdc, teller);
        vault.setAgent(agent);

        vm.stopBroadcast();

        console.log("PolicyRegistry:", address(registry));
        console.log("ClaimAnchor:   ", address(anchor));
        console.log("MascotVault:   ", address(vault));
    }
}
