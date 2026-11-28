# ORION Whitepaper

**Verifiable rules. Useful apps. Gradual community governance.**

| | |
|---|---|
| **Version** | 0.2 (draft, launch without a presale) |
| **Date** | 28 November 2026 |
| **Network** | Base |
| **Website** | https://verifyorion.com |
| **Status** | Draft for discussion. Not final, not audited, not legally reviewed |

> **Important notice.** This document is informational. It is not an offer or solicitation to sell, nor a prospectus, nor financial, legal or tax advice. The project does not run a sale of ORION: the only liquidity at launch is a small amount of USDC put in by the founder, and anyone who wants ORION would buy it on a public exchange. That does not remove the risks or settle the project's legal position: the legal classification of the token in Spain and the European Union has not been determined. Several parameters are proposals and may change before launch. The smart contracts have not been independently audited. Crypto-assets are volatile and you may lose everything you put in. The opening liquidity is very small and is **not locked**. Read section 7 (Initial liquidity), section 13 (Risk factors) and section 14 (Regulatory considerations) before taking any decision.

## Contents

1. Abstract
2. Vision and principles
3. The ORION ecosystem
4. Technology
5. The ORION token
6. The launch
7. Initial liquidity on Aerodrome
8. Governance and treasury
9. Transparency and communication
10. Security and assurance
11. Roadmap
12. Product and economic design
13. Risk factors
14. Regulatory considerations
15. Decisions register and open questions
16. Glossary

Appendix A. What a $50 pool means. Appendix B. Contract overview.

## 1. Abstract

ORION is a proposed ecosystem of useful applications connected by a native token. Its identity rests on four ideas: **verifiable rules**, **limited privileges**, **transparency** and **progressive community governance**.

The plan is deliberately staged. First comes the token with a small, honest initial market, then a community, and only then the products, one at a time. There is **no presale and no fundraising**: the founder opens a pool with their own money (about 50 USD) and the rest of the supply sits in vesting contracts. Each product must offer value on its own, so that the ecosystem stays viable even if only one product achieves meaningful adoption.

The project launches on **Base**, an Ethereum layer-2 network, with an architecture that does not prevent expansion to other networks later.

A central design principle is to make **specific, testable commitments** rather than broad claims. We do not claim that the project is completely safe or that losses are impossible. We say, for example, that the token has no owner and no mint function, that no personal wallet holds ORION at launch, and that almost all of the supply is released by public vesting schedules. We also say plainly what is **not** guaranteed: the opening liquidity is not locked, it is tiny, and the founder controls the contracts that hold nearly all of the supply at the start. Each statement can be checked in the open-source code or on-chain.

## 2. Vision and principles

### 2.1 Vision

To build an ecosystem of useful applications connected by ORION, where users can verify important rules and token-related operations on-chain, and where governance progressively moves from the founding team towards the community.

### 2.2 Why "Orion"

Orion is one of the most recognisable constellations. People have used its three belt stars as a landmark in the night sky for thousands of years. We want ORION to be that kind of fixed reference point: rules you can check for yourself, not promises you have to trust. The three dots of the project's logo are the three belt stars.

### 2.3 Principles

| Principle | What it means in practice |
|---|---|
| **Trust through verifiable rules** | Important token and launch parameters are public and independently verifiable. |
| **Limited privileges** | Discretionary administrative powers are avoided wherever practical. |
| **Transparency** | Allocations, vesting, treasury movements, liquidity information and material changes are published. |
| **Community participation** | Governance is introduced progressively, with meaningful authority rather than symbolic voting. |
| **Practical utility** | Applications solve real problems independently of token speculation. |
| **Security over complexity** | Established, well-reviewed components are preferred, and contracts are kept as simple as possible. |

## 3. The ORION ecosystem

The umbrella application is provisionally named **OrionApp**. The planned product family is described below. Four of the five products are concepts at this stage. Orion Spread is in development. None is a commitment to a delivery date.

### 3.1 Orion Ads

An advertising marketplace connecting advertisers with publishers. Advertisers fund campaigns, publishers provide placements or traffic, and campaigns may be priced by cost per thousand impressions (CPM), cost per click (CPC) or other clearly defined models. Publishers are rewarded for validated activity.

