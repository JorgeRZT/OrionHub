# ORION — Tokenomics Proposal v1.0

**Status:** formal proposal for owner decision. Nothing here is approved or implemented.

> **Superseded on branch `aerodrome-launch`** by [`docs/AERODROME-LAUNCH.md`](docs/AERODROME-LAUNCH.md), which has no presale. This document still describes the presale-based plan on `main`.
**Replaces (if approved):** sections 1–3 of `ORION_Tokenomics_Presale_Spec_v0.1.md` and whitepaper 5.3.
**Date:** 28 November 2026
**Method:** four iterations of a reproducible model (`docs/tokenomics-model/`, plain Python), checked against public data on other projects. Every number below is a proposal and carries no guarantee of price, demand or return.

---

## 1. Summary of the proposal

| Item | v0.1 (today) | **v1.0 (proposed)** |
|---|---|---|
| Supply | 1,000,000,000 fixed | **unchanged** |
| Presale | 15% at 0.002 USDC (FDV 2.0M) | **10% at 0.003 USDC (FDV 3.0M)** at hardcap |
| Buyers' tokens | 100% unlocked at claim | **10% at claim, rest linear over 12 months** |
| Genesis LP | 60% of raise, listing = presale price | **70% of raise**, listing = presale price |
| Rewards | 25%, linear 48 months | **30%, decaying caps over 5 years, paid only for validated activity** |
| Team | 20%, 12m cliff + 36m | **15%**, 12m cliff + 36m |
| Community treasury | 15% | **20%**, 6m cliff + 36m |
| Ecosystem / partners | 15%, 24m | **18%**, 6m cliff + 24m |
| Payments | hybrid, 10–20% ORION discount | **unchanged**, plus: ORION paid as fees returns to the rewards pool |
| Value mechanism | none stated | **Fees recycled, not burned; no buyback promise at launch** |

The single most important finding is in section 3: v0.1 has a structural flaw in how the presale and the pool interact.

---

## 2. What other projects do (and what we take from it)

Sources are secondary (aggregators and blogs, which disagree among themselves on several figures). Use them for the *shape* of each design, not as exact data; verify against each project's own documents before quoting any number publicly.

