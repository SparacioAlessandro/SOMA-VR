# Start of every script line in a SOMA theme recording, found in two independent ways, on this computer, without any AI model:
#  A  pauses: which pauses fall between sentences, judged from the length of the sentences (dynamic programming)
#  B  sound: the recording is compared with a rule-based synthetic voice (eSpeak NG) reading the same text (MFCC + dynamic time warping)
import json,re,sys,subprocess,ctypes,numpy as np
from scipy.fftpack import dct
import espeakng_loader
A='/home/claude/soma/audios/'; SR=16000; H=160; N=400
lib=ctypes.CDLL(espeakng_loader.get_library_path()); buf=[]
CB=ctypes.CFUNCTYPE(ctypes.c_int,ctypes.POINTER(ctypes.c_short),ctypes.c_int,ctypes.c_void_p)
def _cb(w,n,e):
    if n>0 and w: buf.append(np.ctypeslib.as_array(w,(n,)).copy())
    return 0
cb=CB(_cb); rate=lib.espeak_Initialize(1,0,espeakng_loader.get_data_path().encode(),0); lib.espeak_SetSynthCallback(cb); lib.espeak_SetVoiceByName(b'en-us'); lib.espeak_SetParameter(1,150,0)
def tts(t):
    buf.clear(); b=t.encode(); lib.espeak_Synth(b,len(b)+1,0,0,0,1,None,None); lib.espeak_Synchronize(); x=np.concatenate(buf).astype(float)
    n=int(len(x)*SR/rate); return np.interp(np.arange(n)*rate/SR,np.arange(len(x)),x)
def load(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','s16le','-'],capture_output=True).stdout,np.int16).astype(float)
mel=lambda f:2595*np.log10(1+f/700); imel=lambda m:700*(10**(m/2595)-1)
P=np.floor((512+1)*imel(np.linspace(mel(80),mel(7600),28))/SR).astype(int); FB=np.zeros((26,257))
for i in range(26):
    a,b,c=P[i:i+3]; FB[i,a:b]=(np.arange(a,b)-a)/max(1,b-a); FB[i,b:c]=(c-np.arange(b,c))/max(1,c-b)
def feat(x):
    x=np.append(x[0],x[1:]-0.97*x[:-1]); n=max(1,1+(len(x)-N)//H); F=np.lib.stride_tricks.sliding_window_view(np.pad(x,(0,N)),N)[::H][:n]*np.hamming(N)
    return dct(np.log(np.abs(np.fft.rfft(F,512))**2@FB.T+1),norm='ortho')[:,1:13]
def energy(x):
    n=1+(len(x)-N)//H; F=np.lib.stride_tricks.sliding_window_view(x,N)[::H][:n]; return 10*np.log10((F**2).mean(1)+1)
def speech(x,gap):   # frames with speech, short gaps closed
    e=energy(x); th=np.percentile(e,97)-32; s=e>th; idx=np.flatnonzero(s); seg=[]
    for i in idx:
        if seg and i-seg[-1][1]<=gap*100: seg[-1][1]=i
        else: seg.append([i,i])
    return [g for g in seg if g[1]-g[0]>=6],e
syl=lambda s:sum(max(1,len(re.findall(r'[aeiouy]+',re.sub(r'e\b','',w)))) for w in re.findall(r"[a-z']+",s.lower()))
dl=ctypes.CDLL('/tmp/cue/dtw.so')
def run(script,lines):
    x=load(A+script+'.mp3'); segs,e=speech(x,0.30); sents=[];own=[]
    for i,l in enumerate(lines):
        for s in re.findall(r'[^.?!;]+[.?!;]+["”]?',l): sents.append(s.strip()); own.append(i)
    w=np.array([syl(s) for s in sents],float); d=np.array([(g[1]-g[0])/100 for g in segs]); rate=d.sum()/w.sum()
    # A: contiguous groups of segments per sentence
    n,m=len(sents),len(segs); C=np.full((n+1,m+1),1e9); B=np.zeros((n+1,m+1),int); C[0,0]=0; cum=np.append(0,np.cumsum(d))
    gap=[ (segs[k][0]-segs[k-1][1])/100 if k else 9 for k in range(m)]
    for i in range(1,n+1):
        for j in range(i,m+1):
            for k in range(max(i-1,j-8),j):
                dur=cum[j]-cum[k]; ex=w[i-1]*rate; c=C[i-1,k]+((np.log(dur+.15)-np.log(ex+.15))/0.28)**2+0.9*sum(np.log(max(gap[q],.3)/.3) for q in range(k+1,j))-0.9*np.log(max(gap[k],.3)/.3)*(k>0)
                if c<C[i,j]: C[i,j]=c;B[i,j]=k
    sa=[0]*n
    if n<=m:
        j=m
        for i in range(n,0,-1): j=B[i,j]; sa[i-1]=segs[j][0]/100+0.0
    # B: DTW against eSpeak
    keep=np.concatenate([np.arange(g[0],g[1]+1) for g in segs]); R=feat(x)[keep]; Y=[];st=[]
    for s in sents:
        y=tts(s); sg,_=speech(y,0.3); f=feat(y); f=np.concatenate([f[g[0]:g[1]+1] for g in sg]); st.append(sum(map(len,Y))); Y.append(f)
    Y=np.concatenate(Y); R=(R-R.mean(0))/R.std(0); Y=(Y-Y.mean(0))/Y.std(0); R=R.astype(np.float32).copy(); Y=Y.astype(np.float32).copy(); first=np.zeros(len(Y),np.int32)
    dl.dtw(Y.ctypes.data_as(ctypes.c_void_p),len(Y),R.ctypes.data_as(ctypes.c_void_p),len(R),12,1500,first.ctypes.data_as(ctypes.c_void_p))
    sb=[keep[first[k]]/100 for k in st]; starts=np.array([g[0]/100 for g in segs]); ends=np.array([g[1]/100 for g in segs]); snap=[]
    for b in sb:   # a match at the last sounds of a stretch belongs to the next stretch
        k=int(np.searchsorted(starts,b+1e-6)-1); k=max(k,0); snap.append(float(starts[k+1]) if k+1<len(starts) and ends[k]-b<0.4 and b-starts[k]>0.4 else float(starts[np.abs(starts-b).argmin()]))
    return dict(dur=len(x)/SR,sents=sents,own=own,A=sa,B=[float(b) for b in sb],Bs=snap,segs=[(g[0]/100,g[1]/100) for g in segs])
if __name__=='__main__':
    L=json.load(open('/tmp/cue/lines.json')); out={}
    for f,v in L.items():
        for c in('mindfulness','control'):
            s=v['scriptIds'][c]
            if s in out: continue
            r=out[s]=run(s,v['lines'][c]); r['theme']=f; bad=[i for i in range(len(r['sents'])) if abs(r['A'][i]-r['Bs'][i])>0.15]
            print(f"\n== {s} {r['dur']:.2f} s, {len(r['sents'])} sentences, {len(r['segs'])} stretches of speech; the two ways differ for {len(bad)}")
            for i in range(len(r['sents'])): print(f"{'*' if i in bad else ' '} {r['own'][i]+1:2d} A {r['A'][i]:6.2f}  B {r['B'][i]:6.2f} -> {r['Bs'][i]:6.2f}  {r['sents'][i][:70]}")
    json.dump(out,open('/tmp/cue/align.json','w'))
