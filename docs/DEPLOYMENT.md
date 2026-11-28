# Deployment

## Addresses

| What | Network | Address |
|---|---|---|
| `OrionSpread` | Base (8453) | [`0x15E838A0916eB948A9Ee3e1Be5a968c395F88174`](https://basescan.org/address/0x15E838A0916eB948A9Ee3e1Be5a968c395F88174) |
| Deployment tx | Base | `0xd62dfc3ea305d4c9a8984f304d33ab962b245daa8132298e97895de5f3f4a8d8` |
| Website | Cloudflare Pages | <https://verifyorion.pages.dev> (permanent domain: verifyorion.com) |

Not deployed yet: `OrionToken`, `OrionLauncher`, the vesting contracts, `OpsaleToken`.

`OrionSpread` is **unaudited**. Its source is not yet verified on Basescan (needs a Basescan API key); the on-chain
bytecode is identical to the build in `contracts/out` (see "Verify" below).

## Contracts

```bash
cp .env.example .env        # fill TOOLS_DEPLOYER and INFURA_API_KEY (never commit .env)
set -a; . ./.env; set +a
cd contracts && ./install-deps.sh
RPC="https://base-mainnet.infura.io/v3/$INFURA_API_KEY"

# Orion Spread (no arguments, no configuration)
forge script script/DeploySpread.s.sol:DeploySpread --rpc-url "$RPC" --private-key "$TOOLS_DEPLOYER" --broadcast

# OPSALE announcement token (HOLDER defaults to the deployer)
forge script script/DeployOpsale.s.sol:DeployOpsale --rpc-url "$RPC" --private-key "$TOOLS_DEPLOYER" --broadcast
```

On Base the gas is paid in **ETH**: a wallet that only holds USDC cannot deploy. Deploying `OrionSpread` costs about
520,000 gas (a fraction of a US cent at the gas price of 27 November 2026).

ORION and its pool: see [`AERODROME-LAUNCH.md`](AERODROME-LAUNCH.md) for the two scripts (`DeployAerodrome`, then
`SeedPool` run by the account that will hold the LP tokens) and the environment variables they read. Rehearse first on a
fork. **Do not deploy before the audit and the legal review.**

The LP tokens are **not locked**. Decide, and announce in advance, whether and when to lock them.

### Verify what is on-chain

```bash
cast code <address> --rpc-url "$RPC" | diff - <(cd contracts && forge inspect OrionSpread deployedBytecode)
cast call <address> "MAX_RECIPIENTS()(uint256)" --rpc-url "$RPC"      # 300
# or, from portal/:  RUN_ONLINE=1 npx vitest run src/test/production-config.test.ts
```

## Website (Cloudflare Pages)

```bash
cd portal
cp .env.example .env.production      # public values only
npm run whitepaper                   # only if the whitepaper changed (needs Chrome)
npm run deploy                       # build + wrangler pages deploy (project: verifyorion)
```

Requires Wrangler logged in (`npx wrangler@3 login`). To use verifyorion.com: Cloudflare → Workers & Pages →
`verifyorion` → Custom domains.

`npm run build` also writes `dist/_headers` (CSP limited to the configured RPC) and `dist/_redirects` (SPA fallback).

## Wallet warnings (MetaMask / Blockaid)

On the first connection from `verifyorion.pages.dev`, MetaMask showed *"This site shows signs of phishing or
wallet-draining activity"* (*"Malicious: flagged as unsafe"*). What we checked:

- The domain is **not** on MetaMask's public phishing list (`MetaMask/eth-phishing-detect`). The message comes from
  the dapp scanner that MetaMask integrates (Blockaid), which scores sites with heuristics.
- The bundle contacts only the public Base RPC (plus links to Basescan and MetaMask). Our code never signs messages
  and never uses `permit`, `setApprovalForAll` or similar. Strings such as `personal_sign` in the bundle come from the
  ethers library, not from our code.
- Likely reasons for a heuristic flag: a brand-new site on a free shared subdomain (`pages.dev`), the words
  *verify* / *verify* in the name, a wallet connection followed by token approvals, and an **unverified** contract
  that moves tokens with `transferFrom` after an approval.

What helps, and what we deliberately do **not** do (no cloaking or hiding code from scanners):

1. **Verify the contract source on Basescan** (needs a free Etherscan/Basescan API key, then
   `forge verify-contract`). Probably the single most useful step.
2. **Report the false positive** to Blockaid (<https://report.blockaid.io>), pointing to the open-source repository,
   the contract address and the security policy.
3. **Use the permanent domain** (verifyorion.com) instead of a free subdomain, and connect it to the Pages project.
4. Keep the transparency signals visible: source code link, `security.txt`, published addresses.

Until the flag is cleared, tell users that it is a false positive that is being reported, and let them check the
source and the contract themselves. Never tell users to ignore wallet warnings in general.

## Before the launch goes live

- [ ] Final tokenomics frozen and published (see `docs/AERODROME-LAUNCH.md`): the allocation cannot change after deployment
- [ ] Legal review for Spain / the EU (MiCA) completed
- [ ] Independent audit of the token, launcher and vesting contracts; report linked from the website
- [ ] Fork rehearsal passes: `BASE_RPC_URL=... forge test --match-path "test/fork/Aerodrome*"`
- [ ] Beneficiary addresses decided (founder wallet or multisig) and published
- [ ] Decision taken, and written on the website, about whether and when the LP tokens are locked
- [ ] Source verified on Basescan for every contract
- [ ] `VITE_ORION_ADDRESS`, `VITE_LAUNCHER_ADDRESS` (and optionally `VITE_POOL_ADDRESS`) set and the site redeployed
