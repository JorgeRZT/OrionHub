# Architecture

ORION is a small set of single-purpose contracts plus a static website that talks to them from the user's wallet.
There is no backend: the website reads the chain and the wallet signs every transaction.

```mermaid
flowchart LR
    U([User + MetaMask]) --> W[Website<br/>React + ethers<br/>Cloudflare Pages]
    W -- read via public RPC --> B[(Base)]
    W -- transactions signed in the wallet --> B
    B --- T[OrionToken]
    B --- L[OrionLauncher]
    B --- V[Vesting contracts]
    B --- S[OrionSpread]
    L -- opens the pool once --> A[Aerodrome ORION/USDC pool]
```

## Contracts

| Contract | Responsibility | Privileges |
|---|---|---|
| `OrionToken` | ERC-20 + permit. 1,000,000,000 fixed supply, minted once in the constructor to the launcher and the vesting contracts | none: no owner, mint, burn, upgrade, pause, blacklist or tax (see "Supply guarantees") |
| `OrionLauncher` | Holds the pool's ORION and opens the Aerodrome volatile pool once, with the beneficiary's USDC; mints the LP tokens to the beneficiary | `launch` only by the beneficiary, once. It does not lock the LP tokens |
| `OrionRewardsVesting` | Rewards bucket, released on a slow-start schedule (5/20/25/30/20% by year) | beneficiary only receives what the schedule released |
| `OrionSpread` | Splits an amount equally between up to 300 wallets in one transaction | none (no owner, no fee, non-custodial) |
| `OpsaleToken` | Announcement token (OPSALE), 1,000,000 supply, 0 decimals | none |
| OpenZeppelin `VestingWallet` | Treasury, team and liquidity reserve | beneficiary only |

### Deployment wiring (token <-> launcher)

The launcher needs the token address and the token needs the launcher address (it mints into it). `DeployAerodrome`
solves this without any setter: it predicts the token address from the deployer's next nonce, creates the launcher with
it, then creates the token and asserts the prediction. No externally owned account ever holds ORION.

## Supply guarantees

`OrionToken` cannot be inflated, reduced or altered after deployment, and has no owner. The guarantees are enforced
by the code (the whole supply is minted once in the constructor, which reverts unless the total is exactly
1,000,000,000) and by tests that would fail if anyone added a mint, burn, owner, upgrade or pause function:

- the runtime bytecode is searched for the selectors of ~35 dangerous functions (positive controls prove the search works),
- the compiled ABI is compared with the exact list of standard ERC-20 + permit functions (website test suite),
- a fuzz test and a stateful invariant test run transfers, approvals, `transferFrom` and `permit` and assert that
  `totalSupply()` never moves and that balances always add up to it,
- the EIP-1967 proxy slots are empty.

The website shows `totalSupply()` read live from the contract and flags any difference from the fixed supply.

## Launch sequence

```mermaid
sequenceDiagram
    participant Deployer
    participant Founder as Founder (LP recipient)
    participant Launcher as OrionLauncher
    participant Factory as Aerodrome PoolFactory
    participant Pool as ORION/USDC pool
    Deployer->>Launcher: deploy (token address predicted)
    Deployer->>Launcher: token mints 1% to the launcher, 99% to vesting contracts
    Founder->>Launcher: launch(usdcAmount)  (once)
    Launcher->>Factory: getPool or createPool(ORION, USDC, volatile)
    Launcher->>Pool: send USDC (from the founder) and all its ORION
    Launcher->>Pool: mint(founder)
    Pool-->>Founder: LP tokens (not locked)
```

Any failure reverts everything and the launcher stays usable. It refuses a pool that already has liquidity, reuses an
empty pre-created pool and counts USDC that someone sent beforehand as part of the liquidity (it can only raise the
price). All of this is tested on a fork against the real Aerodrome contracts.

## Orion Spread

```mermaid
flowchart TD
    A[Sender: token, amount, list of wallets] --> B{Contract checks}
    B -- empty / more than 300 / zero address / contract itself --> X[Revert with the index of the bad entry]
    B -- ok --> C[perWallet = total / n, rounded down]
    C --> D[ERC-20: transferFrom sender to each recipient<br/>Native: forward value to each recipient]
    D --> E[Event Spread]
    D -- any transfer fails --> X
```

ERC-20 tokens never pass through the contract. The website turns a "total" into an exact multiple of the number of
wallets (or takes a fixed amount per wallet), so the contract never has a remainder to refund.

## Website (`portal/`)

- **Routing.** A tiny history-based router (`/` and `/spread`); Cloudflare Pages falls back to `index.html`.
- **Wallet.** EIP-1193 provider (`window.ethereum`, MetaMask preferred) wrapped by ethers v6. The site can switch or add
  the Base network. Approvals are always for the exact amount that will be spent.
- **Reads.** A public RPC when no wallet is connected. The market card reads the pool's reserves from Aerodrome and
  the token's `totalSupply()`, and flags any difference from the published fixed supply. The site never sends a
  transaction to the exchange.
- **Safety.** Strict content security policy generated at build time from the configured RPC; the PDF is excluded so the
  browser's PDF viewer works. No analytics, no external fonts, no secrets in the bundle.
- **Content.** Texts and data live in `src/content.ts`; tests check them against the whitepaper and the contracts.
