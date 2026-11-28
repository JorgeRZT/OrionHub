"""ORION tokenomics for a launch with NO presale: a $50 USDC seed in an Aerodrome volatile (x*y=k) pool.
Run: python3 -I aerodrome.py     (plain Python, no dependencies)

Everything is arithmetic on a constant-product pool: pool = (N ORION, USD usdc). Price = usdc / N.
"""
S = 1_000_000_000        # total supply
USD = 50.0               # initial USDC in the pool (the owner's capital)

def lin(total, m, cliff=0, dur=1):
    return 0.0 if m < cliff else total * min(1.0, (m - cliff) / dur)

def rewards(total, m, caps):
    out = 0.0
    for y, c in enumerate(caps):
        out += total * c * min(1.0, max(0.0, (m - 12 * y) / 12))
    return out

def impact(usd_in, usd=USD):
    """Price multiple after buying with usd_in USDC."""
    return (1 + usd_in / usd) ** 2

def sell_drop(tokens, n):
    """Price drop if `tokens` ORION are sold into a pool holding n ORION."""
    return 1 - (n / (n + tokens)) ** 2

def evaluate(name, v):
    f = v["pool"]; n = f * S
    price = USD / n
    print(f"\n=== {name} ===")
    print(f"pool {f:.2%} of supply = {n/1e6:,.1f}M ORION + ${USD:.0f}  ->  price ${price:.2e}   FDV ${price*S:,.0f}")
    print("  retail buys (price multiple / share of ORION supply received): " + "  ".join(
        f"${a}: x{impact(a):.2f} / {n*a/(USD+a)/S:.4%}" for a in (1, 5, 20, 50)))
    # who can sell, month by month
    team = lambda m: lin(v["team"] * S, m, v["team_cliff"], v["team_dur"])
    treas = lambda m: lin(v["treasury"] * S, m, v.get("treasury_cliff", 6), v.get("treasury_dur", 36))
    rew = lambda m: rewards(v["rewards"] * S, m, v["caps"])
    worst = 0; worst_m = 0; worst_team = 0
    for m in range(1, 61):
        t = team(m) - team(m - 1)
        total = t + (treas(m) - treas(m - 1)) + (rew(m) - rew(m - 1))
        if total / n > worst: worst, worst_m = total / n, m
        worst_team = max(worst_team, t / n)
    print(f"  monthly unlock / pool inventory: team max {worst_team:.0%}, all buckets max {worst:.0%} (month {worst_m})")
    # deepening: ORION needed to bring one side of the pool to $D at launch price and at 10x price
    for D in (500, 5000):
        need = D / price
        print(f"  to reach ${D:,} per side: needs {need/S:.1%} of supply at launch price, {need/10/S:.1%} at 10x price")
    print(f"  team value at launch FDV: ${v['team']*S*price:,.0f}; month-12 unlock value ${(team(13)-team(12))*price:,.2f}/month")

BASE = dict(pool=0.10, rewards=0.25, treasury=0.30, team=0.20, team_cliff=12, team_dur=36,
            caps=[.30, .25, .20, .15, .10])

it = {}
it["1: naive port of v0.1 (pool 10%)"] = dict(BASE)
it["2: pool 1%"] = dict(BASE, pool=0.01)
it["3: pool 1%, team 15% 12m+48m, bigger rewards"] = dict(BASE, pool=0.01, team=0.15, team_dur=48, rewards=0.40, treasury=0.30)
it["4: + slow-start rewards (5/20/25/30/20)"] = dict(it["3: pool 1%, team 15% 12m+48m, bigger rewards"], caps=[.05, .20, .25, .30, .20])
it["5: FINAL: pool 1%, every insider bucket 12m cliff + 48m, rewards 50% slow start, liquidity reserve 9%"] = dict(
    pool=0.01, rewards=0.50, treasury=0.25, team=0.15, team_cliff=12, team_dur=48,
    treasury_cliff=12, treasury_dur=48, caps=[.05, .20, .25, .30, .20], liq_reserve=0.09)
it["5b: control: same as 5 with a 2% pool"] = dict(it["5: FINAL: pool 1%, every insider bucket 12m cliff + 48m, rewards 50% slow start, liquidity reserve 9%"], pool=0.02, liq_reserve=0.08)

def circulating(v, m):
    n = v["pool"] * S
    c = n + lin(v.get("liq_reserve", 0) * S, m, 0, 36) + lin(v["team"] * S, m, v["team_cliff"], v["team_dur"])
    c += lin(v["treasury"] * S, m, v.get("treasury_cliff", 6), v.get("treasury_dur", 36)) + rewards(v["rewards"] * S, m, v["caps"])
    return c

if __name__ == "__main__":
    for k, v in it.items(): evaluate(k, v)
    fin = it["5: FINAL: pool 1%, every insider bucket 12m cliff + 48m, rewards 50% slow start, liquidity reserve 9%"]
    print("\nFINAL: maximum possible circulating supply (everything unlocked counts as circulating, even if never sold)")
    for m in (0, 6, 12, 24, 36, 48, 60):
        print(f"  month {m:>2}: {circulating(fin, m)/S:6.1%}")
    print(f"  allocation sum: {(fin['pool']+fin['liq_reserve']+fin['rewards']+fin['treasury']+fin['team'])*100:.0f}%")
