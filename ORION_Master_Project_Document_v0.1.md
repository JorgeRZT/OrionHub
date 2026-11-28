# ORION --- Master Project Document

> **Note (branch `aerodrome-launch`).** This baseline predates the decision to launch without a presale. The current plan is in
> `docs/AERODROME-LAUNCH.md` and `ORION_Whitepaper_v0.2.md`; the master document is kept for its record of decisions.

**Version:** 0.1\
**Status:** Initial project baseline --- decisions, recommendations, and
open questions are explicitly distinguished\
**Last updated:** 27 November 2026

------------------------------------------------------------------------

## 1. Executive Summary

ORION is a proposed crypto-enabled ecosystem built around a native token
and a collection of applications. The project's intended identity is
based on **verifiable rules, constrained privileges, transparency, and
progressive community governance**.

The initial strategy is to establish the token, conduct a carefully
structured presale, build a community, and then develop products in
stages. The project should not attempt to launch every application
simultaneously. Each product must provide standalone value, and the
ecosystem should remain viable even if only one product achieves
meaningful adoption.

The initial blockchain is **Base**, with an architecture that does not
unnecessarily prevent future expansion to other networks.

A central design principle is to make specific, testable security
commitments rather than claiming that the project is "100% safe" or that
losses are impossible.

## 2. Vision and Principles

### 2.1 Vision

Build an ecosystem of useful applications connected by ORION, where
users can verify important rules and token-related operations on-chain,
and where governance progressively moves from the founding team towards
the community.

### 2.2 Brand principles

-   **Trust through verifiable rules:** important token and launch
    parameters should be public and independently verifiable.
-   **Limited privileges:** avoid discretionary administrative powers
    wherever practical.
-   **Transparency:** publish allocations, vesting, treasury movements,
    liquidity information, and material protocol changes.
-   **Community participation:** introduce governance progressively,
    with meaningful authority rather than purely symbolic voting.
-   **Practical utility:** applications must solve real problems
    independently of token speculation.
-   **Security over complexity:** use established, well-reviewed
    components and keep contracts as simple as possible.

Potential positioning statements (not approved brand copy): - "Trust is
built into the code." - "Protected by code. Governed by people."

These are working concepts, not guarantees or legal representations.

## 3. Ecosystem Structure

The umbrella application is provisionally named **OrionApp**. The
planned product family is:

### 3.1 Orion Ads

An advertising marketplace connecting advertisers with publishers.

Possible model: - Advertisers fund campaigns. - Publishers provide
placements or traffic. - Campaigns may be priced using CPM (cost per
thousand impressions), CPC (cost per click), or other clearly defined
models. - Publishers receive rewards for validated activity.

Key design challenge: advertising fraud. Raw clicks and impressions are
not sufficient proof of genuine engagement. Orion Ads will need bot
detection, traffic-quality checks, invalid-traffic handling, transparent
campaign accounting, and dispute procedures.

### 3.2 Orion Links

A URL-shortening service that may reward users or publishers in ORION.

Key design requirements: - Abuse, malware, phishing, and spam
controls. - Transparent reward rules. - Anti-bot and invalid-traffic
detection. - Integration with Orion Ads fraud-prevention mechanisms
where appropriate.

Rewards must be economically sustainable and must not incentivise
artificial traffic.

### 3.3 Orion Launch

A token-launch platform inspired by launchpad and bonding-curve products
such as pump.fun, initially targeting Base and potentially Ethereum
later.

The product's differentiator should be stronger, verifiable launch
protections, not an absolute promise that rug pulls are impossible.

Potential protections to evaluate: - Fixed token supply or clearly
constrained supply mechanisms. - No hidden minting privileges. - No
discretionary blacklist or transfer restrictions. - No arbitrary or
mutable transfer taxes. - Transparent team/developer allocations. -
Mandatory vesting for relevant insider allocations. - Clearly disclosed
liquidity creation and locking. - Publicly verifiable contract source
and launch parameters.

Each launch mechanism requires independent security and legal review.

### 3.4 Orion Swap

A possible future decentralised exchange or swap interface.

This is a future option, not an initial build commitment. The preferred
starting approach is to integrate established liquidity infrastructure
rather than build a new AMM from scratch. A proprietary protocol should
only be considered if there is a clear technical or commercial reason.

