# ORION contracts

Solidity 0.8.26 + [Foundry](https://book.getfoundry.sh/). Dependencies (OpenZeppelin 5.1.0, forge-std 1.17.0) are
pinned in `install-deps.sh` and are not committed.

```bash
./install-deps.sh
forge build
forge test                                                        # unit, fuzz, invariant
BASE_RPC_URL=https://mainnet.base.org forge test --match-path "test/fork/*"   # real Uniswap v3 + USDC on Base
forge coverage --report summary --no-match-path "test/fork/*"
```

| Contract | File | What it is |
|---|---|---|
| `OrionToken` | `src/OrionToken.sol` | Fixed-supply ERC-20 + Permit. No owner, mint, burn, pause or tax |
| `OrionPresale` | `src/OrionPresale.sol` | Refundable USDC presale, permissionless finalisation, Uniswap v3 liquidity |
| `GenesisLocker` | `src/GenesisLocker.sol` | Holds the Genesis liquidity NFT forever; can only collect fees |
| `OrionSpread` | `src/OrionSpread.sol` | Equal-split bulk distribution (ERC-20 or native), up to 300 wallets per tx |
| `OpsaleToken` | `src/OpsaleToken.sol` | OPSALE announcement token: 1,000,000 supply, 0 decimals |

Scripts: `DeployOrion` (full stack), `DeploySpread`, `DeployOpsale`, `DeployLocal` (anvil only, deploys mocks).

See [`../docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md) and [`../docs/TESTING.md`](../docs/TESTING.md).
