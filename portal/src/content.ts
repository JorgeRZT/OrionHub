/** Static site copy and data. Kept separate so it can be tested and edited without touching components. */

/** Header navigation. Kept short on purpose; every section is also listed in the footer. */
export const NAV = [
  { id: "launch", label: "Launch" },
  { id: "tokenomics", label: "Tokenomics" },
  { id: "roadmap", label: "Roadmap" },
  { id: "transparency", label: "Transparency" },
] as const;

export const FOOTER_GROUPS = [
  {
    title: "Project",
    links: [
      { id: "vision", label: "Vision" },
      { id: "products", label: "Products" },
      { id: "how", label: "How the launch works" },
      { id: "tokenomics", label: "Tokenomics" },
      { id: "roadmap", label: "Roadmap" },
      { id: "faq", label: "FAQ" },
    ],
  },
  {
    title: "Trust",
    links: [
      { id: "liquidity", label: "Initial liquidity" },
      { id: "governance", label: "Governance" },
      { id: "transparency", label: "Transparency" },
      { id: "security", label: "Security & assurance" },
      { id: "decisions", label: "Decisions & open questions" },
    ],
  },
] as const;

export const TICKER = [
  "Navigate by what you can verify",
  "Fixed supply",
  "No presale",
  "Opens on Aerodrome",
  "Built on Base",
  "No hidden mint",
  "Vesting enforced by contracts",
  "Community-governed over time",
];

export const PRINCIPLES = [
  { icon: "search", title: "Verifiable rules", text: "Token and launch parameters are public and can be checked on-chain by anyone." },
  { icon: "lock", title: "Limited privileges", text: "No owner, no mint, no blacklist, no transfer tax. Fewer admin powers means fewer ways to abuse them." },
  { icon: "chart", title: "Published, not promised", text: "Allocations, vesting, treasury movements and liquidity are published, not promised." },
  { icon: "people", title: "Community first", text: "Governance moves step by step from the founding team to token holders, with real authority." },
  { icon: "tool", title: "Real utility", text: "Every product has to be useful on its own, without relying on token speculation." },
  { icon: "layers", title: "Simple by design", text: "Established, reviewed components and the smallest contracts that do the job." },
];

export type ProductStatus = "Next" | "In development" | "Concept" | "Future option";

export const PRODUCTS: { name: string; tag: string; text: string; status: ProductStatus; href?: string }[] = [
  {
    name: "Orion Ads",
    tag: "Advertising marketplace",
    text: "Advertisers fund campaigns, publishers earn for validated activity. Fraud controls and transparent accounting come first.",
    status: "Concept",
  },
  {
    name: "Orion Links",
    tag: "Smart short links",
    text: "A URL shortener that can reward real engagement, with abuse, phishing and bot protection built in.",
    status: "Concept",
  },
  {
    name: "Orion Launch",
    tag: "Token Creator & Market Maker",
    text: "Deploy a plain fixed-supply token from your wallet and open its pool on Aerodrome or Uniswap v2, v3 or v4, optionally burning the liquidity position. No fee from ORION, no custody, no admin.",
    status: "In development",
    href: "/token-creator",
  },
  {
    name: "Orion Spread",
    tag: "Bulk token distribution",
    text: "Pick a token, an amount and a list of wallets, and split it equally between all of them in one transaction. No custody and no admin.",
    status: "In development",
    href: "/spread",
  },
  {
    name: "Orion Swap",
    tag: "Swap page for any token",
    text: "Open /swap?token=0x…&dex=uniswap or aerodrome to buy or sell a token in its pool, with a quote, a price-impact warning and a slippage limit. It uses the exchanges' own contracts, with no fee from ORION.",
    status: "In development",
  },
];

