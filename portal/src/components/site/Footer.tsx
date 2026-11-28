import { FOOTER_GROUPS, REPO, WHITEPAPER } from "../../content";
import type { Route } from "../../lib/route";
import { RouteLink } from "./RouteLink";
import { Logo } from "./Logo";

export function Footer({ contractUrl, route, onNavigate }: { contractUrl?: string; route: Route; onNavigate: (path: string) => void }) {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <RouteLink className="brand" href="/" onNavigate={onNavigate} aria-label="ORION home">
            <Logo size={28} />
            <span>ORION</span>
          </RouteLink>
          <p className="muted small">
            Verifiable rules, useful apps and gradual community governance. Navigate by what you can verify.
          </p>
        </div>
        {FOOTER_GROUPS.map((g) => (
          <nav key={g.title} aria-label={g.title}>
            <h4>{g.title}</h4>
            {g.links.map((l) => (
              <RouteLink key={l.id} href={route === "home" ? `#${l.id}` : `/#${l.id}`} onNavigate={onNavigate}>{l.label}</RouteLink>
            ))}
            {g.title === "Project" && <RouteLink href="/spread" onNavigate={onNavigate}>Orion Spread (app)</RouteLink>}
            {g.title === "Project" && <RouteLink href="/token-creator" onNavigate={onNavigate}>Token Creator (app)</RouteLink>}
            {g.title === "Project" && <RouteLink href="/market-maker" onNavigate={onNavigate}>Market Maker (app)</RouteLink>}
          </nav>
        ))}
        <div>
          <h4>Verify</h4>
          <a href={WHITEPAPER.href} target="_blank" rel="noopener noreferrer">Whitepaper (PDF)</a>
          {contractUrl ? (
            <a href={contractUrl} target="_blank" rel="noreferrer">ORION token (explorer)</a>
          ) : (
            <span className="muted small">Contract links appear once deployed</span>
          )}
          <a href={REPO.url} target="_blank" rel="noopener noreferrer">Source code (GitHub)</a>
          <a href={REPO.security} target="_blank" rel="noopener noreferrer">Report a security issue</a>
          <span className="muted small">Audit report: pending</span>
        </div>
      </div>
      <div className="container legal">
        <p>
          This website is informational and is not financial, legal or tax advice, nor an offer in any jurisdiction
          where it would be unlawful. Crypto-assets are volatile and you may lose everything you put in. The
          tokenomics shown are proposals. The opening liquidity is very small and is not locked. The contracts have not been independently audited yet.
        </p>
        <p>© {new Date().getFullYear()} ORION. All rights reserved.</p>
      </div>
    </footer>
  );
}
