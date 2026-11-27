import { useMemo, useState } from "react";
import { formatOrion, formatPrice, formatUsdc, parseUsdcInput } from "../lib/format";
import { checkContribution } from "../lib/validation";
import { availableActions } from "../lib/state";
import { orionAllocation, positionStatus, shareOfRaise } from "../lib/position";
import type { PresaleSnapshot } from "../lib/presale";

export interface Actions {
  approve(amount: bigint): Promise<void>;
  contribute(amount: bigint): Promise<void>;
  withdraw(): Promise<void>;
  refund(): Promise<void>;
  claim(): Promise<void>;
  finalize(): Promise<void>;
}

interface Props {
  snapshot: PresaleSnapshot;
  connected: boolean;
  busy: boolean;
  actions: Actions;
}

export function ActionPanel({ snapshot: s, connected, busy, actions }: Props) {
  const [input, setInput] = useState("");
  const amount = parseUsdcInput(input);
  const can = availableActions(s.state, s.user);

  const check = useMemo(
    () =>
      s.user && can.contribute
        ? checkContribution(amount, {
            min: s.minContribution,
            max: s.maxContribution,
            hardCap: s.hardCap,
            raised: s.raised,
            currentContribution: s.user.contribution,
            usdcBalance: s.user.usdcBalance,
          })
        : undefined,
    [amount, s, can.contribute],
  );

  const needsApproval = check?.ok && s.user ? s.user.allowance < check.accepted : false;
  const orionPreview = check?.ok ? formatOrion(orionAllocation(check.accepted, s.priceUsdcPerOrion)) : undefined;
  const newAllocation =
    check?.ok && s.user
      ? formatOrion(orionAllocation(s.user.contribution + check.accepted, s.priceUsdcPerOrion))
      : undefined;

  const user = s.user;
  const allocation = user ? orionAllocation(user.contribution, s.priceUsdcPerOrion) : 0n;
  const status = positionStatus(s.state, user);
  const room = user && s.maxContribution > user.contribution ? s.maxContribution - user.contribution : 0n;

  function setQuick(value: bigint) {
    const remaining = s.hardCap > s.raised ? s.hardCap - s.raised : 0n;
    const capped = value > remaining ? remaining : value;
    setInput((Number(capped) / 1e6).toString());
  }

  return (
    <section className="card position-card" aria-labelledby="actions-title">
      <h2 id="actions-title">Your position</h2>

      {!connected && (
        <p className="muted gap-p">
          Connect your wallet to take part. You will contribute USDC and receive ORION at {formatPrice(s.priceUsdcPerOrion)} each.
        </p>
      )}

      {connected && user && (
        <>
          <div className="position-hero">
            <div className="stat big">
              <span>Your contribution</span>
              <strong data-testid="my-contribution">{formatUsdc(user.contribution)} USDC</strong>
            </div>
            <div className="stat big accent">
              <span>Your ORION allocation</span>
              <strong data-testid="my-allocation">{formatOrion(allocation)} ORION</strong>
            </div>
          </div>
          <p className={`position-status tone-${status.tone}`} data-testid="position-status">{status.label}</p>
          <dl className="facts compact">
            <div><dt>Share of the presale</dt><dd data-testid="my-share">{shareOfRaise(user.contribution, s.raised)}%</dd></div>
            <div><dt>Wallet limit left</dt><dd>{formatUsdc(room)} USDC</dd></div>
            <div><dt>USDC balance</dt><dd>{formatUsdc(user.usdcBalance)}</dd></div>
          </dl>
        </>
      )}

      {connected && user && can.contribute && (
        <div className="stack">
          <label htmlFor="amount">Amount to contribute (USDC)</label>
          <input
            id="amount"
            inputMode="decimal"
            placeholder={`${formatUsdc(s.minContribution)} – ${formatUsdc(s.maxContribution)}`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={busy}
          />
          <div className="quick">
            <button type="button" className="btn sm" disabled={busy} onClick={() => setQuick(s.minContribution)}>Min</button>
            <button type="button" className="btn sm" disabled={busy} onClick={() => setQuick(500_000_000n)}>500</button>
            <button type="button" className="btn sm" disabled={busy} onClick={() => setQuick(1_000_000_000n)}>1,000</button>
            <button type="button" className="btn sm" disabled={busy} onClick={() => setQuick(room < user.usdcBalance ? room : user.usdcBalance)}>Max</button>
          </div>
          {input !== "" && check && !check.ok && <p className="error" role="alert">{check.reason}</p>}
          {check?.ok && (
            <p className="muted" data-testid="preview">
              You will receive {orionPreview} ORION after the presale completes. Your total allocation would be {newAllocation} ORION.
              {check.partial && ` Only ${formatUsdc(check.accepted)} USDC fits under the hard cap.`}
            </p>
          )}
          {needsApproval ? (
            <button className="btn primary" disabled={busy} onClick={() => check?.ok && void actions.approve(check.accepted)}>
              1. Approve {check?.ok ? formatUsdc(check.accepted) : ""} USDC
            </button>
          ) : (
            <button
              className="btn primary"
              disabled={busy || !check?.ok}
              onClick={() => void actions.contribute(check?.ok ? check.accepted : 0n)}
            >
              {check?.ok && user.allowance !== 0n ? "2. " : ""}Contribute
            </button>
          )}
        </div>
      )}

      <div className="buttons">
        {connected && can.withdraw && (
          <button className="btn" disabled={busy} onClick={() => void actions.withdraw()}>
            Withdraw contribution
          </button>
        )}
        {connected && can.refund && (
          <button className="btn primary" disabled={busy} onClick={() => void actions.refund()}>
            Refund {user ? formatUsdc(user.contribution) : ""} USDC
          </button>
        )}
        {connected && can.claim && (
          <button className="btn primary" disabled={busy} onClick={() => void actions.claim()}>
            Claim {user ? formatOrion(user.claimable) : ""} ORION
          </button>
        )}
        {can.finalize && (
          <button className="btn" disabled={busy || !connected} onClick={() => void actions.finalize()}>
            Finalise presale (anyone can do this)
          </button>
        )}
      </div>
    </section>
  );
}
