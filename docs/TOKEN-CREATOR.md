# Token Creator and Market Maker

Page: `/token-creator` on the ORION website. Two tools that run **entirely from the user's wallet**: there is no backend, no
ORION contract to trust, no custody and no fee. The site only builds and sends transactions that the user signs.

## Token Creator

Deploys `CreatorToken` (`contracts/src/CreatorToken.sol`): a standard ERC-20, 18 decimals, whole supply minted once in the
constructor to the creator. No owner, no mint, no burn, no pause, no blacklist, no tax, no proxy. Inputs: name (at most 64
characters), symbol (at most 16) and supply (1 to 1e15 whole tokens). Only plain printable ASCII is accepted, so a name cannot
hide look-alike or invisible characters.

The token is deployed through the deterministic CREATE2 proxy (`0x4e59...956c`) with a **random 32-byte salt**. The address
therefore cannot be known before the transaction is sent, which stops anybody from pre-creating a pool for it (and
initialising it at a wrong price) in advance. After the transaction the site reads the token back and refuses to continue if
the name, symbol, supply or balance differ from the form.

The compiled ABI and creation code live in `portal/src/lib/creator/creatorTokenArtifact.json`
(`node portal/scripts/sync-creator-token.mjs` after `forge build`); a test checks that the copy equals the compiled contract.

## Market Maker

Opens a **new** pool for any token the user holds, on Base, paired with USDC or WETH (ETH is wrapped for the user if WETH is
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

## Tested against the real contracts

`portal/src/test/creator-fork.test.ts` starts `anvil` as a fork of Base mainnet and runs the same code the website runs
against the real Uniswap v2/v3/v4, Aerodrome, Permit2, WETH and USDC: token creation at the predicted address, and every
combination of venue (4) x capital asset (2) x burn or keep (2), checking the opening price, the reserves or liquidity, who owns
the LP tokens or the NFT, that a second launch for the same pair is refused, and the cases of missing funds, ETH wrapping and a
pre-initialised pool.

```bash
cd portal && BASE_RPC_URL=https://mainnet.base.org npx vitest run src/test/creator-fork.test.ts
```

## Limits and risks

- Anybody can create any token. A token made here is not vouched for by ORION, and a pool does not make a token safe or valuable.
- The tools are **not audited**. The contract is minimal, but the website code that builds the transactions has only the tests above.
- A burned position cannot be recovered. Check the venue, the amounts and the price before signing.
- Supply is limited to 1e15 whole tokens and the token has 18 decimals. Fee-on-transfer or rebasing tokens are not supported for the Market Maker and will usually fail the minimum-amount checks.
- Aerodrome volatile pools earn no AERO emissions by themselves; those need a gauge and votes.
- Only Base is supported.
