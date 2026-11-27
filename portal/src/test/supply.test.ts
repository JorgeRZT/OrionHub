// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { FIXED_SUPPLY_TOKENS, SUPPLY_GUARANTEES, SUPPLY_VERIFY } from "../content";

const artifactPath = resolve(__dirname, "../../../contracts/out/OrionToken.sol/OrionToken.json");
const source = readFileSync(resolve(__dirname, "../../../contracts/src/OrionToken.sol"), "utf8");

/** Everything an ERC-20 + EIP-2612 permit + EIP-712 token legitimately exposes, plus the supply constant. */
const ALLOWED_FUNCTIONS = [
  "name", "symbol", "decimals", "totalSupply", "balanceOf", "transfer", "transferFrom", "approve", "allowance",
  "permit", "nonces", "DOMAIN_SEPARATOR", "eip712Domain", "TOTAL_SUPPLY",
];

describe.skipIf(!existsSync(artifactPath))("the compiled ORION token cannot alter its supply", () => {
  const abi = JSON.parse(readFileSync(artifactPath, "utf8")).abi as { type: string; name?: string; stateMutability?: string }[];
  const functions = abi.filter((e) => e.type === "function");

  it("exposes only the standard ERC-20 / permit functions and nothing else", () => {
    expect(functions.map((f) => f.name).sort()).toEqual([...ALLOWED_FUNCTIONS].sort());
  });

  it("has no function that could mint, burn, own, upgrade, pause or blacklist, by name", () => {
    const forbidden = /mint|burn|owner|admin|role|upgrade|implementation|initialize|pause|blacklist|blocklist|freeze|tax|fee|rebase|snapshot|setSupply|withdraw|rescue|sweep/i;
    for (const f of functions) expect(f.name, f.name).not.toMatch(forbidden);
  });

  it("only the transfers, approvals and permits can change state", () => {
    const writes = functions.filter((f) => f.stateMutability !== "view" && f.stateMutability !== "pure").map((f) => f.name);
    expect(writes.sort()).toEqual(["approve", "permit", "transfer", "transferFrom"]);
  });

  it("is not payable and has no fallback or receive function", () => {
    expect(abi.some((e) => e.type === "fallback" || e.type === "receive")).toBe(false);
    expect(abi.some((e) => e.stateMutability === "payable")).toBe(false);
  });

  it("can only be created by a constructor that mints the whole supply once", () => {
    const ctor = abi.find((e) => e.type === "constructor");
    expect(ctor).toBeDefined();
    expect(source).toMatch(/TOTAL_SUPPLY = 1_000_000_000 ether;/);
    expect(source).toMatch(/if \(minted != TOTAL_SUPPLY\) revert WrongTotalSupply\(minted\)/);
    expect(source.match(/_mint\(/g)?.length).toBe(1); // a single mint call, inside the constructor loop
    expect(source).not.toMatch(/function\s+\w*(mint|burn)\w*/i);
  });
});

describe("the source of the token", () => {
  it("inherits nothing that adds privileges", () => {
    const inherits = source.match(/contract OrionToken is ([^{]+)\{/)![1].split(",").map((x) => x.trim());
    expect(inherits).toEqual(["ERC20", "ERC20Permit"]);
    expect(source).not.toMatch(/Ownable|AccessControl|Pausable|ERC20Burnable|ERC20Capped|ERC1967|UUPS|Initializable|ERC20Votes|ERC20FlashMint/);
  });

  it("the fixed supply on the website is the one in the contract", () => {
    expect(FIXED_SUPPLY_TOKENS).toBe(1_000_000_000n);
  });

  it("the verification steps do not oversell: they mention the verified source and the published address", () => {
    expect(SUPPLY_VERIFY.join(" ")).toMatch(/verified source/);
    expect(SUPPLY_VERIFY.join(" ")).toMatch(/token address you interact with is the one published/);
    expect(SUPPLY_GUARANTEES.map((g) => g.title)).toEqual([
      "No owner", "No minting", "No burning", "No upgrades", "No pause, blacklist or tax", "A fixed amount",
    ]);
  });
});
