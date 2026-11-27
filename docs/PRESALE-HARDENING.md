# Presale hardening plan

Goal: be able to say, with evidence, that `OrionPresale` (and the contracts around it) is safe to deploy to production.
This is the work plan for the dedicated testing sessions. Nothing here replaces an independent audit.

## Where we are

| Area | Today |
|---|---|
| Unit tests | ~130 for the presale, each suite run twice (USDC sorting before and after ORION in the pool) |
| Fuzz | amounts, wallet counts, conservation of funds, refunds for any failed raise |
| Invariants | USDC held = liabilities until finalisation; ORION backs claims and liquidity; caps respected; finalise at most once; no refund after success |
| Adversarial | re-entrancy through a malicious USDC hook, wrong pool price, slippage, missing funds, boundary seconds |
| Fork (real Uniswap v3 + USDC on Base) | position unrecoverable by any account, real fees flow, claims work |
| Integration | the website's code against the real compiled contracts on anvil |
| Coverage | `OrionPresale` ~99% lines, ~94% branches |

## Parameters decided in this round

- **Sale window:** long on purpose (90 days proposed) so the community is never under time pressure.
- **Emergency finalisation window:** an immutable deployment parameter (`finalizationTimeout`, 7 days to 10 years,
  365 days proposed). It only starts after the sale ended successfully and is **not** a deadline for buyers. It
  exists so that funds can never be locked if finalisation is blocked.

## Properties to state and prove (write them down first, then test each one)

1. **Conservation of USDC.** Before finalisation, USDC held = sum of unwithdrawn contributions. After finalisation,
   nothing remains in the contract except what is needed for nothing (all USDC moved to the pool and treasury).
2. **Backing of ORION.** At any time the contract holds enough ORION to cover claims plus the liquidity.
3. **State machine.** Only the transitions in `docs/ARCHITECTURE.md` can happen; `Finalized` is terminal and
   exclusive with refunds; time never moves a state backwards.
4. **Per-user accounting.** A user can never claim more than they bought, refund more than they paid, or do both.
5. **Price.** The pool is created at exactly the presale price (both token orderings); amounts round down.
6. **No privileges.** No function whose behaviour depends on `msg.sender` other than the user's own funds.
7. **No stuck funds.** For every reachable state there is a path that returns funds to users (finalise, refund or claim).
8. **Re-entrancy** and **donation** safety: direct transfers of USDC or ORION to the contract cannot break accounting.

## Work items

| # | Item | Notes |
|---|---|---|
| 1 | **Verify and fix the empty-pool price attack** (priority) | Hypothesis to confirm on a Base fork: the Genesis pool has no liquidity until finalisation, and in Uniswap v3 a swap on a pool with zero liquidity can move its price for free by choosing the price limit. If true, anyone could block `finalizePresale` (price mismatch) until the emergency window opens refunds. A possible fix: when `pool.liquidity() == 0`, reset the price to the expected one inside the same transaction (a zero-liquidity swap with the right limit) and then mint. Needs `uniswapV3SwapCallback` with a pool check. |
| 2 | USDC blacklist scenarios on a fork | Impersonate the issuer's blacklister, blacklist the treasury or the presale, show that finalisation reverts cleanly and that the emergency window opens refunds |
| 3 | Stronger invariant suite | State-machine invariant, per-user accounting ghost variables, handler including finalisation, refunds, claims and long time jumps |
| 4 | Differential testing | An independent reference model (TypeScript or Python) driven by random scenarios; compare every balance after every step with the contract |
| 5 | Static analysis | Slither and Aderyn in CI; triage every finding in writing |
| 6 | Long fuzz campaigns | Echidna or Medusa for hours; Foundry `ci` profile with 100k+ runs |
| 7 | Mutation testing | Mutate `OrionPresale` and confirm that tests kill every mutant that changes behaviour; add tests for survivors |
| 8 | Symbolic checks of the arithmetic | Halmos (or similar) for `tokensFor`, `liquidityUsdcFor`, the price computation and rounding bounds |
| 9 | Adversarial scenarios | Dust contributions, donation attacks, front-running finalisation, MEV on the mint, timestamp boundaries, hostile ORION/USDC behaviours |
| 10 | Gas and limits | Finalisation gas on Base, behaviour under congestion, no unbounded loops (there are none today) |
| 11 | Deployment rehearsal | Full dry run on Base Sepolia and a mainnet fork: deploy, contribute, fail, finalise, claim; post-deploy script that re-reads every immutable and compares it with the published parameters |
| 12 | Independent audit, then a bug bounty | Report linked from the website before mainnet |

## Exit criteria (all of them, before mainnet)

- [ ] Every property above has at least one test that fails if the property is broken (shown by mutation testing)
- [ ] The empty-pool price attack is confirmed or ruled out on a fork, and fixed if real
- [ ] Static analysis clean or every finding explained
- [ ] Long fuzz and invariant campaigns without a counterexample
- [ ] Rehearsal on Base Sepolia completed with the final parameters
- [ ] Independent audit report published and its findings resolved
- [ ] Legal review done; parameters frozen and published; treasury signers announced
