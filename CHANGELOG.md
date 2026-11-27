# Changelog

All notable changes. Version numbers follow the documents, not semantic versioning, while the project is a draft.

## Unreleased

### Contracts
- `OrionPresale`: the 30-day finalisation timeout is now an **immutable deployment parameter**
  (`finalizationTimeout`, 7 days to 10 years, 365 days proposed). It is only an emergency valve after the sale ends,
  never a deadline for buyers. The proposed sale window is now 90 days.
- `OrionToken`: new tests that prove the supply cannot be inflated or altered and that the token has no owner, mint,
  burn, upgrade, pause or blacklist (bytecode selector search with positive controls, fuzz and stateful invariants,
  empty proxy slots).

### Website and documents
- Transparency section: "ORION supply: fixed, with no owner" with how to verify it, and the live `totalSupply()`.
- Whitepaper: new section 4.5 "Supply guarantees"; presale parameters updated.

## 0.1.0 (draft), 2026-11-27

### Contracts
- `OrionToken`: fixed-supply ERC-20 with permit, minted once to the allocation contracts.
- `OrionPresale`: refundable USDC presale, state derived from time and totals, permissionless finalisation, Uniswap v3
  Genesis liquidity, finalisation timeout.
- `GenesisLocker`: holds the Genesis position NFT permanently, collects fees to a fixed recipient.
- `OrionSpread`: equal-split bulk distribution for ERC-20 and native currency, up to 300 wallets per transaction.
  **Deployed on Base mainnet at `0x15E838A0916eB948A9Ee3e1Be5a968c395F88174`** (unaudited).
- `OpsaleToken`: OPSALE announcement token (1,000,000 supply, 0 decimals). Not deployed.
- Deployment scripts, including a local anvil deployment with mocks.

### Website (`portal/`)
- Landing page with presale progress, timeline, personal position and a top-buyers leaderboard.
- MetaMask integration, network switching, exact (never unlimited) approvals.
- Orion Spread page: equal split or fixed amount per wallet, batching, resume after failure.
- Space theme, responsive header, content security policy, SPA routing for Cloudflare Pages.
- Published at <https://verifyorion.pages.dev>.

### Documents
- Whitepaper v0.1 (Markdown and PDF), master project document, tokenomics and presale specification.
