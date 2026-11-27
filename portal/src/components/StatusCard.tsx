import { useEffect, useState } from "react";
import { formatDate, formatDuration, formatOrion, formatPrice, formatUsdc } from "../lib/format";
import { PresaleState, STATE_DESCRIPTION, STATE_LABEL } from "../lib/state";
import type { PresaleSnapshot } from "../lib/presale";
import { ProgressBar } from "./ProgressBar";
import { Timeline } from "./Timeline";

function useNow(chainTime: number): number {
  const [offset] = useState(() => chainTime - Math.floor(Date.now() / 1000));
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000) + offset);
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000) + offset), 1000);
    return () => clearInterval(t);
  }, [offset]);
  return now;
}

export function StatusCard({ s }: { s: PresaleSnapshot }) {
  const now = useNow(s.chainTime);
  let countdown = "";
  if (s.state === PresaleState.Pending) countdown = `Starts in ${formatDuration(s.startTime - now)}`;
  else if (s.state === PresaleState.Active) countdown = `Ends in ${formatDuration(s.endTime - now)}`;
  else if (s.state === PresaleState.Finalizable)
    countdown = `Finalise before ${formatDate(s.finalizationDeadline)}`;

  return (
    <section className="card status-card" aria-labelledby="status-title">
      <div className="row">
        <h2 id="status-title">Presale status</h2>
        <span className={`badge state-${PresaleState[s.state].toLowerCase()}`} data-testid="state-badge">
          {STATE_LABEL[s.state]}
        </span>
      </div>
      <p>{STATE_DESCRIPTION[s.state]}</p>
      {countdown && <p className="muted" data-testid="countdown">{countdown}</p>}
      <ProgressBar raised={s.raised} softCap={s.softCap} hardCap={s.hardCap} />
      <Timeline s={s} />
      <div className="stat-grid">
        <div className="stat">
          <span>ORION sold</span>
          <strong data-testid="orion-sold">{formatOrion((s.raised * 10n ** 18n) / s.priceUsdcPerOrion, 0)}</strong>
        </div>
        <div className="stat">
          <span>Left to maximum</span>
          <strong>{formatUsdc(s.hardCap > s.raised ? s.hardCap - s.raised : 0n)} USDC</strong>
        </div>
        <div className="stat">
          <span>Price</span>
          <strong>{formatPrice(s.priceUsdcPerOrion)}</strong>
        </div>
      </div>
      <dl className="facts">
        <div><dt>Starts</dt><dd>{formatDate(s.startTime)}</dd></div>
        <div><dt>Ends</dt><dd>{formatDate(s.endTime)}</dd></div>
      </dl>
    </section>
  );
}
