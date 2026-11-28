import type { ReactNode } from "react";
import type { AppConfig } from "../../lib/config";
import type { WalletState } from "../../hooks/useWallet";
import type { StepState } from "../../hooks/useStepRunner";

export const STATUS_TEXT: Record<StepState["status"], string> = {
  pending: "Waiting",
  wallet: "Confirm in your wallet…",
  confirming: "Confirming…",
  done: "Done",
  skipped: "Not needed",
  failed: "Failed",
};

export function ToolHero({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return (
    <section className="section spread-hero">
      <div className="container">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p className="lead">{children}</p>
      </div>
    </section>
  );
}

/** The warning every tool page opens with, and the wallet / network banners. */
export function ToolBanners({ config, wallet, extra }: { config: AppConfig; wallet: WalletState; extra?: ReactNode }) {
  return (
    <>
      <div className="banner warning full" role="note">
        <strong>Read before you use it.</strong> Anybody can create any token, so creating one proves nothing about it, and
        a token with a pool is not safe or valuable because of that. These tools are not audited. Every transaction is
        irreversible, and burning the liquidity cannot be undone. Do not copy the name of an existing project. You pay
        network gas and the exchange fees, and nothing else. {extra}
      </div>
      {!wallet.hasWallet && <p className="banner error full" role="alert">No wallet detected. Install MetaMask or a compatible wallet.</p>}
      {wallet.wrongNetwork && (
        <p className="banner warning full" role="status">
          Your wallet is on the wrong network. <button className="btn sm warn" type="button" onClick={() => void wallet.switchNetwork()}>Switch to {config.chain.name}</button>
        </p>
      )}
      {config.chain.id !== 8453 && <p className="banner warning full" role="status">This tool only knows the exchanges deployed on Base. Switch the site to Base to use it.</p>}
    </>
  );
}
