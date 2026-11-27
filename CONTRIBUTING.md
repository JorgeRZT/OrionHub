# Contributing

Thanks for your interest. This project values **verifiable claims over slogans**, and that applies to contributions.

## Setup

```bash
git clone https://github.com/JorgeRZT/OrionHub.git && cd OrionHub

# contracts (needs Foundry: https://book.getfoundry.sh/getting-started/installation)
cd contracts && ./install-deps.sh && forge build && forge test && cd ..

# website (Node 22)
cd portal && npm ci && npm test && npm run dev
```

## Rules

1. **Everything is tested.** New behaviour needs tests, including failure paths. Contract changes need unit tests, and
   fuzz or invariant tests where the property is numeric. Website changes need UI tests; chain interaction is covered
   by the anvil integration tests.
2. **Code and comments in English.**
3. **No secrets.** Never commit private keys, mnemonics or paid RPC keys. Only `.env.example` files are tracked.
4. **Honest wording.** The test suite rejects absolute claims in the website and the whitepaper ("100% safe",
   "risk-free", "guaranteed returns"). Proposals must be labelled as proposals, and unaudited code as unaudited.
5. **Docs follow the code.** If you change a parameter, an address or a behaviour, update the whitepaper, the README and
   the content constants. Tests check that they agree with each other and with the contracts.
6. **Contracts stay small.** Prefer audited OpenZeppelin components. No owner or admin powers unless there is a
   compelling, explicitly disclosed reason.

## Pull requests

Keep them focused. Describe what and why, run `forge test` and `npm test` first, and fill in the PR template.
Security issues: see [SECURITY.md](SECURITY.md), do not open a public issue.
