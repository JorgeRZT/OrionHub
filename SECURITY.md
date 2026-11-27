# Security policy

## Status

**None of the contracts in this repository has been independently audited.** `OrionSpread` is deployed on Base
mainnet and can be used with real funds; use it at your own risk. The other contracts are not deployed yet.

What exists: unit, fuzz and invariant tests, and tests against the real Uniswap v3 and USDC contracts on a fork of
Base (see [`docs/TESTING.md`](docs/TESTING.md)). Tests reduce risk; they are not an audit.

## Reporting a vulnerability

Please report it **privately**: GitHub → *Security* → *Report a vulnerability*
(<https://github.com/JorgeRZT/OrionHub/security/advisories/new>). Do not open a public issue or discuss it publicly
until it is fixed.

Helpful details: affected contract or page, a minimal reproduction (a Foundry test is ideal), the impact, and any
suggested fix. Reports about deployed contracts are especially valuable.

## Scope

In scope: everything in `contracts/src`, the deployment scripts, and the website in `portal/` (wallet interaction,
transaction building, content security policy).

Out of scope: third-party protocols (Uniswap, USDC, Base, MetaMask, Cloudflare), social-engineering attacks, and
issues that need a compromised user device.

## Known limitations (documented on purpose)

- **Pool price griefing (presale).** Anyone can initialise the Genesis pool at a wrong price before it is created,
  which would block finalisation. The deployment sequence creates the pool at the correct price immediately, and the
  emergency finalisation window (365 days proposed, an immutable deployment parameter) opens refunds automatically if finalisation is ever blocked.
- **Single treasury payout.** The treasury share of the proceeds is sent in one transfer at finalisation.
- **No allowlist.** Eligibility controls are not implemented; they depend on the legal review.
- **Orion Spread** does not filter duplicate addresses on-chain, and tokens that charge a transfer fee deliver less
  to each wallet. A blocklisted recipient (for example a USDC-blacklisted address) reverts the whole batch.
- **External dependencies.** The design depends on Uniswap v3, USDC (including the issuer's ability to freeze
  balances) and the Base network.

## Keys and secrets

Never commit private keys, mnemonics or paid RPC keys. `.env` files are ignored by git; only `.env.example` files are
tracked. Everything prefixed `VITE_` ends up in the public website bundle.
