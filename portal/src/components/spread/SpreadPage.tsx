import { useCallback, useEffect, useMemo, useState } from "react";
import { isAddress } from "ethers";
import type { AppConfig } from "../../lib/config";
import type { WalletState } from "../../hooks/useWallet";
import { useDistribution } from "../../hooks/useDistribution";
import { describeError, isUserRejection } from "../../lib/errors";
import { explorerAddressUrl, explorerTxUrl } from "../../lib/chains";
import { formatAmount, shortAddress } from "../../lib/format";
import {
  approveToken, loadTokenInfo, MAX_RECIPIENTS_PER_TX, NotATokenError, parseAmount, parseRecipients, planDistribution,
  planPerWallet, sendNativeBatch, sendTokenBatch, type TokenInfo,
} from "../../lib/spread";

type Mode = "token" | "native";
/** `total`: split a total equally. `each`: send a fixed amount to every wallet. */
type Split = "total" | "each";

interface Props {
  config: AppConfig;
  wallet: WalletState;
}

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

const LABEL = { pending: "Waiting", sending: "Confirm in your wallet…", confirming: "Confirming…", done: "Confirmed ✓", failed: "Failed" } as const;

export function SpreadPage({ config, wallet }: Props) {
  const nativeSymbol = config.chain.nativeCurrency.symbol;
  const connected = Boolean(wallet.account) && !wallet.wrongNetwork;

  const [mode, setMode] = useState<Mode>("token");
  const [split, setSplit] = useState<Split>("total");
  const [tokenInput, setTokenInput] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [recipientsText, setRecipientsText] = useState("");
  const [dedupe, setDedupe] = useState(true);
  const [reviewing, setReviewing] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const [token, setToken] = useState<TokenInfo>();
  const [tokenError, setTokenError] = useState<string>();
  const [nativeBalance, setNativeBalance] = useState<bigint>();
  const [approving, setApproving] = useState(false);
  const [approved, setApproved] = useState(false);
  const [notice, setNotice] = useState<string>();

  const run = useDistribution();
  const locked = run.running || approving;
  const started = run.batches.length > 0;

  // ------------------------------------------------------------------ chain data
  const refresh = useCallback(async () => {
    if (!connected || !wallet.provider || !wallet.account || !config.spread) return;
    try {
      if (mode === "native") {
        setNativeBalance(await wallet.provider.getBalance(wallet.account));
      } else if (isAddress(tokenInput)) {
        setToken(await loadTokenInfo(wallet.provider, tokenInput, wallet.account, config.spread));
        setTokenError(undefined);
      }
    } catch (e) {
      if (e instanceof NotATokenError) setTokenError(e.message);
    }
  }, [connected, wallet.provider, wallet.account, config.spread, mode, tokenInput]);

  useEffect(() => {
    setToken(undefined);
    setTokenError(undefined);
    if (mode === "token" && tokenInput !== "" && !isAddress(tokenInput)) {
      setTokenError("Enter a valid token address (0x…).");
      return;
    }
    void refresh();
  }, [refresh, mode, tokenInput]);

  // ------------------------------------------------------------------ derived values
  const decimals = mode === "native" ? 18 : token?.decimals;
  const symbol = mode === "native" ? nativeSymbol : token?.symbol ?? "tokens";
  const balance = mode === "native" ? nativeBalance : token?.balance;
  const dec = decimals ?? 18;

  const parsed = useMemo(() => parseRecipients(recipientsText), [recipientsText]);
  const recipients = dedupe ? parsed.unique : parsed.all;
  const typed = decimals === undefined ? undefined : parseAmount(amountInput, decimals);
  const plan = useMemo(
    () => (split === "each" ? planPerWallet(typed, recipients) : planDistribution(typed, recipients)),
    [split, typed, recipients],
  );

  const problems: string[] = [];
  if (mode === "token" && !token) problems.push(tokenError ?? "Choose the token to distribute.");
  if (amountInput.trim() === "") problems.push("Enter the total amount to distribute.");
  else if (decimals !== undefined && typed === undefined) problems.push("The amount is not valid for this token.");
  if (parsed.invalid.length > 0) problems.push(`Fix or remove ${parsed.invalid.length} invalid ${parsed.invalid.length === 1 ? "entry" : "entries"}.`);
  if (recipients.length === 0 && parsed.invalid.length === 0) problems.push("Add at least one recipient.");
  if (plan.ok && balance !== undefined && plan.spent > balance) problems.push(`Your balance is too low (${formatAmount(balance, dec)} ${symbol}).`);
  else if (!plan.ok && typed !== undefined && recipients.length > 0) problems.push(plan.reason);
  const ready = problems.length === 0 && plan.ok;

  const needsApproval = mode === "token" && token !== undefined && plan.ok && token.allowance < plan.spent;
  const batchCount = plan.ok ? plan.batches.length : 0;

  // ------------------------------------------------------------------ actions
  async function approve() {
    if (!plan.ok || !token || !config.spread) return;
    setApproving(true);
    setNotice(undefined);
    try {
      const signer = await wallet.getSigner();
      const tx = await approveToken(signer, token.address, config.spread, plan.spent);
      await tx.wait();
      setApproved(true);
      await refresh();
    } catch (e) {
      setNotice(isUserRejection(e) ? "Cancelled in your wallet." : describeError(e));
    } finally {
      setApproving(false);
    }
  }

  async function send() {
    if (!plan.ok || !config.spread) return;
    setNotice(undefined);
    const spreadAddress = config.spread;
    await run.start(
      plan.batches,
      async (batch) => {
        const signer = await wallet.getSigner();
        return mode === "native"
          ? sendNativeBatch(signer, spreadAddress, batch)
          : sendTokenBatch(signer, spreadAddress, token!.address, batch);
      },
      refresh,
    );
  }

  function startOver() {
    run.reset();
    setReviewing(false);
    setConfirmed(false);
    setApproved(false);
    setAmountInput("");
    setRecipientsText("");
    setNotice(undefined);
  }

  async function loadFile(file: File | undefined) {
    if (!file) return;
    const text = await readText(file);
    setRecipientsText((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text));
  }

  const formDisabled = locked || started;

  // ------------------------------------------------------------------ render
  return (
    <div className="spread-page">
      <section className="section spread-hero">
        <div className="container">
          <span className="eyebrow">Orion Spread · In development</span>
          <h1>Spread tokens to many wallets, equally</h1>
          <p className="lead">
            Choose a token, an amount and a list of wallets. Orion Spread splits the amount equally and sends it in one
            transaction. The contract never holds your funds and has no owner.
          </p>
        </div>
      </section>

      <section className="container spread-grid" aria-label="Distribution">
        {!config.spread && <p className="banner error full" role="alert">The Orion Spread contract address is not configured.</p>}

        <div className="card spread-form" aria-labelledby="spread-form-title">
          <h2 id="spread-form-title">1. What do you want to send?</h2>

          <div className="seg" role="group" aria-label="Asset type">
            <button type="button" className={mode === "token" ? "on" : ""} aria-pressed={mode === "token"} disabled={formDisabled} onClick={() => setMode("token")}>ERC-20 token</button>
            <button type="button" className={mode === "native" ? "on" : ""} aria-pressed={mode === "native"} disabled={formDisabled} onClick={() => setMode("native")}>{nativeSymbol} (native)</button>
          </div>

          {mode === "token" && (
            <div className="field">
              <label htmlFor="token">Token address</label>
              <input id="token" placeholder="0x…" value={tokenInput} onChange={(e) => setTokenInput(e.target.value.trim())} disabled={formDisabled} spellCheck={false} />
              <div className="presets">
                {config.usdc && <button type="button" className="btn sm" disabled={formDisabled} onClick={() => setTokenInput(config.usdc!)}>USDC</button>}
                {config.orion && <button type="button" className="btn sm" disabled={formDisabled} onClick={() => setTokenInput(config.orion!)}>ORION</button>}
                {config.opsale && <button type="button" className="btn sm" disabled={formDisabled} onClick={() => setTokenInput(config.opsale!)}>OPSALE</button>}
              </div>
              {token && <p className="hint ok" data-testid="token-info">{token.symbol} · balance {formatAmount(token.balance, token.decimals)}</p>}
              {tokenError && <p className="hint bad" data-testid="token-error">{tokenError}</p>}
            </div>
          )}
          {mode === "native" && nativeBalance !== undefined && (
            <p className="hint ok" data-testid="native-balance">Balance {formatAmount(nativeBalance, 18)} {nativeSymbol}</p>
          )}

          <div className="seg" role="group" aria-label="How to set the amount">
            <button type="button" className={split === "total" ? "on" : ""} aria-pressed={split === "total"} disabled={formDisabled} onClick={() => setSplit("total")}>Split a total</button>
            <button type="button" className={split === "each" ? "on" : ""} aria-pressed={split === "each"} disabled={formDisabled} onClick={() => setSplit("each")}>Fixed amount per wallet</button>
          </div>

          <div className="field">
            <label htmlFor="amount">{split === "each" ? `Amount for each wallet (${symbol})` : `Total amount to distribute (${symbol})`}</label>
            <div className="with-btn">
              <input id="amount" inputMode="decimal" placeholder={split === "each" ? "1" : "0.0"} value={amountInput} onChange={(e) => setAmountInput(e.target.value)} disabled={formDisabled} />
              <button
                type="button" className="btn sm"
                disabled={formDisabled || balance === undefined || decimals === undefined}
                onClick={() => {
                  if (balance === undefined || decimals === undefined) return;
                  const max = split === "each" ? balance / BigInt(Math.max(recipients.length, 1)) : balance;
                  setAmountInput(formatAmount(max, decimals, decimals).replace(/,/g, ""));
                }}
              >
                Max
              </button>
            </div>
            {split === "each" && <p className="hint" data-testid="each-hint">Every wallet receives exactly this amount. The total is amount × number of wallets.</p>}
          </div>

          <h2 className="step-title">2. Who receives it?</h2>
          <div className="field">
            <label htmlFor="recipients">Wallet addresses</label>
            <textarea
              id="recipients" rows={8} spellCheck={false} disabled={formDisabled}
              placeholder={"One address per line, or separated by commas or spaces.\n0xAbc…\n0xDef…"}
              value={recipientsText} onChange={(e) => setRecipientsText(e.target.value)}
            />
            <div className="row-wrap">
              <label className="file">
                <input type="file" accept=".txt,.csv,text/plain,text/csv" aria-label="Upload a list" disabled={formDisabled} onChange={(e) => void loadFile(e.target.files?.[0])} />
                <span className="btn sm">Upload .txt / .csv</span>
              </label>
              <label className="check">
                <input type="checkbox" checked={dedupe} disabled={formDisabled} onChange={(e) => setDedupe(e.target.checked)} />
                Remove duplicates
              </label>
            </div>
            <p className="hint" data-testid="recipient-counts">
              {recipients.length} {recipients.length === 1 ? "wallet" : "wallets"}
              {parsed.duplicates > 0 && (dedupe
                ? ` · ${parsed.duplicates} duplicate${parsed.duplicates === 1 ? "" : "s"} removed`
                : ` · ${parsed.duplicates} duplicate${parsed.duplicates === 1 ? "" : "s"} will receive extra shares`)}
              {parsed.invalid.length > 0 && ` · ${parsed.invalid.length} invalid`}
            </p>
            {parsed.invalid.length > 0 && (
              <ul className="invalid-list" data-testid="invalid-list">
                {parsed.invalid.slice(0, 5).map((x) => (
                  <li key={x.position}>#{x.position} <code>{shortAddress(x.value)}</code>: {x.reason}</li>
                ))}
                {parsed.invalid.length > 5 && <li>…and {parsed.invalid.length - 5} more</li>}
              </ul>
            )}
          </div>
        </div>

        <div className="card spread-summary" aria-labelledby="spread-summary-title">
          <h2 id="spread-summary-title">Summary</h2>
          <dl className="facts compact" data-testid="summary">
            <div><dt>Recipients</dt><dd data-testid="sum-recipients">{recipients.length}</dd></div>
            <div><dt>Each wallet receives</dt><dd data-testid="sum-each">{plan.ok ? `${formatAmount(plan.perWallet, dec)} ${symbol}` : "–"}</dd></div>
            <div><dt>Total distributed</dt><dd data-testid="sum-total">{plan.ok ? `${formatAmount(plan.spent, dec)} ${symbol}` : "–"}</dd></div>
            <div><dt>Stays in your wallet</dt><dd data-testid="sum-remainder">{plan.ok ? `${formatAmount(plan.remainder, dec)} ${symbol}` : "–"}</dd></div>
            <div><dt>Transactions</dt><dd data-testid="sum-batches">{batchCount || "–"}</dd></div>
            <div><dt>Protocol fee</dt><dd>None (network gas only)</dd></div>
          </dl>

          {batchCount > 1 && (
            <p className="hint" data-testid="batch-note">
              A transaction can carry up to {MAX_RECIPIENTS_PER_TX} wallets, so this will be sent as {batchCount} transactions.
            </p>
          )}
          {mode === "token" && <p className="hint">Tokens that charge a fee on transfer deliver slightly less to each wallet.</p>}

          {!ready && (amountInput !== "" || recipientsText !== "" || tokenInput !== "") && (
            <ul className="problems" data-testid="problems">
              {problems.map((p) => <li key={p}>{p}</li>)}
            </ul>
          )}

          <div className="actions">
            {!wallet.hasWallet && <a className="btn primary" href="https://metamask.io/download/" target="_blank" rel="noreferrer">Install MetaMask</a>}
            {wallet.hasWallet && !wallet.account && <button className="btn primary" type="button" onClick={() => void wallet.connect()}>Connect wallet</button>}
            {wallet.account && wallet.wrongNetwork && <button className="btn warn" type="button" onClick={() => void wallet.switchNetwork()}>Switch to {config.chain.name}</button>}
            {connected && !reviewing && !started && (
              <button className="btn primary lg" type="button" disabled={!ready || !config.spread} onClick={() => setReviewing(true)}>Review distribution</button>
            )}
          </div>

          {connected && reviewing && !started && plan.ok && (
            <div className="review" data-testid="review">
              <h3>Review</h3>
              <p>
                You are about to send <strong>{formatAmount(plan.spent, dec)} {symbol}</strong> to{" "}
                <strong>{recipients.length}</strong> {recipients.length === 1 ? "wallet" : "wallets"} ({formatAmount(plan.perWallet, dec)} {symbol} each),
                in {batchCount} {batchCount === 1 ? "transaction" : "transactions"}.
              </p>
              <label className="check">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                I checked the wallets and the amounts. I understand that transactions cannot be reversed.
              </label>
              <div className="buttons">
                <button className="btn" type="button" disabled={locked} onClick={() => { setReviewing(false); setConfirmed(false); }}>Back</button>
                {needsApproval ? (
                  <button className="btn primary" type="button" disabled={!confirmed || locked} onClick={() => void approve()}>
                    {approving ? "Approving…" : `1. Approve ${formatAmount(plan.spent, dec)} ${symbol}`}
                  </button>
                ) : (
                  <button className="btn primary" type="button" disabled={!confirmed || locked} onClick={() => void send()}>
                    {approved ? "2. " : ""}Send distribution
                  </button>
                )}
              </div>
            </div>
          )}

          {notice && <p className="hint bad" data-testid="spread-notice">{notice}</p>}
        </div>

        {started && (
          <div className="card full progress-card" data-testid="batch-progress" aria-label="Progress">
            <h2>{run.done ? "Distribution complete" : "Sending"}</h2>
            <ol className="batches">
              {run.batches.map((b, i) => {
                const url = b.hash ? explorerTxUrl(config.chain, b.hash) : undefined;
                const size = plan.ok ? plan.batches[i]?.recipients.length : undefined;
                return (
                  <li key={i} className={`bt-${b.status}`} data-testid="batch-row">
                    <span>Transaction {i + 1}{size !== undefined ? ` · ${size} wallets` : ""}</span>
                    <b>{LABEL[b.status]}</b>
                    {url && <a href={url} target="_blank" rel="noopener noreferrer">View</a>}
                    {b.error && <em className="bt-error">{b.error}</em>}
                  </li>
                );
              })}
            </ol>
            {run.done && plan.ok && (
              <p className="hint ok" data-testid="spread-done">
                Sent {formatAmount(plan.spent, dec)} {symbol} to {recipients.length} wallets
                {plan.remainder > 0n && `. ${formatAmount(plan.remainder, dec)} ${symbol} stayed in your wallet`}.
              </p>
            )}
            <div className="buttons">
              {!run.done && !run.running && run.nextIndex !== undefined && run.batches[run.nextIndex].status === "failed" && (
                <button className="btn primary" type="button" onClick={() => void send()}>Retry transaction {run.nextIndex + 1}</button>
              )}
              {run.done && <button className="btn" type="button" onClick={startOver}>Start a new distribution</button>}
            </div>
          </div>
        )}
      </section>

      <section className="container spread-info" aria-labelledby="spread-info-title">
        <h2 id="spread-info-title">Good to know</h2>
        <ul className="checks">
          <li>The amount is split equally. Any remainder that does not divide evenly stays in your wallet.</li>
          <li>Tokens go straight from your wallet to each recipient. The contract never holds them and has no owner.</li>
          <li>If one transfer fails, the whole transaction reverts and nothing is sent.</li>
          <li>Each transaction carries up to {MAX_RECIPIENTS_PER_TX} wallets. Longer lists are sent in several transactions.</li>
          <li>The approval you sign is for exactly the amount you distribute, never unlimited.</li>
          <li>Please do not use this tool to send unsolicited tokens or to spam wallets.</li>
        </ul>
        {config.spread && (
          <p className="hint" data-testid="spread-contract">
            Contract:{" "}
            {explorerAddressUrl(config.chain, config.spread) ? (
              <a href={explorerAddressUrl(config.chain, config.spread)} target="_blank" rel="noopener noreferrer" title={config.spread}>{config.spread}</a>
            ) : (
              <code>{config.spread}</code>
            )}
            . It has no owner and no admin functions. It has not been independently audited.
          </p>
        )}
      </section>
    </div>
  );
}