/** The opening of the market, step by step. There is no sale: nobody is asked to send money to the project. */
export const STEPS = [
  { title: "Deploy the token and the vesting contracts", text: "The whole supply is minted once, straight into the launcher and the vesting contracts. No personal wallet ever holds ORION." },
  { title: "The founder opens the pool", text: "With one call the launcher creates the ORION/USDC pool on Aerodrome and fills it with the founder's USDC (about 50 USD) and 1% of the supply." },
  { title: "The launcher is left empty", text: "It can be used only once and keeps nothing. The founder receives the pool's LP tokens, which are not locked in this first stage." },
  { title: "Anyone can trade", text: "From then on anybody can buy or sell ORION in the pool. The project sells nothing and promises nothing in exchange for money." },
  { title: "The rest unlocks slowly, in public", text: "Rewards, treasury, team and the liquidity reserve are released by vesting contracts, on schedules anyone can read on-chain." },
];

/** What a pool holding about 50 USDC does to the price. Exact arithmetic for x*y=k, ignoring the 0.3% fee. */
export const POOL_EXAMPLES = [
  { action: "Buy with 1 USDC", effect: "Price x1.04", received: "0.0196% of the supply" },
  { action: "Buy with 5 USDC", effect: "Price x1.21", received: "0.0909% of the supply" },
  { action: "Buy with 20 USDC", effect: "Price x1.96", received: "0.2857% of the supply" },
  { action: "Buy with 50 USDC", effect: "Price x4.00", received: "0.5000% of the supply" },
  { action: "Sell 1,000,000 ORION (10% of the pool's ORION)", effect: "Price -17%", received: "" },
];

export interface Allocation {
  name: string;
  percent: number;
  color: string;
  note: string;
}

/** PROPOSED allocation (docs/AERODROME-LAUNCH.md). Not approved. */
export const ALLOCATION: Allocation[] = [
  { name: "Community rewards", percent: 50, color: "#5cff8f", note: "Slow start over 5 years (5/20/25/30/20% by year), paid for validated activity" },
  { name: "Community treasury & ecosystem", percent: 25, color: "#4cc9f0", note: "12-month cliff, then 4-year linear vesting" },
  { name: "Team & development", percent: 15, color: "#8b7bff", note: "12-month cliff, then 4-year linear vesting" },
  { name: "Liquidity reserve", percent: 9, color: "#ffd166", note: "Linear over 3 years, meant to deepen the pool" },
  { name: "Opening pool", percent: 1, color: "#f4f4f8", note: "Paired with the founder's USDC on Aerodrome (not locked)" },
];

export const ROADMAP = [
  { phase: "Phase 1", title: "Foundations", items: ["Final tokenomics", "Legal review (Spain / EU)", "Independent security audit"], state: "now" },
  { phase: "Phase 2", title: "Launch & community", items: ["Token and vesting deployed on Base", "ORION/USDC pool opened on Aerodrome", "Public reporting of liquidity and vesting"], state: "next" },
  { phase: "Phase 3", title: "First product", items: ["Ship one product with real demand", "Rewards funded by real activity", "Anti-fraud controls"], state: "later" },
  { phase: "Phase 4", title: "Community governance", items: ["Proposals and voting", "Timelocked execution", "Reviewed governance contracts"], state: "later" },
] as const;

export const TRUST_YES = [
  "Fixed supply: the whole supply is minted once at deployment",
  "No owner, mint, burn, pause, blacklist or transfer tax in the token",
  "No personal wallet holds ORION at launch: it is minted straight into contracts",
  "Vesting schedules are enforced by public contracts, not by promises",
  "The rewards bucket cannot release faster than its slow-start schedule",
  "The launcher opens the pool only once and keeps nothing afterwards",
];

export const TRUST_NO = [
  "The opening liquidity is not locked: the founder holds the LP tokens and could remove it",
  "The pool is tiny (about 50 USD), so the price is easy to move",
  "The founder controls the vesting contracts that hold about 99% of the supply at launch",
  "Verified source code is not an independent audit",
  "Smart contracts can contain bugs; markets can fall to zero",
  "Nothing here is financial advice or a promise of returns",
];

