import type { ChainConfig } from "../lib/chains";
import { explorerAddressUrl } from "../lib/chains";
import { formatOrion, formatUsdc, shortAddress } from "../lib/format";
import { formatPrice, impliedFdvUsd } from "../lib/pool";
import type { PoolState } from "../hooks/usePool";
import { AERODROME, FIXED_SUPPLY_TOKENS, LAUNCH } from "../content";

interface Props {
  state: PoolState;
  chain: ChainConfig;
  orion?: string;
  usdc?: string;
}

/** Live view of the ORION/USDC pool. Everything shown is read from the chain; nothing is promised. */
export function PoolCard({ state, chain, orion, usdc }: Props) {
  const { snapshot, supply, missing, error } = state;

  if (!orion) {
    return (
      <div className="card live-card" data-testid="pool-card">
        <h3>Live market</h3>
        <p className="muted">
          ORION is not deployed yet. When it is, this card shows the pool address, its reserves and its price, read
          straight from the chain. The plan is {LAUNCH.exchange}, about {LAUNCH.usdc} USDC and 1% of the supply.
        </p>
      </div>
    );
  }

  const swapUrl = usdc ? `${AERODROME.swapUrl}?from=${usdc}&to=${orion}` : AERODROME.swapUrl;

  return (
    <div className="card live-card" data-testid="pool-card">
      <h3>Live market</h3>
      {error && <p className="banner error" role="alert">{error}</p>}
      {missing && !snapshot && <p className="muted">The pool has not been opened yet.</p>}
      {!snapshot && !missing && !error && <p className="muted" aria-busy="true">Reading the pool…</p>}
      {supply !== undefined && (
        <p data-testid="live-supply" className={supply === FIXED_SUPPLY_TOKENS * 10n ** 18n ? "ok-text" : "warn-text"}>
          <strong>Total supply, read from the token:</strong>{" "}
          {formatOrion(supply, 0)}
          {supply === FIXED_SUPPLY_TOKENS * 10n ** 18n ? " · matches the fixed supply" : " · DIFFERS from the published fixed supply. Do not trade until this is explained."}
        </p>
      )}
      {snapshot && (
        <>
          <dl className="facts">
            <div><dt>Pool</dt><dd>{explorerAddressUrl(chain, snapshot.pool) ? <a href={explorerAddressUrl(chain, snapshot.pool)} target="_blank" rel="noopener noreferrer" title={snapshot.pool}>{shortAddress(snapshot.pool)}</a> : <code>{shortAddress(snapshot.pool)}</code>}</dd></div>
            <div><dt>USDC in the pool</dt><dd>{formatUsdc(snapshot.usdcReserve)}</dd></div>
            <div><dt>ORION in the pool</dt><dd>{formatOrion(snapshot.orionReserve, 0)}</dd></div>
            <div><dt>Price</dt><dd>{formatPrice(snapshot.priceE18)} USDC per ORION</dd></div>
            <div>
              <dt>Implied by this price</dt>
              <dd>
                {impliedFdvUsd(snapshot.priceE18, FIXED_SUPPLY_TOKENS).toLocaleString("en-US", { maximumFractionDigits: 0 })} USDC for the whole supply
              </dd>
            </div>
          </dl>
          <p className="muted small">
            With a pool this small the price moves a lot with every trade. The implied figure is arithmetic, not a
            valuation, and the liquidity is not locked.
          </p>
        </>
      )}
      <p className="cta-row">
        <a className="btn primary" href={swapUrl} target="_blank" rel="noopener noreferrer">Open on {LAUNCH.exchange}</a>
        {explorerAddressUrl(chain, orion) && (
          <a className="btn ghost" href={explorerAddressUrl(chain, orion)} target="_blank" rel="noopener noreferrer">ORION on the explorer</a>
        )}
      </p>
      <p className="muted small">Always check that the token address is the one published here: {shortAddress(orion)}.</p>
    </div>
  );
}
