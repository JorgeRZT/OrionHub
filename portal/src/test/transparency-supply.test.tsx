import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LOCAL } from "../lib/chains";
import type { AppConfig } from "../lib/config";
import { FIXED_SUPPLY_TOKENS, SUPPLY_GUARANTEES, SUPPLY_VERIFY } from "../content";
import { Transparency } from "../components/Transparency";
import { makeSnapshot } from "./helpers";

vi.mock("../hooks/useLeaderboard", () => ({ useLeaderboard: () => ({ buyers: [], loading: false, ready: true }) }));
import App from "../App";

const config: AppConfig = { chain: LOCAL, rpcUrl: "http://127.0.0.1:8545", fromBlock: 0 };

describe("ORION supply guarantees in the website's Transparency section", () => {
  it("are shown even before any contract is configured", () => {
    render(<App config={config} pollMs={0} />);
    const box = screen.getByTestId("supply-guarantees");
    expect(within(box).getByRole("heading", { name: /orion supply: fixed, with no owner/i })).toBeInTheDocument();
    expect(box).toHaveTextContent(/nobody, including the team, can create more ORION, destroy any, or change the token/i);
  });

  it("list every guarantee with its explanation", () => {
    render(<App config={config} pollMs={0} />);
    const box = screen.getByTestId("supply-guarantees");
    for (const g of SUPPLY_GUARANTEES) {
      expect(box).toHaveTextContent(g.title);
      expect(box).toHaveTextContent(g.text);
    }
    expect(SUPPLY_GUARANTEES.map((g) => g.title)).toEqual(expect.arrayContaining(["No owner", "No minting", "No burning"]));
  });

  it("explain how to verify them and do not oversell", () => {
    render(<App config={config} pollMs={0} />);
    const box = screen.getByTestId("supply-guarantees");
    expect(within(box).getByRole("heading", { name: /how to verify it yourself/i })).toBeInTheDocument();
    for (const step of SUPPLY_VERIFY) expect(box).toHaveTextContent(step);
    expect(box).toHaveTextContent(/not a substitute for an independent audit, which is still pending/i);
  });

  it("sit inside the Transparency section, next to the live on-chain data", () => {
    render(<App config={config} pollMs={0} />);
    const section = screen.getByRole("heading", { name: /^transparency$/i }).closest("section")!;
    expect(within(section).getByTestId("supply-guarantees")).toBeInTheDocument();
  });
});

describe("live total supply in the on-chain card", () => {
  const chain = LOCAL;

  it("confirms when the live supply equals the fixed supply", () => {
    render(<Transparency s={makeSnapshot({ orionSupply: FIXED_SUPPLY_TOKENS * 10n ** 18n })} chain={chain} />);
    expect(screen.getByTestId("live-supply")).toHaveTextContent("1,000,000,000 · matches the fixed supply");
  });

  it("flags loudly any difference from the published fixed supply", () => {
    render(<Transparency s={makeSnapshot({ orionSupply: (FIXED_SUPPLY_TOKENS + 1n) * 10n ** 18n })} chain={chain} />);
    expect(screen.getByTestId("live-supply")).toHaveTextContent(/DIFFERS from the published fixed supply/);
    expect(screen.getByTestId("live-supply")).not.toHaveTextContent(/matches/);
  });

  it("is simply hidden when the supply could not be read", () => {
    render(<Transparency s={makeSnapshot()} chain={chain} />);
    expect(screen.queryByTestId("live-supply")).not.toBeInTheDocument();
  });
});
