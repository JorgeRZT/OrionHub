import { useState, type ReactNode } from "react";
import { NAV, WHITEPAPER } from "../../content";
import type { Route } from "../../lib/route";
import { RouteLink } from "./RouteLink";
import { Logo } from "./Logo";

export function Header({ network, route, onNavigate, children }: { network?: string; route: Route; onNavigate: (path: string) => void; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="container header-inner">
        <RouteLink className="brand" href={route === "home" ? "/#top" : "/"} onNavigate={onNavigate} aria-label="ORION home">
          <Logo />
          <span>ORION</span>
        </RouteLink>
        <nav className={`nav ${open ? "open" : ""}`} aria-label="Main">
          {NAV.map((n) => (
            <a key={n.id} href={route === "home" ? `#${n.id}` : `/#${n.id}`} onClick={() => setOpen(false)}>
              {n.label}
            </a>
          ))}
          <RouteLink className={route === "spread" ? "active" : undefined} href="/spread" onNavigate={(p) => { setOpen(false); onNavigate(p); }} aria-current={route === "spread" ? "page" : undefined}>
            Spread
          </RouteLink>
          <RouteLink className={route === "creator" ? "active" : undefined} href="/token-creator" onNavigate={(p) => { setOpen(false); onNavigate(p); }} aria-current={route === "creator" ? "page" : undefined}>
            Create token
          </RouteLink>
          <RouteLink className={route === "market" ? "active" : undefined} href="/market-maker" onNavigate={(p) => { setOpen(false); onNavigate(p); }} aria-current={route === "market" ? "page" : undefined}>
            Market maker
          </RouteLink>
          <a href={WHITEPAPER.href} target="_blank" rel="noopener noreferrer">
            {WHITEPAPER.label}<span aria-hidden="true"> ↗</span>
          </a>
        </nav>
        <div className="header-actions">
          {network && <span className="net-pill" title="Network">{network}</span>}
          {children}
          <button
            className="menu-btn"
            aria-label="Menu"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <span /><span /><span />
          </button>
        </div>
      </div>
    </header>
  );
}
