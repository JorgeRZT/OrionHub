"""ORION tokenomics iteration model. Pure python, no deps.
Each version = dict of allocation + presale params. Metrics are computed, not asserted."""
import json

SUPPLY = 1_000_000_000

def vest(total, month, cliff=0, dur=0, tge=0.0):
    """Tokens released by `month` : tge fraction at 0, then cliff, then linear over dur."""
    if month < 0: return 0
    rel = total * tge
    if dur == 0: return total if month >= cliff else rel
    if month < cliff: return rel
    frac = min(1.0, (month - cliff) / dur)
    return rel + (total - rel) * frac

def build(v):
    p = v["presale"]
    raise_hard = p["hardcap"]
    sold = raise_hard / p["price"]                      # tokens sold at hardcap
    lp_usdc = raise_hard * p["lp_share"]
    lp_orion = lp_usdc / p["list_price"]
    return sold, lp_usdc, lp_orion

def circulating(v, month, raise_frac=1.0):
    """Circulating = unlocked presale + LP + vested buckets (rewards counted only as actually paid: upper bound = vested)."""
    p = v["presale"]
    hard = p["hardcap"] * raise_frac
    sold = hard / p["price"]
    lp_orion = hard * p["lp_share"] / p["list_price"]
    c = lp_orion
    c += vest(sold, month, p["claim_cliff"], p["claim_dur"], p["claim_tge"])
    for name, b in v["buckets"].items():
        c += vest(b["amt"], month, b.get("cliff", 0), b.get("dur", 0), b.get("tge", 0))
    return c

def dump_drop(v, sold_fraction_of_unlocked=1.0, month=0, raise_frac=1.0):
    """Price drop on constant-product full-range pool if buyers sell `x` of what they have unlocked."""
    p = v["presale"]
    hard = p["hardcap"] * raise_frac
    sold = hard / p["price"]
    lp_orion = hard * p["lp_share"] / p["list_price"]
    unlocked = vest(sold, month, p["claim_cliff"], p["claim_dur"], p["claim_tge"])
    s = unlocked * sold_fraction_of_unlocked
    mult = (lp_orion / (lp_orion + s)) ** 2
    usdc_out = hard * p["lp_share"] * s / (lp_orion + s)
    return 1 - mult, usdc_out, s

def report(name, v):
    sold, lp_usdc, lp_orion = build(v)
    tot = sold + lp_orion + sum(b["amt"] for b in v["buckets"].values())
    print(f"\n=== {name} ===")
    print(f"sold@hard {sold/1e6:.0f}M  LP orion {lp_orion/1e6:.1f}M  LP usdc ${lp_usdc:,.0f}  "
          f"FDV@presale ${v['presale']['price']*SUPPLY:,.0f}  FDV@list ${v['presale']['list_price']*SUPPLY:,.0f}")
    print(f"allocated (hardcap) {tot/1e6:.0f}M of 1000M; unsold/unused -> treasury")
    for m in (0, 1, 3, 6, 12, 24, 36, 48):
        c = circulating(v, m)
        print(f"  month {m:>2}: circulating {c/1e6:7.1f}M = {c/SUPPLY*100:5.1f}%", end="")
        if m > 0:
            prev = circulating(v, m-1); print(f"   unlock that month {(c-prev)/1e6:6.1f}M ({(c-prev)/c*100:4.1f}% of circ)", end="")
        print()
    for m in (0, 1, 3):
        d, u, s = dump_drop(v, 1.0, m)
        d5, u5, s5 = dump_drop(v, 0.5, m)
        print(f"  worst-case: buyers sell 100% unlocked @m{m}: price -{d*100:.0f}% (pool pays ${u:,.0f}); 50% -> -{d5*100:.0f}%")
    ins = sum(v["buckets"][k]["amt"] for k in v["insiders"])
    print(f"  insider/foundation-controlled share (team+ecosystem+treasury): {ins/SUPPLY*100:.0f}%")
    # presale buyer paper position at listing
    print(f"  presale buyer value at listing price = {v['presale']['list_price']/v['presale']['price']:.2f}x")
    # treasury cash
    hard = v["presale"]["hardcap"]; soft = v["presale"]["softcap"]
    print(f"  treasury cash: soft ${soft*(1-v['presale']['lp_share']):,.0f}  hard ${hard*(1-v['presale']['lp_share']):,.0f}")

M = 1e6
# v0.1 (current spec)
v01 = dict(
    presale=dict(price=0.002, list_price=0.002, hardcap=300_000, softcap=100_000, lp_share=0.60,
                 claim_cliff=0, claim_dur=0, claim_tge=1.0),
    buckets=dict(rewards=dict(amt=250*M, dur=48), treasury=dict(amt=150*M, cliff=6, dur=36),
                 team=dict(amt=200*M, cliff=12, dur=36), eco=dict(amt=150*M, dur=24)),
    insiders=["team", "eco", "treasury"])
# v0.2: only fix presale unlock + deeper pool (same price)
v02 = json.loads(json.dumps(v01))
v02["presale"].update(lp_share=0.70, claim_tge=0.25, claim_dur=4)
# v0.3: listing premium (presale discount), 20% TGE + 6 month linear, 70% LP
v03 = json.loads(json.dumps(v01))
v03["presale"].update(price=0.0024, list_price=0.003, hardcap=300_000, softcap=100_000, lp_share=0.70,
                      claim_tge=0.20, claim_dur=6)
# v0.4: v0.3 + fewer sold tokens at same $ raise (higher price) and trimmed insider block; rewards released by demand
v04 = json.loads(json.dumps(v03))
v04["presale"].update(price=0.003, list_price=0.0036, lp_share=0.70, claim_tge=0.20, claim_dur=6)
v04["buckets"] = dict(rewards=dict(amt=300*M, dur=60), treasury=dict(amt=150*M, cliff=6, dur=36),
                      team=dict(amt=150*M, cliff=12, dur=36), eco=dict(amt=100*M, cliff=6, dur=24))

for n, v in [("v0.1 current", v01), ("v0.2 vest buyers + deeper pool", v02), ("v0.3 listing premium", v03), ("v0.4 re-priced", v04)]:
    report(n, v)
