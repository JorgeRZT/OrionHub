// @vitest-environment node
import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS build script
import { buildHtml, renderBody, slug } from "../../scripts/build-whitepaper.mjs";
// @ts-expect-error plain JS build script
import { buildHeaders } from "../../scripts/headers.mjs";
import { ALLOCATION, ASSURANCE, DECISIONS, DEPLOYED, FAQ, OPEN_QUESTIONS, SUPPLY_GUARANTEES, SUPPLY_VERIFY, WHITEPAPER } from "../content";

const root = resolve(__dirname, "../..");
const md = readFileSync(resolve(root, "../ORION_Whitepaper_v0.1.md"), "utf8");

function section(title: string): string {
  const start = md.indexOf(title);
  expect(start, `section "${title}" not found`).toBeGreaterThan(-1);
  const next = md.indexOf("\n## ", start + title.length);
  return md.slice(start, next === -1 ? undefined : next);
}

function tableRows(block: string): string[][] {
  return block
    .split("\n")
    .filter((l) => l.startsWith("|") && !/^\|[\s:|-]+\|$/.test(l))
    .map((l) => l.split("|").slice(1, -1).map((c) => c.trim().replace(/\*\*/g, "")));
}

describe("whitepaper source", () => {
  it("has the 16 numbered sections and both appendices, in order", () => {
    const headings = [...md.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
    const numbered = headings.filter((h) => /^\d+\./.test(h));
    expect(numbered).toHaveLength(16);
    expect(numbered.map((h) => parseInt(h))).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(headings).toContain("Appendix A. Presale worked examples");
    expect(headings).toContain("Appendix B. Contract overview");
  });

  it("opens with a clear status and notice", () => {
    expect(md).toMatch(/\*\*Version\*\* \| 0\.1/);
    expect(md).toMatch(/Draft for discussion\. Not final, not audited, not legally reviewed/);
    expect(md).toMatch(/not an offer or solicitation/i);
    expect(md).toMatch(/nor financial, legal or tax advice/i);
  });

  it("never makes absolute safety or return claims", () => {
    expect(md).not.toMatch(/100% (safe|secure)|risk[- ]free|rug[- ]?proof|guaranteed (return|profit)|will (moon|pump)|get rich/i);
  });

  it("names Orion correctly as a constellation", () => {
    expect(md).toMatch(/recognisable constellations/);
    expect(md).not.toMatch(/galaxy/i);
  });

  it("states the refund rules exactly as the contract implements them", () => {
    const s = section("### 6.4 Refund rules");
    expect(s).toMatch(/While the presale is live \(Active\)[^.]*at any moment, with no fee and no penalty/);
    expect(s).toMatch(/If the presale fails[^.]*no fee and no deadline/);
    expect(s).toMatch(/Once the presale has ended successfully[^.]*withdrawals and refunds are closed/);
    expect(s).toMatch(/one case in which a participant cannot exit/);
  });

  it("does not claim an audit or legal clearance that does not exist", () => {
    expect(md).toMatch(/Independent security audit \| \*\*Pending\*\*/);
    expect(md).toMatch(/not audited at the date of this draft/i);
    expect(md).toMatch(/A refundable presale is \*\*not automatically compliant\*\*/);
    expect(md).toMatch(/An allowlist is \*\*not implemented\*\*/);
  });

  it("lists the known limitations of the current design", () => {
    const s = section("### 10.3 Known limitations");
    for (const k of ["Pool price griefing", "Single treasury payout", "No allowlist", "Dependence on external protocols"]) {
      expect(s).toContain(k);
    }
  });
});

describe("whitepaper is consistent with the website and the contracts", () => {
  it("allocation table matches the website: percentages, total and token amounts", () => {
    const rows = tableRows(section("### 5.3 Proposed allocation")).slice(1);
    const body = rows.filter((r) => !/^Total/.test(r[0]));
    expect(body.map((r) => parseInt(r[1])).sort((a, b) => b - a)).toEqual(ALLOCATION.map((a) => a.percent).sort((a, b) => b - a));
    expect(body.reduce((a, r) => a + Number(r[2].replace(/,/g, "")), 0)).toBe(1_000_000_000);
    expect(body.reduce((a, r) => a + parseInt(r[1]), 0)).toBe(100);
    for (const r of body) expect(Number(r[2].replace(/,/g, "")) / 1_000_000_000 * 100).toBe(parseInt(r[1]));
  });

  it("presale parameters match the deployed defaults", () => {
    const rows = Object.fromEntries(tableRows(section("### 6.2 Parameters")).slice(1).map((r) => [r[0], r[1]]));
    expect(rows["Price"]).toMatch(/0\.002 USDC per ORION/);
    expect(rows["Price"]).toMatch(/2,000,000 USDC/);
    expect(rows["Minimum target (soft cap)"]).toBe("100,000 USDC");
    expect(rows["Maximum (hard cap)"]).toBe("300,000 USDC");
    expect(rows["Per-wallet limits"]).toBe("50 to 5,000 USDC");
    expect(rows["Finalisation window"]).toMatch(/365 days after the end/);
    expect(rows["Finalisation window"]).toMatch(/emergency valve/);
    expect(rows["Finalisation window"]).toMatch(/not a deadline for buyers/);
    expect(rows["Duration"]).toMatch(/^90 days/);
    expect(rows["Liquidity share of proceeds"]).toBe("60%");
    expect(rows["Treasury share of proceeds"]).toBe("40%");
  });

  it("worked examples equal what the contract logic computes", () => {
    const price = 2000n; // USDC base units per 1e18 ORION
    const tokensFor = (usdc: bigint) => (usdc * 10n ** 18n) / price;
    const presaleBalance = 250_000_000n * 10n ** 18n;
    const expected = (raisedUsdc: bigint) => {
      const raised = raisedUsdc * 10n ** 6n;
      const lpUsdc = (raised * 6000n) / 10_000n;
      const sold = tokensFor(raised);
      const lpOrion = tokensFor(lpUsdc);
      return {
        sold: sold / 10n ** 18n,
        lpUsdc: lpUsdc / 10n ** 6n,
        lpOrion: lpOrion / 10n ** 18n,
        treasury: (raised - lpUsdc) / 10n ** 6n,
        leftover: (presaleBalance - sold - lpOrion) / 10n ** 18n,
      };
    };
    const rows = tableRows(section("## Appendix A. Presale worked examples")).slice(1);
    const col = (i: number) => rows.map((r) => BigInt(r[i].replace(/,/g, "")));
    for (const [idx, raised] of [[1, 100_000n], [2, 300_000n]] as const) {
      const e = expected(raised);
      expect(col(idx)).toEqual([e.sold, e.lpUsdc, e.lpOrion, e.treasury, e.leftover]);
    }
  });

  it("decisions register matches the website, status by status", () => {
    const rows = tableRows(section("### 15.1 Register")).slice(1);
    expect(rows).toHaveLength(DECISIONS.length);
    expect(rows.map((r) => r[2])).toEqual(DECISIONS.map((d) => d.status));
  });

  it("has the same open questions as the website", () => {
    const block = section("### 15.2 Open questions");
    const items = [...block.matchAll(/^\d+\. (.+)$/gm)];
    expect(items).toHaveLength(OPEN_QUESTIONS.length);
  });

  it("assurance checklist matches the website, status by status", () => {
    const rows = tableRows(section("### 10.2 Assurance checklist")).slice(1);
    expect(rows.map((r) => r[1])).toEqual(ASSURANCE.map((a) => a.status));
  });

  it("answers the refund question like the website FAQ (same 'any moment' promise and the same exception)", () => {
    const faq = FAQ.find((f) => f.q === "Can I get my money back?")!;
    for (const needle of [/at any moment/i, /no fee and no penalty/i, /ended successfully/i, /locked liquidity/i]) {
      expect(faq.a).toMatch(needle);
      expect(md).toMatch(needle);
    }
  });
});

describe("no time pressure on buyers", () => {
  it("the whitepaper no longer presents 30 days as a limit anywhere", () => {
    expect(md).not.toMatch(/30 days|30-day/);
  });

  it("explains that the emergency window is not a deadline for buyers", () => {
    expect(section("### 6.5 Permissionless finalisation")).toMatch(/not a deadline for buyers/);
    expect(section("### 6.3 Lifecycle")).toMatch(/emergency window/);
  });

  it("keeps the safety valve: refunds open if finalisation never happens", () => {
    expect(section("### 6.5 Permissionless finalisation")).toMatch(/refunds open/);
    expect(section("### 6.5 Permissionless finalisation")).toMatch(/Funds cannot be stuck/);
  });
});

describe("ORION supply guarantees in the whitepaper", () => {
  const sec = () => section("### 4.5 Supply guarantees");

  it("states that nobody, including the team, can change the supply", () => {
    expect(sec()).toMatch(/Nobody, including the team, can create more ORION, destroy any, or change the token/);
  });

  it("lists exactly the guarantees the website shows, with the same wording", () => {
    const rows = tableRows(sec()).slice(1);
    expect(rows.map((r) => r[0])).toEqual(SUPPLY_GUARANTEES.map((g) => g.title));
    expect(rows.map((r) => r[1])).toEqual(SUPPLY_GUARANTEES.map((g) => g.text));
  });

  it("explains how to verify it, step by step, as the website does", () => {
    const plain = sec().replace(/`/g, ""); // the Markdown wraps code in backticks, the website does not
    for (const step of SUPPLY_VERIFY) expect(plain).toContain(step);
  });

  it("is honest: it describes the contract in the repository and the audit is still pending", () => {
    expect(sec()).toMatch(/not a substitute for an independent audit, which is still pending/);
  });

  it("is reflected in the token facts, the publication list and the live supply read-out", () => {
    expect(section("### 5.2 Token facts")).toMatch(/Supply changes after deployment \| None possible: no mint, no burn, no owner, no upgrade/);
    expect(section("### 9.1 What will be published")).toMatch(/Total supply \(read live from the token contract\)/);
    expect(sec()).toMatch(/reads `totalSupply\(\)` live/);
  });

  it("does not claim the contract is immune to every risk", () => {
    expect(sec()).not.toMatch(/unhackable|impossible to hack|100% secure|completely safe/i);
  });
});

describe("Orion Spread in the documents", () => {
  const sec = () => section("### 3.4 Orion Spread");

  it("is described in the whitepaper with its design intentions and challenges", () => {
    expect(sec()).toMatch(/split \*\*equally\*\*/);
    expect(sec()).toMatch(/remainder[^.]*returned to the sender/i);
    expect(sec()).toMatch(/Non-custodial/);
    expect(sec()).toMatch(/address poisoning/i);
    expect(sec()).toMatch(/Preview before signing/);
  });

  it("is honest about its real status: deployed on Base but not audited", () => {
    expect(sec()).toMatch(/Status: in development/);
    expect(sec()).toContain(`deployed on Base at \`${DEPLOYED.spread.address}\``);
    expect(sec()).toContain(DEPLOYED.spread.tx);
    expect(sec()).toMatch(/has not been audited, so anyone using it does so at their own risk/);
    expect(sec()).not.toMatch(/not deployed to mainnet/);
    expect(md).toMatch(/Orion Spread is in development/);
    expect(md).not.toMatch(/No contract has been written for it yet/);
  });

  it("documents the implemented limits and behaviour", () => {
    expect(sec()).toMatch(/Up to 300 recipients per transaction/);
    expect(sec()).toMatch(/whole transaction reverts and nothing moves/);
    expect(sec()).toMatch(/Duplicate addresses are not filtered on-chain/);
    expect(sec()).toMatch(/no owner, no administrator, no fee and no upgradeability/);
  });

  it("keeps Orion Swap as the following product and updates the staged-build sentence", () => {
    expect(md).toContain("### 3.5 Orion Swap");
    expect(md).toMatch(/Orion Launch, Orion Spread and Orion Swap will not be built simultaneously/);
  });

  it("has its own line in the decisions register and in the contract overview", () => {
    expect(md).toMatch(/\| Orion Spread \| In development: contract deployed on Base \(unaudited\), interface written and tested \| Proposed \|/);
    expect(md).toMatch(/\*\*OrionSpread\*\* \| Equal-split bulk distribution/);
  });

  it("is also in the master project document with the same status", () => {
    const master = readFileSync(resolve(root, "../ORION_Master_Project_Document_v0.1.md"), "utf8");
    expect(master).toMatch(/### 3\.5 Orion Spread/);
    expect(master).toMatch(/Status: in development/);
    expect(master).toContain(DEPLOYED.spread.address);
    expect(master).not.toMatch(/No contract has been written/);
  });

  it("the published address is the same in the whitepaper, the README and the public configuration example", () => {
    const readme = readFileSync(resolve(root, "../README.md"), "utf8");
    const env = readFileSync(resolve(root, ".env.example"), "utf8");
    for (const [name, text] of [["whitepaper", md], ["readme", readme], ["env", env]] as const) {
      expect(text, name).toContain(DEPLOYED.spread.address);
    }
    expect(md).toMatch(/other contracts are not deployed yet/);
  });

  it("the limit documented in the whitepaper is the limit of the contract and of the website", () => {
    const solidity = readFileSync(resolve(root, "../contracts/src/OrionSpread.sol"), "utf8");
    expect(solidity).toMatch(/MAX_RECIPIENTS = 300;/);
  });
});

describe("PDF build", () => {
  it("slugs headings predictably", () => {
    expect(slug("1. Abstract")).toBe("1-abstract");
    expect(slug("Appendix A. Presale worked examples")).toBe("appendix-a-presale-worked-examples");
  });

  it("gives headings ids and links every contents entry to its section", () => {
    const html = renderBody(md);
    expect(html).toContain('<h2 id="1-abstract">1. Abstract</h2>');
    const contents = html.match(/<h2 id="contents">Contents<\/h2>\s*<ol>([\s\S]*?)<\/ol>/)![1];
    const links = [...contents.matchAll(/<a href="#([^"]+)">/g)].map((m) => m[1]);
    expect(links).toHaveLength(16);
    for (const id of links) expect(html, id).toContain(`id="${id}"`);
  });

  it("produces a cover, keeps the front matter together and drops the empty table header", () => {
    const html = buildHtml(md);
    expect(html).toContain('class="cover"');
    expect(html).toContain('class="front"');
    const front = html.match(/<div class="front">([\s\S]*?)<h2 id="contents">/)![1];
    expect(front).not.toContain("<thead>");
    expect(front).toContain("Version");
    expect(html).not.toContain("<script");
  });
});

describe("PDF deliverable", () => {
  const pdfPath = resolve(root, "public/whitepaper.pdf");

  it("exists, is a real PDF and is reasonably sized", () => {
    expect(existsSync(pdfPath)).toBe(true);
    const buf = readFileSync(pdfPath);
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(buf.subarray(-1024).toString("latin1")).toContain("%%EOF");
    expect(statSync(pdfPath).size).toBeGreaterThan(100_000);
    expect(statSync(pdfPath).size).toBeLessThan(5_000_000);
  });

  it("is served at the stable URL the website links to", () => {
    expect(WHITEPAPER.href).toBe("/whitepaper.pdf");
    expect(WHITEPAPER.filename).toMatch(/^ORION-Whitepaper-v\d+\.\d+\.pdf$/);
  });

  it("is not wrapped in the strict CSP that can break the browser's PDF viewer", () => {
    const h = buildHeaders({});
    expect(h).toMatch(/\/\*\.pdf\n\s+! Content-Security-Policy/);
    expect(h.split("\n/*\n")[0] + h).toContain("Content-Security-Policy: default-src 'none'");
  });

  it("can be regenerated with an npm script", () => {
    const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
    expect(pkg.scripts.whitepaper).toContain("build-whitepaper");
  });
});