The main design challenge is advertising fraud. Raw clicks and impressions are not proof of real engagement. Orion Ads will need bot detection, traffic-quality checks, invalid-traffic handling, transparent campaign accounting and dispute procedures.

### 3.2 Orion Links

A URL-shortening service that may reward users or publishers in ORION. It requires controls against abuse, malware, phishing and spam, transparent reward rules, and anti-bot detection that is shared with Orion Ads where appropriate. Rewards must be economically sustainable and must not incentivise artificial traffic.

### 3.3 Orion Launch

A token-launch platform inspired by launchpad and bonding-curve products, initially targeting Base and possibly Ethereum later. Its differentiator is intended to be **stronger, verifiable launch protections**, not an absolute promise that bad launches are impossible. Protections to be evaluated include a fixed or clearly constrained supply, no hidden minting, no discretionary blacklist or transfer restrictions, no arbitrary or mutable transfer taxes, transparent team allocations, mandatory vesting for relevant insider allocations, disclosed and locked liquidity, and publicly verifiable contract source and launch parameters. Each launch mechanism requires independent security and legal review.

**Status: in development.** The first piece is a page of the ORION website with two tools, both run entirely from the user's own wallet with no backend and no fee from ORION. The **Token Creator** deploys a plain fixed-supply token (name, symbol, supply and 0 to 18 decimals, with 469,000,000,000 tokens and 12 decimals pre-filled; the whole supply minted once to the creator, no owner, no minting, no burning, no pause, no blacklist, no tax) through a CREATE2 proxy with a random salt, so the address cannot be known in advance. The **Market Maker** opens a new pool for a token the user holds, paired with USDC or WETH, on Aerodrome or on Uniswap v2, v3 or v4, and can send the liquidity position to the dead address in the same transaction that creates it. Creating a token proves nothing about it: anybody can do it, the tools are not audited, and a burned position stays burned. The two tools are separate pages of the website, `/token-creator` and `/market-maker`. See `docs/TOKEN-CREATOR.md`.

### 3.4 Orion Spread

A bulk token-distribution tool, the kind often called a multisender or airdrop tool. The user chooses a token, an amount and a list of recipient wallets, and the amount is split **equally** between all recipients in a single transaction. Typical uses are airdrops, community rewards, contributor payments and giveaways.

Design intentions:

- **Equal split.** Each recipient receives the total divided by the number of recipients, rounded down. Any remainder (less than one base unit per recipient) is returned to the sender and never kept by the contract.
- **Non-custodial.** The contract never holds funds between transactions, and it has no owner or administrator that could redirect a distribution.
- **Assets.** ERC-20 tokens and the native currency of the network.
- **Input checks.** Zero addresses are rejected, the handling of duplicate addresses is stated explicitly, and the batch size is capped to stay within block gas limits. Longer lists are split across several transactions.
- **Preview before signing.** The sender sees the total, the amount per wallet, the remainder, the number of recipients and the estimated gas before approving anything.
- **Role of ORION.** Any fee would be payable in ORION at a discount. Whether there is a fee at all is an open decision.

Key design challenges. A tool like this can be abused to send spam tokens or to run "address poisoning" and dusting campaigns. Tokens that charge a fee on transfer, or that run code on transfer, can break a naive equal split, so the design must measure what was actually received or decline such tokens. Some recipients, such as contracts, may not be able to receive funds. And a wrong list cannot be undone once the transaction is mined, so the interface must make mistakes hard. Mitigations to evaluate include confirmation screens, hard limits, clear warnings and open-source code.

**Status: in development.** The contract (`OrionSpread`) is deployed on Base at `0x15E838A0916eB948A9Ee3e1Be5a968c395F88174` (deployment transaction `0xd62dfc3ea305d4c9a8984f304d33ab962b245daa8132298e97895de5f3f4a8d8`), and a first interface, a page of the ORION website, is written and tested, including against the real USDC on Base. The contract has not been audited, so anyone using it does so at their own risk. Details of the current implementation:

