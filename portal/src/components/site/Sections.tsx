import type { ReactNode } from "react";
import { Icon } from "./Icon";
import { RouteLink } from "./RouteLink";
import {
  SUPPLY_GUARANTEES, SUPPLY_VERIFY, WHITEPAPER, ALLOCATION, ASSURANCE, COMMS_RULES, DECISIONS, FAQ, GOVERNANCE_PHASES, GOVERNANCE_RISKS, LIQUIDITY_FACTS,
  LIQUIDITY_NOT, OPEN_QUESTIONS, POOL_EXAMPLES, PRINCIPLES, PRODUCTS, PUBLISHED_ITEMS, ROADMAP, STEPS,
  TOKEN_FACTS, TOKEN_UTILITY, TRUST_NO, TRUST_YES, VESTING,
} from "../../content";

function SectionHead({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return (
    <div className="section-head">
      <span className="eyebrow">{kicker}</span>
      <h2>{title}</h2>
      {children && <p className="lead">{children}</p>}
    </div>
  );
}

export function Vision() {
  return (
    <section className="section" id="vision" aria-labelledby="vision-title">
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">Star chart</span>
          <h2 id="vision-title">One token. A family of useful apps.</h2>
          <p className="lead">
            Most tokens start with a promise. ORION starts with rules. Important parameters are public, privileges are
            limited, and every product has to earn its place by being useful on its own.
          </p>
        </div>
        <div className="grid g3">
          {PRINCIPLES.map((p) => (
            <article className="tile" key={p.title}>
              <Icon name={p.icon} />
              <h3>{p.title}</h3>
              <p>{p.text}</p>
            </article>
          ))}
        </div>
        <div className="why-orion" data-testid="why-orion">
          <div className="belt" aria-hidden="true"><i /><i /><i /></div>
          <div>
            <h3>Why “Orion”?</h3>
            <p>
              Orion is one of the most recognisable constellations: people have used its three belt stars as a landmark
              in the night sky for thousands of years. We want ORION to be that kind of fixed reference point: rules
              you can check for yourself, not promises you have to trust.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Products({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <section className="section alt" id="products" aria-labelledby="products-title">
      <div className="container">
        <SectionHead kicker="Star systems" title="Products, one stage at a time">
          We will not launch everything at once. Each product has to work without the token, and the ecosystem should
          stay healthy even if only one of them takes off.
        </SectionHead>
        <div className="grid g-products">
          {PRODUCTS.map((p) => (
            <article className="tile product" key={p.name}>
              <span className={`status status-${p.status.toLowerCase().replace(/\s/g, "-")}`}>{p.status}</span>
              <h3>{p.name}</h3>
              <strong className="tag">{p.tag}</strong>
              <p>{p.text}</p>
              {p.href && <RouteLink className="btn sm primary product-cta" href={p.href} onNavigate={onNavigate}>Open the app</RouteLink>}
            </article>
          ))}
        </div>
        <div className="note-box">
          <strong>Rewards must be earned, not farmed.</strong> Payouts are tied to validated activity and funded by a
          sustainable source. Orion Ads and Orion Links share anti-fraud principles, because raw clicks and impressions
          are not proof of real engagement.
        </div>
      </div>
    </section>
  );
}

export function HowItWorks() {
  return (
    <section className="section" id="how" aria-labelledby="how-title">
      <div className="container">
        <SectionHead kicker="Flight sequence" title="How the launch works">
          There is no presale. The project sells nothing and asks nobody for money: it opens a small market and lets
          the rest unlock slowly, in public.
        </SectionHead>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="step-num">{i + 1}</span>
              <div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="note-box">
          <strong>Why no presale?</strong> A presale needs money from people before there is a product, and brings legal
          and operational weight. It also created a structural problem: buyers would hold more ORION than the pool,
          so a coordinated sale could collapse the price. The cost of skipping it is real: the market starts with about
          50 USD.
        </div>
      </div>
    </section>
  );
}

function donutGradient(): string {
  let acc = 0;
  const stops = ALLOCATION.map((a) => {
    const from = acc;
    acc += a.percent;
    return `${a.color} ${from}% ${acc}%`;
  });
  return `conic-gradient(${stops.join(", ")})`;
}

export function Tokenomics() {
  return (
    <section className="section alt" id="tokenomics" aria-labelledby="tokenomics-title">
      <div className="container">
        <SectionHead kicker="Tokenomics" title="A fixed supply, by design">
          The proposal: 1,000,000,000 ORION minted once at deployment, straight into the launcher and vesting contracts,
          with no way to mint more. No wallet holds tokens at launch. There is no sale. The final figure is still to
          be confirmed.
        </SectionHead>
        <div className="token-grid">
          <div className="donut-wrap">
            <div className="donut" style={{ background: donutGradient() }} role="img" aria-label="Proposed token allocation chart">
              <div className="donut-hole">
                <strong>1B</strong>
                <span>total supply</span>
              </div>
            </div>
            <p className="proposal-note">Proposed allocation, not final. It is fixed at deployment, so it will be published before that.</p>
          </div>
          <ul className="legend">
            {ALLOCATION.map((a) => (
              <li key={a.name}>
                <i style={{ background: a.color }} aria-hidden="true" />
                <div>
                  <strong>{a.name}</strong>
                  <span>{a.note}</span>
                </div>
                <b>{a.percent}%</b>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid g3 gap-top">
          <div className="tile">
            <h3>Token facts</h3>
            <dl className="facts compact">
              {TOKEN_FACTS.map((f) => (
                <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>
              ))}
            </dl>
          </div>
          <div className="tile">
            <h3>What ORION is for</h3>
            <ul className="checks">
              {TOKEN_UTILITY.map((u) => <li key={u}>{u}</li>)}
            </ul>
          </div>
          <div className="tile">
            <h3>Vesting & unlocks</h3>
            <dl className="facts compact">
              {VESTING.map((v) => (
                <div key={v.bucket}><dt>{v.bucket}</dt><dd>{v.schedule}</dd></div>
              ))}
            </dl>
          </div>
        </div>
        <div className="note-box">
          <strong>Payments are still an open decision.</strong> The first idea was ORION for every payment. The
          recommendation is hybrid: accept ORION and USDC, give ORION holders discounts and benefits, and avoid forcing
          users to buy a volatile token for every ordinary transaction.
        </div>
      </div>
    </section>
  );
}

export function Roadmap() {
  return (
    <section className="section" id="roadmap" aria-labelledby="roadmap-title">
      <div className="container">
        <SectionHead kicker="Flight plan" title="Progressive, and honest about order" />
        <div className="grid g4">
          {ROADMAP.map((r) => (
            <article className={`tile road road-${r.state}`} key={r.phase}>
              <span className="phase">{r.phase}{r.state === "now" ? " · in progress" : ""}</span>
              <h3>{r.title}</h3>
              <ul>
                {r.items.map((it) => (
                  <li key={it}>{it}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section className="section" id="faq" aria-labelledby="faq-title">
      <div className="container narrow">
        <SectionHead kicker="Mission control" title="Questions, answered" />
        <div className="faq">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Liquidity() {
  return (
    <section className="section alt" id="liquidity" aria-labelledby="liquidity-title">
      <div className="container">
        <SectionHead kicker="Initial liquidity" title="A very small market, not locked">
          The first market is one Aerodrome pool funded with the founder's own money. It is small and, in this first
          stage, it is not locked. Both facts matter more than anything else on this page.
        </SectionHead>
        <div className="grid g2">
          <div className="tile">
            <h3>What it is</h3>
            <ol className="num-list">
              {LIQUIDITY_FACTS.map((t) => <li key={t}>{t}</li>)}
            </ol>
          </div>
          <div className="tile no">
            <h3>What an open pool does not do</h3>
            <ul className="checks warn">
              {LIQUIDITY_NOT.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </div>
        </div>
        <h3 className="sub">What about 50 USD in a pool means</h3>
        <div className="table-wrap">
          <table className="decisions" data-testid="pool-examples">
            <thead><tr><th>Event</th><th>Effect</th><th>ORION received</th></tr></thead>
            <tbody>
              {POOL_EXAMPLES.map((e) => (
                <tr key={e.action}><td>{e.action}</td><td>{e.effect}</td><td>{e.received || "—"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="note-box">
          <strong>Not locked, on purpose, for now.</strong> The founder holds the LP tokens and could remove the
          liquidity at any time. The amount is small, and a lock is worth more once there is meaningful liquidity to
          protect. A time lock or a permanent lock may come later and will be announced in advance. Until then, treat
          the liquidity as revocable.
        </div>
      </div>
    </section>
  );
}

export function Governance() {
  return (
    <section className="section" id="governance" aria-labelledby="governance-title">
      <div className="container">
        <SectionHead kicker="Governance & treasury" title="Decentralisation in three steps">
          A fully decentralised DAO on day one tends to create more problems than it solves. Control moves to the
          community progressively, with real authority at each stage.
        </SectionHead>
        <div className="grid g3">
          {GOVERNANCE_PHASES.map((g) => (
            <article className="tile road" key={g.phase}>
              <span className="phase">{g.phase}</span>
              <h3>{g.title}</h3>
              <ul>{g.items.map((i) => <li key={i}>{i}</li>)}</ul>
            </article>
          ))}
        </div>
        <div className="note-box">
          <strong>Risks we plan for:</strong> {GOVERNANCE_RISKS.join("; ")}. Holding tokens does not automatically
          prove broad community legitimacy.
        </div>
        <p className="muted small center">This governance model is a recommendation and has not been formally approved.</p>
      </div>
    </section>
  );
}

/** Wraps the live on-chain card with the static transparency commitments. */
export function TransparencySection({ live }: { live?: ReactNode }) {
  return (
    <section className="section alt" id="transparency" aria-labelledby="transparency-title">
      <div className="container">
        <SectionHead kicker="Open telemetry" title="Transparency">
          Everything important is published, and shown as on-chain fact wherever possible. Explanatory text is kept
          separate from verifiable data.
        </SectionHead>
        {live}
        <div className={`tile supply-tile${live ? " gap-top" : ""}`} data-testid="supply-guarantees">
          <h3>ORION supply: fixed, with no owner</h3>
          <p className="lead-sm">
            Nobody, including the team, can create more ORION, destroy any, or change the token after it is deployed.
            This is how the contract is built, and how you can check it.
          </p>
          <ul className="checks supply-list">
            {SUPPLY_GUARANTEES.map((g) => (
              <li key={g.title}><strong>{g.title}.</strong> {g.text}</li>
            ))}
          </ul>
          <h4 className="verify-title">How to verify it yourself</h4>
          <ol className="num-list">
            {SUPPLY_VERIFY.map((v) => <li key={v}>{v}</li>)}
          </ol>
          <p className="muted small">
            This describes the contract in the open-source repository. It is not a substitute for an independent audit,
            which is still pending.
          </p>
        </div>
        <div className="grid g2 gap-top">
          <div className="tile">
            <h3>What we publish</h3>
            <ul className="checks">{PUBLISHED_ITEMS.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
          <div className="tile">
            <h3>How we communicate</h3>
            <ul className="checks">{COMMS_RULES.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Security() {
  return (
    <section className="section" id="security" aria-labelledby="security-title">
      <div className="container">
        <SectionHead kicker="Security & assurance" title="Specific commitments, not slogans">
          We make claims you can test, and we say clearly what they do not cover. OpenZeppelin is a foundation, not a
          guarantee, and verified source is not an audit.
        </SectionHead>
        <div className="grid g2">
          <div className="tile yes">
            <h3>What the code enforces</h3>
            <ul className="checks">{TRUST_YES.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
          <div className="tile no">
            <h3>What it does not</h3>
            <ul className="checks warn">{TRUST_NO.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        </div>
        <h3 className="sub">Assurance checklist</h3>
        <ul className="assurance">
          {ASSURANCE.map((a) => (
            <li key={a.step}>
              <span>{a.step}</span>
              <b className={`pill-status ps-${a.status.toLowerCase().replace(/\s/g, "-")}`}>{a.status}</b>
            </li>
          ))}
        </ul>
        <p className="muted small center">
          Token, launcher, vesting, treasury and governance are separate contracts on purpose: no single oversized
          contract with unrelated responsibilities.
        </p>
      </div>
    </section>
  );
}

export function Decisions() {
  return (
    <section className="section alt" id="decisions" aria-labelledby="decisions-title">
      <div className="container">
        <SectionHead kicker="Project status" title="Decisions & open questions">
          We would rather show what is still undecided than turn recommendations into commitments. This is the current
          baseline (version 0.2).
        </SectionHead>
        <div className="table-wrap">
          <table className="decisions">
            <thead>
              <tr><th>Topic</th><th>Current position</th><th>Status</th></tr>
            </thead>
            <tbody>
              {DECISIONS.map((d) => (
                <tr key={d.topic}>
                  <td>{d.topic}</td>
                  <td>{d.position}</td>
                  <td><b className={`pill-status ds-${d.status.toLowerCase()}`}>{d.status}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3 className="sub">Open before the final specification</h3>
        <ol className="num-list two-col">
          {OPEN_QUESTIONS.map((q) => <li key={q}>{q}</li>)}
        </ol>
        <div className="note-box">
          <strong>Compliance.</strong> The project is being considered in Spain and the EU. It sells nothing and raises
          no funds, but that does not settle the legal position: the classification of the token, marketing, any
          rewards programme and any MiCA requirements need specialist legal advice. The legal review has not been
          done.
        </div>
      </div>
    </section>
  );
}

export function WhitepaperCard() {
  return (
    <section className="section" id="whitepaper" aria-labelledby="whitepaper-title">
      <div className="container">
        <div className="wp-card">
          <div className="wp-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5" /><path d="M10 13h6M10 17h6" />
            </svg>
          </div>
          <div className="wp-text">
            <span className="eyebrow">Documentation</span>
            <h2 id="whitepaper-title">Read the whitepaper</h2>
            <p>
              The full idea in one document: vision, ecosystem, token, the launch without a presale, the initial
              liquidity, governance, security status, risks and every open decision. Version 0.2 is a draft for
              discussion.
            </p>
          </div>
          <a className="btn primary lg" href={WHITEPAPER.href} download={WHITEPAPER.filename}>
            Download PDF
          </a>
        </div>
      </div>
    </section>
  );
}
