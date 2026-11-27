import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LOCAL } from "../lib/chains";
import type { AppConfig } from "../lib/config";
import App from "../App";
import { WHITEPAPER } from "../content";

vi.mock("../hooks/useLeaderboard", () => ({
  useLeaderboard: () => ({ buyers: [], loading: false, ready: true }),
}));

const config: AppConfig = { chain: LOCAL, rpcUrl: "http://127.0.0.1:8545", fromBlock: 0 };
const page = () => render(<App config={config} pollMs={0} />);

describe("whitepaper on the website", () => {
  it("is linked from the header, opening safely in a new tab", () => {
    page();
    const link = within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", { name: /whitepaper/i });
    expect(link).toHaveAttribute("href", WHITEPAPER.href);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toMatch(/noopener/);
  });

  it("is linked from the hero and the footer", () => {
    page();
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    expect(within(hero).getByRole("link", { name: /whitepaper \(pdf\)/i })).toHaveAttribute("href", "/whitepaper.pdf");
    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByRole("link", { name: /whitepaper \(pdf\)/i })).toHaveAttribute("href", "/whitepaper.pdf");
  });

  it("has a download section with the versioned file name and an honest draft label", () => {
    page();
    const heading = screen.getByRole("heading", { name: /read the whitepaper/i });
    const section = heading.closest("section")!;
    const download = within(section).getByRole("link", { name: /download pdf/i });
    expect(download).toHaveAttribute("href", "/whitepaper.pdf");
    expect(download).toHaveAttribute("download", WHITEPAPER.filename);
    expect(section).toHaveTextContent(/draft for discussion/i);
  });

  it("does not add any heading that collides with the existing sections", () => {
    page();
    expect(screen.getAllByRole("heading", { name: /whitepaper/i })).toHaveLength(1);
  });
});

describe("transparency links for reviewers and users", () => {
  it("the footer links to the open-source repository and to the private security report form", async () => {
    const { REPO } = await import("../content");
    page();
    const footer = screen.getByRole("contentinfo");
    const code = within(footer).getByRole("link", { name: /source code/i });
    expect(code).toHaveAttribute("href", REPO.url);
    expect(code.getAttribute("rel")).toMatch(/noopener/);
    expect(within(footer).getByRole("link", { name: /report a security issue/i })).toHaveAttribute("href", REPO.security);
  });
});