- Up to 300 recipients per transaction. Longer lists are sent as several transactions by the interface, with the same amount for every wallet.
- ERC-20 tokens move straight from the sender to each recipient. Native currency is forwarded and any remainder is refunded in the same call.
- If any single transfer fails, the whole transaction reverts and nothing moves.
- Duplicate addresses are not filtered on-chain: each occurrence receives a share. The interface removes duplicates by default.
- Recipients that are the contract itself or the token contract, and the zero address, are rejected.
- There is no owner, no administrator, no fee and no upgradeability. Plain transfers to the contract are rejected.
- At the time of writing a full batch of 300 recipients costs roughly 8.9 million gas, which on Base at current gas prices is a few cents in total.

### 3.5 Orion Swap

A swap interface. The first version is a page of the website, `/swap?token=<address>&dex=uniswap` or `dex=aerodrome`, that buys or sells one token in its existing pools on that exchange (Aerodrome volatile and stable pools; Uniswap v2, v3 and v4), with a quote, the least amount accepted, a price-impact warning and a slippage limit. It calls the exchanges' own contracts from the user's wallet, adds no fee and holds no funds. It is in development and not audited. A swap interface of our own beyond that is an option, not a build commitment. The preferred approach is to integrate established liquidity infrastructure instead of building a new automated market maker, and to build a proprietary protocol only if there is a clear technical or commercial reason.

## 4. Technology

### 4.1 Network

**Base**, an Ethereum layer-2 network, is the initial network. The system is designed with later multichain expansion in mind, but avoids cross-chain complexity at launch.

### 4.2 Token standard

The token is a standard **ERC-20** built on OpenZeppelin contracts, with the optional EIP-2612 permit extension for gasless approvals. It avoids unnecessary custom functionality. The exact library release, compiler version and deployment configuration are pinned and documented before deployment.

### 4.3 Contract design baseline

- Standard ERC-20 behaviour.
- The whole supply is minted once, at deployment. There is no mint function afterwards.
- No hidden balance manipulation.
- No blacklist, no transfer tax, no pause function.
- No upgradeability and no proxy administrator.
- No owner or privileged role in the token contract.
- Public source verification on the block explorer, and reproducible deployment configuration with recorded addresses.

These are design properties of the current code. They are not yet an audited specification.

### 4.4 Modular contracts

Token, launcher, vesting, treasury and governance are kept as separate contracts with narrow responsibilities. There is no single oversized contract combining unrelated functions. Section 10 and Appendix B list the contracts.

### 4.5 Supply guarantees

**Nobody, including the team, can create more ORION, destroy any, or change the token after it is deployed.** This is how the contract is built, and it can be checked:

| Guarantee | What it means |
|---|---|
| **No owner** | The token contract has no owner or administrator of any kind. Nobody can change it. |
| **No minting** | There is no mint function. The whole supply is created once, inside the constructor, at deployment. |
| **No burning** | There is no burn function either, so the supply cannot shrink. |
| **No upgrades** | It is not a proxy and has no upgrade function: the code at the address is the code for good. |
| **No pause, blacklist or tax** | Nobody can freeze a wallet, block transfers or take a cut of them. |
| **A fixed amount** | 1,000,000,000 ORION, enforced in the constructor: deployment fails unless the minted total is exactly that. |

**How to verify it yourself.**

1. Read `totalSupply()` on the block explorer: it must be 1,000,000,000 and it can never change.
2. Open the verified source: besides the standard ERC-20 and permit functions there is nothing else.
3. Run the tests: the repository checks that the token exposes no mint, burn, owner, upgrade, pause or blacklist function, that its code has no proxy footprint, and that no sequence of transfers, approvals or permits can change the supply.
4. Always confirm that the token address you interact with is the one published on the project website.

The project website also reads `totalSupply()` live from the token contract and flags any difference from the published fixed supply. These guarantees describe the contract in the repository. They are not a substitute for an independent audit, which is still pending.

## 5. The ORION token

### 5.1 Role

ORION is intended to be the common token of the ecosystem. It may be used for:

- rewards in Orion Ads and Orion Links,
- discounts or benefits across OrionApp,
- access to selected premium features,
- selected fees or launch-related functions,
- community governance, subject to a carefully designed governance model.

### 5.2 Token facts

