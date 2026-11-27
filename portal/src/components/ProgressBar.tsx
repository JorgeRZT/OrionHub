import { formatUsdc, percent } from "../lib/format";

function pctLabel(p: number): string {
  return Number.isInteger(p) ? `${p}` : p.toFixed(1);
}

/** Pump-style chunky progress bar with a marker for the minimum target. */
export function ProgressBar({ raised, softCap, hardCap }: { raised: bigint; softCap: bigint; hardCap: bigint }) {
  const fill = percent(raised, hardCap);
  const softMark = percent(softCap, hardCap);
  const reached = raised >= softCap;
  return (
    <div className="progress">
      <div className="progress-top">
        <span className="progress-pct">{pctLabel(fill)}<small>%</small></span>
        <span className={`goal ${reached ? "goal-ok" : ""}`}>
          {reached ? "✓ Minimum target reached" : `Minimum target: ${formatUsdc(softCap)} USDC`}
        </span>
      </div>
      <div
        className="bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(fill)}
        aria-label="Funds raised"
      >
        <div className="bar-fill" style={{ width: `${fill}%` }} />
        <div className="bar-mark" style={{ left: `${softMark}%` }} title="Minimum target">
          <span>MIN</span>
        </div>
      </div>
      <div className="bar-legend">
        <span>{formatUsdc(raised)} USDC raised</span>
        <span>Maximum {formatUsdc(hardCap)} USDC</span>
      </div>
    </div>
  );
}
