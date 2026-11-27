# ORION Whitepaper

**Verifiable rules. Useful apps. Gradual community governance.**

| | |
|---|---|
| **Version** | 0.1 (initial draft) |
| **Date** | 27 November 2026 |
| **Network** | Base |
| **Website** | https://verifyorion.com |
| **Status** | Draft for discussion. Not final, not audited, not legally reviewed |

> **Important notice.** This document is informational. It is not an offer or solicitation to sell, nor a prospectus, nor financial, legal or tax advice. Several parameters described here are proposals and may change before launch. The smart contracts have not been independently audited, and the legal classification of the token and of the presale in Spain and the European Union has not yet been determined. Crypto-assets are volatile and you may lose everything you put in. Read section 13 (Risk factors) and section 14 (Regulatory considerations) before taking any decision.

## Contents

1. Abstract
2. Vision and principles
3. The ORION ecosystem
4. Technology
5. The ORION token
6. The presale
7. Genesis liquidity
8. Governance and treasury
9. Transparency and communication
10. Security and assurance
11. Roadmap
12. Product and economic design
13. Risk factors
14. Regulatory considerations
15. Decisions register and open questions
16. Glossary

Appendix A. Presale worked examples. Appendix B. Contract overview.

## 1. Abstract

ORION is a proposed ecosystem of useful applications connected by a native token. Its identity rests on four ideas: **verifiable rules**, **limited privileges**, **transparency** and **progressive community governance**.

The plan is deliberately staged. First comes the token and a carefully structured presale, then a community, and only then the products, one at a time. Each product must offer value on its own, so that the ecosystem stays viable even if only one product achieves meaningful adoption.

The project launches on **Base**, an Ethereum layer-2 network, with an architecture that does not prevent expansion to other networks later.

A central design principle is to make **specific, testable commitments** rather than broad claims. We do not claim that the project is completely safe or that losses are impossible. We say, for example, that the token has no owner and no mint function, that the presale has no administrator, and that the initial liquidity is held by a contract that has no function to withdraw it. Each of these statements can be checked in the open-source code.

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

A possible future swap interface. This is an option, not a build commitment. The preferred approach is to integrate established liquidity infrastructure instead of building a new automated market maker, and to build a proprietary protocol only if there is a clear technical or commercial reason.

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

Presale, token, liquidity lock, vesting, treasury and governance are kept as separate contracts with narrow responsibilities. There is no single oversized contract combining unrelated functions. Section 10 and Appendix B list the contracts.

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

At deployment the supply is minted directly into the presale contract and the vesting contracts. No externally owned wallet holds ORION at launch.

### 5.3 Proposed allocation

The allocation below is a **proposal**. It is not an approved tokenomics model and it must be reviewed against a credible budget, the legal review and a long-term incentive plan before it is frozen.

| Bucket | Share | Tokens | Held by | Vesting |
|---|---|---|---|---|
| Community rewards (Ads and Links) | 25% | 250,000,000 | Rewards vesting contract | Linear over 4 years |
| Team and development | 20% | 200,000,000 | Team vesting contract | 12-month cliff, then linear over 3 years |
| Presale | 15% | 150,000,000 | Presale contract | Claimable by buyers after finalisation |
| Community treasury | 15% | 150,000,000 | Treasury vesting contract | 6-month cliff, then linear over 3 years |
| Ecosystem and partners | 15% | 150,000,000 | Ecosystem vesting contract | Linear over 2 years |
| Genesis liquidity (ceiling) | 10% | 100,000,000 | Presale contract, used at finalisation | Locked permanently in the pool position |
| **Total** | **100%** | **1,000,000,000** | | |

Notes:

- **Cliff** means nothing unlocks before the cliff date; after it, tokens unlock linearly over the stated period.
- Vesting starts at the end of the presale.
- The Genesis liquidity figure is a ceiling. The amount actually used depends on the amount raised (Appendix A). Any ORION not needed for buyers or liquidity is sent to the community treasury vesting contract. It is not burned and it is not sent to a personal wallet.
- The team allocation is disclosed on purpose. Founders' tokens and their vesting are among the first things any participant should look at.

### 5.4 Payment model (open decision)