| Project | Shape | Lesson for ORION |
|---|---|---|
| **Uniswap (UNI)** | ~60% community, ~21% team, ~18% investors, ~1% advisors; team and investors 4-year linear; 15% airdrop unlocked at once ([source](https://tokenomics.com/articles/uniswap-tokenomics), [source](https://tokenomist.ai/uniswap)) | Long linear insider vesting is the norm. ORION has no investor or advisor line at all, which is stronger. |
| **Arbitrum (ARB)** | Insider block (team + investors) about 44%; about 12.75% airdropped ([source](https://tokenomist.ai/learn/glossary-term/token-allocation)) | The share held by insiders is what the market reads first. Keep ORION's visible. |
| **Optimism (OP)** | ~19% core contributors, ~17% investors, ~20% retroactive public goods; investors 1-year cliff + 3 years linear ([source](https://tokenomist.ai/learn/glossary-term/token-vesting)) | 12-month cliff + 36 months for the team is mainstream. |
| **Basic Attention Token (BAT)** | Fixed 1.5B supply; 66.7% sold, 20% user growth pool, 13.3% company; the growth pool shrinks as it pays users ([source](https://www.coingecko.com/en/coins/basic-attention-token/tokenomics), [on-chain analysis](https://insights.glassnode.com/an-on-chain-distribution-analysis-of-basic-attention-token-bat)) | Closest model to Orion Ads: a fixed pool that pays users for attention. It never needed inflation, but it also shows a reward pool alone does not create demand. |
| **Helium / Bitcoin** | Fixed decay: emissions halve on a schedule ([source](https://1kx.capital/writing/evaluating-token-economics-for-web3-infrastructure-networks-part-i-emission-sched)) | A decaying schedule signals that rewards are a bootstrap, not a permanent salary. |
| **Modern sale platforms** (Echo/Sonar, Legion, Balancer LBP, Uniswap CCA) | Gated eligibility is common even in "open" sales; price discovery by auction is spreading ([source](https://blog.sablier.com/the-state-of-token-sale-platforms-in-2025), [source](https://research.castlelabs.io/p/icos-are-officially-back)) | Distribution and post-sale liquidity are one design problem, not two. That is exactly the flaw found below. |

Emission research repeatedly argues that rewards should track real usage and fees rather than time alone, and that paying users in an asset that depreciates gives a net-negative return unless demand grows ([source](https://www.chainscorelabs.com/blog/tokenomics-design-mechanics-and-incentives/token-emission-and-supply/why-token-supply-should-be-a-function-of-network-usage-not-time)). These are opinion pieces; the principle is sound but not proven.

---

## 3. Iterations

### Iteration 1 — stress-test v0.1

Full-range constant-product pool (Uniswap v3 full range behaves like x·y=k). Presale buyers unlocked 100%, listing price = presale price, 60% of the raise to the pool.

- At hardcap: 150M ORION sold to buyers, pool holds 90M ORION + $180,000 USDC.
- If buyers sell everything unlocked, the pool price falls **86%** (the pool pays out only $112,500 for 150M ORION). If only half sell, **-70%**.
- Circulating supply on day one is 24% of the total, almost all of it in two hands: buyers and an LP smaller than the buyers' holdings.

**Finding:** the key quantity is **R = ORION sold ÷ ORION in the pool = (listing price ÷ presale price) ÷ LP share**. It does not depend on how much is raised. In v0.1, R = 1.67: buyers hold 67% more ORION than the pool. Any worst-case sale is then violent, however the raise turns out.

### Iteration 2 — vest the buyers, deepen the pool

LP share 70%, buyers 25% at claim and the rest over 4 months. Day-one float drops to 14%, worst-case day-0 drop falls to -46%, but month 3 returns to -79%: four months is too short.

### Iteration 3 — add a discount for buyers (listing above presale price)

Presale at 0.0024, listing at 0.003 (a 25% paper gain). **This made things worse**: R rises to 1.79 because the pool is thinner in ORION per USDC. Conclusion: a built-in discount is paid for by price risk for everyone. Rejected. Listing price stays equal to the presale price, which also needs no contract change.

### Iteration 4 — sweep the buyer schedule and the LP share (`sweep.py`)

Worst-case cumulative price drop if buyers sell 100% of what is unlocked, LP share 70%:

| Buyer unlock | Day 0 | Month 1 | Month 3 | Month 6 | Month 12 |
|---|---|---|---|---|---|
| 25% at claim + 4 months | -46% | -58% | -72% | -83% | -83% |
| 20% at claim + 6 months | -40% | -54% | -71% | -83% | -83% |
| **10% at claim + 12 months** | **-23%** | **-36%** | **-53%** | **-69%** | **-83%** |
| 0% at claim + 12 months | 0% | -20% | -46% | -66% | -83% |

If only half of the unlocked tokens are sold, the proposed 10% + 12 months gives -13% on day 0, -21% at month 1 and -34% at month 3.

I chose **10% + 12 months**. Zero at claim looks better on paper but gives buyers nothing at launch, and a small unlock lets them move or test their tokens. Raising the LP share from 70% to 80% only improves each figure by 2–4 points while cutting treasury cash by a third, so 70% stays.

**Remaining honest limit:** the -83% at full unlock is the mathematical bound for any presale where buyers' tokens exceed the pool (R above 1). It is a worst case in which everyone sells into the pool with no outside buyer. No vesting design removes it; vesting only spreads it over time so the market, the products and new holders have time to absorb it.

### Iteration 5 — the whole supply (`final.py`)

With the allocation in section 4, circulating supply at 100% reward use: 8% at month 0, 12.5% at month 3, 17% at month 6, 34% at month 12, 62% at month 24, 97% at month 48. If only 25% of the reward caps are actually used (demand-gated), 27% at month 12 and 78% at month 60 (the rest of the rewards bucket is simply not paid out).

The month 6 to month 36 phase is where unlocks stack (treasury, ecosystem, team cliff, rewards). The mitigation is not the schedule but a rule: treasury and ecosystem tokens are spent on programmes, grants and liquidity decided and published, never sold on the open market as a funding method, and the team's tokens are the only ones that can be sold by individuals.

---

## 4. Proposed allocation

| Bucket | % | Tokens | Held by | Schedule |
|---|---|---|---|---|
| Presale | 10% | 100,000,000 | `OrionPresale` | 10% at claim, 90% linear over 12 months from finalisation |
| Genesis liquidity (ceiling) | 7% | 70,000,000 | `OrionPresale`, then `GenesisLocker` | Principal locked permanently |
| Community rewards (Ads, Links) | 30% | 300,000,000 | `RewardsDistributor` | Decaying caps: 30/25/20/15/10% of the bucket in years 1–5 |
| Community treasury | 20% | 200,000,000 | Treasury vesting contract (3-of-5 Safe, then governance) | 6-month cliff, 36 months linear |
| Team and development | 15% | 150,000,000 | Per-beneficiary vesting contracts | 12-month cliff, 36 months linear |
| Ecosystem and partners | 18% | 180,000,000 | Multisig via vesting contract | 6-month cliff, 24 months linear |
| **Total** | **100%** | **1,000,000,000** | | |

At hardcap the presale and LP use exactly their allocation. If the raise is lower, the unused part of those two buckets goes to the treasury vesting contract (existing `recoverUnsoldOrion` behaviour), never burned and never to a personal wallet.

**Why these numbers**
- **Team 15%, no investors, no advisors line.** Comparable projects show insiders at roughly 35–45% (section 2). ORION's share held by the team is about a third of that, and visible.
- **Rewards 30%.** The rewards bucket is larger than v0.1 because it replaces what an investor round would take elsewhere, but it is demand-gated (section 5) so it cannot dump by schedule alone.
- **Treasury + ecosystem 38%** are controlled by a multisig at first. This is the largest trust assumption and the whitepaper must say so. The proposed check: governance takes over spending authority in stages (decision for a later document), and every transfer out is public.
- **10% presale at 0.003.** At a $300,000 hardcap, the price decides how much is sold: 0.002 sells 15%, 0.003 sells 10%, 0.004 sells 7.5%. For a project without a shipped product, selling less per dollar is the more defensible choice. **The price is your commercial decision**; the rest of the model works for any price because R does not depend on it.

---

## 5. Rewards design (the part that must not be a salary)

1. **Decaying caps.** Year 1 may emit at most 30% of the bucket, year 2 25%, and so on to 10% in year 5. Unused cap stays in the distributor; it does not roll into later years' caps, so there is no way to flood a later period.
2. **Paid only for validated activity.** Requires an attester role (fraud filtering is off-chain, per the whitepaper). That role is a privilege. Its blast radius is bounded in the contract: it can only release up to the epoch cap, can never send tokens to arbitrary addresses outside user claims, and cannot change the caps. Worst case of a compromised attester is one epoch's cap, not the bucket.
3. **Recycling.** ORION paid by users as fees or at the ORION discount goes back to the `RewardsDistributor`. This extends the rewards runway without inflation. It replaces a burn, which ORION cannot do by design (no burn function).
4. **Price of the discount.** The ORION payment discount (10–20% proposed) is only sustainable while the recycled fees exceed the discount's cost. The first product's economics must show it before the discount is turned on.

**No buyback promise.** Fixed rule at launch: no promise to buy back ORION with revenue. A future governance vote may decide it. Promising it now would be a financial commitment with legal weight (see section 8).

---

## 6. Presale parameters (consolidated)

| Parameter | Proposal |
|---|---|
| Asset | USDC on Base |
| Price / listing price | 0.003 USDC, listing equal to presale price |
| Softcap / hardcap | 100,000 / 300,000 USDC |
| Wallet min / max | 50 / 5,000 USDC (the maximum is a Sybil-weak limit; say so on the site) |
| Sale window | 90 days; emergency finalisation window 365 days |
| LP share | 70% of the raise to the Genesis pool, 30% to the treasury |
| Treasury cash | $30,000 at softcap, $90,000 at hardcap |
| Buyer unlock | 10% at claim, then linear over 12 months |

**Budget warning.** The treasury cash ($30k–$90k) must also pay for the independent audit, legal review in Spain/EU, the domain and infrastructure. Audit quotes for this scope and the legal quotation are not in the repo. If together they exceed the treasury cash, the project is under-funded at softcap and there are three options: raise the hardcap, fund costs from outside the presale, or reduce the LP share (which worsens R). Get both quotes before freezing parameters.

---

## 7. What would have to change in the code

| Change | Where | Size |
|---|---|---|
| Linear vesting on `claim()` (immutable `claimUnlockBps`, `claimVestingDuration`), accounting per user | `OrionPresale` | Medium. New state per user; every property in `docs/PRESALE-HARDENING.md` must be re-proved. |
| `RewardsDistributor` with decaying caps and an attester role | New contract | Medium, deferred until the first product |
| Allocation constants and constructor recipients | `OrionToken` deployment script | Small |
| Price and LP share | Constructor parameters | None (already parameters) |

**Order matters:** change the presale first (vesting), then run the hardening plan (item 1 pool-price attack, invariants, fuzzing, audit) on the final code. Hardening code that is going to change would waste the work.

---

## 8. Risks and limits of this proposal

- **The model is simple.** It assumes a constant-product pool and treats "unlocked" as "sellable". Real behaviour includes outside buyers, arbitrage, fees earned by the pool, holders who do not sell and bots. It is a stress test, not a forecast.
- **Public data is secondary.** The comparison table comes from aggregators and blogs that disagree; the principles are robust but individual percentages need checking against primary documents before publication.
- **Demand is not designed in.** Tokenomics cannot make a token valuable. ORION's value depends on a product people use; the discount and rewards are incentives, not demand.
- **Legal.** Linear vesting for buyers, a rewards programme paid in the token, and any statement about revenue use can change how regulators classify the token. Needs counsel before freezing (Spain, EU/MiCA).
- **Insider concentration.** 53% (team, treasury, ecosystem) sits behind multisig or vesting contracts at launch. Publish every address and every movement.
- **Everything is a proposal.** Nothing here has been audited and no figure is a promise of price or return.

---

## 9. Decisions needed from you

1. Presale price (0.003 proposed; 0.002–0.004 all work with the model) and therefore the share sold.
2. Buyer unlock: 10% + 12 months (proposed), or something shorter if you prefer more buyer liquidity.
3. LP share 70% (proposed) vs 80%.
4. Allocation: confirm team 15%, treasury 20%, ecosystem 18%, rewards 30%.
5. Rewards: decaying caps with an attester role, accepting that role as a bounded privilege.
6. No buyback promise at launch.
7. Get audit and legal quotes before freezing the numbers (section 6).
8. Approve updating `OrionPresale` with buyer vesting before continuing the hardening plan.