| Parameter | Value | Status |
|---|---|---|
| Name and symbol | ORION | Proposed |
| Network | Base | Selected |
| Standard | ERC-20 with permit | Preferred direction |
| Total supply | 1,000,000,000 ORION | **Proposed, not final** |
| Decimals | 18 | Proposed |
| Supply model | Fixed. Entire supply minted once at deployment | Recommended |
| Owner, mint, burn, pause, blacklist, tax | None | Design baseline |
| Supply changes after deployment | None possible: no mint, no burn, no owner, no upgrade | Design baseline |

At deployment the supply is minted directly into the launcher contract (which seeds the pool) and the vesting contracts. No externally owned wallet holds ORION at launch.

### 5.3 Proposed allocation

The allocation below is a **proposal**. It is not an approved tokenomics model. It was designed for a launch with no sale and about 50 USD of initial liquidity (section 7 and `docs/AERODROME-LAUNCH.md`, which shows the five iterations behind it).

| Bucket | Share | Tokens | Held by | Vesting |
|---|---|---|---|---|
| Community rewards (Ads and Links) | 50% | 500,000,000 | Rewards vesting contract | Slow start over 5 years: 5%, 20%, 25%, 30% and 20% of the bucket in years 1 to 5 |
| Community treasury and ecosystem | 25% | 250,000,000 | Treasury vesting contract | 12-month cliff, then linear over 4 years |
| Team and development | 15% | 150,000,000 | Team vesting contract | 12-month cliff, then linear over 4 years |
| Liquidity reserve | 9% | 90,000,000 | Liquidity reserve vesting contract | Linear over 3 years, meant to deepen the pool |
| Opening pool | 1% | 10,000,000 | Launcher contract, then the pool | Paired with the founder's USDC at launch |
| **Total** | **100%** | **1,000,000,000** | | |

Notes:

- **Cliff** means nothing unlocks before the cliff date; after it, tokens unlock linearly over the stated period. Vesting starts at deployment.
- **There is no sale.** Nobody buys ORION from the project. The only ORION that can be bought at launch is the 1% in the pool, from the pool.
- **Concentration is the starting point and we say so.** At launch about 99% of the supply is held by vesting contracts whose beneficiary is controlled by the founder. Vesting limits how fast it can reach the market, not who controls it. The beneficiaries are public.
- **The rewards bucket is not a salary.** It starts slowly on purpose (5% in the first year): while the pool is tiny, a large early release could only be sold into it. Payments will be tied to validated activity once a product exists.
- **The liquidity reserve is a promise of use, not a mechanism.** Those tokens may only be useful when paired with USDC, which will come from the founder, fees or product revenue. The contract releases them linearly; it does not force them into the pool. We state this as intent, not as code.
- The team allocation is disclosed on purpose. Founders' tokens and their vesting are among the first things any participant should look at.

### 5.4 Payment model (open decision)

The first idea was to require ORION for every payment across the services. A more adoption-friendly alternative is recommended but **not yet approved**: accept ORION and stablecoins such as USDC, give ORION holders discounts and benefits, use ORION for rewards and selected ecosystem functions, and avoid forcing users to buy a volatile token for every ordinary transaction.

## 6. The launch

### 6.1 Concept

ORION launches **without a sale**. The founder puts a small amount of USDC (about 50 USD) and 1% of the supply (10,000,000 ORION) into a new ORION/USDC pool on **Aerodrome**, the main decentralised exchange on Base. From that moment anyone can buy or sell ORION in the pool. Nothing is raised, nothing is promised in exchange for money, and there are no contributions to refund.

The rest of the supply (99%) is minted into vesting contracts at the same moment (section 5.3).

### 6.2 Parameters (proposals)

| Parameter | Proposal |
|---|---|
| Exchange | Aerodrome on Base, volatile (constant-product) pool |
| Pair | ORION / USDC (native USDC on Base) |
| Initial USDC | About 50 USD (the exact figure is whatever the founder sends; the contract uses the amount it is given) |
| Initial ORION | 10,000,000 (1% of the supply) |
| Opening price | About 0.000005 USDC per ORION, which implies a fully diluted value of about 5,000 USDC |
| Trading fee | 0.3%, Aerodrome's default for volatile pools |
| Sale to the public | None |

The implied value is arithmetic, not a valuation: it is the founder's 50 USD divided by the share of the supply put in the pool. Nobody should read it as a statement of what ORION is worth.

