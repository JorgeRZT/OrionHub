# Security policy

## Status

**None of the contracts in this repository has been independently audited.** `OrionSpread` is deployed on Base
mainnet and can be used with real funds; use it at your own risk. The other contracts are not deployed yet. The website's
Token Creator, Market Maker and Swap pages build transactions that users sign with their own wallets; they are not audited either.

What exists: unit, fuzz and invariant tests, and tests against the real Aerodrome, Uniswap v2/v3/v4 and USDC contracts on a fork of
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

- **The opening liquidity is not locked.** The founder holds the LP tokens of the ORION/USDC pool and could remove the liquidity.
  A lock is a later, announced step. The pool is also tiny (about 50 USD), so the price is easy to move.
- **Founder control at launch.** Almost all of the supply sits in vesting contracts whose beneficiary is the founder.
- **No allowlist and no legal review yet.** Eligibility and classification of the token depend on advice not yet obtained.
- **Token Creator, Market Maker and Swap** are wallet-only tools. Anybody can create any token with them; a pool does not make a
  token safe. Burning a liquidity position (sending it to the dead address) is irreversible. The Market Maker only opens new
  pools and the Swap only reads and swaps through the exchanges' own contracts.
- **Orion Spread** does not filter duplicate addresses on-chain, and tokens that charge a transfer fee deliver less
  to each wallet. A blocklisted recipient (for example a USDC-blacklisted address) reverts the whole batch.
- **External dependencies.** The design depends on Aerodrome, Uniswap, USDC (including the issuer's ability to freeze
  balances) and the Base network.

## Keys and secrets

Never commit private keys, mnemonics or paid RPC keys. `.env` files are ignored by git; only `.env.example` files are
tracked. Everything prefixed `VITE_` ends up in the public website bundle.
