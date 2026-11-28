# Scale-free: everything depends on R = sold/LP_orion = (L/p)/lp_share
def drop(R, unlocked_frac, sell=1.0):
    s = R*unlocked_frac*sell
    return 1-(1/(1+s))**2
print("R by lp_share (L=p):", {s: round(1/s,2) for s in (0.5,0.6,0.7,0.8)})
print("\nWorst-case price drop if buyers sell 100% of unlocked; rows=lp_share, cols=unlocked fraction")
fr=[0.05,0.10,0.15,0.25,0.5,1.0]
print("lp\\unl", *[f"{f:>6.0%}" for f in fr])
for s in (0.5,0.6,0.7,0.8):
    print(f"{s:>6.0%}", *[f"{drop(1/s,f):>6.0%}" for f in fr])
print("\nSchedules at lp_share=70% (cumulative worst-case drop, 100% of unlocked sold)")
print("tge  dur |  day0  m1   m3   m6   m12")
for tge in (0.0,0.10,0.20,0.25):
    for dur in (3,6,9,12):
        row=[]
        for m in (0,1,3,6,12):
            u = tge + (1-tge)*min(1,m/dur)
            row.append(f"{drop(1/0.7,u):>4.0%}")
        print(f"{tge:>4.0%} {dur:>3} | "+"  ".join(row))
# same at 50% sold
print("\nSame, but only 50% of unlocked is sold")
for tge,dur in ((0.10,12),(0.10,9),(0.20,6),(0.25,4),(0.0,12)):
    row=[]
    for m in (0,1,3,6,12):
        u = tge + (1-tge)*min(1,m/dur)
        row.append(f"{drop(1/0.7,u,0.5):>4.0%}")
    print(f"{tge:>4.0%} {dur:>3} | "+"  ".join(row))
