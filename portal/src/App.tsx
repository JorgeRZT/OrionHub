import { useCallback, useEffect, useMemo, useState } from "react";
import { JsonRpcProvider } from "ethers";
import type { AppConfig } from "./lib/config";
import { isConfigured } from "./lib/config";
import { useWallet } from "./hooks/useWallet";
import { usePresale } from "./hooks/usePresale";
import { ConnectButton } from "./components/ConnectButton";
import { StatusCard } from "./components/StatusCard";
import { ActionPanel, type Actions } from "./components/ActionPanel";
import { Transparency } from "./components/Transparency";
import { Terms } from "./components/Terms";
import { Leaderboard } from "./components/Leaderboard";
import { useLeaderboard } from "./hooks/useLeaderboard";
import { Header } from "./components/site/Header";
import { Hero } from "./components/site/Hero";
import { Ticker } from "./components/site/Ticker";
import { Footer } from "./components/site/Footer";
import { StarField } from "./components/site/StarField";
import {
  Decisions, Faq, Governance, HowItWorks, Liquidity, Products, Roadmap, Security, Tokenomics, TransparencySection,
  Vision, WhitepaperCard,
} from "./components/site/Sections";
import * as presaleApi from "./lib/presale";
import { describeError, isUserRejection } from "./lib/errors";
import type { Eip1193Provider } from "./lib/wallet";
import { explorerAddressUrl, explorerTxUrl } from "./lib/chains";
import { useRoute } from "./lib/route";
import { SpreadPage } from "./components/spread/SpreadPage";

interface Props {
  config: AppConfig;
  /** Injected for tests; defaults to `window.ethereum`. */
  ethereum?: Eip1193Provider;
  pollMs?: number;
}

export default function App({ config, ethereum, pollMs }: Props) {
  const wallet = useWallet(config.chain, ethereum);
  const { route, navigate } = useRoute();

  useEffect(() => {
    document.title = route === "spread" ? "Orion Spread — ORION" : "ORION — Presale";
  }, [route]);
  const publicProvider = useMemo(
    () => (config.rpcUrl ? new JsonRpcProvider(config.rpcUrl, config.chain.id, { staticNetwork: true }) : undefined),
    [config.rpcUrl, config.chain.id],
  );

  const onRightChain = Boolean(wallet.account) && !wallet.wrongNetwork;
  const readProvider = onRightChain && wallet.provider ? wallet.provider : publicProvider;
  const { snapshot, error, refresh } = usePresale(
    readProvider,
    config.presale,
    onRightChain ? wallet.account : undefined,
    pollMs,
  );

  const board = useLeaderboard(
    readProvider,
    config.presale,
    config.fromBlock,
    snapshot ? `${snapshot.raised}-${snapshot.state}` : "none",
  );

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string; href?: string }>();

  const run = useCallback(
    async (label: string, send: (signer: Awaited<ReturnType<typeof wallet.getSigner>>) => Promise<{ hash: string; wait(): Promise<unknown> }>) => {
      setBusy(true);
      setNotice(undefined);
      try {
        const signer = await wallet.getSigner();
        const tx = await send(signer);
        setNotice({ kind: "ok", text: `${label}: transaction sent, waiting for confirmation…`, href: explorerTxUrl(config.chain, tx.hash) });
        await tx.wait();
        setNotice({ kind: "ok", text: `${label}: confirmed.`, href: explorerTxUrl(config.chain, tx.hash) });
        await refresh();
      } catch (e) {
        setNotice({ kind: "err", text: isUserRejection(e) ? "Cancelled in wallet." : describeError(e) });
      } finally {
        setBusy(false);
      }
    },
    [wallet, config.chain, refresh],
  );

  const actions: Actions = useMemo(
    () => ({
      approve: (amount) => run("Approve USDC", (s) => presaleApi.approveUsdc(s, snapshot!.usdc, snapshot!.presale, amount)),
      contribute: (amount) => run("Contribution", (s) => presaleApi.contribute(s, snapshot!.presale, amount)),
      withdraw: () => run("Withdrawal", (s) => presaleApi.withdrawContribution(s, snapshot!.presale)),
      refund: () => run("Refund", (s) => presaleApi.refund(s, snapshot!.presale)),
      claim: () => run("Claim", (s) => presaleApi.claim(s, snapshot!.presale)),
      finalize: () => run("Finalisation", (s) => presaleApi.finalizePresale(s, snapshot!.presale)),
    }),
    [run, snapshot],
  );

  const configured = isConfigured(config);

  return (
    <div className="site">
      <StarField />
      <Header network={config.chain.id === 8453 ? undefined : config.chain.name} route={route} onNavigate={navigate}>
        <ConnectButton wallet={wallet} chain={config.chain} />
      </Header>

      <main>
        {route === "spread" ? (
          <SpreadPage config={config} wallet={wallet} />
        ) : (
        <>
        <Hero />
        <Ticker />

        <section className="section presale" id="presale" aria-labelledby="presale-title">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Launch window</span>
              <h2 id="presale-title">Join the ORION presale</h2>
              <p className="lead">
                Contribute USDC on {config.chain.name}. Withdraw any time while it is live. If the minimum is not met,
                everything is refundable.
              </p>
            </div>

            {wallet.error && <p className="banner error" role="alert">{wallet.error}</p>}
            {wallet.wrongNetwork && (
              <p className="banner warning" role="status">
                Your wallet is on the wrong network. Switch to {config.chain.name} to take part.
              </p>
            )}
            {!configured && (
              <p className="banner error" role="alert">The presale contract address is not configured.</p>
            )}
            {error && <p className="banner error" role="alert">{error}</p>}
            {notice && (
              <p className={`banner ${notice.kind === "ok" ? "ok" : "error"}`} role="status" data-testid="notice">
                {notice.text} {notice.href && <a href={notice.href} target="_blank" rel="noreferrer">View</a>}
              </p>
            )}

            {snapshot ? (
              <div className="presale-grid">
                <StatusCard s={snapshot} />
                <ActionPanel snapshot={snapshot} connected={onRightChain} busy={busy} actions={actions} />
              </div>
            ) : (
              configured && !error && <div className="skeleton" aria-busy="true">Loading presale…</div>
            )}
            {snapshot && (
              <Leaderboard
                {...board}
                raised={snapshot.raised}
                priceUsdcPerOrion={snapshot.priceUsdcPerOrion}
                chain={config.chain}
                account={onRightChain ? wallet.account : undefined}
              />
            )}
            <Terms />
          </div>
        </section>

        <Vision />
        <Products onNavigate={navigate} />
        <HowItWorks />
        <Tokenomics />
        <Liquidity />
        <Governance />
        <Roadmap />
        <TransparencySection
          live={
            snapshot ? (
              <Transparency s={snapshot} chain={config.chain} />
            ) : (
              <div className="card live-card">
                <h3>Live on-chain data</h3>
                <p className="muted">Contract addresses, presale totals and the locked position appear here once the presale contract is live.</p>
              </div>
            )
          }
        />
        <Security />
        <Decisions />
        <WhitepaperCard />
        <Faq />
        </>
        )}
      </main>

      <Footer route={route} onNavigate={navigate} contractUrl={config.presale ? explorerAddressUrl(config.chain, config.presale) : undefined} />
    </div>
  );
}
