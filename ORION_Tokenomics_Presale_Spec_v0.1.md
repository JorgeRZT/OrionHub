# ORION — Tokenomics & Presale Specification

> **Superseded on branch `aerodrome-launch`** (no presale): see `docs/AERODROME-LAUNCH.md`. This document still describes the plan on `main`.

**Version:** 0.1 (draft proposal)
**Status:** Every value below is a **proposal or placeholder** unless marked "Decided in Master Doc". Nothing here is approved.
**Depends on:** ORION_Master_Project_Document_v0.1.md
**Last updated:** 27 November 2026

Legend: **[D]** decided in Master Doc · **[P]** proposal, needs approval · **[PH]** placeholder number, needs real input · **[L]** needs legal input

---

## 1. Token

| Parameter | Value | Status |
|---|---|---|
| Name / symbol | ORION / ORION | [P] check symbol clashes |
| Standard | ERC-20 (OpenZeppelin, pinned version) | [D] |
| Network | Base | [D] |
| Total supply | 1,000,000,000 | [P] |
| Decimals | 18 | [P] standard; avoids rounding surprises |
| Supply model | Fixed. Entire supply minted once in the constructor; no `mint`, no `burn` privilege, no owner | [P] |
| Extras | None: no tax, blacklist, pause, proxy, or transfer hooks. Optional: `ERC20Votes`/`ERC20Permit` only if governance needs it, decided before deploy | [P] |

Constructor mints directly to the allocation contracts in section 2, not to a deployer wallet, so no EOA ever holds the supply.

## 2. Allocation

The Master Doc example (40/20/15/15/10) has no explicit team line and a vague "community/public" bucket. Proposed replacement:

| Bucket | % | Tokens | Holder | Vesting | Status |
|---|---|---|---|---|---|
| Presale | 15% | 150,000,000 | Presale contract | Claim at finalisation, see 3.7 | [P] |
| Genesis liquidity (ceiling) | 10% | 100,000,000 | Presale contract, used at finalisation | Locked permanently in LP | [P] |
| Community rewards (Ads/Links) | 25% | 250,000,000 | Rewards vesting contract | Linear emission over 48 months | [P] |
| Community treasury | 15% | 150,000,000 | Treasury vesting contract, multisig then governance | 6-month cliff, 36-month linear | [P] |
| Team & development | 20% | 200,000,000 | Per-beneficiary vesting contracts | 12-month cliff, 36-month linear | [P] |
| Ecosystem / future liquidity / partners | 15% | 150,000,000 | Multisig via vesting contract | 24-month linear | [P] |
| **Total** | **100%** | **1,000,000,000** | | | |

Rules:
- All non-presale, non-liquidity buckets sit in on-chain vesting contracts from block one. No bucket is held by a plain wallet.
- If the actual raise is below the hardcap, the Genesis liquidity needs fewer ORION than the ceiling (see 3.5). Unused tokens go to the community treasury vesting contract. They are not burned and not sent to any EOA. [P]
- Every address is published in OrionApp before the presale opens.

## 3. Presale

### 3.1 Parameters

| Parameter | Proposal | Status |
|---|---|---|
| Accepted asset | USDC on Base only. No ETH, so no price risk between raise and liquidity | [P] |
| Presale price | 0.002 USDC per ORION (implied FDV 2,000,000 USDC) | [PH] |
| Softcap (minimum) | 100,000 USDC | [PH] |
| Hardcap (maximum) | 300,000 USDC (= 150M ORION at the price above) | [PH] |
| Per-wallet min / max | 50 / 5,000 USDC | [PH] |
| Duration | 90 days, fixed `startTime` and `endTime` set at deploy | [PH] |
| Whitelist / KYC | Decide with counsel. **Not implemented in the v0.1 contracts**; it would be added once the legal decision is made | [L] |
| Oversubscription | Hardcap is first-come: contributions beyond remaining capacity are rejected (or partially accepted up to the cap). No pro-rata | [P] |

### 3.2 Use of proceeds (applied at finalisation)

| Share | Destination | Status |
|---|---|---|
| 60% | Genesis liquidity (paired with ORION) | [PH] |
| 40% | Treasury multisig, to fund development and legal/audit costs | [PH] |

Open point: release the 40% in one transfer or in tranches. Tranches (e.g. 50% at finalisation, 50% after 6 months) are a stronger trust signal. Recommended, but your call.

### 3.3 State machine

Simplified from Master Doc 6.3. `TARGET_REACHED` and `REFUND_OR_SETTLEMENT_WINDOW` are removed as states because they create ambiguity about refund rights.

```
PENDING --(startTime)--> ACTIVE
ACTIVE --(hardcap hit OR endTime passed)--> ENDED
ENDED --(raised >= softcap)--> FINALIZABLE --finalizePresale()--> FINALIZED
ENDED --(raised <  softcap)--> FAILED
```

Refund rules, stated once and not changed afterwards:
1. **FAILED:** every contributor can `refund()` their full USDC, no fee, no deadline.
2. **ACTIVE:** contributors may `withdrawContribution()` in full before `endTime`. [P]
3. **FINALIZABLE / FINALIZED:** no refunds. The user was told this before contributing, and `endTime` is the last moment to withdraw.
4. Reaching the softcap does nothing by itself. Finalisation only becomes possible after `endTime` (or hardcap). This stops early closing.

Terms shown at contribution time must state rule 3 explicitly. [L]

### 3.4 Permissionless finalisation

