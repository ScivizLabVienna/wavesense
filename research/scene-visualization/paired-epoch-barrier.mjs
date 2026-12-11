// Synthetic ordering audit; see paired-epoch-barrier.md.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
function audit(fixture) {
  // Common synthetic time, integer ms relative to the original reconstruction.
  // Reference slots are never reused in this one-revocation experiment.
  const TTL=300, radarOldest=-50, revTime=30, stop=330, step=5;
  let checks=0; const check=(c,m)=>{checks++;if(!c)throw Error(m)};
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const mask=refs=>refs.reduce((m,l)=>m|(1<<l.slot),0);
  const policies=["sequence_only","control_only","epoch_barrier"];
  const totals=Object.fromEntries(policies.map(p=>[p,{cases:0,revoked_ticks:0,revoked_after_signal_ticks:0,revoked_before_signal_ticks:0,expired_ticks:0,correct_reissue_ticks:0,pre_revocation_ticks:0,withheld_after_revocation_ticks:0,unsafe_cases:0,unsafe_after_signal_cases:0}]));
  let cases=0, events=0, ticks=0, packetBytes=0,maxPacketBytes=0,packetCount=0,changedCases=0;
  // Authoritative full control snapshots, not unordered deltas.
  function receiver(epoch,policy) {
    let control=-1, denied=0, required=0, latest=null, maxSeq=-1, fault=false;
    return {
      get state(){return {control,denied,required,latest,maxSeq,fault}},
      ingest(p){
        if(p.epoch!==epoch||fault)return;
        if(p.kind==="control"){
          if(p.gen<control)return;
          if(p.gen===control){if(p.denied!==denied){fault=true;latest=null;}return;}
          if((p.denied&denied)!==denied){fault=true;latest=null;return;}
          control=p.gen;denied=p.denied;required=Math.max(required,p.gen);
          if(policy!=="sequence_only"&&latest&&(policy==="control_only"||latest.gen!==control||(latest.refs&denied)))latest=null;
          return;
        }
        if(policy==="epoch_barrier"){
          if(p.gen>required){required=p.gen;latest=null;}
          if(p.gen!==required||p.gen!==control||(p.refs&denied))return;
        }
        if(p.seq<=maxSeq)return;
        maxSeq=p.seq;latest=p;
      },
      visible(t){
        return latest&&!fault&&latest.deadline>=t+step&&latest.points.length?latest:null;
      }
    };
  }
  for(const row of fixture.frames)for(const rev of row.revocations){
    const epoch=`${row.mode}:${row.rep}:${row.f}`;
    const denied=1<<rev.revoked_slot, refs=mask(row.reference_slots), remaining=mask(rev.remaining_slots);
    check((refs&denied)!==0&&remaining===(refs&~denied),"reference subset");
    check(row.reference_slots.every(x=>Number.isInteger(x.slot)&&x.slot>=0&&x.slot<30&&Number.isFinite(x.end_s)&&Number.isFinite(x.clock_bound_s)&&x.clock_bound_s>=0),"reference metadata");
    // Fixture has no radar acquisition interval: deliberately assumed 50 ms age.
    // Conservative deadline is capped at the original full-input deadline even after recomputation.
    const oldest=Math.min(radarOldest,...row.reference_slots.map(l=>Math.floor(1000*(l.end_s-row.simulated_time_s-l.clock_bound_s))));
    const deadline=oldest+TTL;
    const c0={kind:"control",epoch,gen:0,denied:0}, c1={kind:"control",epoch,gen:1,denied};
    const old={kind:"scene",epoch,gen:0,seq:0,refs,deadline,points:row.full};
    const late={...old,seq:2}; // deliberately fresh publication number from a delayed old worker
    const fresh={kind:"scene",epoch,gen:1,seq:1,refs:remaining,deadline,points:rev.candidates};
    const retry={...fresh,seq:3};
    for(const p of [c0,c1,old,late,fresh,retry]){
      const s=JSON.stringify(p)+"\n";check(equal(JSON.parse(s),p),"round trip");packetBytes+=s.length;maxPacketBytes=Math.max(maxPacketBytes,s.length);packetCount++;
    }
    // Same sequence/content duplicates, old control duplicate, and wrong-session packet.
    const other={...late,epoch:"previous-session",seq:999};
    for(const controlAt of [30,55,100,null])for(const freshAt of [45,85,130,null])for(const lateAt of [50,95,140])for(const retryAt of [150,null]){
      cases++;changedCases+=+(rev.removed>0||rev.added>0);
      const schedule=[[0,c0],[0,old],[25,old],[75,c0],[90,other],[lateAt,late]];
      if(controlAt!==null)schedule.push([controlAt,c1],[controlAt+10,c1]);
      if(freshAt!==null)schedule.push([freshAt,fresh]);
      if(retryAt!==null)schedule.push([retryAt,retry]);
      schedule.sort((a,b)=>a[0]-b[0]);events+=schedule.length;
      const signal=Math.min(controlAt??Infinity,freshAt??Infinity,retryAt??Infinity);
      const states=policies.map(p=>receiver(epoch,p)), unsafe=policies.map(()=>false), after=policies.map(()=>false);
      let i=0;
      for(let t=0;t<stop;t+=step){
        while(i<schedule.length&&schedule[i][0]<=t){for(const s of states)s.ingest(schedule[i][1]);i++;}
        ticks++;
        for(let k=0;k<states.length;k++){
          const s=states[k],p=s.visible(t), m=totals[policies[k]];
          if(p){
            check(p.epoch===epoch,"session isolation");
            if(p.deadline<t+step)m.expired_ticks++;
            check(equal(p.points,p.gen===0?row.full:rev.candidates),"actual candidate array");
            if(t<revTime)m.pre_revocation_ticks++;
            else if(p.refs&denied){
              unsafe[k]=true;m.revoked_ticks++;
              if(t>=signal){after[k]=true;m.revoked_after_signal_ticks++;}
              else m.revoked_before_signal_ticks++;
            } else if(p.gen===1)m.correct_reissue_ticks++;
          }else if(t>=revTime)m.withheld_after_revocation_ticks++;
          if(k===2){
            check(!p||p.deadline>=t+step,"lease");
            check(!p||p.gen===s.state.control&&p.gen===s.state.required&&!(p.refs&s.state.denied),"barrier");
            check(t<signal||!p||!(p.refs&denied),"no revoked candidate after first signal");
          }
        }
      }
      for(let k=0;k<states.length;k++){let m=totals[policies[k]];m.cases++;m.unsafe_cases+=+unsafe[k];m.unsafe_after_signal_cases+=+after[k];}
    }
    // Conflicting same-generation authority must latch closed; no silent recovery.
    const s=receiver(epoch,"epoch_barrier");s.ingest(c0);s.ingest(old);s.ingest({...c0,denied});s.ingest(c1);s.ingest(retry);
    check(s.state.fault&&!s.visible(0),"conflicting control latch");
  }
  check(cases===fixture.totals.revocations*96,"case accounting");
  check(totals.epoch_barrier.revoked_after_signal_ticks===0,"barrier result");
  check(totals.epoch_barrier.revoked_before_signal_ticks>0,"unseen revocation negative control");
  check(totals.sequence_only.revoked_after_signal_ticks>0&&totals.control_only.revoked_after_signal_ticks>0,"baseline negative controls");
  return {scope:"synthetic event ordering, no live acquisition or physical scanout",fixture_seed:fixture.seed,ttl_ms:TTL,assumed_radar_oldest_ms:radarOldest,revocation_ms:revTime,tick_ms:step,cases,changedCases,events,ticks,checks,packetCount,packetBytes,maxPacketBytes,totals};
}
const bytes=readFileSync(process.argv[2]??new URL("./paired-reference-display-results.json",import.meta.url));
if(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex")!=="eb65aee72c65148c560adb4634eba3dde874323b")throw Error("fixture blob mismatch");
console.log(JSON.stringify(audit(JSON.parse(bytes.toString("utf8"))),null,2));