### 6.3 How the launch happens

1. **Deployment.** One transaction sequence deploys the vesting contracts, a one-shot `OrionLauncher`, and the token. The token's constructor mints the whole supply to the launcher and the vesting contracts, so no personal wallet ever holds ORION.
2. **Seeding.** The founder approves the USDC and calls `launch` on the launcher once. The launcher creates the pool (or reuses an empty one), sends it all the ORION it holds and the founder's USDC, and mints the liquidity tokens (LP tokens) to the founder.
3. **Done.** The launcher is empty and cannot be used again. The pool, the launcher and every vesting contract are public and verifiable.

### 6.4 What stops someone from spoiling the opening

Anyone can create the pool before the founder does, or send USDC to it. This does not break the launch: nobody can hold ORION before the launch, so a pre-created pool is empty on the ORION side. The launcher reuses an empty pool and counts any USDC already sent to it as part of the liquidity, which can only raise the opening price and benefits the founder's LP tokens. The launcher refuses to continue if the pool already has liquidity. All of this is tested against the real Aerodrome contracts on a fork of Base.

### 6.5 Why not a presale

A presale needs money from people before the project has a product, and brings a legal and operational burden (offering rules, refunds, finalisation). It also created a structural problem: buyers would hold more ORION than the pool, so a coordinated sale could collapse the price (see `docs/AERODROME-LAUNCH.md`). Without a sale, there is nobody to refund and no pool-versus-buyers imbalance, at the cost of having almost no capital.

## 7. Initial liquidity on Aerodrome

### 7.1 What it is

The initial liquidity is one Aerodrome **volatile pool** holding about 50 USD of USDC and 10,000,000 ORION. A volatile pool uses the constant-product rule (reserves multiply to a constant), the same rule as the original Uniswap. The founder receives the pool's LP tokens.

### 7.2 It is not locked

In this first stage **the LP tokens are held by the founder, not locked and not burned**. That means the founder could remove the liquidity at any time and take the USDC back, leaving the ORION with no market. We say it here and on the website because it is the most important thing to know about this launch.

Why it is left open: the amount is small, the founder may need to add and remove liquidity while learning how the market behaves, and a lock is worth more once there is meaningful liquidity to protect. A time lock, or a permanent lock like the one used in earlier versions of this plan, is an option for a later stage, with a date announced in advance. Until then, treat the liquidity as revocable.

### 7.3 What a tiny pool means

With about 50 USD on each side, small trades move the price a lot (Appendix A). A 5 USD purchase raises the price by about 21%; a 50 USD purchase multiplies it by about 4. Selling a few percent of the pool's ORION cuts the price by double digits. The price is therefore easy to move and easy to manipulate, and any quoted price or fully diluted value says little. This is a risk to anyone who trades, and the project does not hide it.

### 7.4 Growing the liquidity

The plan is to deepen the pool over time with USDC from the founder, trading fees and, later, product revenue, paired with ORION from the liquidity reserve (section 5.3). Because the pool price moves as people trade, the amount of ORION needed to add a given amount of USDC changes too. Whether Aerodrome emissions or voting incentives are sought is open: they require a vote by veAERO holders and a whitelisting step, which a project of this size cannot assume.

### 7.5 What an open pool does not do

- It does not guarantee the token price.
- It does not prevent holders from selling, including the founder.
- It does not prevent volatility or a price collapse.
- It does not guarantee trading volume or market depth.
- It does not remove smart-contract or external-protocol risk (Aerodrome, USDC, Base).

## 8. Governance and treasury

A fully decentralised organisation from day one can create operational and security problems before the project has a functioning community. The recommended approach is **progressive decentralisation**. It is a recommendation and has not been formally approved.

**Phase 1: founding operation.** The founding team coordinates development and delivery. The treasury is held in a multisig (3-of-5 is proposed, with signers to be announced). Balances, material movements and progress are reported publicly. Operational funds are kept separate from user funds. The project holds no funds raised from the public, because it raises none.

**Phase 2: community participation.** Token holders submit proposals and vote on roadmap priorities, grants and budgets. Voting rules, quorum, proposal thresholds and conflict-of-interest rules are published. The team remains responsible for implementation within the approved framework.

