import { formatOrion, formatUsdc, shortAddress } from "../lib/format";
import { explorerAddressUrl, type ChainConfig } from "../lib/chains";
import { rankOf, type Buyer } from "../lib/leaderboard";
import { orionAllocation, shareOfRaise } from "../lib/position";

interface Props {
  buyers: Buyer[];
  raised: bigint;
  priceUsdcPerOrion: bigint;
  chain: ChainConfig;
  account?: string;
  loading: boolean;
  ready: boolean;
  error?: string;
  limit?: number;
}

export function Leaderboard({ buyers, raised, priceUsdcPerOrion, chain, account, loading, ready, error, limit = 10 }: Props) {
  const top = buyers.slice(0, limit);
  const myRank = rankOf(buyers, account);
  const me = myRank !== undefined && myRank > limit ? buyers[myRank - 1] : undefined;

  function Row({ buyer, rank }: { buyer: Buyer; rank: number }) {
    const url = explorerAddressUrl(chain, buyer.address);
    const mine = account !== undefined && buyer.address.toLowerCase() === account.toLowerCase();
    return (
      <li className={`lb-row ${mine ? "lb-me" : ""} ${rank <= 3 ? `lb-top lb-top-${rank}` : ""}`} data-testid="lb-row">
        <span className="lb-rank" aria-label={`Rank ${rank}`}>{rank}</span>
        <span className="lb-addr">
          {url ? (
            <a href={url} target="_blank" rel="noopener noreferrer" title={buyer.address}>{shortAddress(buyer.address)}</a>
          ) : (
            <span title={buyer.address}>{shortAddress(buyer.address)}</span>
          )}
          {mine && <b className="lb-you">You</b>}
        </span>
        <span className="lb-amount">{formatUsdc(buyer.contribution)} <small>USDC</small></span>
        <span className="lb-orion">{formatOrion(orionAllocation(buyer.contribution, priceUsdcPerOrion), 0)} <small>ORION</small></span>
        <span className="lb-share">{shareOfRaise(buyer.contribution, raised)}%</span>
      </li>
    );
  }

  return (
    <section className="card leaderboard" aria-labelledby="leaderboard-title">
      <div className="row">
        <h2 id="leaderboard-title">Top buyers</h2>
        {ready && !error && <span className="badge" data-testid="lb-count">{buyers.length} {buyers.length === 1 ? "buyer" : "buyers"}</span>}
      </div>

      {!ready && loading && <p className="muted gap-p">Reading contributions from the blockchain…</p>}
      {error && <p className="muted gap-p" data-testid="lb-error">{error}</p>}
      {ready && !error && top.length === 0 && (
        <p className="muted gap-p" data-testid="lb-empty">No contributions yet. The first buyer takes the number one spot.</p>
      )}

      {top.length > 0 && (
        <ol className="lb-list" aria-label="Biggest buyers">
          {top.map((b, i) => <Row key={b.address} buyer={b} rank={i + 1} />)}
          {me && (
            <>
              <li className="lb-gap" aria-hidden="true">···</li>
              <Row buyer={me} rank={myRank!} />
            </>
          )}
        </ol>
      )}

      <p className="muted small gap-p">
        Ranked by current contribution, from public on-chain data. Each row is a wallet, not necessarily a different
        person. Withdrawn contributions drop out of the ranking.
      </p>
    </section>
  );
}
