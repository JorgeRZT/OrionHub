/** Static site copy and data. Kept separate so it can be tested and edited without touching components. */

/** Header navigation. Kept short on purpose; every section is also listed in the footer. */
export const NAV = [
  { id: "presale", label: "Presale" },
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
      { id: "how", label: "How the presale works" },
      { id: "tokenomics", label: "Tokenomics" },
      { id: "roadmap", label: "Roadmap" },
      { id: "faq", label: "FAQ" },
    ],
  },
  {
    title: "Trust",
    links: [
      { id: "liquidity", label: "Genesis liquidity" },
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
  "Refundable presale",
  "Liquidity locked by code",
  "Permissionless finalisation",
  "Built on Base",
  "No hidden mint",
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
    tag: "Safer token launches",
    text: "A launchpad with verifiable protections: constrained supply, disclosed vesting and locked liquidity by default.",
    status: "Concept",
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
    tag: "Swap interface",
    text: "Built on established liquidity infrastructure instead of a new AMM, and only if there is a clear reason to.",
    status: "Future option",
  },
];

export const STEPS = [
  { title: "Contribute USDC", text: "Connect MetaMask on Base and contribute within the per-wallet limits. Your contribution is held by the contract." },
  { title: "Change your mind? Withdraw", text: "While the sale is live you can take your full contribution back at any time." },
  { title: "The sale ends", text: "If the minimum target is met, the sale can be finalised. If not, everyone can get a full refund, with no fee and no deadline." },
  { title: "Liquidity gets locked", text: "Anyone can finalise. The contract creates the ORION/USDC pool and hands the position to a locker that cannot release it." },
  { title: "Claim your ORION", text: "After finalisation each contributor claims exactly the ORION they bought at the presale price." },
];

export interface Allocation {
  name: string;
  percent: number;
  color: string;
  note: string;
}

/** PROPOSED allocation from the tokenomics spec. Not approved. */
export const ALLOCATION: Allocation[] = [
  { name: "Community rewards", percent: 25, color: "#5cff8f", note: "Emitted over 4 years to Ads / Links participants" },
  { name: "Team & development", percent: 20, color: "#8b7bff", note: "12-month cliff, then 3-year linear vesting" },
  { name: "Presale", percent: 15, color: "#ffd166", note: "Sold at a fixed price in USDC" },
  { name: "Community treasury", percent: 15, color: "#4cc9f0", note: "6-month cliff, then 3-year linear vesting" },
  { name: "Ecosystem & partners", percent: 15, color: "#ff7eb6", note: "24-month linear vesting" },
  { name: "Genesis liquidity", percent: 10, color: "#f4f4f8", note: "Locked permanently in the pool (ceiling)" },
];

export const ROADMAP = [
  { phase: "Phase 1", title: "Foundations", items: ["Final tokenomics", "Legal review (Spain / EU)", "Independent security audit"], state: "now" },
  { phase: "Phase 2", title: "Presale & community", items: ["Refundable presale on Base", "Genesis liquidity locked", "Public treasury reporting"], state: "next" },
  { phase: "Phase 3", title: "First product", items: ["Ship one product with real demand", "Rewards funded by real activity", "Anti-fraud controls"], state: "later" },
  { phase: "Phase 4", title: "Community governance", items: ["Proposals and voting", "Timelocked execution", "Reviewed governance contracts"], state: "later" },
] as const;

export const TRUST_YES = [
  "Fixed supply: the whole supply is minted once at deployment",
  "No owner, mint, burn, pause, blacklist or transfer tax in the token",
  "Presale state is derived from time and totals: no admin switch",
  "Finalisation is callable by anyone and takes no parameters",
  "Genesis liquidity sits in a locker with no withdraw function",
  "Treasury, vesting and allocations published before the sale",
];

export const TRUST_NO = [
  "Locked liquidity does not guarantee a price or protect against selling",
  "Verified source code is not an independent audit",
  "Smart contracts can contain bugs; markets can fall to zero",
  "Nothing here is financial advice or a promise of returns",
];

