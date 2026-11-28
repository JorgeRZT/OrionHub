import { useEffect, useMemo } from "react";
import { JsonRpcProvider } from "ethers";
import type { AppConfig } from "./lib/config";
import { useWallet } from "./hooks/useWallet";
import { usePool } from "./hooks/usePool";
import { ConnectButton } from "./components/ConnectButton";
import { PoolCard } from "./components/PoolCard";
import { Header } from "./components/site/Header";
import { Hero } from "./components/site/Hero";
import { Ticker } from "./components/site/Ticker";
import { Footer } from "./components/site/Footer";
import { StarField } from "./components/site/StarField";
import {
  Decisions, Faq, Governance, HowItWorks, Liquidity, Products, Roadmap, Security, Tokenomics, TransparencySection,
  Vision, WhitepaperCard,
} from "./components/site/Sections";
import { explorerAddressUrl } from "./lib/chains";
import type { Eip1193Provider } from "./lib/wallet";
import { useRoute } from "./lib/route";
import { SpreadPage } from "./components/spread/SpreadPage";
import { TokenCreatorPage } from "./components/creator/TokenCreatorPage";
import { MarketMakerPage } from "./components/creator/MarketMakerPage";
import { SwapPage } from "./components/swap/SwapPage";
import { LAUNCH } from "./content";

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
    document.title = route === "spread" ? "Orion Spread — ORION" : route === "creator" ? "Token Creator — ORION" : route === "market" ? "Market Maker — ORION" : route === "swap" ? "Swap — ORION" : "ORION — Verifiable rules, useful apps";
  }, [route]);
  const publicProvider = useMemo(
    () => (config.rpcUrl ? new JsonRpcProvider(config.rpcUrl, config.chain.id, { staticNetwork: true }) : undefined),
    [config.rpcUrl, config.chain.id],
  );

  const onRightChain = Boolean(wallet.account) && !wallet.wrongNetwork;
  const readProvider = onRightChain && wallet.provider ? wallet.provider : publicProvider;
  const pool = usePool(readProvider, config.orion, config.usdc, config.pool, pollMs);

  return (
    <div className="site">
      <StarField />
      <Header network={config.chain.id === 8453 ? undefined : config.chain.name} route={route} onNavigate={navigate}>
        <ConnectButton wallet={wallet} chain={config.chain} />
      </Header>

      <main>
        {route === "spread" ? (
          <SpreadPage config={config} wallet={wallet} />
        ) : route === "creator" ? (
          <TokenCreatorPage config={config} wallet={wallet} onNavigate={navigate} />
        ) : route === "market" ? (
          <MarketMakerPage config={config} wallet={wallet} onNavigate={navigate} />
        ) : route === "swap" ? (
          <SwapPage config={config} wallet={wallet} readProvider={publicProvider} />
        ) : (
        <>
        <Hero />
        <Ticker />

        <section className="section launch" id="launch" aria-labelledby="launch-title">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">The launch</span>
              <h2 id="launch-title">No presale. A small market, opened in public.</h2>
              <p className="lead">
                ORION sells nothing and raises no money. The founder opens one {LAUNCH.exchange} pool on {config.chain.name} with
                about {LAUNCH.usdc} USDC of their own and 1% of the supply, and the rest unlocks slowly through public
                vesting contracts.
              </p>
            </div>
            <div className="banner warning" role="note">
              <strong>Read this first.</strong> The pool is tiny (about {LAUNCH.usdc} USD), so the price moves a lot with
              every trade, and the founder holds its LP tokens, so the liquidity is <strong>not locked</strong> and could
              be removed. Nothing here is financial advice or a promise of returns. You can lose everything you spend.
            </div>
            <PoolCard state={pool} chain={config.chain} orion={config.orion} usdc={config.usdc} />
          </div>
        </section>

        <Vision />
        <Products onNavigate={navigate} />
        <HowItWorks />
        <Tokenomics />
        <Liquidity />
        <Governance />
        <Roadmap />
        <TransparencySection />
        <Security />
        <Decisions />
        <WhitepaperCard />
        <Faq />
        </>
        )}
      </main>

      <Footer route={route} onNavigate={navigate} contractUrl={config.orion ? explorerAddressUrl(config.chain, config.orion) : undefined} />
    </div>
  );
}
