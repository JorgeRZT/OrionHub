import { WHITEPAPER } from "../../content";
import { OrionConstellation } from "./OrionConstellation";

export function Hero() {
  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="planet" aria-hidden="true" />
      <div className="container hero-grid">
        <div>
          <span className="eyebrow">Presale on Base · Navigate by what you can verify</span>
          <h1 id="hero-title">
            Rules you can <span className="grad">verify</span>.<br />
            Apps you can <span className="grad">use</span>.
          </h1>
          <p className="lead">
            ORION is a family of useful apps connected by one token, built around verifiable rules,
            limited privileges and a community that gradually takes the wheel.
          </p>
          <div className="cta-row">
            <a className="btn primary lg" href="#presale">Join the presale</a>
            <a className="btn ghost lg" href="#vision">Read the idea</a>
            <a className="btn ghost lg" href={WHITEPAPER.href} target="_blank" rel="noopener noreferrer">Whitepaper (PDF)</a>
          </div>
          <ul className="hero-points">
            <li>Refundable until it ends</li>
            <li>Fixed supply</li>
            <li>Liquidity locked by code</li>
          </ul>
        </div>

        <div className="hero-art" aria-hidden="false">
          <div className="halo" aria-hidden="true" />
          <OrionConstellation />
          <div className="chip c1"><i />Locked liquidity</div>
          <div className="chip c2"><i />Refundable</div>
          <div className="chip c3"><i />Built on Base</div>
        </div>
      </div>
    </section>
  );
}
