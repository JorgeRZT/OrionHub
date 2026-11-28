import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BASE, LOCAL } from "../lib/chains";
import type { AppConfig } from "../lib/config";
import {
  ALLOCATION, ASSURANCE, DECISIONS, FAQ, FOOTER_GROUPS, NAV, OPEN_QUESTIONS, POOL_EXAMPLES, PRODUCTS, ROADMAP, STEPS,
  VESTING,
} from "../content";
import { ADDR } from "./helpers";

const api = vi.hoisted(() => ({ findPool: vi.fn(), loadPool: vi.fn() }));
vi.mock("../lib/pool", async (orig) => ({ ...(await orig<typeof import("../lib/pool")>()), ...api }));
import App from "../App";

const config: AppConfig = { chain: LOCAL, rpcUrl: "http://127.0.0.1:8545" };

function page() {
  return render(<App config={config} pollMs={0} />);
}

describe("site structure", () => {
  it("has header, main and footer landmarks", () => {
    page();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });

  it("has exactly one h1 and a hero call to action", () => {
    page();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("link", { name: /see the launch/i })).toHaveAttribute("href", "#launch");
    expect(screen.getByRole("link", { name: /read the idea/i })).toHaveAttribute("href", "#vision");
  });

  it("every navigation and footer link points to an existing section", () => {
    const { container } = page();
    const ids = new Set([...container.querySelectorAll("section[id]")].map((s) => s.id));
    for (const n of NAV) expect(ids.has(n.id), `header: #${n.id}`).toBe(true);
    for (const g of FOOTER_GROUPS) for (const l of g.links) expect(ids.has(l.id), `footer: #${l.id}`).toBe(true);
    expect(ids.size).toBeGreaterThanOrEqual(12);
  });

  it("covers every topic of the master document", () => {
    page();
    for (const heading of [
      /no presale\. a small market/i, /one token\. a family of useful apps/i, /products, one stage at a time/i,
      /how the launch works/i, /a fixed supply, by design/i, /a very small market, not locked/i,
      /decentralisation in three steps/i, /progressive, and honest about order/i, /^transparency$/i,
      /specific commitments/i, /decisions & open questions/i, /questions, answered/i,
    ]) {
      expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
    }
  });

  it("opens and closes the mobile menu", async () => {
    page();
    const btn = screen.getByRole("button", { name: /menu/i });
    expect(btn).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(btn);
    expect(btn).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", { name: "Roadmap" }));
    expect(btn).toHaveAttribute("aria-expanded", "false");
  });
});

describe("content integrity", () => {
  it("proposed allocation adds up to 100%", () => {
    expect(ALLOCATION.reduce((a, x) => a + x.percent, 0)).toBe(100);
    expect(new Set(ALLOCATION.map((a) => a.color)).size).toBe(ALLOCATION.length);
  });

  it("has a vesting line for every allocation bucket", () => {
    expect(VESTING.length).toBe(ALLOCATION.length);
  });

  it("the tokenomics are labelled as a proposal", () => {
    page();
    expect(screen.getByText(/proposed allocation, not final/i)).toBeInTheDocument();
    expect(screen.getByText(/payments are still an open decision/i)).toBeInTheDocument();
  });

  it("the launch has five steps and the pool table is exact x*y=k arithmetic", () => {
    expect(STEPS.length).toBe(5);
    // pool of 50 USDC: buying with a USDC multiplies the price by (1 + a/50)^2 and takes a/(50+a) of the pool's ORION
    const buys = POOL_EXAMPLES.filter((e) => e.action.startsWith("Buy"));
    expect(buys).toHaveLength(4);
    for (const [i, a] of [1, 5, 20, 50].entries()) {
      expect(buys[i].effect).toBe(`Price x${((1 + a / 50) ** 2).toFixed(2)}`);
      expect(buys[i].received).toBe(`${((a / (50 + a)) * 1 * 100 * 0.01).toFixed(4)}% of the supply`);
    }
    expect(POOL_EXAMPLES.at(-1)!.effect).toBe(`Price -${Math.round((1 - (1 / 1.1) ** 2) * 100)}%`);
  });

  it("the page shows the pool table and says the liquidity is not locked", () => {
    page();
    expect(within(screen.getByTestId("pool-examples")).getAllByRole("row")).toHaveLength(POOL_EXAMPLES.length + 1);
    expect(screen.getByRole("note")).toHaveTextContent(/not locked/i);
    expect(screen.getByRole("note")).toHaveTextContent(/about 50 USD/i);
  });

  it("roadmap has one phase in progress and four phases", () => {
    expect(ROADMAP).toHaveLength(4);
    expect(ROADMAP.filter((r) => r.state === "now")).toHaveLength(1);
  });

  it("the decisions register keeps the open items open", () => {
    const open = DECISIONS.filter((d) => d.status === "Open").map((d) => d.topic);
    expect(open).toEqual(expect.arrayContaining(["Token supply", "Token payments", "Liquidity lock"]));
    expect(OPEN_QUESTIONS).toHaveLength(13);
    expect(new Set(DECISIONS.map((d) => d.topic)).size).toBe(DECISIONS.length);
  });

  it("the assurance checklist does not claim an audit that has not happened", () => {
    expect(ASSURANCE.find((a) => a.step === "Independent security audit")?.status).toBe("Pending");
    page();
    expect(screen.getByText(/audit report: pending/i)).toBeInTheDocument();
  });
});

