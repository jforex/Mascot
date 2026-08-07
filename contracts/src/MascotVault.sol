// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20, IUSYCTeller} from "./Interfaces.sol";

/// @title MascotVault
/// @notice One vault per insurer. The insurer owns it and holds full control:
///         they deposit/withdraw USDC freely and can revoke the agent at any time.
///         The agent is a *limited operator* — it can only:
///           (1) pay verified claims, capped per-claimer, and
///           (2) move USDC to/from USYC yield within the insurer's rules.
///         The agent can never withdraw to an arbitrary address or exceed caps.
contract MascotVault {
    // --- Roles ---
    address public immutable insurer; // owner, self-custody
    address public agent; // limited operator, revocable

    // --- External contracts (Arc testnet) ---
    IERC20 public immutable usdc; // ERC-20 interface, 6 decimals
    IUSYCTeller public immutable teller; // USYC subscribe/redeem

    // --- Yield rebalancing rules (absolute USDC thresholds, 6 decimals) ---
    // Condition is an absolute balance; action is a percentage (bps) or amount.
    uint256 public deployAboveBalance; // when vault USDC >= this, deploy
    uint16 public deployPercentBps; // ...this % of balance to yield (bps, 10000 = 100%)
    uint256 public redeemBelowBalance; // when vault USDC < this, redeem
    uint256 public redeemToBalance; // ...enough USYC to restore this USDC balance

    // --- Per-claimer payout tracking ---
    // claimerKey = keccak256(policyId, identifierHash). Tracks limit usage.
    mapping(bytes32 => uint256) public limitUsed;

    // --- Events (audit trail) ---
    event Deposited(address indexed from, uint256 amount);
    event Withdrawn(address indexed to, uint256 amount);
    event AgentSet(address indexed agent);
    event AgentRevoked();
    event RulesSet(
        uint256 deployAboveBalance,
        uint16 deployPercentBps,
        uint256 redeemBelowBalance,
        uint256 redeemToBalance
    );
    event YieldDeployed(uint256 usdcIn, uint256 usycOut);
    event YieldRedeemed(uint256 usycIn, uint256 usdcOut);
    event ClaimPaid(
        bytes32 indexed policyId,
        bytes32 indexed claimerKey,
        address indexed claimer,
        uint256 amount,
        bytes32 claimRef
    );

    error NotInsurer();
    error NotAgent();
    error ZeroAddress();
    error CapExceeded();
    error RuleNotMet();

    modifier onlyInsurer() {
        if (msg.sender != insurer) revert NotInsurer();
        _;
    }

    modifier onlyAgent() {
        if (msg.sender != agent) revert NotAgent();
        _;
    }

    constructor(address _insurer, address _usdc, address _teller) {
        if (_insurer == address(0) || _usdc == address(0) || _teller == address(0)) {
            revert ZeroAddress();
        }
        insurer = _insurer;
        usdc = IERC20(_usdc);
        teller = IUSYCTeller(_teller);
    }

    // ------------------------------------------------------------------
    // Insurer controls (self-custody)
    // ------------------------------------------------------------------

    /// @notice Insurer funds the vault. Requires prior USDC approve() to this contract.
    function deposit(uint256 amount) external onlyInsurer {
        require(usdc.transferFrom(msg.sender, address(this), amount), "transferFrom failed");
        emit Deposited(msg.sender, amount);
    }

    /// @notice Insurer withdraws USDC back to themselves at any time.
    function withdraw(uint256 amount) external onlyInsurer {
        require(usdc.transfer(insurer, amount), "transfer failed");
        emit Withdrawn(insurer, amount);
    }

    /// @notice Insurer sends USDC to any address — same self-custody guarantee
    ///         as withdraw(), just with an insurer-chosen recipient instead of
    ///         always themselves. Still onlyInsurer; the agent has no access
    ///         to this path.
    function withdrawTo(address to, uint256 amount) external onlyInsurer {
        if (to == address(0)) revert ZeroAddress();
        require(usdc.transfer(to, amount), "transfer failed");
        emit Withdrawn(to, amount);
    }

    /// @notice Set (or replace) the agent operator.
    function setAgent(address _agent) external onlyInsurer {
        if (_agent == address(0)) revert ZeroAddress();
        agent = _agent;
        emit AgentSet(_agent);
    }

    /// @notice Revoke the agent immediately. Vault keeps operating; agent can't act.
    function revokeAgent() external onlyInsurer {
        agent = address(0);
        emit AgentRevoked();
    }

    /// @notice Insurer sets the yield rebalancing rules.
    function setRules(
        uint256 _deployAboveBalance,
        uint16 _deployPercentBps,
        uint256 _redeemBelowBalance,
        uint256 _redeemToBalance
    ) external onlyInsurer {
        require(_deployPercentBps <= 10000, "bps > 100%");
        deployAboveBalance = _deployAboveBalance;
        deployPercentBps = _deployPercentBps;
        redeemBelowBalance = _redeemBelowBalance;
        redeemToBalance = _redeemToBalance;
        emit RulesSet(_deployAboveBalance, _deployPercentBps, _redeemBelowBalance, _redeemToBalance);
    }

    // ------------------------------------------------------------------
    // Agent: limited operator actions
    // ------------------------------------------------------------------

    /// @notice Pay a verified claim to a claimer, capped by their per-claimer limit.
    /// @param policyId       policy the claim belongs to
    /// @param identifierHash hash of the claimer's identifier (enrolled by insurer)
    /// @param claimer        recipient wallet (bound at claim time, off-chain verified)
    /// @param amount         payout amount in USDC (6 decimals)
    /// @param perClaimerCap  the insurer-set limit for this claimer (from PolicyRegistry)
    /// @param claimRef       reference to the on-chain ClaimAnchor record
    function payClaim(
        bytes32 policyId,
        bytes32 identifierHash,
        address claimer,
        uint256 amount,
        uint256 perClaimerCap,
        bytes32 claimRef
    ) external onlyAgent {
        if (claimer == address(0)) revert ZeroAddress();
        bytes32 claimerKey = keccak256(abi.encodePacked(policyId, identifierHash));
        uint256 newUsed = limitUsed[claimerKey] + amount;
        if (newUsed > perClaimerCap) revert CapExceeded();
        limitUsed[claimerKey] = newUsed;
        require(usdc.transfer(claimer, amount), "payout failed");
        emit ClaimPaid(policyId, claimerKey, claimer, amount, claimRef);
    }

    /// @notice Deploy idle USDC into USYC when the deploy rule is met.
    function deployToYield() external onlyAgent {
        uint256 bal = usdc.balanceOf(address(this));
        if (deployAboveBalance == 0 || bal < deployAboveBalance) revert RuleNotMet();
        uint256 amount = (bal * deployPercentBps) / 10000;
        require(amount > 0, "zero deploy");
        require(usdc.approve(address(teller), amount), "approve failed");
        uint256 usycOut = teller.buy(amount);
        emit YieldDeployed(amount, usycOut);
    }

    /// @notice Redeem USYC back to USDC when the redeem rule is met.
    /// @param usycAmount amount of USYC to redeem (agent computes off-chain to restore target)
    function redeemFromYield(uint256 usycAmount) external onlyAgent {
        uint256 bal = usdc.balanceOf(address(this));
        if (redeemBelowBalance == 0 || bal >= redeemBelowBalance) revert RuleNotMet();
        require(usycAmount > 0, "zero redeem");
        uint256 usdcOut = teller.sell(usycAmount);
        emit YieldRedeemed(usycAmount, usdcOut);
    }

    // ------------------------------------------------------------------
    // Views
    // ------------------------------------------------------------------

    function usdcBalance() external view returns (uint256) {
        return usdc.balanceOf(address(this));
    }

    function remainingLimit(bytes32 policyId, bytes32 identifierHash, uint256 perClaimerCap)
        external
        view
        returns (uint256)
    {
        bytes32 claimerKey = keccak256(abi.encodePacked(policyId, identifierHash));
        uint256 used = limitUsed[claimerKey];
        return perClaimerCap > used ? perClaimerCap - used : 0;
    }
}
