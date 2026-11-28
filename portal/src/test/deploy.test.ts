// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { SITE } from "../content";
// @ts-expect-error plain JS module shared with the build script
import { buildHeaders, buildRedirects, connectOrigins, contentSecurityPolicy, originOf } from "../../scripts/headers.mjs";

const root = resolve(__dirname, "../..");

describe("originOf", () => {
  it("extracts http(s) origins only", () => {
    expect(originOf("https://base-mainnet.g.alchemy.com/v2/KEY")).toBe("https://base-mainnet.g.alchemy.com");
    expect(originOf("http://127.0.0.1:8545/")).toBe("http://127.0.0.1:8545");
    expect(originOf("javascript:alert(1)")).toBeUndefined();
    expect(originOf("not a url")).toBeUndefined();
    expect(originOf(undefined)).toBeUndefined();
  });
});

describe("connectOrigins", () => {
  it("defaults to the public RPC of the configured chain", () => {
    expect(connectOrigins({})).toEqual(["https://mainnet.base.org"]);
    expect(connectOrigins({ VITE_CHAIN_ID: "84532" })).toEqual(["https://sepolia.base.org"]);
  });
  it("uses a custom RPC when provided", () => {
    expect(connectOrigins({ VITE_RPC_URL: "https://rpc.example.com/key" })).toEqual(["https://rpc.example.com"]);
  });
  it("fails the build on a bad RPC or chain instead of shipping a broken CSP", () => {
    expect(() => connectOrigins({ VITE_RPC_URL: "ftp://x" })).toThrow(/VITE_RPC_URL/);
    expect(() => connectOrigins({ VITE_CHAIN_ID: "1" })).toThrow(/Unsupported/);
  });
});

describe("security headers", () => {
  const csp = contentSecurityPolicy({});
  it("is locked down by default", () => {
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toMatch(/script-src[^;]*unsafe/);
    expect(csp).not.toContain("*");
  });
  it("only allows the RPC origin for network calls", () => {
    expect(csp).toContain("connect-src 'self' https://mainnet.base.org");
  });
  it("emits a complete _headers file", () => {
    const h = buildHeaders({});
    for (const needle of ["Content-Security-Policy:", "X-Content-Type-Options: nosniff", "X-Frame-Options: DENY",
      "Referrer-Policy: no-referrer", "/assets/*", "immutable", "/index.html"]) {
      expect(h).toContain(needle);
    }
  });
  it("falls back to index.html for unknown paths", () => {
    expect(buildRedirects()).toBe("/* /index.html 200\n");
  });
});

describe("Cloudflare Pages project files", () => {
  const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
  it("builds to dist and post-processes it", () => {
    expect(pkg.scripts.build).toContain("vite build");
    expect(pkg.scripts.build).toContain("scripts/postbuild.mjs");
    expect(readFileSync(resolve(root, "wrangler.toml"), "utf8")).toMatch(/pages_build_output_dir\s*=\s*"\.\/dist"/);
  });
  it("the Cloudflare project, the deploy script and the site constants agree on the project name", () => {
    const toml = readFileSync(resolve(root, "wrangler.toml"), "utf8");
    const project = toml.match(/^name\s*=\s*"([^"]+)"/m)![1];
    expect(project).toBe(SITE.cloudflareProject);
    expect(SITE.pagesDev).toBe(`https://${project}.pages.dev`);
    const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
    expect(pkg.scripts.deploy).toContain(`--project-name ${project}`);
  });

  it("the permanent domain is the one in the OPSALE token name, and the project is named after it", () => {
    const token = readFileSync(resolve(root, "../contracts/src/OpsaleToken.sol"), "utf8");
    const url = token.match(/Visit (https:\/\/[a-z0-9.-]+)/)![1];
    expect(url).toBe(SITE.url);
    expect(SITE.domain.split(".")[0]).toBe(SITE.cloudflareProject);
  });

  it("the README and the whitepaper announce the same site", () => {
    const readme = readFileSync(resolve(root, "../README.md"), "utf8");
    const whitepaper = readFileSync(resolve(root, "../ORION_Whitepaper_v0.2.md"), "utf8");
    for (const text of [readme, whitepaper]) expect(text).toContain(SITE.url);
    expect(readme).toContain(SITE.pagesDev);
    const deployment = readFileSync(resolve(root, "../docs/DEPLOYMENT.md"), "utf8");
    expect(deployment).toContain(SITE.pagesDev);
    expect(deployment).toContain(SITE.domain);
    expect(deployment).toContain(`\`${SITE.cloudflareProject}\``);
  });

  it("does not leave references to the old, abandoned addresses anywhere", () => {
    const files = ["../README.md", "../docs/DEPLOYMENT.md", "../docs/ARCHITECTURE.md", "../CHANGELOG.md", "../ORION_Whitepaper_v0.2.md", "../ORION_Master_Project_Document_v0.1.md",
      "../ORION_Tokenomics_Presale_Spec_v0.1.md", "wrangler.toml", "package.json", "../contracts/src/OpsaleToken.sol", "src/content.ts"];
    for (const f of files) expect(readFileSync(resolve(root, f), "utf8"), f).not.toMatch(/orionpresale\.pages\.dev|orion-presale/i);
  });

  it("publishes a security.txt that points to the private reporting form", () => {
    const txt = readFileSync(resolve(root, "public/.well-known/security.txt"), "utf8");
    expect(txt).toMatch(/^Contact: https:\/\/github\.com\/JorgeRZT\/OrionHub\/security\/advisories\/new$/m);
    expect(txt).toMatch(/^Expires: \d{4}-\d{2}-\d{2}T/m);
    expect(txt).toMatch(/^Policy: https:\/\/github\.com\/JorgeRZT\/OrionHub\/blob\/main\/SECURITY\.md$/m);
  });

  it("pins the Node version and ships a favicon", () => {
    expect(readFileSync(resolve(root, ".node-version"), "utf8").trim()).toBe("22");
    expect(existsSync(resolve(root, "public/favicon.svg"))).toBe(true);
  });
  it("never bundles secrets: only VITE_ variables are read and none is a key", () => {
    const example = readFileSync(resolve(root, ".env.example"), "utf8");
    for (const line of example.split("\n").filter((l) => l && !l.startsWith("#"))) {
      expect(line).toMatch(/^VITE_[A-Z_]+=/);
    }
  });
});
