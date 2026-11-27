import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LOCAL } from "../lib/chains";
import type { AppConfig } from "../lib/config";
import App from "../App";
import { ORION_LINES, ORION_STARS } from "../components/site/OrionConstellation";
import { STAR_LAYERS, starTile } from "../components/site/StarField";

vi.mock("../hooks/useLeaderboard", () => ({
  useLeaderboard: () => ({ buyers: [], loading: false, ready: true }),
}));

const config: AppConfig = { chain: LOCAL, rpcUrl: "http://127.0.0.1:8545", fromBlock: 0 };

describe("starfield", () => {
  it("is decorative: hidden from assistive technology and non-interactive", () => {
    render(<App config={config} pollMs={0} />);
    const sky = screen.getByTestId("starfield");
    expect(sky).toHaveAttribute("aria-hidden", "true");
    expect(sky.querySelectorAll(".stars")).toHaveLength(STAR_LAYERS.length);
    expect(sky.querySelectorAll(".nebula").length).toBeGreaterThanOrEqual(2);
    expect(sky.querySelectorAll(".shoot")).toHaveLength(3);
  });

  it("generates a deterministic, valid SVG tile as a data URI (allowed by the CSP)", () => {
    const spec = STAR_LAYERS[0].spec;
    const a = starTile(spec);
    expect(a).toBe(starTile(spec));
    expect(a).toMatch(/^url\("data:image\/svg\+xml,/);
    const svg = decodeURIComponent(a.slice('url("data:image/svg+xml,'.length, -2));
    expect(svg).toContain("<svg");
    expect((svg.match(/<circle/g) ?? []).length).toBe(spec.count);
    expect(svg).not.toMatch(/<script|http:\/\/(?!www\.w3\.org)/);
  });

  it("every star stays inside its tile", () => {
    for (const { spec } of STAR_LAYERS) {
      const svg = decodeURIComponent(starTile(spec));
      for (const m of svg.matchAll(/cx='([\d.]+)' cy='([\d.]+)'/g)) {
        expect(Number(m[1])).toBeLessThanOrEqual(spec.size);
        expect(Number(m[2])).toBeLessThanOrEqual(spec.size);
      }
    }
  });
});

describe("Orion constellation", () => {
  it("has the three belt stars, the two shoulders and the two feet", () => {
    const names = ORION_STARS.map((s) => s.name);
    for (const n of ["Betelgeuse", "Rigel", "Bellatrix", "Saiph", "Alnitak", "Alnilam", "Mintaka"]) {
      expect(names).toContain(n);
    }
  });

  it("every line joins two existing stars", () => {
    const ids = new Set(ORION_STARS.map((s) => s.id));
    for (const [a, b] of ORION_LINES) {
      expect(ids.has(a), a).toBe(true);
      expect(ids.has(b), b).toBe(true);
    }
  });

  it("renders in the hero with an accessible name", () => {
    render(<App config={config} pollMs={0} />);
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    expect(within(hero).getByRole("img", { name: /constellation orion/i })).toBeInTheDocument();
  });
});

describe("exploration copy", () => {
  it("explains the name correctly: a constellation, not a galaxy", () => {
    render(<App config={config} pollMs={0} />);
    const why = screen.getByTestId("why-orion");
    expect(why).toHaveTextContent(/constellations/i);
    expect(why).toHaveTextContent(/belt stars/i);
    expect(why.textContent).not.toMatch(/galaxy/i);
  });

  it("uses exploration-themed section labels without renaming the headings", () => {
    const { container } = render(<App config={config} pollMs={0} />);
    const labels = [...container.querySelectorAll(".eyebrow")].map((e) => e.textContent);
    for (const l of ["Launch window", "Star chart", "Star systems", "Flight sequence", "Flight plan", "Open telemetry", "Mission control"]) {
      expect(labels, l).toContain(l);
    }
  });
});

describe("motion and performance", () => {
  const css = readFileSync(resolve(__dirname, "../styles.css"), "utf8");

  it("turns every animation off for people who prefer reduced motion", () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{[^}]*animation: none !important/);
  });

  it("keeps the sky behind the page content", () => {
    expect(css).toMatch(/\.space\s*\{[^}]*position: fixed[^}]*z-index: -1/);
    expect(css).toMatch(/\.site\s*\{[^}]*z-index: 1/);
  });

  it("does not use heavy blur filters on full-screen layers", () => {
    const nebula = css.match(/\.nebula\s*\{[^}]*\}/)?.[0] ?? "";
    expect(nebula).not.toMatch(/filter/);
  });
});
