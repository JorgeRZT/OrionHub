<div align="center">

# ORION

**Verifiable rules. Useful apps. Gradual community governance.**

A token ecosystem on Base built around specific, testable commitments: a fixed supply with no owner, vesting enforced by
contracts, a launch with **no presale** (the founder seeds a small Aerodrome pool), and a bulk-distribution tool, with
Solidity contracts, a React website and the whitepaper, all in one repository.

[![CI](https://github.com/JorgeRZT/OrionHub/actions/workflows/ci.yml/badge.svg)](https://github.com/JorgeRZT/OrionHub/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/JorgeRZT/OrionHub)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/JorgeRZT/OrionHub)](https://github.com/JorgeRZT/OrionHub/commits/main)
[![Issues](https://img.shields.io/github/issues/JorgeRZT/OrionHub)](https://github.com/JorgeRZT/OrionHub/issues)
[![Stars](https://img.shields.io/github/stars/JorgeRZT/OrionHub?style=flat)](https://github.com/JorgeRZT/OrionHub/stargazers)
[![Website](https://img.shields.io/website?url=https%3A%2F%2Fverifyorion.pages.dev&label=website)](https://verifyorion.pages.dev)

![Solidity](https://img.shields.io/badge/Solidity-0.8.26-363636?logo=solidity&logoColor=white)
![Foundry](https://img.shields.io/badge/Built%20with-Foundry-orange)
![OpenZeppelin](https://img.shields.io/badge/OpenZeppelin-5.1.0-4E5EE4)
![Network](https://img.shields.io/badge/Network-Base-0052FF)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Cloudflare Pages](https://img.shields.io/badge/Cloudflare-Pages-F38020?logo=cloudflarepages&logoColor=white)
![Status](https://img.shields.io/badge/status-draft%20%C2%B7%20unaudited-orange)

[Website](https://verifyorion.pages.dev) (permanent domain: https://verifyorion.com) · [Whitepaper (PDF)](https://verifyorion.pages.dev/whitepaper.pdf) ·
[Orion Spread](https://verifyorion.pages.dev/spread) · [Docs](docs/) · [Security](SECURITY.md)

</div>

> **Status: draft, branch `aerodrome-launch`.** The contracts are tested but **not audited**. Only `OrionSpread` is
> deployed (Base mainnet); the ORION token and its pool are not. There is no presale: the plan is a launch with about
> 50 USDC of the founder's own money in an Aerodrome pool that is **not locked** (see
> [`docs/AERODROME-LAUNCH.md`](docs/AERODROME-LAUNCH.md)). Tokenomics are proposals. Nothing here is financial, legal or
> tax advice, and crypto-assets can lose all their value. Read the [whitepaper](ORION_Whitepaper_v0.2.md) risk section first.

## What is in here

| | |
|---|---|
| **`OrionToken`** | Fixed supply (1,000,000,000), minted once to the allocation contracts. **No owner, no mint, no burn, no upgrade, no pause or tax**: the supply cannot be inflated or altered, and tests enforce it |
| **`OrionLauncher`** | One-shot contract that holds the pool's ORION and opens the Aerodrome pool with the founder's USDC. The LP tokens go to the founder and are **not locked** |
| **`CreatorToken`** | The token the website's Token Creator deploys: chosen supply and decimals, minted once to the creator, no owner or any other power |
| **`OrionRewardsVesting`** | OpenZeppelin vesting wallet with a slow-start schedule for the rewards bucket (5/20/25/30/20% by year) |
| **`OrionSpread`** | Splits an amount equally between up to 300 wallets in one transaction. Non-custodial, no owner, no fee. **Live on Base** |
| **`OpsaleToken`** | OPSALE announcement token (1,000,000 supply, 0 decimals) |
| **Website** | Landing page, live pool card (reserves, price, supply check), Orion Spread tool, **Token Creator**, **Market Maker** and **Swap** pages, whitepaper |
| **Documents** | Whitepaper v0.2, master project document, [launch and tokenomics](docs/AERODROME-LAUNCH.md) |

Live contract: **`OrionSpread`** on Base,
[`0x15E838A0916eB948A9Ee3e1Be5a968c395F88174`](https://basescan.org/address/0x15E838A0916eB948A9Ee3e1Be5a968c395F88174)
(unaudited).

## How the launch works

```mermaid
flowchart LR
    D[Deploy] -->|mints 100% of the supply| C[Launcher 1% + vesting contracts 99%]
    C --> F[Founder calls launch with about 50 USDC]
    F --> P[Aerodrome ORION/USDC pool]
    P --> T[Anyone trades]
    C -.->|unlocks on public schedules| V[Rewards, treasury, team, liquidity reserve]
```

Nothing is sold and nothing is refundable because nothing is raised. The pool is tiny and its LP tokens are not locked:
the whitepaper and the website say so plainly. Details in [`docs/AERODROME-LAUNCH.md`](docs/AERODROME-LAUNCH.md).

## Quick start

```bash
git clone https://github.com/JorgeRZT/OrionHub.git && cd OrionHub

# contracts (needs Foundry)
cd contracts && ./install-deps.sh && forge build && forge test

# website (Node 22)
cd ../portal && cp .env.example .env && npm ci && npm run dev
```

## Tests

About 110 contract tests (unit, fuzz, invariant, adversarial, plus fork tests against the real Aerodrome factory and
USDC on Base) and about 230 website tests (library, UI, and consistency checks between the whitepaper, the website and
the contracts). See [`docs/TESTING.md`](docs/TESTING.md).

## Project structure

```
.
├── contracts/                 Solidity (Foundry): src, test, script
├── portal/                    Website (Vite + React + TypeScript + ethers)
│   ├── src/                   components, hooks, lib, content, tests
│   ├── scripts/               CSP/headers generation, whitepaper PDF build
│   └── public/                favicon and whitepaper.pdf
├── docs/                      Architecture, deployment, testing, Orion Spread
├── ORION_Whitepaper_v0.2.md   Whitepaper (source of the PDF)
├── ORION_Master_Project_Document_v0.1.md
├── ORION_Tokenomics_Presale_Spec_v0.1.md   (superseded on this branch)
├── SECURITY.md  CONTRIBUTING.md  CHANGELOG.md  LICENSE
└── .github/                   CI, issue and pull request templates
```

## Documentation

| Document | Contents |
|---|---|
| [Whitepaper](ORION_Whitepaper_v0.2.md) | Vision, ecosystem, token, launch, liquidity, governance, risks, decisions |
| [Master project document](ORION_Master_Project_Document_v0.1.md) | Baseline of decisions, recommendations and open questions |
| [Launch and tokenomics](docs/AERODROME-LAUNCH.md) | The no-presale plan, five iterations, final allocation, limits |
| [Old presale spec](ORION_Tokenomics_Presale_Spec_v0.1.md) | Superseded on this branch; still describes `main` |
| [Architecture](docs/ARCHITECTURE.md) | Contracts, launch sequence, website design |
| [Deployment](docs/DEPLOYMENT.md) | Addresses, deploying contracts and the site, pre-launch checklist |
| [Testing](docs/TESTING.md) | Test layers and how to run them |
| [Orion Spread](docs/ORION-SPREAD.md) | Using the tool, contract API, cost, caveats |
| [Token Creator, Market Maker and Swap](docs/TOKEN-CREATOR.md) | Deploy a token, open its pool on Aerodrome or Uniswap v2/v3/v4 with optional burn, and swap it |
| [Security policy](SECURITY.md) | Reporting, scope, known limitations |
| [Contributing](CONTRIBUTING.md) | Setup and rules |

## Principles

- **Verifiable rules**: important parameters are public and checkable on-chain.
- **Limited privileges**: no owner, no mint, no blacklist, no hidden admin.
- **Honest claims**: the test suite rejects absolute statements such as "risk-free" or "guaranteed returns", and
  proposals must be labelled as proposals.
- **Liquidity is not price stability** (and ours is small and unlocked), and verified source is not an audit.

## Contributing and security

Contributions are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). Please report vulnerabilities privately, see
[SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). The whitepaper and the other documents are provided for information only.