### 3.5 Orion Spread

A bulk token-distribution tool (multisender / airdrop tool). The user selects a token, an amount and a list of wallets, and the amount is split equally between all of them in a single transaction.

Design intentions: equal split with any remainder returned to the sender; non-custodial, with no owner or administrator; support for ERC-20 tokens and native currency; input validation (zero addresses, explicit duplicate handling, batch-size cap); a preview before signing; any fee payable in ORION at a discount, with the fee model still open.

Key design challenges: abuse for spam and address-poisoning or dusting, tokens that charge transfer fees or run hooks, recipients that cannot receive, and irreversibility of a wrong list.

Status: in development. The contract (OrionSpread, up to 300 recipients per transaction, no owner, no fee) and a first interface on the ORION website are written and tested. Not audited. The contract is deployed on Base at 0x15E838A0916eB948A9Ee3e1Be5a968c395F88174.

## 4. Blockchain and Technical Direction

### 4.1 Initial network

**Decision: Base initially.**

The system should be designed with future multichain expansion in mind,
but should not introduce unnecessary cross-chain complexity at launch.

### 4.2 Token standard

**Preferred direction: standard ERC-20 based on OpenZeppelin
contracts.**

The token should avoid unnecessary custom functionality. The exact
OpenZeppelin release, compiler version, deployment configuration, and
contract implementation must be pinned and documented before deployment.

### 4.3 Contract design principles

The intended baseline is: - Standard ERC-20 behaviour. - No
post-deployment minting if the fixed-supply model is selected. - No
hidden balance manipulation. - No discretionary blacklist. - No
arbitrary transfer taxes. - No upgradeability or proxy administrator
unless a compelling, explicitly disclosed requirement emerges. - No
unnecessary pause or privileged control functions. - Public source
verification on the relevant block explorer. - Reproducible deployment
configuration and recorded addresses.

These are design intentions. They are not yet a final audited
specification.

### 4.4 Security expectations

-   OpenZeppelin is a foundation, not a guarantee that the final
    deployed system is secure.
-   Source-code verification is not equivalent to an independent audit.
-   Security review must cover the exact deployed bytecode,
    configuration, permissions, integrations, and operational
    procedures.
-   Independent audits should be completed before mainnet launch or
    accepting material public funds.
-   The project must communicate residual risks, including bugs,
    compromised infrastructure, third-party protocol failures, market
    risks, and unknown vulnerabilities.

Avoid statements such as "100% secure," "risk-free," or "rug-proof."

## 5. ORION Token

### 5.1 Role in the ecosystem

ORION is intended to be the ecosystem's common token and may be used
for: - Rewards in Orion Ads and Orion Links. - Discounts or benefits
across OrionApp. - Access to selected premium features. - Selected fees
or launch-related functions. - Community governance, subject to a
carefully designed governance model.

### 5.2 Payment model --- decision still open

The initial preference expressed was to require ORION for payments
across all services.

A more adoption-friendly alternative was recommended but has **not yet
been approved**: - Accept ORION and stablecoins such as USDC where
appropriate. - Give ORION holders discounts, benefits, or access to
selected features. - Use ORION for rewards and selected ecosystem
functions. - Avoid forcing users to acquire a volatile token for every
ordinary transaction.

**Open decision:** whether ORION must be the exclusive payment asset, or
whether the ecosystem should use a hybrid payment model.

### 5.3 Supply model --- decision still open

A fixed supply was recommended because it is easier to communicate and
verify, and avoids future discretionary minting.

An illustrative supply of **1,000,000,000 ORION** was discussed, but it
has not been approved.

**Open decisions:** - Final total supply. - Fixed versus variable
supply. - Decimals. - Exact deployment and distribution mechanics.

If fixed supply is selected, the preferred implementation is to mint the
entire supply at deployment and permanently remove the ability to mint
additional tokens.

### 5.4 Illustrative token allocation --- not approved

The following allocation was discussed as an example only:

  Allocation                          Illustrative share
  --------------------------------- --------------------
  Community / public distribution                    40%
  Ecosystem development                              20%
  Presale                                            15%
  Community treasury                                 15%
  Initial liquidity                                  10%
  **Total**                                     **100%**

