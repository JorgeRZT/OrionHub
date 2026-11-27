// Pure helpers used at build time to generate Cloudflare Pages `_headers` and `_redirects`.

const DEFAULT_RPC = {
  8453: "https://mainnet.base.org",
  84532: "https://sepolia.base.org",
  31337: "http://127.0.0.1:8545",
};

/** Returns the origin of a URL, or undefined if it is not a valid http(s) URL. */
export function originOf(value) {
  if (!value) return undefined;
  try {
    const u = new URL(value.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.origin : undefined;
  } catch {
    return undefined;
  }
}

/** Origins the page may call with fetch/XHR: the read RPC only. Wallet traffic goes through the extension. */
export function connectOrigins(env) {
  const chainId = Number(env.VITE_CHAIN_ID?.trim() || 8453);
  const custom = env.VITE_RPC_URL?.trim();
  if (custom && !originOf(custom)) throw new Error(`VITE_RPC_URL is not a valid http(s) URL: ${custom}`);
  const origin = originOf(custom) ?? originOf(DEFAULT_RPC[chainId]);
  if (!origin) throw new Error(`Unsupported VITE_CHAIN_ID: ${env.VITE_CHAIN_ID}`);
  return [origin];
}

export function contentSecurityPolicy(env) {
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "style-src-attr 'unsafe-inline'", // React inline style attributes (progress bar)
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self' ${connectOrigins(env).join(" ")}`,
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join("; ");
}

export function buildHeaders(env) {
  return `/*
  Content-Security-Policy: ${contentSecurityPolicy(env)}
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Cross-Origin-Opener-Policy: same-origin

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/*.pdf
  ! Content-Security-Policy
  Cache-Control: public, max-age=3600

/index.html
  Cache-Control: no-cache
`;
}

/** Single-page app: unknown paths serve index.html. */
export function buildRedirects() {
  return "/* /index.html 200\n";
}
