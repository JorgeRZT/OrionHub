import { shortAddress } from "../lib/format";
import type { ChainConfig } from "../lib/chains";
import type { WalletState } from "../hooks/useWallet";

export function ConnectButton({ wallet, chain }: { wallet: WalletState; chain: ChainConfig }) {
  if (!wallet.hasWallet) {
    return (
      <a className="btn sm" href="https://metamask.io/download/" target="_blank" rel="noreferrer">
        Install MetaMask
      </a>
    );
  }
  if (!wallet.account) {
    return (
      <button className="btn sm primary" onClick={() => void wallet.connect()} disabled={wallet.connecting}>
        {wallet.connecting ? "Connecting…" : "Connect MetaMask"}
      </button>
    );
  }
  if (wallet.wrongNetwork) {
    return (
      <button className="btn sm warn" onClick={() => void wallet.switchNetwork()}>
        Switch to {chain.name}
      </button>
    );
  }
  return (
    <span className="pill" title={wallet.account}>
      {shortAddress(wallet.account)}
    </span>
  );
}
