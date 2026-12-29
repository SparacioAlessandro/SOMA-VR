# Cue sheets for the released practice recordings (pairs A, B, C, F, I, K, L): python3 make_practice.py, in the folder with the results of align.py
# (align.json, lines.json) and T.json, the time of every sentence. Times: align.py with the practice lines and the silences written in the scripts.
# Where its two ways differed, the stretches of speech were read by hand (mostly lists, spoken with a pause at every comma). Every sentence was then
# checked against its length (syllables per second of speech). In SOMA-M-P01 the last part of the recording holds less speech than the script, so
# the lines after 8:20 are left without a time and the page places them in between.
import json,hashlib,subprocess
al=json.load(open('align.json')); L=json.load(open('lines.json')); T=json.load(open('T.json')); O='/home/claude/soma-vr-020/tools/cues'
for th,v in L.items():
    for c in ('mindfulness','control'):
        s=v['scriptIds'][c]; r=al[s]; f=f'/home/claude/soma/audios/{s}.mp3'; d=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout); cues=[]
        for i,t in enumerate(v['lines'][c]):
            k=r['own'].index(i); x=round(T[s][k],2)
            if s=='SOMA-M-P01' and 45<=k<=51: x=None
            cues.append(dict(line=i+1,text=t,t=x))
        cs=[q for q in cues if q['t'] is not None]; print(s,len(cs),'of',len(cues))
        json.dump(dict(version=1,script=s,theme=th,condition=c,recording=dict(id=hashlib.sha256(open(f,'rb').read()).hexdigest()[:16],durationS=round(d,3),file=s+'.mp3'),cues=cs if len(cs)<len(cues) else cues),open(f'{O}/cues_{th}_{s}.json','w'),indent=1,ensure_ascii=False)