describe("products section layout", () => {
  it("shows the products in two rows: three above and the rest below", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const css = readFileSync(resolve(__dirname, "../styles.css"), "utf8");
    expect(css).toMatch(/\.g-products \{ grid-template-columns: repeat\(6, 1fr\); \}/);
    expect(css).toMatch(/\.g-products > \.tile \{ grid-column: span 2; \}/); // 3 per row
    expect(css).toMatch(/\.g-products > \.tile:nth-child\(n\+4\) \{ grid-column: span 3; \}/); // 2 wider cards below
    expect(PRODUCTS).toHaveLength(5);
  });
});

describe("Orion Spread", () => {
  it("is part of the product family, before the Swap option", () => {
    const names = PRODUCTS.map((p) => p.name);
    expect(names).toEqual(["Orion Ads", "Orion Links", "Orion Launch", "Orion Spread", "Orion Swap"]);
    expect(PRODUCTS.find((p) => p.name === "Orion Spread")).toMatchObject({
      status: "In development", tag: "Bulk token distribution", href: "/spread",
    });
  });

  it("is shown on the page as in development, with a link to the app", () => {
    page();
    const card = screen.getByRole("heading", { name: "Orion Spread" }).closest("article")!;
    expect(within(card).getByText("In development")).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: /open the app/i })).toHaveAttribute("href", "/spread");
    expect(card).toHaveTextContent(/split it equally/i);
    expect(card).toHaveTextContent(/no custody/i);
  });
});

describe("the deployed Orion Spread contract on the Spread page", () => {
  it("is shown with a link to the block explorer and an honest note", async () => {
    const { DEPLOYED } = await import("../content");
    window.history.pushState({}, "", "/spread");
    render(<App config={{ chain: BASE, rpcUrl: BASE.rpcUrl, spread: DEPLOYED.spread.address }} pollMs={0} />);
    const box = await screen.findByTestId("spread-contract");
    expect(within(box).getByRole("link", { name: DEPLOYED.spread.address })).toHaveAttribute("href", `https://basescan.org/address/${DEPLOYED.spread.address}`);
    expect(box).toHaveTextContent(/no owner and no admin functions/i);
    expect(box).toHaveTextContent(/not been independently audited/i);
    window.history.pushState({}, "", "/");
  });
});

describe("FAQ", () => {
  it("renders every question and reveals answers on demand", async () => {
    const { container } = page();
    const details = container.querySelectorAll(".faq details");
    expect(details).toHaveLength(FAQ.length);
    expect(container.querySelectorAll(".faq details[open]")).toHaveLength(0);
    await userEvent.click(screen.getByText(FAQ[1].q));
    expect(container.querySelectorAll(".faq details[open]")).toHaveLength(1);
  });
});