The first idea was to require ORION for every payment across the services. A more adoption-friendly alternative is recommended but **not yet approved**: accept ORION and stablecoins such as USDC, give ORION holders discounts and benefits, use ORION for rewards and selected ecosystem functions, and avoid forcing users to buy a volatile token for every ordinary transaction.

## 6. The presale

### 6.1 Concept

The presale is **conditional and refundable**. Participants contribute USDC. Contributions are held by the presale contract. If the minimum target is not reached, or the sale is not finalised in time, every participant can recover their full contribution. If the sale succeeds, anyone can finalise it, the Genesis liquidity is created and locked, and buyers claim their ORION.

The contract has **no administrator**. Its state is derived from time and totals, so no operator can open, close, pause or redirect it.

### 6.2 Parameters (proposals)

These figures are placeholders for the final specification. The values live in the contract at deployment and will be published before the presale opens.

| Parameter | Proposal |
|---|---|
| Accepted asset | USDC on Base |
| Price | 0.002 USDC per ORION (an implied fully diluted valuation of 2,000,000 USDC) |
| Minimum target (soft cap) | 100,000 USDC |
| Maximum (hard cap) | 300,000 USDC |
| Per-wallet limits | 50 to 5,000 USDC |
| Duration | 90 days, fixed start and end timestamps. Long on purpose, so the community can take its time and nobody joins under pressure |
| Finalisation window | 365 days after the end. An emergency valve set at deployment (allowed range: 7 days to 10 years), not a deadline for buyers |
| Liquidity share of proceeds | 60% |
| Treasury share of proceeds | 40% |

Eligibility, geographic restrictions and any allowlist are being reviewed with legal counsel (section 14). An allowlist is **not implemented** in the current contracts.

### 6.3 Lifecycle

The presale has five states:

| State | Meaning |
|---|---|
| **Pending** | Before the start time. Nothing can be contributed. |
| **Active** | Contributions are open. Full withdrawals are allowed. |
| **Finalizable** | The sale has ended and the minimum was met. Anyone can finalise. |
| **Finalized** | Liquidity is locked. Buyers can claim ORION. |
| **Failed** | The minimum was not met, or finalisation stayed blocked for the whole emergency window. Full refunds. |

Reaching the minimum target alone never ends the sale early. The sale ends at the end time, or as soon as the hard cap is reached.

### 6.4 Refund rules

Stated once and not changed afterwards:

1. **While the presale is live (Active)**, any contributor can withdraw their whole contribution at any moment, with no fee and no penalty.
2. **If the presale fails**, every contributor can refund their whole contribution, with no fee and no deadline.
3. **Once the presale has ended successfully (Finalizable or Finalized)**, withdrawals and refunds are closed. At that point the funds are used to create the locked liquidity and the treasury share, and contributors receive ORION instead. This is the one case in which a participant cannot exit, and it is why the end time is the last moment to withdraw.

### 6.5 Permissionless finalisation

Once all conditions are met, **any address** can call the finalisation function. It takes no parameters, so the caller cannot choose amounts, recipients or prices. All values derive from stored state.

The call either completes entirely or reverts entirely. If something fails (for example, the liquidity pool cannot be created at the expected price), the presale stays finalisable and can be retried. If nobody manages to finalise during the emergency window after the end (365 days in the proposal, fixed at deployment), the presale becomes Failed and refunds open. The window is not a deadline for buyers: buyers can join for as long as the sale itself is open, which is the long sale period above. Funds cannot be stuck.

### 6.6 What finalisation does

1. Creates, if needed, the ORION and USDC pool at the presale price, and refuses to continue if the pool was initialised at any other price.
2. Mints a full-range liquidity position with 60% of the USDC raised and the matching amount of ORION.
3. Hands the position to the locker contract (section 7).
4. Sends the remaining USDC, 40% of the raise plus any amount the pool did not consume, to the treasury multisig.
5. Sends any ORION not needed for buyers or liquidity to the community treasury vesting contract.

### 6.7 Claiming

After finalisation, each contributor claims exactly the ORION they bought: their contribution divided by the price, rounded down. There is no claim deadline. The ORION needed for claims stays in the presale contract and cannot be used for anything else.

### 6.8 Price and listing

The Genesis pool starts at the presale price, so presale buyers do not start at a built-in discount or a built-in loss against the pool. That is a property of the starting price only. After launch the market price can be higher or lower, and may fall to zero.

## 7. Genesis liquidity

