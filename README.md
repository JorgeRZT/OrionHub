<div align="center">

# ORION

**Verifiable rules. Useful apps. Gradual community governance.**

A token ecosystem on Base built around specific, testable commitments: a refundable presale with permissionless
finalisation, liquidity locked by a contract that cannot release it, and a bulk-distribution tool, with Solidity
contracts, a React website and the whitepaper, all in one repository.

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

> **Status: draft.** The contracts are tested but **not audited**. Only `OrionSpread` is deployed (Base mainnet); the
> presale and the ORION token are not. Tokenomics are proposals. Nothing here is financial, legal or tax advice, and
> crypto-assets can lose all their value. Read the [whitepaper](ORION_Whitepaper_v0.1.md) risk section first.

## What is in here

| | |
|---|---|
| **`OrionToken`** | Fixed supply (1,000,000,000), minted once to the allocation contracts. **No owner, no mint, no burn, no upgrade, no pause or tax**: the supply cannot be inflated or altered, and tests enforce it |
| **`OrionPresale`** | Refundable USDC presale. State is derived from time and totals, so there is no admin. Anyone can finalise; finalisation creates the Uniswap v3 liquidity |
| **`GenesisLocker`** | Holds the initial liquidity position forever. It has no function to withdraw it, only to collect fees to a fixed address |
| **`OrionSpread`** | Splits an amount equally between up to 300 wallets in one transaction. Non-custodial, no owner, no fee. **Live on Base** |
| **`OpsaleToken`** | OPSALE announcement token (1,000,000 supply, 0 decimals) |
| **Website** | Landing page, presale dashboard (progress, timeline, your position, top buyers), Orion Spread tool, whitepaper |
| **Documents** | Whitepaper, master project document, tokenomics and presale specification |

Live contract: **`OrionSpread`** on Base,
[`0x15E838A0916eB948A9Ee3e1Be5a968c395F88174`](https://basescan.org/address/0x15E838A0916eB948A9Ee3e1Be5a968c395F88174)
(unaudited).

## How the presale works

```mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> Active: start
    Active --> Finalizable: ended, minimum met
    Active --> Failed: ended, minimum missed
    Finalizable --> Finalized: anyone finalises, liquidity locked
    Finalizable --> Failed: emergency window passes (365 days proposed)
    Failed --> [*]: full refunds, no fee, no deadline
    Finalized --> [*]: buyers claim ORION
```

While the presale is live a contributor can withdraw everything at any moment. If it fails, everyone can refund in
full. Once it ends successfully the funds become the locked liquidity and the treasury share. Details in
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Quick start

```bash
git clone https://github.com/JorgeRZT/OrionHub.git && cd OrionHub

# contracts (needs Foundry)
cd contracts && ./install-deps.sh && forge build && forge test

# website (Node 22)
cd ../portal && cp .env.example .env && npm ci && npm run dev
```

Local demo with the whole stack on anvil (mock USDC and a mock Uniswap position manager):

```bash
anvil &
cd contracts && forge script script/DeployLocal.s.sol:DeployLocal --rpc-url http://127.0.0.1:8545 \
  --broadcast --private-key <anvil account 0 key>      # addresses go to contracts/deployments/local.json
```

## Tests

About 200 contract tests (unit, fuzz, invariant, adversarial, plus fork tests against the real Uniswap v3 and USDC on
Base) and about 300 website tests (library, UI, integration against the real compiled contracts on anvil, and
consistency checks between the whitepaper, the website and the contracts). See [`docs/TESTING.md`](docs/TESTING.md).

## Project structure

```
.
├── contracts/                 Solidity (Foundry): src, test, script
├── portal/                    Website (Vite + React + TypeScript + ethers)
│   ├── src/                   components, hooks, lib, content, tests
│   ├── scripts/               CSP/headers generation, whitepaper PDF build
│   └── public/                favicon and whitepaper.pdf
├── docs/                      Architecture, deployment, testing, Orion Spread
├── ORION_Whitepaper_v0.1.md   Whitepaper (source of the PDF)
├── ORION_Master_Project_Document_v0.1.md
├── ORION_Tokenomics_Presale_Spec_v0.1.md
├── SECURITY.md  CONTRIBUTING.md  CHANGELOG.md  LICENSE
└── .github/                   CI, issue and pull request templates
```

## Documentation

| Document | Contents |
|---|---|
| [Whitepaper](ORION_Whitepaper_v0.1.md) | Vision, ecosystem, token, presale, liquidity, governance, risks, decisions |
| [Master project document](ORION_Master_Project_Document_v0.1.md) | Baseline of decisions, recommendations and open questions |
| [Tokenomics and presale spec](ORION_Tokenomics_Presale_Spec_v0.1.md) | Proposed parameters and design choices |
| [Architecture](docs/ARCHITECTURE.md) | Contracts, lifecycle and finalisation diagrams, website design |
| [Deployment](docs/DEPLOYMENT.md) | Addresses, deploying contracts and the site, pre-launch checklist |
| [Testing](docs/TESTING.md) | Test layers and how to run them |
| [Orion Spread](docs/ORION-SPREAD.md) | Using the tool, contract API, cost, caveats |
| [Presale hardening plan](docs/PRESALE-HARDENING.md) | Properties to prove, test and analysis work items, exit criteria for mainnet |
| [Security policy](SECURITY.md) | Reporting, scope, known limitations |
| [Contributing](CONTRIBUTING.md) | Setup and rules |

## Principles

- **Verifiable rules**: important parameters are public and checkable on-chain.
- **Limited privileges**: no owner, no mint, no blacklist, no hidden admin.
- **Honest claims**: the test suite rejects absolute statements such as "risk-free" or "guaranteed returns", and
  proposals must be labelled as proposals.
- **Locked liquidity is not price stability**, and verified source is not an audit.

## Contributing and security

Contributions are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). Please report vulnerabilities privately, see
[SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). The whitepaper and the other documents are provided for information only.
