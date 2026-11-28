# ORION contracts

Solidity 0.8.26 + [Foundry](https://book.getfoundry.sh/). Dependencies (OpenZeppelin 5.1.0, forge-std 1.17.0) are
pinned in `install-deps.sh` and are not committed.

```bash
./install-deps.sh
forge build
forge test                                                        # unit, fuzz, invariant
BASE_RPC_URL=https://mainnet.base.org forge test --match-path "test/fork/*"   # real Aerodrome + USDC on Base
forge coverage --report summary --no-match-path "test/fork/*"
```

| Contract | File | What it is |
|---|---|---|
| `OrionToken` | `src/OrionToken.sol` | Fixed-supply ERC-20 + Permit. No owner, mint, burn, pause or tax |
| `OrionLauncher` | `src/OrionLauncher.sol` | One-shot: opens the ORION/USDC Aerodrome pool with the founder's USDC; LP tokens go to the founder (not locked) |
| `OrionRewardsVesting` | `src/OrionRewardsVesting.sol` | Vesting wallet with a slow-start schedule (5/20/25/30/20% by year) |
| `CreatorToken` | `src/CreatorToken.sol` | What the website's Token Creator deploys: chosen supply and decimals, minted once to the creator, no powers |
| `OrionSpread` | `src/OrionSpread.sol` | Equal-split bulk distribution (ERC-20 or native), up to 300 wallets per tx |
| `OpsaleToken` | `src/OpsaleToken.sol` | OPSALE announcement token: 1,000,000 supply, 0 decimals |

Scripts: `DeployAerodrome` and `SeedPool` (ORION and its pool, see [`../docs/AERODROME-LAUNCH.md`](../docs/AERODROME-LAUNCH.md)),
`DeploySpread`, `DeployOpsale`. The presale contracts (`OrionPresale`, `GenesisLocker`) and `DeployOrion` exist on `main`, not on this branch.

See [`../docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md) and [`../docs/TESTING.md`](../docs/TESTING.md).