### 7.1 Principle

The initial liquidity, called the **Genesis liquidity**, is made permanently immutable. It has no administrative migration or withdrawal mechanism. The project keeps the ability to add further liquidity later, but those positions must be separately funded, and they must not be able to withdraw or alter the Genesis position.

### 7.2 Implementation

Liquidity is provided in a **Uniswap v3** pool on Base (full price range, 0.3% fee tier). In Uniswap v3, a liquidity position is represented by an NFT, and control of that NFT is what allows managing or withdrawing the position.

The position NFT is transferred to the **GenesisLocker** contract. The locker:

- has no owner or administrator,
- has no function to transfer, approve or burn the NFT,
- never calls the position manager's functions that reduce liquidity,
- does not support signature-based authorisation that could let another party move the NFT,
- can only collect trading fees, and always sends them to a recipient fixed at deployment.

The behaviour was tested against the real Uniswap v3 contracts on a fork of Base, including attempts to withdraw the principal from every relevant account and a swap that generated real fees. Simply saying that an NFT is "burned" is not a sufficient specification, which is why the lock is a purpose-built contract that can be inspected.

### 7.3 What a permanent lock does not do

- It does not guarantee the token price.
- It does not prevent holders from selling.
- It does not prevent volatility or a price collapse.
- It does not guarantee trading volume or market depth.
- It does not remove smart-contract or external-protocol risk.

Public claims are limited to the exact principal and position that are locked.

### 7.3.1 Trading fees (open decision)

The current design lets accrued trading fees be collected by anyone and sent to the treasury address fixed at deployment, while the principal remains unreachable. The alternative is to lock the fees as well. This has not been decided.

## 8. Governance and treasury

A fully decentralised organisation from day one can create operational and security problems before the project has a functioning community. The recommended approach is **progressive decentralisation**. It is a recommendation and has not been formally approved.

**Phase 1: founding operation.** The founding team coordinates development and delivery. The treasury is held in a multisig (3-of-5 is proposed, with signers to be announced). Balances, material movements and progress are reported publicly. Operational funds are kept separate from user and presale funds.

**Phase 2: community participation.** Token holders submit proposals and vote on roadmap priorities, grants and budgets. Voting rules, quorum, proposal thresholds and conflict-of-interest rules are published. The team remains responsible for implementation within the approved framework.

**Phase 3: mature governance.** Selected protocol and treasury powers move on-chain. Timelocks give notice before consequential execution. Any emergency powers are narrowly scoped and publicly disclosed. Governance contracts are independently reviewed.

Governance risks to address: token concentration, bought voting power and short-term manipulation, low participation, proposal spam, conflicts of interest, governance capture, malicious proposals and compromised signers. Token ownership is not automatically proof of broad community legitimacy.

## 9. Transparency and communication

### 9.1 What will be published

- Token contract address and verified source
- Network and deployment transaction
- Total supply (read live from the token contract) and distribution wallets
- A statement of the supply guarantees and how to verify them
- Presale target, cap, status and final outcome
- Presale terms and refund status
- Liquidity pool and position identifiers
- Amounts committed to Genesis liquidity and evidence of the lock
- Treasury addresses and material transactions
- Vesting schedules and unlock information
- Governance proposals and outcomes as governance develops

Wherever possible, the project website reads this information directly from the blockchain. Explanatory text is kept separate from verifiable data.

### 9.2 Communication rules

- We describe exactly what the code does and does not permit.
- We separate locked liquidity from price stability.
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
| Presale success, failure, refund and repeated-finalisation tests | Done |
| Liquidity creation and irreversible lock tested against real Uniswap v3 | Done |
| Access control, approvals, reentrancy, rounding and external-call review | In progress |
| Independent security audit | **Pending** |
| Verified source and published deployment records | Pending |
| Incident-response and disclosure policy | Pending |

### 10.3 Known limitations of the current design

We list them because disclosing them is part of the transparency commitment.

- **Pool price griefing.** Anyone can initialise the Genesis pool at a wrong price before it is created, which would block finalisation. The deployment sequence creates the pool at the correct price immediately, and if finalisation were ever blocked, the emergency window opens refunds automatically once it has passed.
- **Single treasury payout.** The treasury share of the proceeds is sent in one transfer at finalisation. Releasing it in tranches is under consideration.
- **No allowlist.** Eligibility controls are not implemented and depend on the legal review.
- **Dependence on external protocols.** The design depends on Uniswap v3 and on USDC, including the issuer's ability to freeze balances.

