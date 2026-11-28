# Token Creator and Market Maker

Three pages of the ORION website, each at its own address: **`/token-creator`**, **`/market-maker`** and **`/swap`**. They run **entirely from the user's wallet**: there is no backend, no
ORION contract to trust, no custody and no fee. The site only builds and sends transactions that the user signs.

## Token Creator

Deploys `CreatorToken` (`contracts/src/CreatorToken.sol`): a standard ERC-20 whose whole supply is minted once in the
constructor to the creator. No owner, no mint, no burn, no pause, no blacklist, no tax, no proxy. Inputs: name (at most 64
characters), symbol (at most 16), supply (1 to 1e15 whole tokens) and **decimals (0 to 18)**. The form starts with a supply of
**469,000,000,000** and **12 decimals**; both can be edited, and neither can be changed after deployment. Only plain printable ASCII is accepted, so a name cannot
hide look-alike or invisible characters.

The token is deployed through the deterministic CREATE2 proxy (`0x4e59...956c`) with a **random 32-byte salt**. The address
therefore cannot be known before the transaction is sent, which stops anybody from pre-creating a pool for it (and
initialising it at a wrong price) in advance. After the transaction the site reads the token back and refuses to continue if
the name, symbol, supply or balance differ from the form.

The compiled ABI and creation code live in `portal/src/lib/creator/creatorTokenArtifact.json`
(`node portal/scripts/sync-creator-token.mjs` after `forge build`); a test checks that the copy equals the compiled contract.

## Market Maker

Page `/market-maker` (a token can arrive pre-filled: `/market-maker?token=0x…&dex=uniswap-v3`). Opens a **new** pool for any token the user holds, on Base, paired with USDC or WETH (ETH is wrapped for the user if WETH is
missing). The opening price is exactly `capital / tokens` as chosen by the user.

| Venue | How the pool is opened | The "burn" option |
|---|---|---|
| Aerodrome (volatile) | `Router.addLiquidity`, 0.3% fee | LP tokens minted straight to `0x...dEaD` |
| Uniswap v2 | `Router02.addLiquidity`, 0.3% fee | LP tokens minted straight to `0x...dEaD` |
| Uniswap v3 | `multicall(createAndInitializePoolIfNecessary, mint)`, full range, 0.3% fee | position NFT minted straight to `0x...dEaD` |
| Uniswap v4 | `multicall(initializePool, modifyLiquidities[MINT_POSITION, SETTLE_PAIR])`, full range, 0.3% fee, no hooks, via Permit2 | position NFT minted straight to `0x...dEaD` |

"Burn" means the position is **never held by the creator**: it is created for the dead address in the same transaction, so there
is no window in which it could be withdrawn. Fees the position earns cannot be collected either. Without burn, the position goes
to the creator's wallet, who can remove the pool at any time; the site says so. Nothing is pre-selected: the creator must choose.

Before any transaction the site checks the network, the balances, that the address is a token, that the price is in range and that
**no pool for the pair already exists** on that venue (it only opens new pools). Every step re-checks what it needs, so a failed
or cancelled step can be resumed without repeating the finished ones. All minimum amounts are 99% of the desired ones, so a pool
pre-created at another price makes the transaction revert instead of opening a wrong one.

## Swap

`/swap?token=<address>&dex=uniswap` or `&dex=aerodrome` (other values are reported, never guessed). The page reads the token, looks
for the pools of that exchange that hold liquidity against USDC or WETH, quotes them and uses the best one:

| `dex` | Pools it looks at | Execution |
|---|---|---|
| `aerodrome` | volatile and stable pools | `Router.swapExactTokensForTokens` |
| `uniswap` | v2 pair; v3 pools at 0.01%, 0.05%, 0.3%, 1%; v4 hookless pools at 0.01%, 0.05%, 0.3%, 1% | v2 router; SwapRouter02 `exactInputSingle`; Universal Router `V4_SWAP` with Permit2 |

Buy or sell, paying with / receiving USDC or WETH (ETH is wrapped for you when paying with WETH). The user picks a slippage (0.5%,
1%, 3%, 10%); the swap reverts if less than the minimum would be received. The page shows the quote, the minimum, the route and the
**price impact** (the trade's average price against a trade 1/100th of the size), with a warning from 5% and a strong one from 20%.
Approvals are for the exact amount. The page never sends anything to the exchanges except the user-signed swap.

## Tested against the real contracts

`portal/src/test/creator-fork.test.ts` starts `anvil` as a fork of Base mainnet and runs the same code the website runs
against the real Uniswap v2/v3/v4, Aerodrome, Permit2, WETH and USDC: token creation at the predicted address, and every
combination of venue (4) x capital asset (2) x burn or keep (2), checking the opening price, the reserves or liquidity, who owns
the LP tokens or the NFT, that a second launch for the same pair is refused, and the cases of missing funds, ETH wrapping and a
pre-initialised pool. `swap-fork.test.ts` does the same for the swap: for each venue and each asset it finds the pool, buys, checks
the amount received against the quote, and sells half back; it also checks that an impossible minimum reverts and that a missing pool
or balance is reported.

```bash
cd portal && BASE_RPC_URL=https://mainnet.base.org npx vitest run src/test/creator-fork.test.ts src/test/swap-fork.test.ts
```

## Limits and risks

- Anybody can create any token. A token made here is not vouched for by ORION, and a pool does not make a token safe or valuable.
- The tools are **not audited**. The contract is minimal, but the website code that builds the transactions has only the tests above.
- A burned position cannot be recovered. Check the venue, the amounts and the price before signing.
- Supply is limited to 1e15 whole tokens and decimals to 0-18, so every raw amount fits in a uint128. Fee-on-transfer or rebasing tokens are not supported for the Market Maker and will usually fail the minimum-amount checks.
- Aerodrome volatile pools earn no AERO emissions by themselves; those need a gauge and votes.
- Only Base is supported.