export const FAQ = [
  {
    q: "What is ORION?",
    a: "ORION is the planned common token of a family of useful apps on Base: advertising, short links, token launches and more. The presale is the first step. Products come later, one at a time.",
  },
  {
    q: "Can I get my money back?",
    a: "Yes. While the presale is live you can leave at any moment and get 100% of the USDC you deposited back, with no fee and no penalty: one click on \"Withdraw contribution\". If the presale fails (the minimum target is not reached, or finalisation stays blocked for the whole emergency window after the end, proposed at one year), every contributor can also refund in full, with no fee and no deadline. The one case where you cannot exit is a presale that has ended successfully: at that point the funds have already been used to create the locked liquidity, and you receive your ORION instead.",
  },
  {
    q: "What stops the team from taking the liquidity?",
    a: "The Genesis liquidity position is held by a locker contract with no function to withdraw it, and finalisation is public and takes no parameters. You can verify this in the open-source contracts. It does not protect the price of ORION.",
  },
  {
    q: "Is the contract audited?",
    a: "Not yet. An independent audit is a precondition for mainnet. This page will link to the report once it exists.",
  },
  {
    q: "Which wallet and network do I need?",
    a: "MetaMask (or a compatible wallet) on the Base network, plus USDC on Base. The site can add or switch the network for you.",
  },
  {
    q: "Are the tokenomics final?",
    a: "No. The allocation shown on this page is a proposal. Final numbers will be published and frozen before the presale opens.",
  },
  {
    q: "Who can take part?",
    a: "Eligibility depends on your jurisdiction and is being reviewed with legal counsel for Spain and the EU. Do not contribute if crypto-asset offerings are restricted where you live.",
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
  { bucket: "Presale", schedule: "Claimable by buyers after finalisation, no deadline" },
  { bucket: "Genesis liquidity", schedule: "Locked permanently in the pool position" },
  { bucket: "Community rewards", schedule: "Linear over 4 years" },
  { bucket: "Community treasury", schedule: "6-month cliff, then linear over 3 years" },
  { bucket: "Team & development", schedule: "12-month cliff, then linear over 3 years" },
  { bucket: "Ecosystem & partners", schedule: "Linear over 2 years" },
];

export const PRESALE_STATES = [
  { name: "Pending", text: "Before the start time. Nothing can be contributed." },
  { name: "Active", text: "Contributions open. Full withdrawals allowed." },
  { name: "Finalizable", text: "Ended with the minimum met. Anyone can finalise." },
  { name: "Finalized", text: "Liquidity locked. Buyers can claim ORION." },
  { name: "Failed", text: "Minimum missed, or not finalised within the emergency window. Full refunds." },
];

export const LIQUIDITY_FLOW = [
  "Permissionless finalisation is triggered by anyone.",
  "The agreed share of the USDC raised and the matching ORION create the Genesis pool position.",
  "The position is handed to a locker contract that has no withdraw function.",
  "Pool and position identifiers are published on this page.",
  "Any future liquidity uses separate, separately funded positions that cannot touch the Genesis one.",
];

export const LIQUIDITY_NOT = [
  "Does not guarantee the token price",
  "Does not prevent holders from selling",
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
      "Operational funds kept separate from user and presale funds",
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
  "Presale target, cap, status and final outcome",
  "Presale terms and refund status",
  "Liquidity pool and position identifiers",
  "Amounts committed to Genesis liquidity and proof of the lock",
  "Treasury addresses and material transactions",
  "Vesting schedules and unlock information",
  "Governance proposals and outcomes as they begin",
];

export const COMMS_RULES = [
  "We describe exactly what the code does and does not permit",
  "We separate locked liquidity from price stability",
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
  { step: "Presale success, failure, refund and repeated-finalisation tests", status: "Done" },
  { step: "Liquidity creation and irreversible lock tested against real Uniswap v3", status: "Done" },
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
  { topic: "Presale", position: "Refundable if the minimum target is not met", status: "Direction" },
  { topic: "Presale finalisation", position: "Permissionless once all conditions are met", status: "Direction" },
  { topic: "Genesis liquidity", position: "Permanently immutable, no migration or withdrawal", status: "Direction" },
  { topic: "Future liquidity", position: "Additional, separately funded positions allowed", status: "Direction" },
  { topic: "Genesis trading fees", position: "Collectable to the treasury at a fixed address, principal never reachable", status: "Open" },
  { topic: "Governance", position: "Progressive decentralisation", status: "Proposed" },
  { topic: "Sequencing", position: "Token, presale and community before products", status: "Selected" },
  { topic: "Orion Ads / Links / Launch", position: "Product concepts", status: "Proposed" },
  { topic: "Orion Spread", position: "In development: contract deployed on Base (unaudited), interface written and tested", status: "Proposed" },
  { topic: "Orion Swap", position: "Possible future option", status: "Open" },
];

export const OPEN_QUESTIONS = [
  "Final token supply, and whether it is fixed with no future minting",
  "Final allocation and vesting schedule",
  "Whether users can pay in USDC as well as ORION",
  "Presale minimum, maximum, price, dates and refund terms",
  "The exact event that ends the refund window",
  "Which asset is paired with ORION in Genesis liquidity",
  "Which Uniswap version and position-management contracts are used",
  "The exact irreversible mechanism that locks the Genesis principal",
  "Whether Genesis fees can be collected, and by whom",
  "Legal classification, offering, marketing and jurisdictional requirements",
  "Initial treasury signers and multisig threshold",
  "Which governance decisions are community-controlled in each phase",
  "Which product is built first after the token and community foundations",
];

export const WHITEPAPER = {
  href: "/whitepaper.pdf",
  filename: "ORION-Whitepaper-v0.1.pdf",
  version: "v0.1 (draft)",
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