## 11. Roadmap

The roadmap is ordered, not dated. Dates will be published only when they can be kept.

| Phase | Focus | Contents |
|---|---|---|
| **1. Foundations** (in progress) | Define and validate | Final tokenomics, legal review for Spain and the EU, independent security audit |
| **2. Presale and community** | Launch the token | Refundable presale on Base, Genesis liquidity locked, public treasury reporting |
| **3. First product** | Prove demand | One product shipped with real demand, rewards funded by real activity, anti-fraud controls |
| **4. Community governance** | Hand over the wheel | Proposals and voting, timelocked execution, reviewed governance contracts |

## 12. Product and economic design

### 12.1 Build in stages

The order of work is: define and validate the token and the legal structure; specify tokenomics and the presale; build and independently review the contracts; establish transparent community and treasury operations; launch the first product only when its scope and economics are validated; expand based on evidence of demand. Orion Ads, Orion Links, Orion Launch, Orion Spread and Orion Swap will not be built simultaneously. Orion Spread is ahead of the others because it is small, self-contained and does not need the token to have value.

### 12.2 Standalone viability

Each product must provide value even to users who do not hold ORION. Token incentives should reinforce product usage, not be the only reason to participate.

### 12.3 Rewards and anti-abuse

Rewards must be funded by a sustainable source and tied to validated activity. The project will not pay for unverified clicks, impressions, referrals or other easily automated events. Orion Ads and Orion Links share anti-fraud principles and, where practical, compatible risk signals.

## 13. Risk factors

This list is not exhaustive.

1. **Loss of capital.** The price of ORION may fall significantly or to zero. You may lose your entire contribution.
2. **Smart-contract risk.** Contracts may contain bugs or vulnerabilities, including ones that tests and audits do not find. The contracts are not audited at the date of this draft.
3. **Third-party risk.** The design depends on Uniswap v3, on USDC and on the Base network. Failures, upgrades, freezes or outages in any of them may affect the project.
4. **Liquidity and market risk.** Locked liquidity does not guarantee volume, depth or price. A thin market can mean large price swings and difficulty selling.
5. **Regulatory risk.** Rules for crypto-assets are changing. The offering, the token and the products may become restricted or may need changes, in some jurisdictions or everywhere.
6. **Execution risk.** The products described are concepts. They may be delayed, changed or never built.
7. **Governance risk.** The team controls the project at first. Governance may be captured, manipulated or inactive.
8. **Security and operational risk.** Wallets, keys, websites and infrastructure can be compromised, and phishing is common. Check addresses against the ones published by the project.
9. **Concentration risk.** A small number of holders may control a large share of ORION, including team and treasury allocations, subject to vesting.
10. **Tax risk.** Contributions, claims and trading may have tax consequences that depend on your jurisdiction.

## 14. Regulatory considerations

The project is being considered in **Spain and the European Union**. The presale, the classification of the token, marketing, custody, consumer rights and any requirements under the EU Markets in Crypto-Assets Regulation (MiCA) require specialist legal advice before launch.

A refundable presale is **not automatically compliant**. Counsel must review the exact rights attached to the token, the offering structure, the distribution, the jurisdictions in which it is offered, the disclosures and the operational model, including consumer withdrawal rights and the entity that operates the presale and receives the proceeds.

Nothing in this document is an offer in any jurisdiction where an offer would be unlawful. Do not take part if crypto-asset offerings are restricted where you live.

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
| Presale | Refundable if the minimum target is not met | Direction |
| Presale finalisation | Permissionless once all conditions are met | Direction |
| Genesis liquidity | Permanently immutable, no migration or withdrawal | Direction |
| Future liquidity | Additional, separately funded positions allowed | Direction |
| Genesis trading fees | Collectable to the treasury at a fixed address, or locked | Open |
| Governance | Progressive decentralisation | Proposed |
| Sequencing | Token, presale and community before products | Selected |
| Orion Ads, Links, Launch | Product concepts | Proposed |
| Orion Spread | In development: contract deployed on Base (unaudited), interface written and tested | Proposed |
| Orion Swap | Possible future option | Open |

