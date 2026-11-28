import { useEffect, useMemo, useState } from "react";
import type { AppConfig } from "../../lib/config";
import type { WalletState } from "../../hooks/useWallet";
import { useStepRunner, type StepState } from "../../hooks/useStepRunner";
import { describeError, isUserRejection } from "../../lib/errors";
import { explorerAddressUrl, explorerTxUrl } from "../../lib/chains";
import { shortAddress } from "../../lib/format";
import { DEAD, DEXES, MAX_SUPPLY_TOKENS, type DexId, type QuoteAsset } from "../../lib/creator/constants";
import { deployToken, validateToken, verifyDeployedToken, type TokenErrors } from "../../lib/creator/token";
import { buildSteps, describeResult, preflight, quoteAddress, QUOTE_DECIMALS, type MarketRequest, type MarketResult, type Preflight } from "../../lib/creator/markets";
import { loadTokenInfo, normaliseAddress, type TokenInfo } from "../../lib/creator/info";
import { formatAmount, formatUnitPrice, parseAmount } from "../../lib/creator/format";

interface Props {
  config: AppConfig;
  wallet: WalletState;
}

const STATUS_TEXT: Record<StepState["status"], string> = {
  pending: "Waiting",
  wallet: "Confirm in your wallet…",
  confirming: "Confirming…",
  done: "Done",
  skipped: "Not needed",
  failed: "Failed",
};

export function CreatorPage({ config, wallet }: Props) {
  const connected = Boolean(wallet.account) && !wallet.wrongNetwork;
  const [createdToken, setCreatedToken] = useState<string>();

  return (
    <div className="creator-page">
      <section className="section spread-hero">
        <div className="container">
          <span className="eyebrow">Orion Launch · In development</span>
          <h1>Create a token. Open its market.</h1>
          <p className="lead">
            Two tools in one page. <strong>Token Creator</strong> deploys a plain, fixed-supply token from your wallet.
            <strong> Market Maker</strong> opens its liquidity pool on Aerodrome or Uniswap v2, v3 or v4, and can burn the
            liquidity position in the same transaction. ORION charges nothing, holds nothing and has no admin.
          </p>
        </div>
      </section>

      <section className="container creator-grid" aria-label="Token Creator and Market Maker">
        <div className="banner warning full" role="note">
          <strong>Read before you use it.</strong> Anybody can create any token, so creating one proves nothing about it, and
          a token with a pool is not safe or valuable because of that. These tools are not audited. Every transaction is
          irreversible, and burning the liquidity cannot be undone. Do not copy the name of an existing project. You pay
          network gas and the exchange fees, and nothing else.
        </div>

        {!wallet.hasWallet && <p className="banner error full" role="alert">No wallet detected. Install MetaMask or a compatible wallet.</p>}
        {wallet.wrongNetwork && (
          <p className="banner warning full" role="status">
            Your wallet is on the wrong network. <button className="btn sm warn" type="button" onClick={() => void wallet.switchNetwork()}>Switch to {config.chain.name}</button>
          </p>
        )}
        {config.chain.id !== 8453 && <p className="banner warning full" role="status">This tool only knows the exchanges deployed on Base. Switch the site to Base to use it.</p>}

        <TokenCreator config={config} wallet={wallet} connected={connected} onCreated={setCreatedToken} />
        <MarketMaker config={config} wallet={wallet} connected={connected} prefill={createdToken} />
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- Token Creator

function TokenCreator({ config, wallet, connected, onCreated }: Props & { connected: boolean; onCreated: (address: string) => void }) {
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [supply, setSupply] = useState("");
  const [errors, setErrors] = useState<TokenErrors>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string; href?: string }>();
  const [created, setCreated] = useState<{ address: string; hash: string }>();

  async function create() {
    const v = validateToken({ name, symbol, supply });
    if (!v.ok) {
      setErrors(v.errors);
      return;
    }
    setErrors({});
    setBusy(true);
    setNotice(undefined);
    try {
      const signer = await wallet.getSigner();
      const d = await deployToken(signer, v.value);
      setNotice({ kind: "ok", text: "Transaction sent. Waiting for confirmation…", href: explorerTxUrl(config.chain, d.tx.hash) });
      await d.tx.wait();
      await verifyDeployedToken(signer, d.address, v.value);
      setCreated({ address: d.address, hash: d.tx.hash });
      setNotice(undefined);
      onCreated(d.address);
    } catch (e) {
      setNotice({ kind: "err", text: isUserRejection(e) ? "Cancelled in your wallet." : describeError(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card creator-card" aria-labelledby="token-creator-title">
      <h2 id="token-creator-title">1. Token Creator</h2>
      <p className="muted">
        A standard ERC-20 with 18 decimals. The whole supply is minted once, to your wallet. It has no owner, no minting,
        no burning, no pause, no blacklist, no tax and no upgrades, and that cannot be changed later.
      </p>

      <div className="field">
        <label htmlFor="tc-name">Name</label>
        <input id="tc-name" placeholder="My Token" value={name} maxLength={64} onChange={(e) => setName(e.target.value)} disabled={busy} />
        {errors.name && <p className="hint bad">{errors.name}</p>}
      </div>
      <div className="field">
        <label htmlFor="tc-symbol">Symbol</label>
        <input id="tc-symbol" placeholder="MYT" value={symbol} maxLength={16} onChange={(e) => setSymbol(e.target.value)} disabled={busy} />
        {errors.symbol && <p className="hint bad">{errors.symbol}</p>}
      </div>
      <div className="field">
        <label htmlFor="tc-supply">Total supply (whole tokens)</label>
        <input id="tc-supply" inputMode="numeric" placeholder="1000000000" value={supply} onChange={(e) => setSupply(e.target.value)} disabled={busy} />
        <p className="hint">Between 1 and {MAX_SUPPLY_TOKENS.toLocaleString("en-US")}. It is fixed for good the moment the token is created.</p>
        {errors.supply && <p className="hint bad">{errors.supply}</p>}
      </div>

      {notice && (
        <p className={`banner ${notice.kind === "ok" ? "ok" : "error"}`} role={notice.kind === "err" ? "alert" : "status"} data-testid="token-notice">
          {notice.text} {notice.href && <a href={notice.href} target="_blank" rel="noopener noreferrer">View</a>}
        </p>
      )}

      {!wallet.account ? (
        <button className="btn primary lg" type="button" disabled={!wallet.hasWallet || wallet.connecting} onClick={() => void wallet.connect()}>Connect wallet</button>
      ) : (
        <button className="btn primary lg" type="button" disabled={!connected || busy || config.chain.id !== 8453} onClick={() => void create()}>
          {busy ? "Creating…" : "Create token"}
        </button>
      )}

      {created && (
        <div className="result" data-testid="token-created">
          <h3>Token created</h3>
          <p>
            Address: <code>{created.address}</code>{" "}
            {explorerAddressUrl(config.chain, created.address) && <a href={explorerAddressUrl(config.chain, created.address)} target="_blank" rel="noopener noreferrer">View on the explorer</a>}
          </p>
          <p className="muted small">The whole supply is in your wallet. Add the address to your wallet to see it, then open its market below.</p>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- Market Maker

function MarketMaker({ config, wallet, connected, prefill }: Props & { connected: boolean; prefill?: string }) {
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

  useEffect(() => {
    if (prefill) setTokenInput(prefill);
  }, [prefill]);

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
      <h2 id="market-maker-title">2. Market Maker</h2>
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
        </div>
      )}
    </div>
  );
}
