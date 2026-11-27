# Deployment

## Addresses

| What | Network | Address |
|---|---|---|
| `OrionSpread` | Base (8453) | [`0x15E838A0916eB948A9Ee3e1Be5a968c395F88174`](https://basescan.org/address/0x15E838A0916eB948A9Ee3e1Be5a968c395F88174) |
| Deployment tx | Base | `0xd62dfc3ea305d4c9a8984f304d33ab962b245daa8132298e97895de5f3f4a8d8` |
| Website | Cloudflare Pages | <https://verifyorion.pages.dev> (permanent domain: verifyorion.com) |

Not deployed yet: `OrionToken`, `OrionPresale`, `GenesisLocker`, vesting contracts, `OpsaleToken`.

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

For the presale, `PRESALE_END` should leave the community plenty of time (90 days after the start is the proposal) and
`FINALIZATION_TIMEOUT` is the emergency window after the end (default 365 days; allowed 7 days to 10 years). The
second one is only a safety valve, never a deadline for buyers.

The full ORION stack (`DeployOrion.s.sol`) needs the variables listed in the script (USDC, position manager,
multisig, beneficiaries, presale window); read it before running. **Do not deploy it before the audit and the legal
review.**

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
  *verify* / *presale* in the name, a wallet connection followed by token approvals, and an **unverified** contract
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

## Before the presale goes live

- [ ] Final tokenomics frozen and published (see `ORION_Tokenomics_Presale_Spec_v0.1.md`)
- [ ] Legal review for Spain / the EU (MiCA) completed
- [ ] Independent audit of token, presale, locker and vesting; report linked from the website
- [ ] Rehearsal on Base Sepolia, including a failed and a finalised presale
- [ ] Treasury multisig signers and threshold announced
- [ ] Source verified on Basescan for every contract
- [ ] `VITE_PRESALE_ADDRESS`, `VITE_ORION_ADDRESS`, `VITE_LOCKER_ADDRESS`, `VITE_PRESALE_DEPLOY_BLOCK` set and the
      site redeployed