`finalizePresale()`:
- Callable by anyone, only in `FINALIZABLE`. Takes no parameters.
- Sets state to `FINALIZED` before external calls (checks-effects-interactions) plus a reentrancy guard.
- Computes amounts from stored state only: `lpUSDC = raised * 60%`, `treasuryUSDC = raised - lpUSDC`, `lpORION = lpUSDC / listingPrice`.
- Creates the Genesis position and hands it to the locker (section 4) in the same transaction. If any step reverts, the whole transaction reverts and state stays `FINALIZABLE`, so it can be retried. No partial states.
- Slippage and pool-price manipulation: if the pool already exists with a manipulated price, creation must either revert or initialise at the intended price. Handle explicitly: create and initialise the pool inside the same transaction, and revert if `sqrtPriceX96` differs from the expected value. [P]
- Safety valve: if finalisation is not executed within the emergency window after `endTime` (365 days proposed, an immutable deployment parameter between 7 days and 10 years), the state moves to `FAILED` and refunds open. It is not a deadline for buyers (they can join until `endTime`, proposed at 90 days). This prevents funds being stuck if the launch path breaks. [P]

### 3.5 Genesis listing price

Listing price = presale price (0.002 USDC), so presale buyers are not instantly at a loss against the pool. Consequence: `lpORION = lpUSDC / 0.002`. At the hardcap: 180,000 USDC and 90,000,000 ORION (9%). This is below the 100M ceiling, and the difference goes to treasury vesting. [PH]

Team note: a listing price equal to the presale price means no built-in presale discount. Whether to offer a discount (listing above presale price) is a commercial decision for you.

### 3.6 Token claim

At `FINALIZED`, contributors call `claim()` to receive `contribution / presalePrice` ORION. Claim has no deadline. Unclaimed tokens stay in the contract. The Presale bucket is sized for the hardcap; if the raise is lower, the unsold remainder goes to treasury vesting. [P]

Should buyers have vesting? None is proposed, to keep it simple, but the presale is small relative to supply (15%) and immediate unlock invites dumping. A short linear unlock (e.g. 25% at claim, rest over 3 months) is an alternative. [P, open]

## 4. Genesis Liquidity Lock

**Proposal: Uniswap v3 on Base, full-range position, USDC/ORION pair, 0.3% fee tier.** [P]

- v3 over v4: more mature and widely audited, and v4 hooks add attack surface this project does not need.
- Full range: no active management, so no need for anyone to adjust the position.

**Locker contract** (custom, minimal, audited):
- Receives the position NFT from `finalizePresale()` via `onERC721Received`.
- Has **no** function that calls `decreaseLiquidity`, `burn`, or `safeTransferFrom` on the NFT, and no owner or admin.
- Only function with effect: `collectFees()`, callable by anyone, always sending fees to the treasury address fixed in the constructor (or the treasury vesting contract). [P]
- Verify on a Base fork that the principal is unrecoverable: attempt withdrawal as deployer, multisig, locker, and any approved address.
- Why not just burn the NFT: `collect()` fees would be lost forever, and a burn to `0x…dEaD` still depends on the exact position manager behaviour. The locker is more transparent and testable.

This resolves Master Doc open decision 7.5 in favour of **fees collectable to treasury, principal permanently locked**. [P]

## 5. Payment model

Proposal: **hybrid.** [P]
- Products accept ORION and USDC.
- Paying in ORION gives a discount (suggest 10–20%, [PH]).
- Rewards for publishers/users are paid in ORION from the rewards bucket.

Reason: forcing ORION for every payment makes advertisers buy a volatile token before using a product, which cuts adoption, and the token has no liquidity at launch. This does not stop ORION demand, because the discount and rewards still create it.

## 6. Contract set

| Contract | Responsibility |
|---|---|
| `OrionToken` | ERC-20, fixed supply, mints to allocation contracts |
| `OrionPresale` | Contributions, state machine, refunds, claims, finalisation |
| `GenesisLocker` | Holds LP NFT, fee collection only |
| `VestingWallet` instances | One per bucket/beneficiary (OpenZeppelin `VestingWallet` or equivalent) |
| `RewardsDistributor` | Later phase, tied to the first product |
| Treasury | Safe multisig, 3-of-5 [D direction, signers open] |

## 7. Test plan (minimum)

- Presale: success, failure at exactly softcap-1 and softcap, hardcap hit, over-cap contribution, withdraw before end, refund after failure, double refund, double claim, double finalise.
- Finalisation: pre-existing pool at the wrong price, USDC transfer failure, reentrancy, call before `endTime`, call after the emergency window.
- Locker: attempt every possible principal withdrawal path (fork test).
- Invariants: `USDC balance >= sum(unrefunded contributions)` until finalisation; total ORION supply constant; no ORION balance outside the declared contracts at deploy.
- Rounding with 6-decimal USDC vs 18-decimal ORION.
- Independent audit before mainnet. [D]

## 8. Items for you to decide

1. Final supply (1B proposed) and the allocation table in section 2, especially the team percentage and vesting.
2. Presale numbers: price, softcap, hardcap, per-wallet limits, duration.
3. Use of proceeds split (60/40) and whether the 40% is released in tranches.
4. Listing price versus presale price.
5. Whether buyers get vesting on claimed tokens.
6. Confirm the fee decision (collect to treasury).
7. Confirm Uniswap v3 over v4.
8. Hybrid payment model and ORION discount.
9. Allowlist/KYC and geographic restrictions, to settle with counsel. [L]
10. Treasury signers and threshold.

## 9. Legal flags for counsel [L]

- Whether ORION as designed (rewards, discounts, governance) is a utility token under MiCA, and whether the white-paper and notification obligations apply.
- Consumer-withdrawal rights for EU buyers versus rule 3 in 3.3.
- Treatment of the team allocation and vesting in disclosures.
- Marketing restrictions and jurisdiction exclusions.
- Who legally operates the presale and receives the 40% proceeds (entity).