**Phase 3: mature governance.** Selected protocol and treasury powers move on-chain. Timelocks give notice before consequential execution. Any emergency powers are narrowly scoped and publicly disclosed. Governance contracts are independently reviewed.

Governance risks to address: token concentration, bought voting power and short-term manipulation, low participation, proposal spam, conflicts of interest, governance capture, malicious proposals and compromised signers. Token ownership is not automatically proof of broad community legitimacy.

## 9. Transparency and communication

### 9.1 What will be published

- Token contract address and verified source
- Network and deployment transaction
- Total supply (read live from the token contract) and distribution wallets
- A statement of the supply guarantees and how to verify them
- The pool address, the launcher address and the opening transaction
- Pool reserves and price, read live from the pool
- Whether the liquidity is locked, and who holds the LP tokens
- Treasury addresses and material transactions
- Every vesting contract, its beneficiary and its schedule
- Governance proposals and outcomes as governance develops

Wherever possible, the project website reads this information directly from the blockchain. Explanatory text is kept separate from verifiable data.

### 9.2 Communication rules

- We describe exactly what the code does and does not permit.
- We separate liquidity from price stability, and we say whether liquidity is locked.
- We separate source verification from independent auditing.
- We do not use language that promises returns.
- We will not claim that the project is completely safe, free of risk or immune to bad launches.
- We disclose allocations, vesting, treasury control and material risks.
- We clearly label proposals, examples and final decisions.

## 10. Security and assurance

### 10.1 Expectations

- OpenZeppelin is a foundation, not a guarantee that the deployed system is secure.
- Source-code verification is not an independent audit.
- Security review must cover the exact deployed bytecode, configuration, permissions, integrations and operational procedures.
- An independent audit is a precondition for mainnet launch and for accepting material public funds.
- The project communicates residual risks: bugs, compromised infrastructure, third-party protocol failures, market risks and unknown vulnerabilities.

### 10.2 Assurance checklist

| Step | Status |
|---|---|
| Formal functional specification | In progress |
| Contract states, roles, permissions and invariants defined | Done |
| Established libraries with pinned versions | Done |
| Unit, integration, invariant and adversarial tests | Done |
| Launch, vesting and rewards-schedule tests | Done |
| Pool opening tested against the real Aerodrome contracts on a Base fork | Done |
| Access control, approvals, reentrancy, rounding and external-call review | In progress |
| Independent security audit | **Pending** |
| Verified source and published deployment records | Pending |
| Incident-response and disclosure policy | Pending |

### 10.3 Known limitations of the current design

We list them because disclosing them is part of the transparency commitment.

