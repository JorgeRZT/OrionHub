import { useEffect, useMemo, useState } from "react";
import type { Provider } from "ethers";
import type { AppConfig } from "../../lib/config";
import type { WalletState } from "../../hooks/useWallet";
import { useStepRunner } from "../../hooks/useStepRunner";
import { describeError } from "../../lib/errors";
import { explorerAddressUrl, explorerTxUrl } from "../../lib/chains";
import { shortAddress } from "../../lib/format";
import type { QuoteAsset } from "../../lib/creator/constants";
import { loadTokenInfo, normaliseAddress, type TokenInfo } from "../../lib/creator/info";
import { quoteAddress, QUOTE_DECIMALS } from "../../lib/creator/markets";
import { formatAmount, formatUnitPrice, parseAmount } from "../../lib/creator/format";
import {
  bestQuote, findPools, loadBalances, minimumOut, parseSwapParams, priceImpactBps, swapPath, swapPreflight, swapSteps, type Pool, type Quote, type Side,
  type SwapPreflight, type SwapVenue,
} from "../../lib/swap/swap";
import { STATUS_TEXT } from "../creator/shared";

interface Props {
  config: AppConfig;
  wallet: WalletState;
  /** Provider used to read the pools when the wallet is not connected. */
  readProvider?: Provider;
}

const VENUES: { id: SwapVenue; label: string }[] = [
  { id: "aerodrome", label: "Aerodrome" },
  { id: "uniswap", label: "Uniswap (v2, v3, v4)" },
];
const SLIPPAGES = [50, 100, 300, 1000];