export const FAQ = [
  {
    q: "What is ORION?",
    a: "ORION is the planned common token of a family of useful apps on Base: advertising, short links, token launches and more. The token comes first, with a very small market. Products come later, one at a time.",
  },
  {
    q: "Is there a presale?",
    a: "No. The project sells nothing and raises no money. The founder puts about 50 USD of USDC and 1% of the supply into a pool on Aerodrome, and anyone who wants ORION can buy it there like any other token.",
  },
  {
    q: "Is the liquidity locked?",
    a: "Not in this first stage. The founder holds the pool's LP tokens and could remove the liquidity at any time. A lock may come later, announced in advance. Treat the liquidity as revocable until then.",
  },
  {
    q: "Why is the pool so small?",
    a: "Because it is funded with the founder's own money, with no outside capital. With about 50 USD on each side, small trades move the price a lot, so any price you see says little about value. This is a real risk for anyone who trades.",
  },
  {
    q: "Who controls the supply?",
    a: "The token has no owner and no way to mint more. But at launch about 99% of the supply sits in vesting contracts whose beneficiary is the founder. Vesting limits how fast it can reach the market, not who decides. The addresses are published.",
  },
  {
    q: "Is the contract audited?",
    a: "Not yet. An independent audit is a precondition for anything larger than a test of the idea. This page will link to the report once it exists.",
  },
  {
    q: "Which wallet and network do I need?",
    a: "MetaMask (or a compatible wallet) on the Base network, plus USDC or ETH on Base to trade on Aerodrome. The site can add or switch the network for you.",
  },
  {
    q: "Are the tokenomics final?",
    a: "No. The allocation shown on this page is a proposal. The numbers are fixed at deployment and cannot be changed afterwards, so they will be published before that.",
  },
  {
    q: "Is it legal where I live?",
    a: "We do not know for every country. The legal classification of the token in Spain and the EU has not been reviewed. Do not trade ORION if crypto-asset trading is restricted where you live.",
  },
];

export const TOKEN_UTILITY = [
  "Rewards in Orion Ads and Orion Links",
  "Discounts or benefits across OrionApp",
  "Access to selected premium features",
  "Selected fees or launch-related functions",
  "Community governance, once a proper model exists",
];

export const TOKEN_FACTS = [
  { label: "Network", value: "Base" },
  { label: "Standard", value: "ERC-20 (OpenZeppelin)" },
  { label: "Supply", value: "1,000,000,000, fixed" },
  { label: "Decimals", value: "18" },
  { label: "Owner / mint / pause", value: "None" },
  { label: "Upgradeable", value: "No" },
];

export const VESTING = [
  { bucket: "Opening pool", schedule: "In the Aerodrome pool from the first transaction" },
  { bucket: "Liquidity reserve", schedule: "Linear over 3 years from launch" },
  { bucket: "Community rewards", schedule: "5%, 20%, 25%, 30%, 20% of the bucket in years 1 to 5" },
  { bucket: "Community treasury & ecosystem", schedule: "12-month cliff, then linear over 4 years" },
  { bucket: "Team & development", schedule: "12-month cliff, then linear over 4 years" },
];

export const LIQUIDITY_FACTS = [
  "One Aerodrome volatile pool, ORION against USDC, 0.3% trading fee.",
  "Opened once by the launcher with the founder's USDC (about 50 USD) and 10,000,000 ORION (1% of the supply).",
  "The opening price is the USDC divided by the ORION: about 0.000005 USDC per ORION.",
  "The founder receives the LP tokens. They are not locked, not burned and not held by a contract in this stage.",
  "Adding liquidity later needs USDC paired with ORION from the liquidity reserve. A lock is an option for a later, announced stage.",
];

export const LIQUIDITY_NOT = [
  "Does not guarantee the token price",
  "Does not prevent holders, including the founder, from selling",
  "Does not prevent volatility or a price collapse",
  "Does not guarantee trading volume or market depth",
  "Does not remove smart-contract or external-protocol risk",
];