- **The opening liquidity is not locked.** The founder holds the LP tokens and could withdraw the liquidity. A lock is planned as a later, announced step.
- **Founder control at launch.** The beneficiaries of every vesting contract are controlled by the founder. Vesting limits the speed of release, not who decides what to do with the tokens.
- **A tiny pool.** With about 50 USD of liquidity the price is easy to move and any price shown says little.
- **Launcher inputs are trusted once.** The launcher takes the USDC amount from the founder and uses all the ORION it holds. A wrong amount cannot be corrected after the single launch.
- **The rewards attester is not built yet.** Paying rewards for validated activity will need a role that confirms activity. That role is a privilege and will be bounded in code when it exists.
- **Dependence on external protocols.** The design depends on Aerodrome, on USDC (including the issuer's ability to freeze balances) and on Base.

## 11. Roadmap

The roadmap is ordered, not dated. Dates will be published only when they can be kept.

| Phase | Focus | Contents |
|---|---|---|
| **1. Foundations** (in progress) | Define and validate | Final tokenomics, legal review for Spain and the EU, independent security audit |
| **2. Launch and community** | Open the market | Token and vesting deployed on Base, ORION/USDC pool opened on Aerodrome, public reporting of liquidity and vesting |
| **3. First product** | Prove demand | One product shipped with real demand, rewards funded by real activity, anti-fraud controls |
| **4. Community governance** | Hand over the wheel | Proposals and voting, timelocked execution, reviewed governance contracts |

## 12. Product and economic design

### 12.1 Build in stages

The order of work is: define and validate the token and the legal structure; specify tokenomics and the launch; build and independently review the contracts; establish transparent community and treasury operations; launch the first product only when its scope and economics are validated; expand based on evidence of demand. Orion Ads, Orion Links, Orion Launch, Orion Spread and Orion Swap will not be built simultaneously. Orion Spread is ahead of the others because it is small, self-contained and does not need the token to have value.

### 12.2 Standalone viability

Each product must provide value even to users who do not hold ORION. Token incentives should reinforce product usage, not be the only reason to participate.

### 12.3 Rewards and anti-abuse

Rewards must be funded by a sustainable source and tied to validated activity. The project will not pay for unverified clicks, impressions, referrals or other easily automated events. Orion Ads and Orion Links share anti-fraud principles and, where practical, compatible risk signals.

## 13. Risk factors

This list is not exhaustive.

1. **Loss of capital.** The price of ORION may fall significantly or to zero. You may lose everything you spend on ORION.
2. **Smart-contract risk.** Contracts may contain bugs or vulnerabilities, including ones that tests and audits do not find. The contracts are not audited at the date of this draft.
3. **Third-party risk.** The design depends on Aerodrome, on USDC and on the Base network. Failures, upgrades, freezes or outages in any of them may affect the project.
4. **Liquidity and market risk.** The opening liquidity is about 50 USD and is not locked: the founder could remove it. A thin market means large price swings, easy manipulation and difficulty selling. Even locked liquidity would not guarantee volume, depth or price.
5. **Regulatory risk.** Rules for crypto-assets are changing. The offering, the token and the products may become restricted or may need changes, in some jurisdictions or everywhere.
6. **Execution risk.** The products described are concepts. They may be delayed, changed or never built.
7. **Governance risk.** The team controls the project at first. Governance may be captured, manipulated or inactive.
8. **Security and operational risk.** Wallets, keys, websites and infrastructure can be compromised, and phishing is common. Check addresses against the ones published by the project.
9. **Concentration risk.** At launch about 99% of ORION sits in vesting contracts controlled by the founder, and the rest is in a tiny pool. Vesting slows the release; it does not change who decides.
10. **Tax risk.** Buying, selling and receiving ORION may have tax consequences that depend on your jurisdiction.

## 14. Regulatory considerations

The project is being considered in **Spain and the European Union**. The project does not sell ORION and raises no funds. That removes the most obvious offering structure, but it does **not** settle the legal position: the classification of the token, the founder's role in providing liquidity, marketing, any rewards programme paid in the token and any requirements under the EU Markets in Crypto-Assets Regulation (MiCA) still need specialist legal advice. The legal review has **not** been done.

Nothing in this document is an offer in any jurisdiction where an offer would be unlawful. Do not trade ORION if crypto-asset trading is restricted where you live.

## 15. Decisions register and open questions

### 15.1 Register

| Topic | Current position | Status |
|---|---|---|
| Project name | ORION | Selected |
| Umbrella application | OrionApp | Proposed |
| Initial network | Base | Selected |
| Future networks | Architecture should allow later expansion | Direction |
| Token standard | OpenZeppelin-based ERC-20 | Direction |
| Token supply | Fixed supply recommended; 1,000,000,000 as the working figure | Open |
| Token allocation | Allocation in section 5.3 | Proposed |
| Token payments | Hybrid ORION and USDC recommended; ORION-only was the first preference | Open |
| Funding model | No presale and no fundraising; the founder seeds the pool | Selected |
| Launch venue | Aerodrome volatile pool on Base, ORION/USDC | Direction |
| Initial liquidity | About 50 USD of USDC and 1% of the supply, not locked at first | Direction |
| Liquidity lock | Optional later stage, announced in advance | Open |
| Governance | Progressive decentralisation | Proposed |
| Sequencing | Token, a small market and community before products | Selected |
| Orion Ads, Links, Launch | Product concepts | Proposed |
| Orion Spread | In development: contract deployed on Base (unaudited), interface written and tested | Proposed |
| Orion Swap | Possible future option | Open |

### 15.2 Open questions

1. What is the final token supply, and is it fixed with no future minting?
2. What are the final allocation and vesting schedule?
3. Will users be able to pay in USDC as well as in ORION?
4. How much USDC does the founder put in the pool, and when?
5. Is the liquidity locked, when, and by what mechanism?
6. How is the liquidity reserve paired with USDC over time?
7. Are Aerodrome incentives sought?
8. Which addresses hold each vesting beneficiary role at launch?
9. What are the legal classification, marketing and jurisdictional requirements?
10. Who are the initial treasury signers and what is the threshold?
11. Which governance decisions are community-controlled in each phase?
12. Which product is developed first after the token and community foundations?
13. How is rewarded activity validated, and by whom?

## 16. Glossary

| Term | Meaning |
|---|---|
| **Base** | An Ethereum layer-2 network where ORION is deployed. |
| **ERC-20** | The standard interface for fungible tokens on Ethereum-compatible networks. |
| **USDC** | A dollar-pegged stablecoin that is paired with ORION in the pool. |
| **Aerodrome** | The main decentralised exchange on Base, where the ORION/USDC pool is opened. |
| **Volatile pool** | A pool where the price follows the constant-product rule: the reserves of the two tokens multiply to a constant. |
| **LP token** | The receipt given to whoever provides liquidity to a pool. Holding it allows removing that liquidity. |
| **Cliff** | A period during which no tokens unlock. |
| **Vesting** | Gradual release of tokens over time. |
| **Multisig** | A wallet that requires several signers to approve a transaction. |
| **Timelock** | A delay between a decision and its execution, giving notice to the community. |
| **Permissionless** | Callable by anyone, without needing approval from the project. |
| **MiCA** | The EU Markets in Crypto-Assets Regulation. |

## Appendix A. What a $50 pool means

The numbers below are exact for a constant-product pool holding 50 USDC and 10,000,000 ORION, ignoring the 0.3% trading fee. They are arithmetic, not predictions.

| Event | Effect on the price | ORION received |
|---|---|---|
| Someone buys with 1 USDC | x1.04 | 0.0196% of the supply |
| Someone buys with 5 USDC | x1.21 | 0.0909% of the supply |
| Someone buys with 20 USDC | x1.96 | 0.2857% of the supply |
| Someone buys with 50 USDC | x4.00 | 0.5000% of the supply |
| Someone sells 1,000,000 ORION (10% of the pool's ORION) | -17% | |

The opening price is 50 USDC divided by 10,000,000 ORION, which is 0.000005 USDC per ORION. To bring one side of the pool to 500 USDC at that price, 10% of the supply would have to be paired with 500 USDC; at ten times the price, 1%. This is why the pool only holds 1% of the supply at the start: a larger share would make the opening price lower and every later top-up more expensive in tokens.

**Example for a trader.** Buying ORION with 5 USDC returns about 909,000 ORION less the fee and leaves the price about 21% higher. Selling those ORION straight back returns slightly less than 5 USDC, because of the fee and the price impact.

## Appendix B. Contract overview

| Contract | Purpose |
|---|---|
| **OrionToken** | ERC-20 with permit. Fixed supply minted once in the constructor to the allocation contracts. No owner, mint, burn, pause, blacklist, tax or proxy. |
| **OrionLauncher** | One-shot contract that holds the pool's ORION, opens the Aerodrome pool with the founder's USDC and mints the LP tokens to the founder. Not reusable. It does not lock the LP tokens. |
| **OrionRewardsVesting** | Holds the rewards bucket and releases it on the slow-start schedule (5%, 20%, 25%, 30% and 20% by year). |
| **OrionSpread** | Equal-split bulk distribution of ERC-20 tokens or native currency to up to 300 wallets per transaction. Non-custodial, no owner, no fee. Deployed on Base at `0x15E838A0916eB948A9Ee3e1Be5a968c395F88174`. In development, not audited. |
| **Vesting contracts** | One per other bucket (treasury, team, liquidity reserve), based on audited OpenZeppelin components. |

The OrionSpread contract is deployed on Base at `0x15E838A0916eB948A9Ee3e1Be5a968c395F88174`. The other contracts are not deployed yet: their addresses will be published, together with verified source and the deployment transactions, when they are. Until then, no other address in circulation belongs to the project.

---

*ORION Whitepaper, version 0.2, 28 November 2026. This is a living document. Changes will be versioned and announced, and any change to a parameter described as final will be flagged clearly.*
