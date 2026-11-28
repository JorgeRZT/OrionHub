import { useEffect, useMemo, useState } from "react";
import type { AppConfig } from "../../lib/config";
import type { WalletState } from "../../hooks/useWallet";
import { useStepRunner } from "../../hooks/useStepRunner";
import { describeError } from "../../lib/errors";
import { explorerAddressUrl, explorerTxUrl } from "../../lib/chains";
import { shortAddress } from "../../lib/format";
import { DEAD, DEXES, type DexId, type QuoteAsset } from "../../lib/creator/constants";
import { buildSteps, describeResult, preflight, quoteAddress, QUOTE_DECIMALS, type MarketRequest, type MarketResult, type Preflight } from "../../lib/creator/markets";
import { loadTokenInfo, normaliseAddress, type TokenInfo } from "../../lib/creator/info";
import { formatAmount, formatUnitPrice, parseAmount } from "../../lib/creator/format";
import { swapPath, venueOfPool } from "../../lib/swap/swap";
import { RouteLink } from "../site/RouteLink";
import { STATUS_TEXT, ToolBanners, ToolHero } from "./shared";

interface Props {
  config: AppConfig;
  wallet: WalletState;
  onNavigate: (path: string) => void;
}

export function MarketMakerPage({ config, wallet, onNavigate }: Props) {
  const connected = Boolean(wallet.account) && !wallet.wrongNetwork;
  return (
    <div className="creator-page">
      <ToolHero eyebrow="Orion Launch · Market Maker · In development" title="Open a market for a token">
        Opens a new liquidity pool for a token you hold, on Aerodrome or Uniswap v2, v3 or v4, paired with USDC or WETH,
        and can burn the liquidity position in the same transaction. Do not have a token yet? Create one in the{" "}
        <RouteLink href="/token-creator" onNavigate={onNavigate}>Token Creator</RouteLink>.
      </ToolHero>
      <section className="container creator-grid single" aria-label="Market Maker">
        <ToolBanners config={config} wallet={wallet} />
        <MarketMaker config={config} wallet={wallet} connected={connected} onNavigate={onNavigate} />
      </section>
    </div>
  );
}


