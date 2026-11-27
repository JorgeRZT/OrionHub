import type { ChainConfig } from "../lib/chains";
import { explorerAddressUrl } from "../lib/chains";
import { ZeroAddress } from "ethers";
import { formatOrion, formatUsdc, shortAddress } from "../lib/format";
import { FIXED_SUPPLY_TOKENS } from "../content";
import type { PresaleSnapshot } from "../lib/presale";

function AddressRow({ label, address, chain }: { label: string; address: string; chain: ChainConfig }) {
  const url = explorerAddressUrl(chain, address);
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        {url ? (
          <a href={url} target="_blank" rel="noreferrer" title={address}>{shortAddress(address)}</a>
        ) : (
          <span title={address}>{shortAddress(address)}</span>
        )}
      </dd>
    </div>
  );
}

export function Transparency({ s, chain }: { s: PresaleSnapshot; chain: ChainConfig }) {
  const hasPosition = s.genesisPool !== ZeroAddress;
  return (
    <div className="card live-card">
      <h3>Live on-chain data</h3>
      <dl className="facts">
        <AddressRow label="Presale contract" address={s.presale} chain={chain} />
        <AddressRow label="ORION token" address={s.orion} chain={chain} />
        <AddressRow label="USDC" address={s.usdc} chain={chain} />
        <AddressRow label="Genesis locker" address={s.locker} chain={chain} />
        <AddressRow label="Treasury" address={s.treasury} chain={chain} />
        {hasPosition && <AddressRow label="Genesis pool" address={s.genesisPool} chain={chain} />}
        {hasPosition && <div><dt>Locked position NFT</dt><dd>#{s.genesisTokenId.toString()}</dd></div>}
        {s.orionSupply !== undefined && (
          <div data-testid="live-supply">
            <dt>ORION total supply (read live)</dt>
            <dd>
              {formatOrion(s.orionSupply, 0)}
              {s.orionSupply === FIXED_SUPPLY_TOKENS * 10n ** 18n ? " · matches the fixed supply" : " · DIFFERS from the published fixed supply"}
            </dd>
          </div>
        )}
        <div><dt>Liquidity share of raise</dt><dd>{s.liquidityBps / 100}%</dd></div>
        <div><dt>Per-wallet limit</dt><dd>{formatUsdc(s.minContribution)} – {formatUsdc(s.maxContribution)} USDC</dd></div>
      </dl>
      <p className="muted">
        The Genesis liquidity position is held by the locker contract, which has no function to withdraw it.
        Locked liquidity does not guarantee the price of ORION. Source verification is not an audit.
      </p>
    </div>
  );
}
