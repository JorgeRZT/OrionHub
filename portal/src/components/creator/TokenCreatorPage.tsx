import { useState } from "react";
import type { AppConfig } from "../../lib/config";
import type { WalletState } from "../../hooks/useWallet";
import { describeError, isUserRejection } from "../../lib/errors";
import { explorerAddressUrl, explorerTxUrl } from "../../lib/chains";
import { MAX_DECIMALS, MAX_SUPPLY_TOKENS } from "../../lib/creator/constants";
import { DEFAULT_DECIMALS, DEFAULT_SUPPLY, deployToken, validateToken, verifyDeployedToken, type TokenErrors } from "../../lib/creator/token";
import { RouteLink } from "../site/RouteLink";
import { ToolBanners, ToolHero } from "./shared";

interface Props {
  config: AppConfig;
  wallet: WalletState;
  onNavigate: (path: string) => void;
}

export function TokenCreatorPage({ config, wallet, onNavigate }: Props) {
  const connected = Boolean(wallet.account) && !wallet.wrongNetwork;
  return (
    <div className="creator-page">
      <ToolHero eyebrow="Orion Launch · Token Creator · In development" title="Create a token">
        Deploy a plain, fixed-supply token from your wallet. You choose the name, the symbol, the supply and the decimals,
        and the whole supply is minted once to you. ORION charges nothing, holds nothing and has no admin. To open a pool
        for it, use the <RouteLink href="/market-maker" onNavigate={onNavigate}>Market Maker</RouteLink>.
      </ToolHero>
      <section className="container creator-grid single" aria-label="Token Creator">
        <ToolBanners config={config} wallet={wallet} />
        <TokenCreator config={config} wallet={wallet} connected={connected} onNavigate={onNavigate} />
      </section>
    </div>
  );
}


function TokenCreator({ config, wallet, connected, onNavigate }: Props & { connected: boolean }) {
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [supply, setSupply] = useState(DEFAULT_SUPPLY);
  const [decimals, setDecimals] = useState(DEFAULT_DECIMALS);
  const [errors, setErrors] = useState<TokenErrors>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string; href?: string }>();
  const [created, setCreated] = useState<{ address: string; hash: string }>();

  async function create() {
    const v = validateToken({ name, symbol, supply, decimals });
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
    } catch (e) {
      setNotice({ kind: "err", text: isUserRejection(e) ? "Cancelled in your wallet." : describeError(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card creator-card" aria-labelledby="token-creator-title">
      <h2 id="token-creator-title">Token Creator</h2>
      <p className="muted">
        A standard ERC-20. The whole supply is minted once, to your wallet. It has no owner, no minting,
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
      <div className="field">
        <label htmlFor="tc-decimals">Decimals</label>
        <input id="tc-decimals" inputMode="numeric" placeholder="12" value={decimals} onChange={(e) => setDecimals(e.target.value)} disabled={busy} />
        <p className="hint">From 0 to {MAX_DECIMALS}. Most tokens use 18; this form starts at {DEFAULT_DECIMALS}. It cannot be changed afterwards.</p>
        {errors.decimals && <p className="hint bad">{errors.decimals}</p>}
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
          <p className="muted small">The whole supply is in your wallet. Add the address to your wallet to see it.</p>
          <p>
            <RouteLink className="btn primary" href={`/market-maker?token=${created.address}`} onNavigate={onNavigate}>Open its market in the Market Maker</RouteLink>
          </p>
        </div>
      )}
    </div>
  );
}