export const GOVERNANCE_PHASES = [
  {
    phase: "Phase 1",
    title: "Founding operation",
    items: [
      "Founding team coordinates development and delivery",
      "Treasury in a multisig (3-of-5 proposed, signers to be announced)",
      "Public reporting of balances, material movements and progress",
      "Operational funds kept separate from user funds",
    ],
  },
  {
    phase: "Phase 2",
    title: "Community participation",
    items: [
      "Token holders submit proposals",
      "Votes on roadmap priorities, grants and budgets",
      "Published quorum, thresholds and conflict-of-interest rules",
      "Team implements within the approved framework",
    ],
  },
  {
    phase: "Phase 3",
    title: "Mature governance",
    items: [
      "Selected protocol and treasury powers move on-chain",
      "Timelocks give notice before consequential execution",
      "Any emergency powers narrow, scoped and disclosed",
      "Governance contracts independently reviewed",
    ],
  },
];

export const GOVERNANCE_RISKS = [
  "Token concentration and whale dominance",
  "Bought voting power and short-term manipulation",
  "Low participation and proposal spam",
  "Conflicts of interest and governance capture",
  "Malicious proposals and compromised signers",
];

export const PUBLISHED_ITEMS = [
  "Token contract address and verified source",
  "Network and deployment transaction",
  "Total supply (read live from the token contract) and distribution wallets",
  "A statement of the supply guarantees and how to verify them",
  "The pool address, the launcher address and the opening transaction",
  "Pool reserves and price, read live from the pool",
  "Whether the liquidity is locked, and who holds the LP tokens",
  "Treasury addresses and material transactions",
  "Every vesting contract, its beneficiary and its schedule",
  "Governance proposals and outcomes as they begin",
];

export const COMMS_RULES = [
  "We describe exactly what the code does and does not permit",
  "We separate liquidity from price stability, and say whether liquidity is locked",
  "We separate source verification from independent auditing",
  "We do not use guaranteed-return language",
  "We will not claim the project is completely safe, free of risk, or immune to rug pulls",
  "We clearly label proposals, examples and final decisions",
];

export type StepStatus = "Done" | "In progress" | "Pending";

export const ASSURANCE: { step: string; status: StepStatus }[] = [
  { step: "Formal functional specification", status: "In progress" },
  { step: "Contract states, roles, permissions and invariants defined", status: "Done" },
  { step: "Established libraries with pinned versions", status: "Done" },
  { step: "Unit, integration, invariant and adversarial tests", status: "Done" },
  { step: "Launch, vesting and rewards-schedule tests", status: "Done" },
  { step: "Pool opening tested against the real Aerodrome contracts on a Base fork", status: "Done" },
  { step: "Access control, approvals, reentrancy, rounding and external-call review", status: "In progress" },
  { step: "Independent security audit", status: "Pending" },
  { step: "Verified source and published deployment records", status: "Pending" },
  { step: "Incident-response and disclosure policy", status: "Pending" },
];

export type DecisionStatus = "Selected" | "Direction" | "Proposed" | "Open";

export const DECISIONS: { topic: string; position: string; status: DecisionStatus }[] = [
  { topic: "Project name", position: "ORION", status: "Selected" },
  { topic: "Umbrella application", position: "OrionApp", status: "Proposed" },
  { topic: "Initial network", position: "Base", status: "Selected" },
  { topic: "Future networks", position: "Architecture should allow later expansion", status: "Direction" },
  { topic: "Token standard", position: "OpenZeppelin-based ERC-20", status: "Direction" },
  { topic: "Token supply", position: "Fixed supply recommended; 1,000,000,000 as the working figure", status: "Open" },
  { topic: "Token allocation", position: "Allocation shown on this page", status: "Proposed" },
  { topic: "Token payments", position: "Hybrid ORION + USDC with ORION discounts recommended; ORION-only was the first preference", status: "Open" },
  { topic: "Funding model", position: "No presale and no fundraising; the founder seeds the pool", status: "Selected" },
  { topic: "Launch venue", position: "Aerodrome volatile pool on Base, ORION/USDC", status: "Direction" },
  { topic: "Initial liquidity", position: "About 50 USD of USDC and 1% of the supply, not locked at first", status: "Direction" },
  { topic: "Liquidity lock", position: "Optional later stage, announced in advance", status: "Open" },
  { topic: "Governance", position: "Progressive decentralisation", status: "Proposed" },
  { topic: "Sequencing", position: "Token, a small market and community before products", status: "Selected" },
  { topic: "Orion Ads / Links / Launch", position: "Product concepts", status: "Proposed" },
  { topic: "Orion Spread", position: "In development: contract deployed on Base (unaudited), interface written and tested", status: "Proposed" },
  { topic: "Orion Swap", position: "Possible future option", status: "Open" },
];