This is **not an approved tokenomics model**. It must be revised against
a credible budget, vesting schedule, liquidity plan, legal review, and
long-term incentive model.

Before approval, specify for every allocation: - Exact percentage and
token amount. - Beneficiary or controlling contract. - Vesting and
unlock schedule. - Whether tokens are transferable. - Whether the
allocation is governed by a multisig, timelock, or DAO. - Public
wallet/address disclosure.

## 6. Presale

### 6.1 Selected direction

**Decision: a conditional, refundable presale.**

The intended concept is that contributions can be refunded if the
minimum funding target is not reached under the published conditions. If
the target is reached and the applicable conditions are satisfied, the
presale closes and proceeds to finalisation.

This is a high-level product decision, not a complete contract or legal
specification.

### 6.2 Parameters that must be defined

Before implementation and public promotion, define: - Minimum
fundraising target. - Maximum fundraising cap, if any. - Token price and
allocation. - Accepted assets. - Start and end timestamps. - Eligibility
and geographic restrictions. - Refund conditions and claim period. -
Treatment of oversubscription. - Distribution timing. - Fees and
expenses. - Use of proceeds. - What happens if finalisation is not
called. - What happens if a transaction or liquidity deployment fails.

### 6.3 State machine

A possible state model to specify and test:

1.  `PRESALE_ACTIVE` --- contributions accepted under published rules.
2.  `TARGET_REACHED` --- the minimum target has been reached.
3.  `REFUND_OR_SETTLEMENT_WINDOW` --- any applicable refund or
    settlement period is handled according to the published terms.
4.  `FINALIZABLE` --- all contractual conditions for finalisation have
    been met.
5.  `FINALIZED` --- token distribution and liquidity operations have
    completed.
6.  `FAILED` --- the presale expired or failed its conditions; eligible
    participants can claim refunds.

The final state model must be consistent with the legal terms. Reaching
the funding target must not silently cancel a refund right that
participants were promised.

### 6.4 Permissionless finalisation

**Selected design direction: permissionless finalisation.**

Once all published conditions have been met, any address should be able
to call a function such as `finalizePresale()`.

Expected properties: - No privileged operator is required to complete
the launch. - The function is idempotent or safely rejects repeat
execution. - Reentrancy and external-call risks are addressed. - State
transitions are explicit. - Preset parameters cannot be changed by the
caller. - The operation cannot distribute or spend funds outside the
published rules. - Failure handling is specified and tested.

A permissionless caller should be able to trigger the operation, not
choose its parameters.

### 6.5 Regulatory workstream

Because the project is being considered in Spain and the EU, the
presale, token classification, marketing, custody, consumer rights, and
any applicable MiCA requirements require specialist legal advice before
launch.

Do not assume that a refundable presale is automatically compliant.
Legal counsel must review the exact token rights, offering structure,
distribution, jurisdictions, disclosures, and operational model.

## 7. Genesis Liquidity

### 7.1 Chosen direction

**Decision: make the initial ORION Genesis liquidity permanently
immutable, with no administrative migration or withdrawal mechanism.**

The project should retain the ability to create additional liquidity
positions in the future, but those positions must be separately funded.
They must not be able to withdraw or alter the Genesis position.

This separates the permanence of the initial liquidity commitment from
the project's ability to evolve its future liquidity strategy.

### 7.2 Intended launch flow

After presale conditions are satisfied: 1. Permissionless finalisation
is triggered. 2. The predetermined amount of ORION and the agreed paired
asset are used to create the Genesis pool/position. 3. The liquidity
position is placed under an irreversible mechanism that prevents
recovery of the principal. 4. The resulting pool and position details
are published in OrionApp. 5. Future liquidity strategies, if any, use
separately disclosed and funded positions.

### 7.3 Uniswap v3/v4 implementation consideration

In Uniswap v3 and v4, concentrated-liquidity positions are represented
by NFTs. Control of the position NFT is important because it can confer
the ability to manage or withdraw the position.

The exact implementation must be reviewed against the specific position
manager, pool version, approvals, hooks (where applicable), and deployed
contracts. Simply describing an NFT as "burned" is not a sufficient
security specification.

