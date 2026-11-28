# Launch on Aerodrome with no presale

Branch `aerodrome-launch`. The earlier plan (presale, Uniswap v3, locked Genesis liquidity) lives on `main`. This plan has
**no sale and no raise**: the founder seeds one Aerodrome pool with about 50 USDC of their own money.

Reproduce every number here with `python3 -I docs/tokenomics-model/aerodrome.py` (plain Python).

## What is deployed, and in what order

| Step | Who | What |
|---|---|---|
| 1 | Deployer | `DeployAerodrome.s.sol`: four vesting contracts, `OrionLauncher`, then `OrionToken`. The token mints the whole supply straight into the launcher (1%) and the vesting contracts (99%). No personal wallet holds ORION |
| 2 | LP recipient (the founder) | `SeedPool.s.sol`: approve the USDC, call `launch(usdcAmount)` once. The launcher creates the Aerodrome volatile pool (or reuses an empty one), sends it the USDC and all its ORION, and mints the LP tokens to the founder |
| 3 | Anyone | Trade on Aerodrome. The website reads the pool and shows reserves and price |

```bash
# addresses and keys come from the root .env, never committed
USDC=...  LP_RECIPIENT=...  TEAM_BENEFICIARY=...  TREASURY_BENEFICIARY=...  REWARDS_BENEFICIARY=...  LIQUIDITY_RESERVE_BENEFICIARY=...
forge script script/DeployAerodrome.s.sol:DeployAerodrome --rpc-url "$RPC" --private-key "$TOOLS_DEPLOYER" --broadcast
LAUNCHER=<printed address> SEED_USDC=50000000 \
forge script script/SeedPool.s.sol:SeedPool --rpc-url "$RPC" --private-key "$LP_KEY" --broadcast
```

Rehearse on a fork first: `BASE_RPC_URL=https://mainnet.base.org forge test --match-path "test/fork/Aerodrome*"`.

**The LP tokens are not locked.** The founder holds them and can remove the liquidity. The website and the whitepaper say
so. A time lock or permanent lock is a later, announced option.

## Why the numbers are what they are

The pool is a constant-product pool (`x*y = k`, Aerodrome "volatile", 0.3% fee). With `$50` of USDC and `N` ORION:
price = 50 / N, implied value of the whole supply = 50 / (N / supply). That value is arithmetic, not a valuation.

What matters for design:

- A buy of `$a` multiplies the price by `(1 + a/50)^2` (buy `$5`: x1.21, buy `$50`: x4). This does **not** depend on how many
  ORION are in the pool, only on the USDC.
- How many ORION are in the pool decides (a) how much of the supply the market can ever take before more is paired, and
  (b) how large any later unlock is relative to the pool's inventory.
- To deepen the pool to `$D` per side at price `p` you must pair `D / p` ORION. A *low* opening price (many ORION in the
  pool) makes that very expensive in tokens: at 10% of the supply in the pool, reaching `$500` per side needs 100% of the
  supply at the opening price.

## Five iterations

| # | Change | Finding |
|---|---|---|
| 1 | Naive port of the presale plan: 10% of supply in the pool, v0.1 buckets (rewards 25, treasury 30, team 20, ...) | Opening value of the whole supply is only `$500`. Deepening to `$500` per side needs 100% of the supply at that price: the pool could never grow without an enormous price rise |
| 2 | Pool 1% (10M ORION) | Opening value `$5,000`. Deepening to `$500` per side needs 10% of the supply (1% after a 10x price rise): feasible. But team unlocks are 56% of the pool's ORION per month, and all buckets together up to 191% |
| 3 | Team 15% with 12m cliff + 48m linear; rewards 40% | Team unlock per month falls to 31% of the pool's ORION. Rewards at 30% in year one are still about 200% of the pool per month |
| 4 | Slow-start rewards (5/20/25/30/20% by year) | Year one releases a sixth of the rewards of a flat schedule. The month with the biggest total unlock moves to month 41, when markets (and, hopefully, products) are older |
| 5 | Final: pool 1%, every insider bucket 12m cliff + 48m, rewards 50% slow start, liquidity reserve 9% | Same pool as iteration 2 but with the worst monthly unlock down to 31% (team) and 208% (all buckets, month 37). Control case with a 2% pool: team 16%, all 104%, but deepening to `$500` needs 20% of the supply |

**What the iterations could not fix.** Unlocks measured against the pool's own inventory are large in every variant, because the
pool is tiny. No allocation changes that. What the design does instead:

1. Nothing unlocks in year one except 5% of the rewards bucket (slow start) and the liquidity reserve, which is meant for the pool.
2. The team's unlock in dollars is small: at the opening price, 31% of the pool's ORION per month is about `$15` of value. Selling
   would crash the team's own price, so the incentive is to grow the project, not to sell.
3. Everything is public and enforced by vesting contracts, so nobody has to trust a promise about timing.
4. The pool is expected to be deepened with fees, the founder's USDC and product revenue, paired with the liquidity reserve.

## Final allocation (proposal)

| Bucket | % | Tokens | Held by | Schedule |
|---|---|---|---|---|
| Community rewards | 50 | 500,000,000 | `OrionRewardsVesting` | 5/20/25/30/20% of the bucket in years 1-5, linear inside each year |
| Treasury and ecosystem | 25 | 250,000,000 | `VestingWallet` | 12-month cliff, then 48 months linear |
| Team | 15 | 150,000,000 | `VestingWallet` | 12-month cliff, then 48 months linear |
| Liquidity reserve | 9 | 90,000,000 | `VestingWallet` | Linear over 36 months from launch |
| Opening pool | 1 | 10,000,000 | `OrionLauncher`, then the pool | Paired with the founder's USDC |

Maximum circulating supply (everything unlocked counted as circulating, even if never sold): 1.0% at launch, 6.5% at month 12, 29.5%
at month 24, 55% at month 36, 80% at month 48, 100% at month 60.

## Limits of this design

- About 99% of the supply is controlled by the founder through vesting beneficiaries at launch. Vesting limits speed, not control.
- The pool is small and the LP tokens are not locked. Price is easy to move; liquidity could be removed.
- The "liquidity reserve" is a statement of intent, not a mechanism: the vesting contract releases it linearly and does not force it into the pool.
- The rewards bucket needs an attester role to validate activity once a product exists. It is not built; when it is, it must be bounded in code.
- Legal classification in Spain and the EU has not been reviewed. Not selling does not settle it.
- A volatile Aerodrome pool earns no AERODROME emissions by itself. Emissions need a gauge and veAERO votes, which a project of this size cannot assume.

## Contracts added or changed on this branch

| File | What |
|---|---|
| `src/OrionLauncher.sol` | One-shot pool opening. Reuses an empty pre-created pool, absorbs a griefer's USDC gift, refuses a pool with liquidity |
| `src/OrionRewardsVesting.sol` | OpenZeppelin `VestingWallet` with the slow-start schedule |
| `src/interfaces/IAerodrome.sol` | The Aerodrome factory and pool functions used |
| `script/DeployAerodrome.s.sol`, `script/SeedPool.s.sol` | Deployment and seeding |
| `OrionToken`, `OrionSpread`, `OpsaleToken` | Unchanged |
| Removed | `OrionPresale`, `GenesisLocker`, their scripts, mocks, tests and the presale hardening plan (they remain on `main`) |
