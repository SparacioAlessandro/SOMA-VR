// Run with node tools/test/session-audit.mjs. Use production functions, synthetic clocks and no network.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { PRIMARY_ORIENTING } from '../../source/measures.js';
const page = readFileSync(new URL('../../source/index.html',import.meta.url), 'utf8');
function section(a,b) {
  const start = page.indexOf(a), end = page.indexOf(b,start);
  assert(start >= 0 && end > start);
  return page.slice(start,end);
}
const def = {id:'bird_left',f:0.17,win:6}, run={meta:{plannedDurationS:120,actualDurationS:120},samples:[]};
let utterance;
const S={state:'running',t0:0,rate:1,cues:[[0.17,'hello']],dur:120,cueIdx:0,speech:[]};
const context=vm.createContext({S,PRIMARY_ORIENTING,EV:{bird_left:{spatial:true},light:{spatial:false}},performance:{now:()=>21700},EVENTS:[def,{id:'light',f:0.53}],
  SpeechSynthesisUtterance:class {},speechSynthesis:{getVoices:()=>[],speak:u=>{utterance=u}}});
context.window=context;
vm.runInContext(section('const QUIET_S','const bflyCurve')+section('const GAP_S','function analyse(')+section('const r1 = ','function renderResults')+
  section('function speak(text)','/* ---------- Session state'),context);
// the quiet stretch: sounds after the recording, everything else where it was, and nothing changes without it
const at=(id,f,dur,tail)=>vm.runInContext(`eventAt(${JSON.stringify({id,f})},${dur},${tail})`,context);
assert.equal(at('bird_left',0.17,120,undefined),0.17*120); assert.equal(at('bird_left',0.17,120,0),0.17*120);
assert.deepEqual([at('bird_left',0.17,170,50),at('chimes',0.65,170,50),at('bird_right',0.79,170,50),at('light',0.53,170,50)],[128,143,158,0.53*120]);
const info=(t=20.4)=>context.windowInfo(run,{t},def);
for(let i=204;i<=264;i++)run.samples.push({t:i/10});
assert.equal(info().quality,'complete');
assert.equal(info().sampleCount,61);
run.meta.headsetInterruptions=[{from:21,to:null}];
assert.equal(info().quality,'interrupted');
run.meta.headsetInterruptions=[];
run.meta.actualDurationS=26.3;
assert.equal(info().quality,'partial');
assert.equal(info().truncated,true);
run.meta.actualDurationS=120;
run.samples=run.samples.slice(0,3);
assert.equal(info().maxGapS,5.8);
assert.equal(info().quality,'partial');
assert.equal(info(121).coveragePct,0);
assert.equal(info(120).quality,'none');
const rows=context.eventAudit([{...info(),id:def.id,onsetS:20.4}],run.meta);
assert.equal(rows[1].quality,'not_dispatched');
assert.equal(rows[1].dispatchS,null);
assert.equal(context.eventCsv(rows,run.meta).split('\n').length,3);
assert.deepEqual(context.eventCsv(rows,run.meta).split('\n').map(l=>l.split(',').pop()),['orientingRole','"primary"','"not scored"']);
context.speak('hello');
assert.equal(S.speech[0].plannedS,20.4);
assert.equal(S.speech[0].queuedS,21.7);
utterance.onstart();
assert.equal(context.speechMeta(S).maxStartDelayS,1.3);
S.state='done';
utterance.onend();
assert.equal(S.speech[0].endedS,null);
console.log('PASS quiet stretch, full, interrupted, truncated, partial, overdue, absent, CSV, speech timing and late callback');