The implementation must prove that: - The Genesis principal cannot be
withdrawn. - No project admin, multisig, deployer, or privileged
contract can recover it. - No approval or alternate route permits
another party to take control. - The chosen irreversible mechanism
behaves as expected on the target network.

A permanent lock may make future migration of that exact position
impossible. That is intentional under this design.

### 7.4 What the lock does not guarantee

Permanent liquidity locking: - Does not guarantee the token price. -
Does not prevent holders from selling. - Does not prevent price
volatility or a price collapse. - Does not guarantee trading volume or
market depth. - Does not eliminate smart-contract or external-protocol
risks.

The public claim should be limited to the exact principal and position
that are irreversibly locked.

### 7.5 Trading fees --- open decision

The treatment of fees generated by the Genesis position has not been
decided.

Recommended direction: - Keep the Genesis principal permanently
inaccessible. - Consider allowing accrued fees to be collected under
transparent, pre-defined rules. - If fees can be collected, specify the
recipient, permissions, reporting, and permitted use (for example,
community treasury). - Do not let fee collection create a path to
withdraw or alter the principal.

**Open decision:** whether Genesis fees are also irrecoverably locked or
can be collected for the community treasury.

## 8. Governance and Treasury

### 8.1 Recommended progressive governance model

A fully decentralised DAO from day one may create operational and
security problems before the project has a functioning community. The
recommended approach is progressive decentralisation.

**Phase 1 --- Founding operation** - Founding team coordinates
development and delivery. - Treasury held through a multisig, for
example 3-of-5 signers, if an appropriate signer set can be
established. - Public reporting of treasury balances, material
movements, and roadmap progress. - Clear separation between operational
funds and user/presale funds.

**Phase 2 --- Community participation** - Token holders can submit
proposals. - Community votes on selected roadmap priorities, grants, and
budgets. - Voting rules, quorum, proposal thresholds, and conflicts of
interest are published. - The team remains responsible for
implementation within the approved framework.

**Phase 3 --- Mature governance** - Selected protocol and treasury
powers move to on-chain governance. - Timelocks provide notice before
consequential execution. - Emergency powers, if any, are narrowly scoped
and publicly disclosed. - Governance contracts and execution permissions
are independently reviewed.

This model is a recommendation, not yet a formally approved governance
constitution.

### 8.2 Governance risks to address

-   Token concentration and whale dominance.
-   Bought voting power and short-term vote manipulation.
-   Low voter participation.
-   Conflicts of interest.
-   Proposal spam.
-   Governance capture.
-   Malicious proposals and compromised signers.

Token ownership should not automatically be treated as proof of broad
community legitimacy.

## 9. Product and Economic Design

### 9.1 Build in stages

The initial priority is: 1. Define and validate the token and legal
structure. 2. Specify tokenomics and presale. 3. Build and independently
review the necessary contracts. 4. Establish transparent community and
treasury operations. 5. Launch the first product only when its scope and
economics are validated. 6. Expand to additional products based on
evidence of demand.

Do not attempt to build Orion Ads, Orion Links, Orion Launch, and Orion
Swap simultaneously.

### 9.2 Standalone product viability

Each product should provide value even to users who do not hold ORION.
Token incentives should reinforce product usage, not be the only reason
users participate.

### 9.3 Rewards and anti-abuse

Rewards must be funded by a sustainable source and tied to validated
activity. Avoid paying for unverified clicks, impressions, referrals, or
other easily automated events.

Orion Ads and Orion Links should share anti-fraud principles and, where
practical, compatible risk signals.

## 10. OrionApp Transparency

A public-facing ORION Genesis / transparency area should expose relevant
information, including: - Token contract address and verified source. -
Network and deployment transaction. - Total supply and distribution
wallets. - Presale target, cap, status, and final outcome. - Presale
terms and refund status. - Liquidity pool and position identifiers. -
Amounts committed to Genesis liquidity. - Evidence of the permanent
lock. - Treasury addresses and material transactions. - Vesting
schedules and unlock information. - Governance proposals and outcomes as
governance develops.

All displayed data should be sourced from verifiable on-chain
information wherever possible. Explanatory text should distinguish
on-chain facts from project statements.

## 11. Development and Assurance Process

