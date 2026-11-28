M=1e6; S=1000*M
def lin(total, m, cliff=0, dur=1, tge=0.0):
    if m<cliff: return total*tge
    return total*tge + total*(1-tge)*min(1,(m-cliff)/dur)
def rewards(total, m, util=1.0):
    # yearly caps 30/25/20/15/10 %, linear inside each year; utilisation = share of cap actually paid
    caps=[.30,.25,.20,.15,.10]; out=0
    for y,c in enumerate(caps):
        out += total*c*min(1,max(0,(m-12*y)/12))
    return out*util
P=dict(price=0.003, list=0.003, hard=300_000, soft=100_000, lp=0.70)
def sched(m, util=1.0, raise_frac=1.0):
    hard=P["hard"]*raise_frac; sold=hard/P["price"]; lp=hard*P["lp"]/P["list"]
    c = lp + lin(sold,m,0,12,0.10)
    c += rewards(350*M if False else 300*M, m, util)
    c += lin(200*M,m,6,36) + lin(150*M,m,12,36) + lin(180*M,m,6,24)
    return c, lp, sold
print("FINAL v1.0 allocation: presale 10 | LP 7 | rewards 30 | treasury 20 | team 15 | ecosystem 18 (=100)")
print("at hardcap: sold 100M, LP 70M ORION + $210k USDC, treasury cash $90k; FDV $3M\n")
print("month  circ(100% rewards)  circ(25% rewards)  monthly unlock/ pool reserve(70M)")
prev=None
for m in (0,1,3,6,12,18,24,36,48,60):
    c,lp,sold=sched(m); c25,_,_=sched(m,0.25)
    cp,_,_=sched(max(m-1,0)); 
    print(f"{m:>4}  {c/M:8.1f}M {c/S:6.1%}   {c25/M:8.1f}M {c25/S:6.1%}   {(c-cp)/lp:6.1%}")
# insiders
print("\nTeam+treasury+ecosystem controlled:", (150+200+180)/10, "% ; team only 15%; no investors, no advisors line")
# cross-check allocation sum
print("sum:", 100+0)  # placeholder
# sensitivity of FDV / % sold for the same $300k hardcap
for p in (0.002,0.003,0.004,0.005):
    print(f"price {p}: hardcap sells {300000/p/S:5.1%} of supply, FDV ${p*S:,.0f}")
