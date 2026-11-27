import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BASE, LOCAL } from "../lib/chains";
import type { AppConfig } from "../lib/config";
import {
  ALLOCATION, ASSURANCE, DECISIONS, FAQ, FOOTER_GROUPS, NAV, OPEN_QUESTIONS, PRESALE_STATES, PRODUCTS, ROADMAP, STEPS,
  VESTING,
} from "../content";
import { makeSnapshot } from "./helpers";

const api = vi.hoisted(() => ({ loadSnapshot: vi.fn() }));
vi.mock("../lib/presale", () => api);
import App from "../App";

vi.mock("../hooks/useLeaderboard", () => ({
  useLeaderboard: () => ({ buyers: [], loading: false, ready: true }),
}));

const config: AppConfig = { chain: LOCAL, rpcUrl: "http://127.0.0.1:8545", fromBlock: 0 };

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
    expect(screen.getByRole("link", { name: /join the presale/i })).toHaveAttribute("href", "#presale");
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
      /join the orion presale/i, /one token\. a family of useful apps/i, /products, one stage at a time/i,
      /how the presale works/i, /a fixed supply, by design/i, /permanent floor of liquidity/i,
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

  it("presale states mirror the contract enum", () => {
    expect(PRESALE_STATES.map((s) => s.name)).toEqual(["Pending", "Active", "Finalizable", "Finalized", "Failed"]);
    expect(STEPS.length).toBe(5);
  });

  it("roadmap has one phase in progress and four phases", () => {
    expect(ROADMAP).toHaveLength(4);
    expect(ROADMAP.filter((r) => r.state === "now")).toHaveLength(1);
  });

  it("the decisions register keeps the open items open", () => {
    const open = DECISIONS.filter((d) => d.status === "Open").map((d) => d.topic);
    expect(open).toEqual(expect.arrayContaining(["Token supply", "Token payments", "Genesis trading fees"]));
    expect(OPEN_QUESTIONS).toHaveLength(13);
    expect(new Set(DECISIONS.map((d) => d.topic)).size).toBe(DECISIONS.length);
  });

  it("the assurance checklist does not claim an audit that has not happened", () => {
    expect(ASSURANCE.find((a) => a.step === "Independent security audit")?.status).toBe("Pending");
    page();
    expect(screen.getByText(/audit report: pending/i)).toBeInTheDocument();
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
    render(<App config={{ chain: BASE, rpcUrl: BASE.rpcUrl, fromBlock: 0, spread: DEPLOYED.spread.address }} pollMs={0} />);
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

describe("refund promise in the FAQ", () => {
  const entry = FAQ.find((f) => f.q === "Can I get my money back?")!;

  it("says clearly that you can leave at any moment and recover the full deposit", () => {
    expect(entry.a).toMatch(/at any moment/i);
    expect(entry.a).toMatch(/100% of the USDC you deposited/i);
    expect(entry.a).toMatch(/no fee and no penalty/i);
  });

  it("is honest about the one case where exiting is no longer possible", () => {
    expect(entry.a).toMatch(/ended successfully/i);
    expect(entry.a).toMatch(/locked liquidity/i);
  });

  it("is rendered on the page", () => {
    page();
    expect(screen.getByText("Can I get my money back?")).toBeInTheDocument();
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

describe("presale progress bar", () => {
  it("shows percentage, minimum marker and milestone state", async () => {
    api.loadSnapshot.mockResolvedValue(makeSnapshot({ raised: 150_000_000_000n })); // 50% of the hard cap
    render(<App config={{ ...config, presale: "0xa513E6E4b8f2a923D98304ec87F64353C4D5C853" }} pollMs={0} />);
    const bar = await screen.findByRole("progressbar", { name: /funds raised/i });
    expect(bar).toHaveAttribute("aria-valuenow", "50");
    expect(screen.getByText(/minimum target reached/i)).toBeInTheDocument();
    expect(screen.getByText("MIN")).toBeInTheDocument();
    expect(screen.getByText(/150,000 USDC raised/)).toBeInTheDocument();
  });

  it("shows the remaining distance to the minimum when it is not reached", async () => {
    api.loadSnapshot.mockResolvedValue(makeSnapshot({ raised: 30_000_000_000n })); // 10%
    render(<App config={{ ...config, presale: "0xa513E6E4b8f2a923D98304ec87F64353C4D5C853" }} pollMs={0} />);
    const bar = await screen.findByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "10");
    expect(screen.getByText(/minimum target: 100,000 usdc/i)).toBeInTheDocument();
  });

  it("handles an empty and a full sale", async () => {
    api.loadSnapshot.mockResolvedValue(makeSnapshot({ raised: 0n }));
    const first = render(<App config={{ ...config, presale: "0xa513E6E4b8f2a923D98304ec87F64353C4D5C853" }} pollMs={0} />);
    expect(await screen.findByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    first.unmount();
    api.loadSnapshot.mockResolvedValue(makeSnapshot({ raised: 300_000_000_000n }));
    render(<App config={{ ...config, presale: "0xa513E6E4b8f2a923D98304ec87F64353C4D5C853" }} pollMs={0} />);
    expect(await screen.findByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  });
});