describe("honesty about the launch in the FAQ", () => {
  const get = (q: string) => FAQ.find((f) => f.q === q)!;

  it("says there is no presale and nothing is sold", () => {
    expect(get("Is there a presale?").a).toMatch(/^No\./);
    expect(get("Is there a presale?").a).toMatch(/sells nothing and raises no money/i);
  });

  it("says the liquidity is not locked and could be removed", () => {
    expect(get("Is the liquidity locked?").a).toMatch(/^Not in this first stage/);
    expect(get("Is the liquidity locked?").a).toMatch(/could remove the liquidity at any time/i);
  });

  it("explains that the pool is tiny and why", () => {
    expect(get("Why is the pool so small?").a).toMatch(/about 50 USD/);
    expect(get("Why is the pool so small?").a).toMatch(/move the price a lot/i);
  });

  it("is honest about who controls the supply", () => {
    expect(get("Who controls the supply?").a).toMatch(/about 99%/);
    expect(get("Who controls the supply?").a).toMatch(/not who decides/i);
  });

  it("does not mention refunds or contributions that no longer exist", () => {
    for (const f of FAQ) expect(f.a + f.q).not.toMatch(/refund|contribut|soft ?cap|hard ?cap|withdraw contribution/i);
  });

  it("is rendered on the page", () => {
    page();
    expect(screen.getByText("Is there a presale?")).toBeInTheDocument();
  });
});

describe("responsible messaging", () => {
  it("never makes absolute safety or return claims anywhere on the page", () => {
    const { container } = page();
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/100% (safe|secure)|risk[- ]free|rug[- ]?proof|guaranteed (return|profit)|\bmoon\b|get rich/i);
  });
  it("carries the legal disclaimer in the footer", () => {
    page();
    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByText(/not financial, legal or tax advice/i)).toBeInTheDocument();
    expect(within(footer).getByText(/not been independently audited/i)).toBeInTheDocument();
  });
});

describe("live market card", () => {
  beforeEach(() => vi.resetAllMocks());
  const snap = {
    pool: ADDR.pool, usdcReserve: 50_000_000n, orionReserve: 10_000_000n * 10n ** 18n, lpSupply: 1n, stable: false,
    priceE18: (50_000_000n * 10n ** 30n) / (10_000_000n * 10n ** 18n),
  };
  const live: AppConfig = { ...config, orion: ADDR.orion, usdc: ADDR.usdc };

  it("says ORION is not deployed while the token address is not configured", () => {
    page();
    expect(screen.getByTestId("pool-card")).toHaveTextContent(/not deployed yet/i);
    expect(api.findPool).not.toHaveBeenCalled();
  });

  it("reads the pool from the chain and shows reserves, price and a warning", async () => {
    api.findPool.mockResolvedValue(ADDR.pool);
    api.loadPool.mockResolvedValue(snap);
    render(<App config={live} pollMs={0} />);
    const card = await screen.findByTestId("pool-card");
    await within(card).findByText(/0\.000005 USDC per ORION/);
    expect(card).toHaveTextContent("50");
    expect(card).toHaveTextContent("10,000,000");
    expect(card).toHaveTextContent(/5,000 USDC for the whole supply/);
    expect(card).toHaveTextContent(/liquidity is not locked/i);
    expect(within(card).getByRole("link", { name: /open on aerodrome/i })).toHaveAttribute("href", expect.stringContaining(`to=${ADDR.orion}`));
  });

  it("says the pool is not open yet when the factory has none", async () => {
    api.findPool.mockResolvedValue(undefined);
    render(<App config={live} pollMs={0} />);
    expect(await screen.findByText(/has not been opened yet/i)).toBeInTheDocument();
    expect(api.loadPool).not.toHaveBeenCalled();
  });

  it("shows a readable error instead of failing silently", async () => {
    api.findPool.mockRejectedValue({ code: "NETWORK_ERROR" });
    render(<App config={live} pollMs={0} />);
    expect(await screen.findByText(/network error/i)).toBeInTheDocument();
  });
});
