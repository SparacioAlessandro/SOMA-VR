# Cue sheets for the ten released theme recordings, from align.json
import json,hashlib,os,subprocess
al=json.load(open('align.json')); L=json.load(open('lines.json')); O='/home/claude/vr19/tools/cues'; os.makedirs(O,exist_ok=True)
FIX={'SOMA-C-T06B':{15:91.40,16:95.09,17:100.30}}   # two sentences without a clear pause: start read from the 0.35 s dip in the sound
for s,r in al.items():
    r['T']=[FIX.get(s,{}).get(i,b) for i,b in enumerate(r['Bs'])]
    for i,(a,b) in enumerate(zip(r['A'],r['Bs'])): assert abs(a-b)<=0.15 or i in FIX.get(s,{}),(s,i)
    assert all(x<y for x,y in zip(r['T'],r['T'][1:]))
json.dump(al,open('align2.json','w'))
for th,v in L.items():
    for c in('mindfulness','control'):
        s=v['scriptIds'][c]; r=al[s]; f=f'/home/claude/soma/audios/{s}.mp3'; d=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout)
        cues=[dict(line=i+1,text=t,t=round(r['T'][r['own'].index(i)],2)) for i,t in enumerate(v['lines'][c])]
        json.dump(dict(version=1,script=s,theme=th,condition=c,recording=dict(id=hashlib.sha256(open(f,'rb').read()).hexdigest()[:16],durationS=round(d,3),file=s+'.mp3'),cues=cues),open(f'{O}/cues_{th}_{s}.json','w'),indent=1,ensure_ascii=False)
print(sorted(os.listdir(O)))
# Second set: the same moments, but every action starts at the same second in both conditions (the middle between the two arms' own times)
