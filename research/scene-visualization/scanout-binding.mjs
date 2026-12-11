import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
// Simulated output-bound lease, no hardware or compositor calls.
function experiment(d) {
  const TTL=300000, PPM=100, interval=250000;
  let checks=0; const ck=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
  const frames=d.scene_frames;
  ck(frames.length===64,'fixture size');
  const banks=new Map();
  for(const f of frames){
    ck(f.source==='synthetic_radar_inference'&&f.acquisition_ns===null&&f.calibration_id===null&&f.sdr==='not_used','provenance');
    const es=f.evidence.filter(e=>f.fresh_mask&(1<<e.sensor));
    const age=es.length?f.simulation_time_us-Math.min(...es.map(e=>e.oldest_us)):null;
    ck(!f.candidates.length||(age>=0&&age<=TTL&&es.length>=3&&f.candidates.every(c=>c.kind==='synthetic_inferred_candidate'&&c.possible_input_mask===f.fresh_mask)),'evidence');
    if(!banks.has(f.seed))banks.set(f.seed,[]);
    banks.get(f.seed).push({f,age});
  }
  const pairs=[];
  for(const bank of banks.values())for(let i=1;i<bank.length;i++){
    const a=bank[i-1],z=bank[i];
    ck(z.f.simulation_time_us-a.f.simulation_time_us===interval,'cadence');
    if(a.f.candidates.length)pairs.push({a,z,restart:false});
  }
  // Same sequence number, different replay identity. Choose a deterministic
  // next bank with a candidate at that seq, if available.
  const list=[...banks.values()];
  for(let i=0;i<list.length;i++)for(const a of list[i]){
    const z=list[(i+1)%list.length].find(x=>x.f.seq===a.f.seq);
    if(a.f.candidates.length&&z?.f.candidates.length)pairs.push({a,z,restart:true});
  }
  const names=['latest_lease','submitted_ack','scanout_seq_only','scanout_full_identity'];
  const totals={};let cases=0,ticks=0;
  for(const {a,z,restart} of pairs){
    const type=restart?'restart_same_seq':z.f.candidates.length?'same_session_candidates':'same_session_empty_or_unavailable';
    const stats=totals[type]??=Object.fromEntries(names.map(n=>[n,{cases:0,stale_cases:0,mismatch_cases:0,stale_us:0,mismatch_us:0,safe_current_us:0,oracle_current_us:0,max_stale_us:0}]));
    const old={id:'old:'+a.f.seed+':'+a.f.seq,seq:a.f.seq,expiry:TTL-a.age,visible:true};
    const newer={id:(restart?'new':'old')+':'+z.f.seed+':'+z.f.seq,seq:z.f.seq,expiry:z.age===null?null:interval+TTL-z.age,visible:!!z.f.candidates.length};
    ck(old.id!==newer.id,'identity distinct');
    for(const out of [0,5000,40000])for(const inbound of [0,5000,40000])
    for(const submit of [0,20000])for(const queue of [0,16667,80000,250000,null])
    for(const period of [8333,16667,33333])for(const phase of [0,Math.floor(period/2)]){
      // On restart the new epoch is explicitly admitted at receipt. Both
      // epochs use a synthetic shared physical-time oracle only for scoring.
      const receipt=interval+out+inbound, ackAt=receipt+submit;
      const swapAt=queue===null?Infinity:ackAt+queue;
      const deadline=newer.visible?interval+Math.floor(TTL*(1000000-PPM)/1000000)-z.age-out-2:-1;
      ck(!newer.visible||deadline<=newer.expiry,'conservative deadline');
      cases++;
      const local=Object.fromEntries(names.map(n=>[n,{stale:0,mismatch:0,safe:0}]));
      let oracle=0;
      // Model exact atomic output quanta. Admission and swap changes are
      // latched only at boundaries. No light persistence past the end.
      for(let t=receipt+phase;t<receipt+400000;t+=period){
        ticks++;
        const end=t+period;
        const actual=t>=swapAt?newer:old;
        const ack=t>=ackAt?newer:old;
        const lease=newer.visible&&end<=deadline;
        const allowed=[lease,lease&&ack.id===newer.id,lease&&actual.seq===newer.seq,lease&&actual.id===newer.id];
        if(actual.visible&&actual.id===newer.id&&end<=newer.expiry)oracle+=period;
        for(let i=0;i<names.length;i++){
          if(!allowed[i]||!actual.visible)continue;
          const q=local[names[i]], stale=Math.max(0,end-Math.max(t,actual.expiry));
          q.stale+=stale;
          if(actual.id!==newer.id)q.mismatch+=period;
          else q.safe+=period-stale;
        }
      }
      ck(local.scanout_full_identity.stale===0&&local.scanout_full_identity.mismatch===0,'atomic binding invariant');
      ck(local.scanout_full_identity.safe<=oracle,'oracle availability');
      for(const n of names){
        const q=local[n],s=stats[n];
        s.cases++;s.stale_cases+=+(q.stale>0);s.mismatch_cases+=+(q.mismatch>0);
        s.stale_us+=q.stale;s.mismatch_us+=q.mismatch;s.safe_current_us+=q.safe;s.oracle_current_us+=oracle;
        s.max_stale_us=Math.max(s.max_stale_us,q.stale);
      }
    }
  }
  ck(totals.same_session_candidates.latest_lease.stale_cases>0,'unbound lease counterexample');
  ck(totals.same_session_candidates.submitted_ack.stale_cases>0,'early ack counterexample');
  ck(totals.restart_same_seq.scanout_seq_only.stale_cases>0,'sequence reuse counterexample');
  return {scope:'synthetic output-quantum model; actual scanout identity is an oracle-like architectural assumption, not a TD capability',fixture_frames:frames.length,pairs:pairs.length,pair_counts:Object.fromEntries(Object.keys(totals).map(k=>[k,totals[k].latest_lease.cases/540])),cases,ticks,checks,TTL,PPM,totals};
}

const raw=readFileSync(new URL('./fresh-subset-results.json',import.meta.url));
if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!=='9e616ea92b5b057d9ed44945287185809a10b9f8')throw Error('fixture blob');
console.log(JSON.stringify(experiment(JSON.parse(raw)),null,2));