export const OPEN_QUESTIONS = [
  "Final token supply, and whether it is fixed with no future minting",
  "Final allocation and vesting schedule",
  "Whether users can pay in USDC as well as ORION",
  "How much USDC the founder puts in the pool, and when",
  "Whether the liquidity is locked, when, and by what mechanism",
  "How the liquidity reserve is paired with USDC over time",
  "Whether Aerodrome incentives are sought",
  "Which addresses hold each vesting beneficiary role at launch",
  "Legal classification, marketing and jurisdictional requirements",
  "Initial treasury signers and multisig threshold",
  "Which governance decisions are community-controlled in each phase",
  "Which product is built first after the token and community foundations",
  "How rewarded activity is validated, and by whom",
];

export const WHITEPAPER = {
  href: "/whitepaper.pdf",
  filename: "ORION-Whitepaper-v0.2.pdf",
  version: "v0.2 (draft)",
  label: "Whitepaper",
} as const;

/** Contracts that are already deployed and published (everything else is still to be deployed). */
export const DEPLOYED = {
  spread: { chainId: 8453, address: "0x15E838A0916eB948A9Ee3e1Be5a968c395F88174", tx: "0xd62dfc3ea305d4c9a8984f304d33ab962b245daa8132298e97895de5f3f4a8d8" },
} as const;

/** Where the site lives. The permanent domain is verifyorion.com; the pages.dev address is the Cloudflare default. */
export const SITE = {
  domain: "verifyorion.com",
  url: "https://verifyorion.com",
  pagesDev: "https://verifyorion.pages.dev",
  cloudflareProject: "verifyorion",
} as const;

/** Public source code and security contact. */
export const REPO = {
  url: "https://github.com/JorgeRZT/OrionHub",
  security: "https://github.com/JorgeRZT/OrionHub/security/advisories/new",
} as const;

/** ORION supply: what the contract guarantees and how anyone can verify it. */
export const FIXED_SUPPLY_TOKENS = 1_000_000_000n;

export const SUPPLY_GUARANTEES = [
  { title: "No owner", text: "The token contract has no owner or administrator of any kind. Nobody can change it." },
  { title: "No minting", text: "There is no mint function. The whole supply is created once, inside the constructor, at deployment." },
  { title: "No burning", text: "There is no burn function either, so the supply cannot shrink." },
  { title: "No upgrades", text: "It is not a proxy and has no upgrade function: the code at the address is the code for good." },
  { title: "No pause, blacklist or tax", text: "Nobody can freeze a wallet, block transfers or take a cut of them." },
  { title: "A fixed amount", text: "1,000,000,000 ORION, enforced in the constructor: deployment fails unless the minted total is exactly that." },
];

export const SUPPLY_VERIFY = [
  "Read totalSupply() on the block explorer: it must be 1,000,000,000 and it can never change.",
  "Open the verified source: besides the standard ERC-20 and permit functions there is nothing else.",
  "Run the tests: the repository checks that the token exposes no mint, burn, owner, upgrade, pause or blacklist function, that its code has no proxy footprint, and that no sequence of transfers, approvals or permits can change the supply.",
  "Always confirm that the token address you interact with is the one published on the project website.",
];

/** Opening of the market. These are the planned figures, not live data. */
export const LAUNCH = {
  exchange: "Aerodrome",
  usdc: 50,
  orionInPool: 10_000_000,
  openingPrice: "0.000005",
  feePercent: 0.3,
} as const;

/** Aerodrome pool factory and the native USDC on Base: public, used to find the pool on-chain. */
export const AERODROME = {
  poolFactory: "0x420DD381b31aEf6683db6B902084cB0FFECe40Da",
  usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  swapUrl: "https://aerodrome.finance/swap",
} as const;
