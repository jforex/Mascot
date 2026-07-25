// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Minimal ERC-20 interface. On Arc, always use the ERC-20 interface for
/// USDC balances/transfers (6 decimals) — never the 18-decimal native gas interface.
interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function approve(address spender, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
    function allowance(address owner, address spender) external view returns (uint256);
}

/// @notice USYC Teller — subscribe (USDC -> USYC) and redeem (USYC -> USDC).
/// buy() deposits `usdcAmount` and mints USYC to the caller.
/// sell() redeems `usycAmount` and returns USDC to the caller.
/// Names mirror Hashnote's ITeller used by Arc-native USYC.
interface IUSYCTeller {
    function buy(uint256 usdcAmount) external returns (uint256 usycOut);
    function sell(uint256 usycAmount) external returns (uint256 usdcOut);
}
