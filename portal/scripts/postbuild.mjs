// Writes dist/_headers and dist/_redirects using the same env the build used (VITE_*).
import { existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnv } from "vite";
import { buildHeaders, buildRedirects } from "./headers.mjs";

const dist = resolve(import.meta.dirname, "../dist");
if (!existsSync(dist)) throw new Error("dist/ not found: run `vite build` first");

const env = loadEnv(process.env.MODE ?? "production", resolve(import.meta.dirname, ".."), "VITE_");
// Variables set by the host (e.g. Cloudflare Pages dashboard) take precedence over .env files.
for (const [k, v] of Object.entries(process.env)) if (k.startsWith("VITE_")) env[k] = v;

writeFileSync(resolve(dist, "_headers"), buildHeaders(env));
writeFileSync(resolve(dist, "_redirects"), buildRedirects());
console.log("Wrote dist/_headers and dist/_redirects");
