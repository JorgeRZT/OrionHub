# Architecture

ORION is a small set of single-purpose contracts plus a static website that talks to them from the user's wallet.
There is no backend: the website reads the chain and the wallet signs every transaction.

```mermaid
flowchart LR
    U([User + MetaMask]) --> W[Website<br/>React + ethers<br/>Cloudflare Pages]
    W -- read via public RPC --> B[(Base)]
    W -- transactions signed in the wallet --> B
    B --- P[OrionPresale]
    B --- T[OrionToken]
    B --- L[GenesisLocker]
    B --- S[OrionSpread]
    P -- creates position, hands NFT --> L
    P -- liquidity --> UNI[Uniswap v3]
```

## Contracts

| Contract | Responsibility | Privileges |
|---|---|---|
| `OrionToken` | ERC-20 + permit. 1,000,000,000 fixed supply, minted once in the constructor to the presale and vesting contracts | none: no owner, mint, burn, upgrade, pause, blacklist or tax (see "Supply guarantees") |
| `OrionPresale` | Contributions, withdrawals, refunds, claims, finalisation | none (no admin; state derived from time and totals) |
| `GenesisLocker` | Receives the Genesis Uniswap v3 position NFT and keeps it forever | none; can only `collect` fees to a fixed recipient |
| `OrionSpread` | Splits an amount equally between up to 300 wallets in one transaction | none (no owner, no fee, non-custodial) |
| `OpsaleToken` | Announcement token (OPSALE), 1,000,000 supply, 0 decimals | none |
| OpenZeppelin `VestingWallet` | One per allocation bucket | beneficiary only |

### Deployment wiring (token ↔ presale)

The presale needs the token address and the token needs the presale address (it mints into it). `DeployOrion` solves
this without any setter: it creates the presale first, with the token address predicted from the deployer's next
nonce, then creates the token and asserts the prediction. No externally owned account ever holds ORION.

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

## Presale lifecycle

```mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> Active: startTime
    Active --> Active: contribute / withdraw
    Active --> Ended: endTime or hard cap
    Ended --> Failed: raised < soft cap
    Ended --> Finalizable: raised >= soft cap
    Finalizable --> Finalized: finalizePresale() (anyone)
    Finalizable --> Failed: emergency window passes (365 days proposed)
    Failed --> [*]: refund() (no fee, no deadline)
    Finalized --> [*]: claim()
```

The state is computed from time and totals, so there is no admin switch to open, close, pause or redirect the sale.

Refund rules: while **Active** a contributor can withdraw everything at any moment; if the sale **Failed**, everyone can
refund in full with no deadline; once it ended successfully, withdrawals close because the funds become the locked
liquidity and the treasury share.

### Finalisation

```mermaid
sequenceDiagram
    participant Anyone
    participant Presale
    participant Uniswap as Uniswap v3 PositionManager
    participant Locker as GenesisLocker
    participant Treasury
    Anyone->>Presale: finalizePresale()
    Presale->>Presale: finalized = true, amounts from stored state
    Presale->>Uniswap: create pool at the presale price (reverts if the price differs)
    Presale->>Uniswap: mint full-range position (60% of USDC + matching ORION)
    Presale->>Locker: safeTransferFrom(position NFT)
    Presale->>Treasury: remaining USDC (40% + unused)
    Presale->>Treasury: unused ORION to the treasury vesting wallet
```

The call takes no parameters. Any failure reverts everything, so the presale stays finalisable and can be retried
until the emergency window ends (an immutable deployment parameter, 365 days proposed, 7 days to 10 years allowed). It is not a deadline for buyers, who can join until the sale ends.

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
- **Reads.** A public RPC when no wallet is connected; the leaderboard is built from `Contributed` events plus the
  current `contributions(address)` of each buyer, with chunked log scanning for RPCs with range limits.
- **Safety.** Strict content security policy generated at build time from the configured RPC; the PDF is excluded so the
  browser's PDF viewer works. No analytics, no external fonts, no secrets in the bundle.
- **Content.** Texts and data live in `src/content.ts`; tests check them against the whitepaper and the contracts.