Before deployment: 1. Write a formal functional specification. 2. Define
all contract states, roles, permissions, and invariants. 3. Use
established libraries and pin dependency versions. 4. Add unit,
integration, invariant, and adversarial tests. 5. Test presale success,
failure, refunds, oversubscription, and repeated finalisation. 6. Test
liquidity creation and irreversible locking on a test network. 7. Review
access control, approvals, reentrancy, rounding, token decimals, and
external calls. 8. Obtain independent security review/audit. 9. Verify
deployed source and publish deployment records. 10. Publish a clear
incident-response and disclosure policy.

The presale, token, liquidity, vesting, treasury, and governance
components should be modularly separated where practical. Avoid one
oversized contract that combines unrelated responsibilities.

## 12. Decisions Register

The following table distinguishes the decisions currently established
from recommendations and unresolved questions.

  -----------------------------------------------------------------------
  Topic                   Current position        Status
  ----------------------- ----------------------- -----------------------
  Project name            ORION                   Selected

  Umbrella application    OrionApp                Proposed name

  Initial network         Base                    Selected

  Future networks         Architecture should     Direction selected
                          allow later expansion   

  Token standard          OpenZeppelin-based      Preferred direction
                          ERC-20                  

  Token supply            Fixed supply            Open
                          recommended; total not  
                          set                     

  Illustrative total      1 billion ORION         Example only
  supply                                          

  Token allocation        40/20/15/15/10 example  Not approved

  Token payments          ORION-only initially    Open
                          preferred; hybrid model 
                          recommended             

  Presale                 Refundable if minimum   Selected direction
                          target is not met       

  Presale finalisation    Permissionless once all Selected direction
                          conditions are met      

  Liquidity Genesis       Permanently immutable;  Selected direction
                          no migration/withdrawal 

  Future liquidity        Additional separately   Selected direction
                          funded positions        
                          allowed                 

  Genesis fees            Collectable for         Open
                          treasury or permanently 
                          locked                  

  Governance              Progressive             Not formally approved
                          decentralisation        
                          recommended             

  First product           Token, presale, and     Selected sequencing
                          community before        
                          products                

  Orion Ads               Advertising marketplace Product concept

  Orion Links             Reward-oriented URL     Product concept
                          shortener               

  Orion Launch            Protected token-launch  Product concept
                          platform                

  Orion Spread            Bulk token              In development
                          distribution tool       

  Orion Swap              Possible future         Future option
                          DEX/swap product        
  -----------------------------------------------------------------------

## 13. Open Questions Before a Technical Specification

These items must be resolved before contracts and launch materials can
be considered final:

1.  What is the final token supply?
2.  Will supply be fixed at deployment, with no future minting?
3.  What is the final allocation and vesting schedule?
4.  Will users be able to pay in USDC as well as ORION?
5.  What are the presale minimum, maximum, price, dates, and refund
    terms?
6.  What exact event ends the refund window and makes finalisation
    permissible?
7.  Which asset will be paired with ORION in Genesis liquidity?
8.  Which Uniswap version and position-management contracts will be
    used?
9.  What exact irreversible mechanism will lock the Genesis principal?
10. Can Genesis fees be collected, and by whom?
11. What are the legal classification, offering, marketing, and
    jurisdictional requirements?
12. What are the initial treasury signers and multisig threshold?
13. Which governance decisions will be community-controlled at each
    phase?
14. Which product will be developed first after the token and community
    foundations?

## 14. Communication Rules

Public communications should: - Describe exactly what the code does and
does not permit. - Distinguish locked liquidity from price stability. -
Distinguish source verification from independent auditing. - Avoid
guaranteed-return language. - Avoid claims that rug pulls, losses, or
vulnerabilities are impossible. - Disclose allocations, vesting,
treasury control, and material risks. - Clearly label proposals,
examples, and final decisions.

## 15. Project Status

This document is the initial master baseline for ORION. It records the
current direction and preserves unresolved decisions rather than
silently converting recommendations or examples into commitments.

It is not: - A final tokenomics paper. - A legal white paper or offering
document. - A smart-contract specification ready for deployment. - An
audit report. - A guarantee of security, liquidity, adoption, or token
value.

The next appropriate deliverable is a **formal tokenomics and presale
specification**, followed by a technical architecture and contract
specification once the open decisions have been resolved.
