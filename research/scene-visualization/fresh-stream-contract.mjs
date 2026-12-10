// Synthetic fresh-subset scene streaming contract; not live acquisition.
const SCHEMA='fresh-subset-replay-v1', TTL=300000, BLOB='9e616ea92b5b057d9ed44945287185809a10b9f8';
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join('|')===keys.split(' ').sort().join('|');
const pop=m=>[0,1,2,3,4].filter(i=>m&(1<<i)).length;
const pvalid=p=>Array.isArray(p)&&p.length===3&&p.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=[10,10,2.8][i]);
const keys='schema source fixture_blob clock acquisition_ns calibration_id sdr seed seq source_us mask evidence candidates status';
function validate(f){
 need(exact(f,keys),'frame fields');
 need(f.schema===SCHEMA&&f.source==='synthetic_radar_inference'&&f.fixture_blob===BLOB&&f.clock==='shared_simulation_us'&&f.acquisition_ns===null&&f.calibration_id===null&&f.sdr==='not_used','provenance');
 need(uint(f.seed)&&uint(f.seq)&&uint(f.source_us)&&uint(f.mask)&&f.mask<=31,'frame integers');
 need(Array.isArray(f.evidence)&&f.evidence.length===pop(f.mask),'evidence count');
 let seen=0;
 for(const e of f.evidence){
  need(exact(e,'id sensor oldest_us newest_us')&&uint(e.sensor)&&e.sensor<5&&!(seen&(1<<e.sensor)),'evidence fields');
  need(e.id===f.seed+':'+f.seq+':'+e.sensor&&uint(e.oldest_us)&&uint(e.newest_us)&&e.oldest_us<=e.newest_us&&e.newest_us<=f.source_us&&f.source_us-e.oldest_us<=TTL,'evidence interval');
  seen|=1<<e.sensor;
 }
 need(seen===f.mask,'mask mismatch');
 need(Array.isArray(f.candidates)&&f.candidates.length<=8,'candidate count');
 const expected=pop(f.mask)<3?'unavailable_insufficient_fresh_nodes':f.candidates.length?'inferred_candidates':'valid_reconstruction_no_candidates';
 need(f.status===expected&&(pop(f.mask)>=3||!f.candidates.length),'status');
 const ids=f.evidence.map(e=>e.id).sort().join('|');
 for(const c of f.candidates){
  need(exact(c,'p pursuit_score kind possible_input_mask evidence_ids')&&pvalid(c.p)&&Number.isFinite(c.pursuit_score)&&c.pursuit_score>=10&&c.kind==='synthetic_inferred_candidate','candidate');
  need(c.possible_input_mask===f.mask&&Array.isArray(c.evidence_ids)&&c.evidence_ids.length===f.evidence.length&&c.evidence_ids.every(x=>typeof x==='string')&&[...c.evidence_ids].sort().join('|')===ids,'candidate dependency');
 }
 return f;
}
function packet(f){
 const out={schema:SCHEMA,source:f.source,fixture_blob:BLOB,clock:'shared_simulation_us',acquisition_ns:f.acquisition_ns,calibration_id:f.calibration_id,sdr:f.sdr,seed:f.seed,seq:f.seq,source_us:f.simulation_time_us,mask:f.fresh_mask,evidence:f.evidence.filter(e=>f.fresh_mask&(1<<e.sensor)),candidates:f.candidates,status:f.status};
 return validate(out);
}
function encode(f){return JSON.stringify(validate(f))+'\n'}
function decode(line){
 need(typeof line==='string'&&line.length<=32000&&line.endsWith('\n')&&/^[\x20-\x7e]+\n$/.test(line),'line framing');
 return validate(JSON.parse(line));
}
// Clock supplied by a trusted replay scheduler. No host/remote clock mapping inferred.
// Source seed is a scene/session identity; reset explicitly between independent scenes.
function latest(seed){
 let current=null,received=null,lastNow=-1,duplicates=0,older=0,gaps=0;
 function time(now){need(uint(now)&&now>=lastNow,'clock reversal');lastNow=now}
 return {
  accept(line,now){
   time(now);const f=decode(line);
   need(f.seed===seed&&f.source_us<=now,'session or future source');
   if(current&&f.seq===current.seq){need(line===encode(current),'conflicting duplicate');duplicates++;return 'duplicate'}
   if(current&&f.seq<current.seq){older++;return 'older'}
   need(!current||f.source_us>current.source_us,'source time rollback');
   gaps+=current?f.seq-current.seq-1:0;current=f;received=now;return 'accepted';
  },
  view(now,mode='evidence'){
   time(now);need(mode==='evidence'||mode==='receipt','mode');
   if(!current)return {status:'unknown',candidates:0,expired:false,seq:null};
   const expired=current.evidence.some(e=>now-e.oldest_us>TTL);
   const transportOld=now-received>TTL;
   const sourceUnavailable=current.status==='unavailable_insufficient_fresh_nodes';
   let status=transportOld?'stale_receipt':sourceUnavailable?'unavailable_source':mode==='evidence'&&expired?'stale_evidence':current.status;
   return {status,candidates:status==='inferred_candidates'?current.candidates.length:0,expired,seq:current.seq};
  },
  counters(){return {duplicates,older,gaps}}
 };
}
function run(fixture){
 let checks=0;const ck=(ok,msg)=>{need(ok,msg);checks++};
 const frames=fixture.scene_frames.map(packet);
 ck(frames.length===64,'fixture size');
 let bytes=0,maxBytes=0,candidateCount=0;
 for(let i=0;i<frames.length;i++){
  const f=frames[i],line=encode(f),d=decode(line);
  ck(JSON.stringify(d)===JSON.stringify(f),'wire parity');
  ck(JSON.stringify(d.candidates)===JSON.stringify(fixture.scene_frames[i].candidates),'candidate parity');
  ck(!('full_reference_count' in d)&&!('withheld_count' in d),'no scoring-only fields');
  bytes+=line.length;maxBytes=Math.max(maxBytes,line.length);candidateCount+=d.candidates.length;
 }
 const first=frames[0],line=encode(first);
 function bad(name,mutate){const f=JSON.parse(line);mutate(f);let threw=false;try{decode(JSON.stringify(f)+'\n')}catch{threw=true}ck(threw,name)}
 bad('forged calibrated claim',f=>f.calibration_id='fake');
 bad('forged acquisition',f=>f.acquisition_ns='123');
 bad('SDR claim',f=>f.sdr='fused');
 bad('dependency loss',f=>f.candidates[0].evidence_ids.pop());
 bad('stale input at publish',f=>f.evidence[0].oldest_us=f.source_us-TTL-1);
 bad('future evidence',f=>f.evidence[0].newest_us=f.source_us+1);
 bad('mask',f=>f.mask^=1);
 bad('truth field',f=>f.truth=[]);
 bad('invalid geometry',f=>f.candidates[0].p[2]=3);
 bad('unavailable has candidates',f=>f.status='unavailable_insufficient_fresh_nodes');
 bad('score is not numeric',f=>f.candidates[0].pursuit_score='10');
 const t=first.source_us,gate=latest(first.seed);
 ck(gate.view(t).status==='unknown','startup');
 ck(gate.accept(line,t+20000)==='accepted','first');
 ck(gate.view(t+250000).status==='inferred_candidates','inclusive deadline');
 ck(gate.accept(line,t+250001)==='duplicate','duplicate');
 ck(gate.view(t+250001).status==='stale_evidence','expiration');
 ck(gate.view(t+250001,'receipt').candidates>0,'receipt unsafe');
 ck(gate.view(t+320001).status==='stale_receipt','receipt did not refresh');
 let threw=false;try{gate.accept(encode({...first,seed:first.seed+1,evidence:[],mask:0,candidates:[],status:'unavailable_insufficient_fresh_nodes'}),t+330000)}catch{threw=true}ck(threw,'wrong session');
 const empty=frames.find(f=>f.status==='valid_reconstruction_no_candidates');
 ck(!!empty,'empty fixture');
 const eg=latest(empty.seed);eg.accept(encode(empty),empty.source_us);
 ck(eg.view(empty.source_us).status==='valid_reconstruction_no_candidates','valid empty');
 ck(eg.view(empty.source_us+250001).status==='stale_evidence','empty expires');
 const profiles={
  nominal:{delay:[20000],skip:[]},
  jitter_reorder:{delay:[20000,310000,15000,170000,290000,15000,0,320000],skip:[]},
  outage:{delay:[20000,70000,5000,35000,120000,15000,30000,20000],skip:[3,4,5]}
 };
 const results={};
 for(const [name,profile] of Object.entries(profiles)){
  const a={ticks:0,baseline_visible_ticks:0,evidence_visible_ticks:0,baseline_expired_visible_ticks:0,evidence_expired_visible_ticks:0,baseline_expired_candidate_ticks:0,valid_empty_ticks:0,unavailable_source_ticks:0,stale_evidence_ticks:0,stale_receipt_ticks:0,unknown_ticks:0,duplicates:0,older:0,gaps:0};
  for(const seed of fixture.seeds){
   const bank=frames.filter(f=>f.seed===seed),g=latest(seed),events=[];
   for(const f of bank){
    if(profile.skip.includes(f.seq))continue;
    const at=f.source_us+profile.delay[f.seq%profile.delay.length],wire=encode(f);
    events.push({at,wire});if(f.seq%2===0)events.push({at:at+80000,wire});
   }
   events.sort((x,y)=>x.at-y.at);
   let i=0;
   for(let now=bank[0].source_us;now<=bank.at(-1).source_us+600000;now+=25000){
    while(i<events.length&&events[i].at<=now){g.accept(events[i].wire,events[i].at);i++}
    const b=g.view(now,'receipt'),e=g.view(now,'evidence');
    a.ticks++;
    if(b.candidates){a.baseline_visible_ticks++;if(b.expired){a.baseline_expired_visible_ticks++;a.baseline_expired_candidate_ticks+=b.candidates}}
    if(e.candidates){a.evidence_visible_ticks++;if(e.expired)a.evidence_expired_visible_ticks++}
    ck(!e.candidates||(!e.expired&&b.candidates===e.candidates),'safe subset parity');
    if(e.status==='valid_reconstruction_no_candidates')a.valid_empty_ticks++;
    if(e.status==='unavailable_source')a.unavailable_source_ticks++;
    if(e.status==='stale_evidence')a.stale_evidence_ticks++;
    if(e.status==='stale_receipt')a.stale_receipt_ticks++;
    if(e.status==='unknown')a.unknown_ticks++;
   }
   const c=g.counters();for(const k of Object.keys(c))a[k]+=c[k];
  }
  ck(a.evidence_expired_visible_ticks===0,'no expired geometry');
  ck(a.baseline_visible_ticks===a.evidence_visible_ticks+a.baseline_expired_visible_ticks,'paired visibility');
  results[name]=a;
 }
 return {scope:'synthetic delivery scheduling only; no live clocks, hardware, socket or TD runtime',fixture_blob:BLOB,ttl_us:TTL,render_tick_us:25000,seeds:fixture.seeds,profiles,frames:frames.length,candidateCount,wire_bytes_total:bytes,wire_bytes_mean:bytes/frames.length,wire_bytes_max:maxBytes,checks,results};
}
// CLI boundary
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const path=process.argv[2]||new URL('./fresh-subset-results.json',import.meta.url);
const data=readFileSync(path);
const blob=createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
need(blob===BLOB,'unexpected fixture blob');
const result=run(JSON.parse(data.toString('utf8')));
console.log(JSON.stringify(result,null,2));
