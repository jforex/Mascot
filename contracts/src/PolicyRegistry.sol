// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title PolicyRegistry
/// @notice Stores named coverage policies created by insurers. Enrollment is anchored
///         as identifier hashes (raw PII stays off-chain). Per-claimer caps and the
///         insurer's chosen identifier-type are recorded for transparent verification.
contract PolicyRegistry {
    struct Policy {
        address insurer; // policy owner
        address vault; // the insurer's MascotVault
        string name; // human-readable policy name
        string peril; // e.g. "flood,wildfire,earthquake,weather"
        string region; // coverage region
        bytes32 identifierTypeHash; // hash of the identifier-type label the insurer uses
        bool active;
    }

    // policyId => Policy
    mapping(bytes32 => Policy) public policies;
    // policyId => identifierHash => enrolled?
    mapping(bytes32 => mapping(bytes32 => bool)) public enrolled;
    // policyId => identifierHash => per-claimer payout cap (USDC, 6 decimals)
    mapping(bytes32 => mapping(bytes32 => uint256)) public claimerCap;

    event PolicyCreated(
        bytes32 indexed policyId,
        address indexed insurer,
        address indexed vault,
        string name,
        string peril,
        string region
    );
    event PolicyStatusChanged(bytes32 indexed policyId, bool active);
    event ClaimerEnrolled(bytes32 indexed policyId, bytes32 indexed identifierHash, uint256 cap);
    event EnrollmentBatchAnchored(bytes32 indexed policyId, uint256 count, bytes32 batchHash);

    error NotPolicyInsurer();
    error PolicyExists();
    error PolicyMissing();
    error LengthMismatch();

    /// @notice Create a named policy. policyId is chosen by the insurer's backend
    ///         (e.g. keccak of insurer+name+nonce) and must be unique.
    function createPolicy(
        bytes32 policyId,
        address vault,
        string calldata name,
        string calldata peril,
        string calldata region,
        bytes32 identifierTypeHash
    ) external {
        if (policies[policyId].insurer != address(0)) revert PolicyExists();
        policies[policyId] = Policy({
            insurer: msg.sender,
            vault: vault,
            name: name,
            peril: peril,
            region: region,
            identifierTypeHash: identifierTypeHash,
            active: true
        });
        emit PolicyCreated(policyId, msg.sender, vault, name, peril, region);
    }

    function setActive(bytes32 policyId, bool active) external {
        Policy storage p = policies[policyId];
        if (p.insurer == address(0)) revert PolicyMissing();
        if (p.insurer != msg.sender) revert NotPolicyInsurer();
        p.active = active;
        emit PolicyStatusChanged(policyId, active);
    }

    /// @notice Enroll a batch of claimers (identifier hashes + caps). Called by the
    ///         insurer after a CSV upload; raw identifiers never touch the chain.
    /// @param batchHash a hash of the full uploaded batch, for tamper-evidence.
    function enrollBatch(
        bytes32 policyId,
        bytes32[] calldata identifierHashes,
        uint256[] calldata caps,
        bytes32 batchHash
    ) external {
        Policy storage p = policies[policyId];
        if (p.insurer == address(0)) revert PolicyMissing();
        if (p.insurer != msg.sender) revert NotPolicyInsurer();
        if (identifierHashes.length != caps.length) revert LengthMismatch();

        for (uint256 i = 0; i < identifierHashes.length; i++) {
            bytes32 h = identifierHashes[i];
            enrolled[policyId][h] = true;
            claimerCap[policyId][h] = caps[i];
            emit ClaimerEnrolled(policyId, h, caps[i]);
        }
        emit EnrollmentBatchAnchored(policyId, identifierHashes.length, batchHash);
    }

    // --- Views ---

    function isEnrolled(bytes32 policyId, bytes32 identifierHash) external view returns (bool) {
        return enrolled[policyId][identifierHash];
    }

    function capOf(bytes32 policyId, bytes32 identifierHash) external view returns (uint256) {
        return claimerCap[policyId][identifierHash];
    }
}
