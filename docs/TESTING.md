# Testing

The project's claims are tested, not just stated. Run everything with:

```bash
cd contracts && ./install-deps.sh && forge test          # ~110 tests
cd ../portal && npm ci && npm test                       # ~230 tests
```

## Contracts (Foundry)

| Layer | What it proves |
|---|---|
| Unit | The launcher: price is exactly USDC / ORION, only the beneficiary, only once, failed launch does not burn the one shot, griefer donations, pre-created pools. Rewards vesting: 5/20/25/30/20% by year, linear inside each year |
| Fuzz | The opening price equals the USDC given for any amount; the rewards schedule never decreases and never exceeds the allocation; the split in `OrionSpread` is always equal |
| Invariant | Token supply constant; `OrionSpread` never holds tokens or native currency |
| Deployment | The allocation adds up to the fixed supply; every bucket holds exactly its share; no personal wallet holds ORION; vesting starts and ends where the documents say |
| Adversarial | Re-entrancy from tokens and receivers in `OrionSpread`, fee-on-transfer and blocklisting tokens, a pre-created pool, USDC donated to the pool |
| Both token orderings | The launcher and deployment suites run twice, with USDC sorting before and after ORION |
| Fork (real Aerodrome + USDC on Base) | The pool is the factory's real volatile pool; a real 5 USDC swap moves the price about 21%; a griefer cannot block the launch; the LP tokens really are withdrawable (the documented trade-off) |

```bash
BASE_RPC_URL=https://mainnet.base.org forge test --match-path "test/fork/*"   # Aerodrome and Spread forks
forge coverage --report summary --no-match-path "test/fork/*"
FOUNDRY_PROFILE=ci forge test          # more fuzz runs and deeper invariants
```

## Website (Vitest)

| Layer | What it proves |
|---|---|
| Library | Formatting, validation, recipient parsing (checksums, duplicates, CSV), batching, error decoding |
| UI | Pages and flows with a simulated MetaMask: approve exactly the amount, send, resume after a failed batch, native mode; the market card with a mocked pool |
| Consistency | ABIs in the portal match the compiled contracts; whitepaper numbers match the website and the contract logic; the documented limits are the contract's |
| Messaging | The site and the whitepaper never use absolute safety or return claims |
| Security | The production config has no secrets; the CSP allows only the configured RPC; the bundle has no keys |

```bash
RUN_ONLINE=1 npx vitest run src/test/production-config.test.ts   # compares the on-chain bytecode of OrionSpread with the build
```

## CI

`.github/workflows/ci.yml` runs the contract suite and the portal (type check, tests, build) on every push and pull
request. Fork and online tests are not part of CI because they need a live RPC.
