// Experimental synthetic-only evidence freshness policy. No actual clock mapping.
const FIXTURE_BLOB='8a03bd6b014538c235569bf6def768bba82a9123';
const POLICY={publication_us:300000,evidence_us:300000,prediction_us:800000};
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const point=p=>Array.isArray(p)&&p.length===3&&p.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=[10,10,2.8][i]);
function validateFixture(frames){
 const last=new Map();
 for(const [i,f] of frames.entries()){
  need(f.version===2&&f.source==='synthetic_radar_inference'&&f.clock==='simulation_elapsed_us'&&f.acquisition_ns===null&&f.calibration_id===null&&f.sdr==='not_used','fixture provenance');
  need(f.seq===i&&uint(f.time_us)&&(!i||f.time_us>frames[i-1].time_us),'fixture sequence');
  need(uint(f.available_radar_mask)&&f.available_radar_mask<=31&&Array.isArray(f.candidates)&&Array.isArray(f.tracks),'fixture mask');
  need(f.available_radar_mask!==0||!f.candidates.length,'candidate without input');
  need(f.candidates.every(c=>c.kind==='inferred_radar_candidate'&&point(c.p)),'candidate');
  const ids=new Set();
  for(const t of f.tracks){
   need(uint(t.id)&&t.id>0&&!ids.has(t.id)&&point(t.p)&&uint(t.last_update_us),'track');ids.add(t.id);
   if(t.kind==='inferred_track_updated'){
    need(f.candidates.length>0&&t.last_update_us===f.time_us,'update');last.set(t.id,f.time_us);
   }else need(t.kind==='prediction_only'&&last.get(t.id)===t.last_update_us&&t.last_update_us<f.time_us,'prediction history');
  }
 }
}
function intervalState(interval,now,limit){
 if(interval===null)return 'unknown_clock';
 need(Array.isArray(interval)&&interval.length===2&&interval.every(uint)&&interval[0]<=interval[1]&&interval[1]<=now,'invalid clock interval');
 const min=now-interval[1],max=now-interval[0];
 return max<=limit?'fresh':min>limit?'expired':'ambiguous';
}
// Overlay injects hypothetical ages, not inferred or recorded sensor times.
// Each sensor interval is already mapped to one simulated host time domain.
function overlay(frames){
 return frames.map(f=>({seq:f.seq,published_us:f.time_us+60000,
  observations:Array.from({length:5},(_,i)=>i).filter(i=>f.available_radar_mask&(1<<i)).map(i=>{
   const end=f.time_us+40000-i*7000;
   return {sensor:i,interval_us:[end-10000,end],clock:'synthetic_common_us'};
  })}));
}
function validateOverlay(frames,over){
 need(frames.length===over.length,'overlay length');
 for(const [i,o] of over.entries()){
  const f=frames[i];need(o.seq===f.seq&&uint(o.published_us)&&o.published_us>=f.time_us,'publication');
  need(!i||o.published_us>over[i-1].published_us,'publication order');
  need(Array.isArray(o.observations),'observations');let mask=0;
  for(const a of o.observations){
   need(uint(a.sensor)&&a.sensor<5&&!(mask&(1<<a.sensor)),'sensor identity');mask|=1<<a.sensor;
   if(a.interval_us===null)need(a.clock===null,'unmapped clock');
   else {need(a.clock==='synthetic_common_us','clock domain');intervalState(a.interval_us,o.published_us,0);}
  }
  need(mask===f.available_radar_mask,'available inputs mismatch');
 }
}
// The fixture provides only an available-input mask, not per-target support.
// Require all possible inputs to be fresh; never attribute them to each target.
function evidence(o,now){
 if(!o.observations.length)return 'no_observations';
 const states=o.observations.map(a=>intervalState(a.interval_us,now,POLICY.evidence_us));
 if(states.includes('unknown_clock'))return 'unknown_clock';
 if(states.includes('expired'))return 'expired';
 if(states.includes('ambiguous'))return 'ambiguous';
 return 'fresh';
}
function view(frames,over,index,receipt_us,now){
 const f=frames[index],o=over[index];
 need(uint(receipt_us)&&uint(now)&&o.published_us<=receipt_us&&receipt_us<=now,'receipt order');
 const publication=intervalState([o.published_us,o.published_us],now,POLICY.publication_us);
 const current=evidence(o,now);
 const canShow=publication==='fresh';
 const candidates=f.candidates.map(c=>({p:c.p,kind:c.kind,visible:canShow&&current==='fresh',evidence:current}));
 const tracks=f.tracks.map(t=>{
  const updateIndex=frames.findIndex(q=>q.time_us===t.last_update_us&&q.seq<=index);
  need(updateIndex>=0,'missing track update');
  const prior=frames[updateIndex].tracks.find(q=>q.id===t.id&&q.kind==='inferred_track_updated');
  need(prior,'missing identity update');
  const historical=evidence(over[updateIndex],now);
  // A prediction is NEVER fresh observed geometry, even with recent evidence.
  // Expiration is anchored to oldest possible observation of its update.
  const predictionStates=over[updateIndex].observations.map(a=>intervalState(a.interval_us,now,POLICY.prediction_us));
  const predictionOK=predictionStates.length>0&&predictionStates.every(s=>s==='fresh');
  const pred=t.kind==='prediction_only';
  return {id:t.id,p:t.p,kind:t.kind,last_update_us:t.last_update_us,evidence:historical,
   visible:canShow&&(pred?predictionOK:historical==='fresh')};
 });
 return {seq:index,publication,receipt_age_us:now-receipt_us,available_mask:f.available_radar_mask,
  evidence:current,candidates,tracks};
}
function experiment(frames){
 validateFixture(frames);const o=overlay(frames);validateOverlay(frames,o);
 let checks=0;const check=(x,msg)=>{need(x,msg);checks++};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const reject=(fn,msg)=>{let failed=false;try{fn()}catch{failed=true}check(failed,msg)};
 const at=(ov,i,delay=0)=>view(frames,ov,i,ov[i].published_us+10000+delay,ov[i].published_us+10000+delay);
 const count=v=>({candidates:v.candidates.filter(x=>x.visible).length,updated:v.tracks.filter(x=>x.visible&&x.kind==='inferred_track_updated').length,prediction:v.tracks.filter(x=>x.visible&&x.kind==='prediction_only').length});
 const base=frames.map((_,i)=>at(o,i)),sum=base.map(count).reduce((a,b)=>Object.fromEntries(Object.keys(a).map(k=>[k,a[k]+b[k]])),{candidates:0,updated:0,prediction:0});
 check(sum.candidates===39,'candidate count');check(sum.updated===32,'updated count');
 check(base.slice(7,10).every(v=>v.evidence==='no_observations'&&count(v).candidates===0),'dropout unknown');
 check(base.slice(7,10).every(v=>count(v).prediction===3),'coast visible within budget');
 check(count(base[10]).candidates===3&&base[10].tracks.length===0,'recovery separation');
 check(count(base[14]).prediction===1&&count(base[14]).updated===2,'mixed current/prediction');
 const i=14;
 const cases=[];
 function scenario(name,ov,delay,expected,cand,upd,pred){
  validateOverlay(frames,ov);const v=at(ov,i,delay),n=count(v);
  check(v.evidence===expected,name+' evidence');check(n.candidates===cand&&n.updated===upd&&n.prediction===pred,name+' visibility');
  cases.push({name,publication:v.publication,evidence:v.evidence,receipt_age_us:v.receipt_age_us,...n});
 }
 scenario('nominal',o,0,'fresh',3,2,1);
 let a=clone(o);a[i].observations[0].interval_us=[a[i].published_us-400000,a[i].published_us-390000];
 scenario('one expired possible input',a,0,'expired',0,0,1);
 a=clone(o);a[i].observations[0].interval_us=[a[i].published_us-300000,a[i].published_us-280000];
 scenario('uncertainty straddles expiry',a,0,'ambiguous',0,0,1);
 a=clone(o);a[i].observations[0].interval_us=null;a[i].observations[0].clock=null;
 scenario('one unmapped clock',a,0,'unknown_clock',0,0,1);
 scenario('delayed packet received just now',o,400000,'expired',0,0,0);
 a=clone(o);a[13].observations[0].interval_us=null;a[13].observations[0].clock=null;
 scenario('fresh current inputs but unknown prediction origin',a,0,'fresh',3,2,0);
 // Fresh publication at frame 9 cannot reset age of old supporting observations.
 a=clone(o);a[6].observations[0].interval_us=[a[6].published_us-200000,a[6].published_us-190000];
 validateOverlay(frames,a);check(count(at(a,9)).prediction===0,'old prediction origin expires');
 const steady=view(frames,o,14,o[14].published_us+10000,o[14].published_us+310000);
 check(count(steady).candidates===0&&steady.publication==='expired','render clock expiry');
 check(intervalState([0,10],300000,300000)==='fresh','inclusive upper age');
 check(intervalState([0,10],300001,300000)==='ambiguous','boundary ambiguity');
 check(intervalState([0,10],300011,300000)==='expired','boundary expired');
 a=clone(o);a[i].observations.pop();reject(()=>validateOverlay(frames,a),'missing possible input');
 a=clone(o);a[i].observations.push(a[i].observations[0]);reject(()=>validateOverlay(frames,a),'duplicate sensor');
 a=clone(o);a[i].observations[0].interval_us=[a[i].published_us,a[i].published_us+1];reject(()=>validateOverlay(frames,a),'future observation');
 a=clone(o);a[i].observations[0].clock='another_clock';reject(()=>validateOverlay(frames,a),'wrong clock');
 reject(()=>view(frames,o,i,o[i].published_us-1,o[i].published_us),'receipt before publication');
 const n=2000,start=Date.now();for(let j=0;j<n;j++)for(let k=0;k<frames.length;k++)at(o,k);const elapsed=Date.now()-start;
 return {fixture_blob:FIXTURE_BLOB,seed:561577,policy:POLICY,frames:frames.length,checks,nominal_visible_instances:sum,cases,
  dropout:base.slice(7,10).map(v=>({seq:v.seq,evidence:v.evidence,...count(v)})),
  benchmark:{scope:'validated in-memory visibility policy only; no JSON, I/O, acquisition, inference or rendering',views:n*frames.length,elapsed_ms:elapsed,mean_ms:elapsed/(n*frames.length)}};
}

import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const bytes=readFileSync(new URL('./provenance-replay.ndjson',import.meta.url));
need(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')===FIXTURE_BLOB,'fixture hash');
console.log(JSON.stringify(experiment(bytes.toString('utf8').trim().split('\n').map(JSON.parse)),null,2));