function MarketMaker({ config, wallet, connected, onNavigate }: Props & { connected: boolean }) {
  const [tokenInput, setTokenInput] = useState("");
  const [token, setToken] = useState<TokenInfo>();
  const [tokenError, setTokenError] = useState<string>();
  const [dex, setDex] = useState<DexId>("aerodrome");
  const [quote, setQuote] = useState<QuoteAsset>("USDC");
  const [quoteText, setQuoteText] = useState("");
  const [tokensText, setTokensText] = useState("");
  const [burn, setBurn] = useState<boolean | undefined>(undefined);
  const [pre, setPre] = useState<Preflight>();
  const [result, setResult] = useState<MarketResult>();
  const [failure, setFailure] = useState<string>();
  const runner = useStepRunner();

  // `/market-maker?token=0x…&dex=uniswap-v3` pre-fills the form (the Token Creator links here)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const t = q.get("token");
    if (t && normaliseAddress(t)) setTokenInput(t.trim());
    const d = q.get("dex");
    if (d && DEXES.some((x) => x.id === d)) setDex(d as DexId);
  }, []);

  const started = runner.steps.length > 0;
  const address = normaliseAddress(tokenInput);

  // read the token whenever the address or the account changes
  useEffect(() => {
    setToken(undefined);
    setTokenError(undefined);
    if (!tokenInput.trim()) return;
    if (!address) {
      setTokenError("That is not a valid address.");
      return;
    }
    if (!wallet.provider || !wallet.account) return;
    let cancelled = false;
    loadTokenInfo(wallet.provider, address, wallet.account)
      .then((t) => !cancelled && setToken(t))
      .catch(() => !cancelled && setTokenError("That address is not a token on this network."));
    return () => {
      cancelled = true;
    };
  }, [address, tokenInput, wallet.provider, wallet.account]);

  const quoteAmount = parseAmount(quoteText, QUOTE_DECIMALS[quote]);
  const tokenAmount = token ? parseAmount(tokensText, token.decimals) : undefined;

  const request: MarketRequest | undefined = useMemo(
    () => (token && wallet.account && quoteAmount && tokenAmount && burn !== undefined
      ? { dex, token: token.address, quote, quoteAmount, tokenAmount, burn, account: wallet.account }
      : undefined),
    [token, wallet.account, quoteAmount, tokenAmount, burn, dex, quote],
  );

  // check everything that can be checked before any transaction
  useEffect(() => {
    setPre(undefined);
    if (!request || !wallet.provider || started || !connected) return;
    let cancelled = false;
    preflight(wallet.provider, request)
      .then((p) => !cancelled && setPre(p))
      .catch((e) => !cancelled && setPre({ ok: false, issues: [describeError(e)], warnings: [], wrapAmount: 0n }));
    return () => {
      cancelled = true;
    };
  }, [request, wallet.provider, started, connected]);

  const percentButtons = [1, 10, 50, 100];
  function setPercent(p: number) {
    if (!token) return;
    const amount = (token.balance * BigInt(p)) / 100n;
    setTokensText(formatAmount(amount, token.decimals, token.decimals).replace(/,/g, ""));
  }

  async function open() {
    if (!request || !wallet.provider) return;
    setFailure(undefined);
    try {
      const signer = await wallet.getSigner();
      const receipt = await runner.run(buildSteps(request), signer);
      if (receipt) setResult(await describeResult(wallet.provider, request, receipt));
    } catch (e) {
      setFailure(describeError(e));
    }
  }

  const price = quoteAmount && tokenAmount && token
    ? formatUnitPrice(quoteAmount, QUOTE_DECIMALS[quote], tokenAmount, token.decimals)
    : undefined;
  const share = tokenAmount && token && token.totalSupply > 0n ? Number((tokenAmount * 10_000n) / token.totalSupply) / 100 : undefined;
  const impliedValue = quoteAmount && tokenAmount && token
    ? formatAmount((quoteAmount * token.totalSupply) / tokenAmount, QUOTE_DECIMALS[quote] + 0, 2).replace(/\.00$/, "")
    : undefined;
  const dexInfo = DEXES.find((d) => d.id === dex)!;
  const canStart = !runner.running && !runner.finished && (started || Boolean(request && pre?.ok && connected));

  return (
    <div className="card creator-card" aria-labelledby="market-maker-title">
      <h2 id="market-maker-title">Market Maker</h2>
      <p className="muted">
        Opens a new pool for a token you hold, paired with USDC or WETH, at the price given by the amounts you choose.
        It only opens new pools: if the pair already exists on that exchange it stops.
      </p>

      <div className="field">
        <label htmlFor="mm-token">Token address</label>
        <input id="mm-token" placeholder="0x…" value={tokenInput} onChange={(e) => setTokenInput(e.target.value.trim())} disabled={started} spellCheck={false} />
        {token && <p className="hint ok" data-testid="mm-token-info">{token.name} ({token.symbol}) · you hold {formatAmount(token.balance, token.decimals)} of {formatAmount(token.totalSupply, token.decimals, 0)}</p>}
        {tokenError && <p className="hint bad" data-testid="mm-token-error">{tokenError}</p>}
      </div>

      <fieldset className="field dex-field" disabled={started}>
        <legend>Where</legend>
        <div className="dex-options" role="radiogroup" aria-label="Exchange">
          {DEXES.map((d) => (
            <label key={d.id} className={`dex-option ${dex === d.id ? "on" : ""}`}>
              <input type="radio" name="dex" value={d.id} checked={dex === d.id} onChange={() => setDex(d.id)} />
              <strong>{d.label}</strong>
              <span>{d.blurb}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor="mm-quote">Initial capital</label>
        <div className="seg" role="group" aria-label="Capital asset">
          {(["USDC", "WETH"] as QuoteAsset[]).map((q) => (
            <button key={q} type="button" className={quote === q ? "on" : ""} aria-pressed={quote === q} disabled={started} onClick={() => setQuote(q)}>{q}</button>
          ))}
        </div>
        <input id="mm-quote" inputMode="decimal" placeholder={quote === "USDC" ? "50" : "0.02"} value={quoteText} onChange={(e) => setQuoteText(e.target.value)} disabled={started} />
        <p className="hint">{quote === "WETH" ? "If you hold ETH instead of WETH, the missing part is wrapped for you." : "USDC on Base."}</p>
      </div>

      <div className="field">
        <label htmlFor="mm-tokens">Tokens that go into the pool</label>
        <input id="mm-tokens" inputMode="decimal" placeholder="10000000" value={tokensText} onChange={(e) => setTokensText(e.target.value)} disabled={started || !token} />
        <div className="presets">
          {percentButtons.map((p) => (
            <button key={p} type="button" className="btn sm" disabled={started || !token} onClick={() => setPercent(p)}>{p}% of my balance</button>
          ))}
        </div>
        {share !== undefined && <p className="hint">{share}% of the total supply.</p>}
      </div>

      <fieldset className="field" disabled={started}>
        <legend>After the pool is created</legend>
        <label className={`dex-option ${burn === true ? "on" : ""}`}>
          <input type="radio" name="burn" checked={burn === true} onChange={() => setBurn(true)} />
          <strong>Burn the liquidity</strong>
          <span>The pool position goes to the dead address in the same transaction. Nobody, including you, can ever withdraw it. Fees it earns cannot be collected either.</span>
        </label>
        <label className={`dex-option ${burn === false ? "on" : ""}`}>
          <input type="radio" name="burn" checked={burn === false} onChange={() => setBurn(false)} />
          <strong>Keep the liquidity</strong>
          <span>You hold the position and can remove the pool at any time, which anyone can see on-chain. Whoever trades should treat the liquidity as revocable.</span>
        </label>
      </fieldset>

      {price && token && (
        <dl className="facts" data-testid="mm-summary">
          <div><dt>Opening price</dt><dd>{price} {quote} per {token.symbol}</dd></div>
          {impliedValue && <div><dt>Implied by that price</dt><dd>{impliedValue} {quote} for the whole supply</dd></div>}
          <div><dt>Exchange</dt><dd>{dexInfo.label}</dd></div>
          <div><dt>Liquidity</dt><dd>{burn === undefined ? "Choose burn or keep" : burn ? `Burned (sent to ${shortAddress(DEAD)})` : "Kept by your wallet"}</dd></div>
        </dl>
      )}
      {price && <p className="muted small">The implied value is arithmetic from your own amounts, not a valuation. A pool this small moves a lot with every trade.</p>}

      {pre && !pre.ok && (
        <ul className="banner error" role="alert" data-testid="mm-issues">
          {pre.issues.map((i) => <li key={i}>{i}</li>)}
        </ul>
      )}
      {pre?.ok && pre.warnings.map((w) => <p key={w} className="banner warning" role="status">{w}</p>)}

      {started && (
        <ol className="step-list" data-testid="mm-steps" aria-label="Transactions">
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
        <button className="btn primary lg" type="button" disabled={!canStart} onClick={() => void open()}>
          {runner.running ? "Working…" : started && !runner.finished ? "Resume" : burn ? "Create the pool and burn it" : "Create the pool"}
        </button>
      )}

      {result && request && (
        <div className="result" data-testid="mm-result">
          <h3>Pool created</h3>
          <p>
            {request.dex === "uniswap-v3" || request.dex === "uniswap-v4" ? "Position" : "Pool"}:{" "}
            {explorerAddressUrl(config.chain, result.venue)
              ? <a href={explorerAddressUrl(config.chain, result.venue)} target="_blank" rel="noopener noreferrer">{shortAddress(result.venue)}</a>
              : <code>{shortAddress(result.venue)}</code>}
            {result.tokenId !== undefined && <> · NFT #{result.tokenId.toString()}</>}
          </p>
          <p>
            {request.burn
              ? <>The liquidity position is held by the dead address <code>{shortAddress(DEAD)}</code>. It cannot be withdrawn.</>
              : <>The liquidity position is held by your wallet. You can remove it from the exchange's own interface.</>}
          </p>
          <p className="muted small">Pairs with {request.quote} at {quoteAddress(request.quote)}.</p>
          <p>
            <RouteLink className="btn primary" href={swapPath(request.token, venueOfPool(request.dex))} onNavigate={onNavigate}>Open the swap page for this token</RouteLink>
          </p>
        </div>
      )}
    </div>
  );
}
