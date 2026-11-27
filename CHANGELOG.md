# Changelog

All notable changes. Version numbers follow the documents, not semantic versioning, while the project is a draft.

## 0.1.0 (draft), 2026-11-27

### Contracts
- `OrionToken`: fixed-supply ERC-20 with permit, minted once to the allocation contracts.
- `OrionPresale`: refundable USDC presale, state derived from time and totals, permissionless finalisation, Uniswap v3
  Genesis liquidity, 30-day finalisation timeout.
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
