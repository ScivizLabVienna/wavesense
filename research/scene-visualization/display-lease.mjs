// Synthetic display lease experiment, no hardware or TD calls.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function experiment(d) {
  const TTL=300000, PPM=100, horizon=1000000;
  let checks=0; const ck=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
  const sums={cook_only:{},naive_watchdog:{},bounded_watchdog:{},violated_blank_bound:{}};
  for(const s of Object.values(sums))Object.assign(s,{cases:0,visible:0,unsafe_cases:0,unsafe_us:0,safe_us:0,oracle_safe_us:0,max_unsafe_us:0});
  function add(s,start,end,expiry,receipt){
    const visible=end>start, unsafe=visible?Math.max(0,end-Math.max(start,expiry)):0;
    s.cases++;s.visible+=+visible;s.unsafe_cases+=+(unsafe>0);s.unsafe_us+=unsafe;
    s.safe_us+=visible?Math.max(0,Math.min(end,expiry)-start):0;
    s.oracle_safe_us+=Math.max(0,expiry-receipt);s.max_unsafe_us=Math.max(s.max_unsafe_us,unsafe);
    return unsafe;
  }
  function gate(first,period,deadline,margin,delay){
    // Independent gate starts closed. Enable only on a successful check.
    if(first+margin>deadline)return [0,0];
    let t=first;
    while(t+margin<=deadline)t+=period;
    return [first,Math.min(horizon,t+delay)];
  }
  const frames=d.scene_frames;
  ck(frames.length===64,"fixture count");
  let candidates=0, candidateFrames=0;
  const byBlank={};
  for(const f of frames){
    ck(f.source==="synthetic_radar_inference"&&f.acquisition_ns===null&&f.calibration_id===null&&f.sdr==="not_used","synthetic only");
    if(!f.candidates.length)continue;
    candidateFrames++;candidates+=f.candidates.length;
    const es=f.evidence.filter(e=>f.fresh_mask&(1<<e.sensor));
    const a=f.simulation_time_us-Math.min(...es.map(e=>e.oldest_us));
    ck(es.length>=3&&a>=0&&a<=TTL,"evidence");
    ck(f.candidates.every(c=>c.kind==="synthetic_inferred_candidate"&&c.possible_input_mask===f.fresh_mask),"provenance");
    for(const out of [0,5000,40000])for(const inbound of [0,5000,40000])
    for(const period of [5000,16667,50000])for(const blank of [0,5000,20000])
    for(const phase of [0,Math.floor(period/2)]){
      // Consumer send clock is zero; identical nominal clock rates for truth.
      // Producer stamps at outbound arrival; the bound includes all elapsed
      // consumer time (including outbound), so it is conservative.
      const receipt=out+inbound, expiry=TTL-a;
      const deadline=Math.floor(TTL*(1000000-PPM)/1000000)-(a+out+2);
      const age=t=>Math.ceil((a+out+t+2)*1000000/(1000000-PPM));
      ck(age(deadline)<=TTL&&age(deadline+1)>TTL,"integer deadline");
      ck(deadline<=expiry,"conservative deadline");
      const first=receipt+phase;
      const cook=receipt<=deadline?[receipt,horizon]:[0,0];
      const naive=gate(first,period,deadline,0,blank);
      const bounded=gate(first,period,deadline,period+blank,blank);
      const broken=gate(first,period,deadline,period+blank,blank+75000);
      add(sums.cook_only,...cook,expiry,receipt);
      add(sums.naive_watchdog,...naive,expiry,receipt);
      ck(add(sums.bounded_watchdog,...bounded,expiry,receipt)===0,"bounded watchdog safety");
      ck(bounded[1]===0||bounded[1]<=deadline,"blank by lease expiry");
      add(sums.violated_blank_bound,...broken,expiry,receipt);
      const k=String(blank);
      byBlank[k]??={cases:0,oracle_safe_us:0,bounded_safe_us:0};
      byBlank[k].cases++;
      byBlank[k].oracle_safe_us+=Math.max(0,expiry-receipt);
      byBlank[k].bounded_safe_us+=Math.max(0,Math.min(bounded[1],expiry)-bounded[0]);
    }
  }
  ck(sums.cook_only.unsafe_cases>0&&sums.naive_watchdog.unsafe_cases>0,"baseline counterexamples");
  ck(sums.violated_blank_bound.unsafe_cases>0,"false advertised bound counterexample");
  return {scope:"Synthetic pinned candidate replay, frozen cook, simulated independent display gate; not a physical watchdog or TouchDesigner test",checks,frames:frames.length,candidateFrames,candidates,TTL,PPM,horizon,sums,byBlank};
}
const raw=readFileSync(new URL('./fresh-subset-results.json',import.meta.url));
if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!=='9e616ea92b5b057d9ed44945287185809a10b9f8')throw Error('fixture blob');
console.log(JSON.stringify(experiment(JSON.parse(raw)),null,2));
