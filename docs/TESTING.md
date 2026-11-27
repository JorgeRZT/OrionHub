# Testing

The project's claims are tested, not just stated. Run everything with:

```bash
cd contracts && ./install-deps.sh && forge test          # ~200 tests
cd ../portal && npm ci && npm test                       # ~300 tests
```

## Contracts (Foundry)

| Layer | What it proves |
|---|---|
| Unit | Every state, every revert, boundary values (soft cap ± 1, last valid second of the finalisation window, exact limits) |
| Fuzz | Funds are conserved for any amount and wallet count; the split is always equal; the remainder is always smaller than the number of recipients |
| Invariant | USDC held = what contributors can still withdraw; token supply constant; ORION always backs claims and liquidity; `OrionSpread` never holds tokens or native currency |
| Adversarial | Re-entrancy from tokens and from receivers, fee-on-transfer, no-return and false-returning tokens, blocklisting tokens, recipients that reject ETH, forced ETH |
| Both token orderings | The presale suite runs twice, with USDC sorting before and after ORION in the Uniswap pool |
| Fork (real Uniswap v3 + USDC on Base) | The Genesis position really is unrecoverable by any account; fees really flow; a 300-recipient USDC batch costs ~8.9 M gas |

```bash
BASE_RPC_URL=https://mainnet.base.org forge test --match-path "test/fork/*"
forge coverage --report summary --no-match-path "test/fork/*"
FOUNDRY_PROFILE=ci forge test          # more fuzz runs and deeper invariants
```

## Website (Vitest)

| Layer | What it proves |
|---|---|
| Library | Formatting, validation, recipient parsing (checksums, duplicates, CSV), batching, error decoding |
| UI | Pages and flows with a simulated MetaMask: approve exactly the amount, send, resume after a failed batch, native mode |
| Integration (anvil) | The portal's code against the **real compiled contracts** on a local node: full presale lifecycles, leaderboard from real events, Spread to 650 wallets in 3 transactions |
| Consistency | ABIs in the portal match the compiled contracts; whitepaper numbers match the website and the contract logic; the documented limits are the contract's |
| Messaging | The site and the whitepaper never use absolute safety or return claims |
| Security | The production config has no secrets; the CSP allows only the configured RPC; the bundle has no keys |

The anvil tests need `anvil` and `forge` on the PATH (they are skipped otherwise).

```bash
RUN_ONLINE=1 npx vitest run src/test/production-config.test.ts   # compares the on-chain bytecode of OrionSpread with the build
```

## CI

`.github/workflows/ci.yml` runs the contract suite and the portal (type check, tests, build) on every push and pull
request. Fork and online tests are not part of CI because they need a live RPC.