### 15.2 Open questions

1. What is the final token supply, and is it fixed with no future minting?
2. What are the final allocation and vesting schedule?
3. Will users be able to pay in USDC as well as in ORION?
4. What are the presale minimum, maximum, price, dates and refund terms?
5. What exact event ends the refund window?
6. Which asset is paired with ORION in the Genesis liquidity?
7. Which Uniswap version and position-management contracts are used?
8. What exact irreversible mechanism locks the Genesis principal?
9. Can Genesis fees be collected, and by whom?
10. What are the legal classification, offering, marketing and jurisdictional requirements?
11. Who are the initial treasury signers and what is the threshold?
12. Which governance decisions are community-controlled in each phase?
13. Which product is developed first after the token and community foundations?

## 16. Glossary

| Term | Meaning |
|---|---|
| **Base** | An Ethereum layer-2 network where ORION is deployed. |
| **ERC-20** | The standard interface for fungible tokens on Ethereum-compatible networks. |
| **USDC** | A dollar-pegged stablecoin used to contribute to the presale. |
| **Soft cap** | The minimum amount that must be raised for the presale to succeed. |
| **Hard cap** | The maximum amount the presale accepts. |
| **Cliff** | A period during which no tokens unlock. |
| **Vesting** | Gradual release of tokens over time. |
| **Multisig** | A wallet that requires several signers to approve a transaction. |
| **Timelock** | A delay between a decision and its execution, giving notice to the community. |
| **Liquidity position (NFT)** | In Uniswap v3, the token that represents a deposit in a pool and the right to manage or withdraw it. |
| **Permissionless** | Callable by anyone, without needing approval from the project. |
| **MiCA** | The EU Markets in Crypto-Assets Regulation. |

## Appendix A. Presale worked examples

These examples use the proposed parameters (price 0.002 USDC per ORION, 60% of proceeds to liquidity, 40% to the treasury). Amounts are exact for the contract logic and rounded down in the same way.

| | At the minimum (100,000 USDC) | At the maximum (300,000 USDC) |
|---|---|---|
| ORION sold to buyers | 50,000,000 | 150,000,000 |
| USDC to Genesis liquidity (60%) | 60,000 | 180,000 |
| ORION to Genesis liquidity | 30,000,000 | 90,000,000 |
| USDC to the treasury multisig (40%) | 40,000 | 120,000 |
| ORION returned to the community treasury vesting | 170,000,000 | 10,000,000 |

The ORION held by the presale contract at launch is 250,000,000 (150,000,000 for buyers plus up to 100,000,000 for liquidity). The contract refuses contributions that its ORION balance could not back in full.

**Example for a buyer.** Contributing 1,000 USDC buys 500,000 ORION. If the presale is live, the buyer can withdraw the 1,000 USDC at any moment. If it fails, the buyer can refund the 1,000 USDC. If it succeeds, the buyer claims 500,000 ORION after finalisation.

## Appendix B. Contract overview

| Contract | Purpose |
|---|---|
| **OrionToken** | ERC-20 with permit. Fixed supply minted once in the constructor to the allocation contracts. No owner, mint, burn, pause, blacklist, tax or proxy. |
| **OrionPresale** | Refundable USDC presale with a state derived from time and totals. Permissionless finalisation that creates the Genesis position and hands it to the locker. |
| **GenesisLocker** | Holds the Genesis position NFT permanently. It can only collect trading fees, which always go to the fixed recipient. |
| **OrionSpread** | Equal-split bulk distribution of ERC-20 tokens or native currency to up to 300 wallets per transaction. Non-custodial, no owner, no fee. Deployed on Base at `0x15E838A0916eB948A9Ee3e1Be5a968c395F88174`. In development, not audited. |
| **Vesting contracts** | One per allocation bucket (rewards, treasury, team, ecosystem), based on audited OpenZeppelin components. |

The OrionSpread contract is deployed on Base at `0x15E838A0916eB948A9Ee3e1Be5a968c395F88174`. The other contracts are not deployed yet: their addresses will be published, together with verified source and the deployment transactions, when they are. Until then, no other address in circulation belongs to the project.

---

*ORION Whitepaper, version 0.1, 27 November 2026. This is a living document. Changes will be versioned and announced, and any change to a parameter described as final will be flagged clearly.*
