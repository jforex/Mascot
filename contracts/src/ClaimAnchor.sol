// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title ClaimAnchor
/// @notice The fraud + audit layer. Anchors each triage claim: image hash (reuse-proof),
///         oracle verdict, damage score, payout, and claimer identity hash. Raw images
///         live on IPFS/Arweave; only fingerprints are stored here.
contract ClaimAnchor {
    struct ClaimRecord {
        bytes32 policyId;
        bytes32 identifierHash; // enrolled claimer identity (hash)
        bytes32 imageHash; // fingerprint of the damage photo (reuse-proof)
        bool perilVerified; // oracle verdict
        uint16 damageScore; // 0..10000 (bps) from the vision model
        uint256 payout; // USDC paid (6 decimals)
        address claimer; // recipient wallet
        uint64 timestamp;
        address agent; // operator that anchored it
    }

    address public immutable agent; // only the Mascot agent may anchor

    // claimRef => record
    mapping(bytes32 => ClaimRecord) public claims;
    // imageHash => used? (prevents photo reuse across all claims)
    mapping(bytes32 => bool) public imageUsed;

    event ClaimAnchored(
        bytes32 indexed claimRef,
        bytes32 indexed policyId,
        bytes32 indexed identifierHash,
        bytes32 imageHash,
        bool perilVerified,
        uint16 damageScore,
        uint256 payout,
        address claimer
    );

    error NotAgent();
    error ImageReused();
    error ClaimExists();

    modifier onlyAgent() {
        if (msg.sender != agent) revert NotAgent();
        _;
    }

    constructor(address _agent) {
        agent = _agent;
    }

    /// @notice Anchor a verified claim. Reverts if the photo hash was ever used before.
    /// @param claimRef unique claim reference (keccak of policyId+identifier+imageHash+nonce)
    function anchorClaim(
        bytes32 claimRef,
        bytes32 policyId,
        bytes32 identifierHash,
        bytes32 imageHash,
        bool perilVerified,
        uint16 damageScore,
        uint256 payout,
        address claimer
    ) external onlyAgent {
        if (claims[claimRef].timestamp != 0) revert ClaimExists();
        if (imageUsed[imageHash]) revert ImageReused();

        imageUsed[imageHash] = true;
        claims[claimRef] = ClaimRecord({
            policyId: policyId,
            identifierHash: identifierHash,
            imageHash: imageHash,
            perilVerified: perilVerified,
            damageScore: damageScore,
            payout: payout,
            claimer: claimer,
            timestamp: uint64(block.timestamp),
            agent: msg.sender
        });

        emit ClaimAnchored(
            claimRef, policyId, identifierHash, imageHash, perilVerified, damageScore, payout, claimer
        );
    }

    function isImageUsed(bytes32 imageHash) external view returns (bool) {
        return imageUsed[imageHash];
    }
}
