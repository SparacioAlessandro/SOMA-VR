import json
al=json.load(open('align2.json')); EV={'bird_left':.17,'chimes':.65,'bird_right':.79}; D=2.0
P=[('T05A','mountain'),('T05B','river'),('T03A','garden'),('T06B','bench/hands'),('T04B','veranda')]
def ov(s,a,b): return sum(max(0,min(b,y)-max(a,x)) for x,y in s)
print('share of the first 2 s of each sound that falls on speech, mindfulness / control; and nearest moment (max 3 s away) at which neither voice speaks for 2 s')
for t,n in P:
    M,C=al['SOMA-M-'+t],al['SOMA-C-'+t]; o=[n]
    for e,f in EV.items():
        tm,tc=f*M['dur'],f*C['dur']; a=ov(M['segs'],tm,tm+D)/D; b=ov(C['segs'],tc,tc+D)/D
        best=None
        for k in range(0,81):
            for sg in (1,-1):
                x=tc+sg*k*0.05
                if ov(M['segs'],x,x+D)<0.02 and ov(C['segs'],x,x+D)<0.02: best=x;break
            if best: break
        o.append(f"{e} {tc:.1f}s {a*100:.0f}/{b*100:.0f}% free {'-' if best is None else f'{best:.1f}'}")
    print(' | '.join(o))
print('\npauses shared by both voices, at least 1.0 s long, between 5 and 113 s')
for t,n in P:
    M,C=al['SOMA-M-'+t],al['SOMA-C-'+t]; r=[]; x=5.0; s=None
    while x<113:
        q=ov(M['segs'],x,x+.05)<.01 and ov(C['segs'],x,x+.05)<.01
        if q and s is None: s=x
        if not q and s is not None:
            if x-s>=1.0: r.append(f'{s:.1f}-{x:.1f}')
            s=None
        x+=.05
    sp=[sum(b-a for a,b in Z['segs'])/Z['dur']*100 for Z in(M,C)]
    print(n,f'speech {sp[0]:.0f}% / {sp[1]:.0f}% of the time;',', '.join(r) or 'none')