export function SwapPage({ config, wallet, readProvider }: Props) {
  const params = useMemo(() => parseSwapParams(window.location.search), []);
  const token = params.token ? normaliseAddress(params.token) : undefined;
  const [venue, setVenue] = useState<SwapVenue>(params.venue ?? "aerodrome");
  const [side, setSide] = useState<Side>("buy");
  const [asset, setAsset] = useState<QuoteAsset>("USDC");
  const [amountText, setAmountText] = useState("");
  const [slippage, setSlippage] = useState(100);

  const [info, setInfo] = useState<TokenInfo>();
  const [infoError, setInfoError] = useState<string>();
  const [pools, setPools] = useState<Pool[]>();
  const [quote, setQuote] = useState<Quote>();
  const [quoting, setQuoting] = useState(false);
  const [impact, setImpact] = useState<number>();
  const [pre, setPre] = useState<SwapPreflight>();
  const [balances, setBalances] = useState<{ token: bigint; asset: bigint }>();
  const [failure, setFailure] = useState<string>();
  const [done, setDone] = useState<string>();
  const runner = useStepRunner();

  const connected = Boolean(wallet.account) && !wallet.wrongNetwork;
  const provider: Provider | undefined = connected && wallet.provider ? wallet.provider : readProvider;
  const onBase = config.chain.id === 8453;

  // keep the URL in step with the venue the user picks, so the link can be shared
  useEffect(() => {
    if (token) window.history.replaceState({}, "", swapPath(token, venue));
  }, [token, venue]);

  // token information
  useEffect(() => {
    setInfo(undefined);
    setInfoError(undefined);
    if (!token || !provider) return;
    let cancelled = false;
    loadTokenInfo(provider, token, connected ? wallet.account : undefined)
      .then((i) => !cancelled && setInfo(i))
      .catch(() => !cancelled && setInfoError("That address is not a token on this network."));
    return () => { cancelled = true; };
  }, [token, provider, connected, wallet.account]);

  // pools of this venue that hold liquidity against the chosen asset
  useEffect(() => {
    setPools(undefined);
    setQuote(undefined);
    if (!token || !provider || !onBase) return;
    let cancelled = false;
    findPools(provider, venue, token, asset).then((p) => !cancelled && setPools(p)).catch(() => !cancelled && setPools([]));
    return () => { cancelled = true; };
  }, [token, provider, venue, asset, onBase]);

  // balances of the connected account
  useEffect(() => {
    setBalances(undefined);
    if (!connected || !wallet.account || !provider || !token) return;
    let cancelled = false;
    loadBalances(provider, token, asset, wallet.account)
      .then((b) => !cancelled && setBalances(b))
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [connected, wallet.account, provider, token, asset, runner.finished]);

  const assetAddress = quoteAddress(asset);
  const tokenIn = side === "buy" ? assetAddress : token;
  const tokenOut = side === "buy" ? token : assetAddress;
  const inDecimals = side === "buy" ? QUOTE_DECIMALS[asset] : info?.decimals;
  const outDecimals = side === "buy" ? info?.decimals : QUOTE_DECIMALS[asset];
  const amountIn = inDecimals !== undefined ? parseAmount(amountText, inDecimals) : undefined;
  const started = runner.steps.length > 0;

  // quote
  useEffect(() => {
    setQuote(undefined);
    setImpact(undefined);
    setPre(undefined);
    if (!provider || !pools || pools.length === 0 || !tokenIn || !tokenOut || !amountIn || started) return;
    let cancelled = false;
    setQuoting(true);
    const timer = setTimeout(async () => {
      const q = await bestQuote(provider, pools, tokenIn, tokenOut, amountIn);
      if (cancelled) return;
      setQuote(q);
      setQuoting(false);
      if (q) {
        priceImpactBps(provider, q, tokenIn, tokenOut).then((i) => !cancelled && setImpact(i));
        if (connected && wallet.account) swapPreflight(provider, tokenIn, amountIn, wallet.account).then((p) => !cancelled && setPre(p));
      }
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); setQuoting(false); };
  }, [provider, pools, tokenIn, tokenOut, amountIn, connected, wallet.account, started]);

  async function swap() {
    if (!quote || !tokenIn || !tokenOut || !wallet.account || !provider) return;
    setFailure(undefined);
    setDone(undefined);
    try {
      const signer = await wallet.getSigner();
      const receipt = await runner.run(
        swapSteps({ quote, tokenIn, tokenOut, minOut: minimumOut(quote.amountOut, slippage), account: wallet.account, wrapIfNeeded: side === "buy" && asset === "WETH" }),
        signer,
      );
      if (receipt) setDone(receipt.hash);
    } catch (e) {
      setFailure(describeError(e));
    }
  }

  function flip(next: Side) {
    runner.reset();
    setDone(undefined);
    setSide(next);
    setAmountText("");
  }

  const symbol = info?.symbol ?? "TOKEN";
  const outAmountText = quote && outDecimals !== undefined ? formatAmount(quote.amountOut, outDecimals, 6) : undefined;
  const minText = quote && outDecimals !== undefined ? formatAmount(minimumOut(quote.amountOut, slippage), outDecimals, 6) : undefined;
  const price = quote && inDecimals !== undefined && outDecimals !== undefined
    ? side === "buy"
      ? formatUnitPrice(quote.amountIn, inDecimals, quote.amountOut, outDecimals)
      : formatUnitPrice(quote.amountOut, outDecimals, quote.amountIn, inDecimals)
    : undefined;
  const insufficient = Boolean(amountIn && balances && (side === "sell" ? balances.token : balances.asset) < amountIn)
    && !(side === "buy" && asset === "WETH" && pre?.ok);
  const canSwap = connected && Boolean(quote) && !runner.running && !runner.finished && (started || (pre?.ok === true && !insufficient));

  if (!token) {
    return (
      <div className="swap-page">
        <section className="section spread-hero">
          <div className="container">
            <span className="eyebrow">Orion Swap · In development</span>
            <h1>Swap a token</h1>
            <p className="lead">
              Open this page with the token and the exchange in the address:{" "}
              <code>/swap?token=0x…&amp;dex=uniswap</code> or <code>/swap?token=0x…&amp;dex=aerodrome</code>.
            </p>
            {params.tokenInvalid && <p className="banner error" role="alert" data-testid="swap-param-error">The token in the address is not a valid address.</p>}
            {!params.tokenInvalid && <p className="banner warning" role="status" data-testid="swap-param-error">No token was given.</p>}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="swap-page">
      <section className="section spread-hero">
        <div className="container">
          <span className="eyebrow">Orion Swap · In development</span>
          <h1>{info ? `Swap ${info.symbol}` : "Swap a token"}</h1>
          <p className="lead">
            Buy or sell this token in its pool on {VENUES.find((v) => v.id === venue)!.label}. The swap goes straight from your
            wallet to the exchange's own contracts. ORION adds no fee and never holds your funds.
          </p>
        </div>
      </section>

      <section className="container creator-grid single" aria-label="Swap">
        <div className="banner warning full" role="note">
          <strong>Check the token.</strong> Anybody can create a token with any name, and a pool does not make a token safe or
          valuable. Compare the address below with the one the project published. Small pools move a lot with every trade.
          Nothing here is financial advice.
        </div>
        {params.venueInvalid && <p className="banner warning full" role="status" data-testid="swap-param-error">The exchange in the address is not "uniswap" or "aerodrome", so Aerodrome was selected.</p>}
        {!onBase && <p className="banner warning full" role="status">Swapping only works on Base. Switch the site to Base to use it.</p>}
        {wallet.wrongNetwork && (
          <p className="banner warning full" role="status">
            Your wallet is on the wrong network. <button className="btn sm warn" type="button" onClick={() => void wallet.switchNetwork()}>Switch to {config.chain.name}</button>
          </p>
        )}

        <div className="card creator-card" aria-labelledby="swap-title">
          <h2 id="swap-title">Swap</h2>

          <dl className="facts" data-testid="swap-token">
            <div><dt>Token</dt><dd>{info ? `${info.name} (${info.symbol})` : infoError ? "Unknown" : "Reading…"}</dd></div>
            <div><dt>Address</dt><dd>{explorerAddressUrl(config.chain, token) ? <a href={explorerAddressUrl(config.chain, token)} target="_blank" rel="noopener noreferrer" title={token}>{shortAddress(token)}</a> : <code>{shortAddress(token)}</code>}</dd></div>
            {balances && info && <div><dt>You hold</dt><dd>{formatAmount(balances.token, info.decimals)} {info.symbol}</dd></div>}
          </dl>
          {infoError && <p className="hint bad" role="alert" data-testid="swap-token-error">{infoError}</p>}

          <div className="field">
            <label>Exchange</label>
            <div className="seg" role="group" aria-label="Exchange">
              {VENUES.map((v) => (
                <button key={v.id} type="button" className={venue === v.id ? "on" : ""} aria-pressed={venue === v.id} disabled={started} onClick={() => setVenue(v.id)}>{v.label}</button>
              ))}
            </div>
          </div>

          <div className="seg" role="group" aria-label="Direction" style={{ marginTop: 16 }}>
            <button type="button" className={side === "buy" ? "on" : ""} aria-pressed={side === "buy"} disabled={started} onClick={() => flip("buy")}>Buy {symbol}</button>
            <button type="button" className={side === "sell" ? "on" : ""} aria-pressed={side === "sell"} disabled={started} onClick={() => flip("sell")}>Sell {symbol}</button>
          </div>

          <div className="field">
            <label htmlFor="swap-asset">{side === "buy" ? "Pay with" : "Receive"}</label>
            <div className="seg" role="group" aria-label="Asset">
              {(["USDC", "WETH"] as QuoteAsset[]).map((a) => (
                <button key={a} type="button" className={asset === a ? "on" : ""} aria-pressed={asset === a} disabled={started} onClick={() => setAsset(a)}>{a}</button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="swap-amount">{side === "buy" ? `Amount of ${asset} to pay` : `Amount of ${symbol} to sell`}</label>
            <input id="swap-amount" inputMode="decimal" placeholder="0.0" value={amountText} onChange={(e) => setAmountText(e.target.value)} disabled={started} />
            {side === "sell" && balances && info && (
              <div className="presets">
                <button type="button" className="btn sm" disabled={started} onClick={() => setAmountText(formatAmount(balances.token, info.decimals, info.decimals).replace(/,/g, ""))}>Max</button>
              </div>
            )}
            {side === "buy" && balances && <p className="hint">You hold {formatAmount(balances.asset, QUOTE_DECIMALS[asset])} {asset}{asset === "WETH" ? " (ETH is wrapped for you if needed)" : ""}.</p>}
          </div>

          <div className="field">
            <label>Slippage you accept</label>
            <div className="seg" role="group" aria-label="Slippage">
              {SLIPPAGES.map((b) => (
                <button key={b} type="button" className={slippage === b ? "on" : ""} aria-pressed={slippage === b} disabled={started} onClick={() => setSlippage(b)}>{b / 100}%</button>
              ))}
            </div>
          </div>

          {pools && pools.length === 0 && (
            <p className="banner warning" role="status" data-testid="swap-no-pool">
              No pool with liquidity for {symbol}/{asset} was found on {VENUES.find((v) => v.id === venue)!.label}. Try the other exchange or the other asset.
            </p>
          )}
          {quoting && <p className="muted" aria-busy="true">Getting a quote…</p>}
          {Boolean(amountIn) && pools && pools.length > 0 && !quoting && !quote && !started && (
            <p className="banner error" role="alert" data-testid="swap-no-quote">The pool cannot fill that amount. Try a smaller one.</p>
          )}

          {quote && outAmountText && minText && (
            <dl className="facts" data-testid="swap-quote">
              <div><dt>You receive about</dt><dd>{outAmountText} {side === "buy" ? symbol : asset}</dd></div>
              <div><dt>At least</dt><dd>{minText} {side === "buy" ? symbol : asset} (with {slippage / 100}% slippage)</dd></div>
              {price && <div><dt>Price</dt><dd>{price} {asset} per {symbol}</dd></div>}
              <div><dt>Route</dt><dd>{quote.pool.label}</dd></div>
              {impact !== undefined && <div><dt>Price impact</dt><dd className={impact >= 500 ? "warn-text" : undefined}>{(impact / 100).toFixed(2)}%</dd></div>}
            </dl>
          )}
          {impact !== undefined && impact >= 2000 && (
            <p className="banner error" role="alert" data-testid="swap-impact">
              This trade would move the price by about {(impact / 100).toFixed(0)}%. The pool is very small for this amount. You would get a much worse price than the pool shows right now.
            </p>
          )}
          {impact !== undefined && impact >= 500 && impact < 2000 && (
            <p className="banner warning" role="status" data-testid="swap-impact">This trade moves the price by about {(impact / 100).toFixed(1)}%.</p>
          )}
          {pre && !pre.ok && <ul className="banner error" role="alert" data-testid="swap-issues">{pre.issues.map((i) => <li key={i}>{i}</li>)}</ul>}
          {pre?.ok && pre.warnings.map((w) => <p key={w} className="banner warning" role="status">{w}</p>)}

          {started && (
            <ol className="step-list" data-testid="swap-steps" aria-label="Transactions">
              {runner.steps.map((s) => (
                <li key={s.key} className={`st-${s.status}`}>
                  <span>{s.label}</span>
                  <b>{STATUS_TEXT[s.status]}</b>
                  {s.hash && <a href={explorerTxUrl(config.chain, s.hash)} target="_blank" rel="noopener noreferrer">tx</a>}
                  {s.error && <em role="alert">{s.error}</em>}
                </li>
              ))}
            </ol>
          )}
          {failure && <p className="banner error" role="alert">{failure}</p>}

          {!wallet.account ? (
            <button className="btn primary lg" type="button" disabled={!wallet.hasWallet || wallet.connecting} onClick={() => void wallet.connect()}>Connect wallet</button>
          ) : (
            <button className="btn primary lg" type="button" disabled={!canSwap} onClick={() => void swap()}>
              {runner.running ? "Working…" : started && !runner.finished ? "Resume" : side === "buy" ? `Swap ${asset} for ${symbol}` : `Swap ${symbol} for ${asset}`}
            </button>
          )}

          {done && (
            <div className="result" data-testid="swap-done">
              <h3>Swap complete</h3>
              <p>{explorerTxUrl(config.chain, done) ? <a href={explorerTxUrl(config.chain, done)} target="_blank" rel="noopener noreferrer">View the transaction</a> : done}</p>
            </div>
          )}
          <p className="muted small">Quotes and swaps use the exchanges' own contracts on Base.</p>
        </div>
      </section>
    </div>
  );
}
