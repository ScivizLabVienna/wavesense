// Synthetic dual-lease expiry audit. See paired-dual-lease.md.
function audit(fixture) {
  const policies=["receiptTTL","producerClock","boundedSingle","boundedDual"];
  const offsets=[-40000,-20000,0,20000,40000,80000];
  const clockBound=40000, ages=[0,50000,150000,300000,450000];
  const ttls=[300000,600000], step=10000, horizon=650000;
  let checks=0; const check=(v,m)=>{checks++;if(!v)throw Error(m)};
  const stats=()=>({schedules:0,intervals:0,invalid_fused:0,invalid_radar:0,
    valid_fused:0,valid_radar:0,withheld:0,invalid_schedules:0,
    expired_at_admission:0});
  const result=[];
  // All deadlines in producer's illustrative monotonic microsecond domain.
  // Stress truth puts each SDR dependency at its earliest permitted end.
  for(const ttl of ttls)for(const domain of ["bounded","hiddenOffset"]){
    const row={ttl_us:ttl,domain,frames:0,totals:Object.fromEntries(policies.map(p=>[p,stats()]))};
    for(const frame of fixture.frames){
      if(!frame.full.length||!frame.reference_slots.length||!frame.radar_nodes.length)continue;
      row.frames++;
      const refEnd=Math.min(...frame.reference_slots.map(r=>Math.floor(1e6*(r.end_s-frame.simulated_time_s-r.clock_bound_s))));
      const radarEnd=-50000; // inherited illustrative age, not sensor measurement
      const radarDeadline=radarEnd+ttl, fusedDeadline=Math.min(refEnd,radarEnd)+ttl;
      check(fusedDeadline<=radarDeadline,"dependency minimum");
      const packet={fused:frame.full,radar:frame.radar_only,radarDeadline,fusedDeadline};
      for(const offset of offsets.filter(o=>domain==="bounded"?Math.abs(o)<=clockBound:o>clockBound)){
        for(const arrival of ages){
          // arrival is producer-domain time. receiver monotonic clock = producer-offset.
          const localArrival=arrival-offset;
          for(const policy of policies){
            const s=row.totals[policy];s.schedules++;let invalid=false;
            const estimate=(local)=>policy==="receiptTTL"?local-localArrival:
              policy==="producerClock"?local:local+clockBound;
            const fd=policy==="receiptTTL"?ttl:packet.fusedDeadline;
            const rd=policy==="receiptTTL"?ttl:packet.radarDeadline;
            const allowFused=estimate(localArrival)<fd;
            const allowRadar=policy==="boundedDual"&&estimate(localArrival)<rd;
            s.expired_at_admission+=+!allowFused;
            for(let actual=arrival;actual<=arrival+horizon;actual+=step){
              const local=actual-offset,t=estimate(local);
              let choice=null;
              if(allowFused&&t<fd)choice={kind:"fused",points:packet.fused};
              else if(allowRadar&&t<rd&&packet.radar.length)choice={kind:"radar",points:packet.radar};
              s.intervals++;
              if(!choice){s.withheld++;continue}
              if(choice.kind==="fused"){
                check(choice.points===frame.full,"unaltered fused candidates");
                if(actual>=fusedDeadline){s.invalid_fused++;invalid=true}
                else s.valid_fused++;
              }else{
                check(choice.points===frame.radar_only,"exact independent radar fallback");
                if(actual>=radarDeadline){s.invalid_radar++;invalid=true}
                else s.valid_radar++;
              }
              if(domain==="bounded"&&policy.startsWith("bounded"))
                check(actual<(choice.kind==="fused"?fusedDeadline:radarDeadline),"bounded deadline");
            }
            s.invalid_schedules+=+invalid;
          }
        }
      }
    }
    for(const s of Object.values(row.totals))
      check(s.intervals===s.invalid_fused+s.invalid_radar+s.valid_fused+s.valid_radar+s.withheld,"partition");
    check(row.totals.boundedSingle.valid_fused===row.totals.boundedDual.valid_fused,"no loss of valid fused intervals");
    if(domain==="bounded"){
      check(row.totals.boundedDual.invalid_schedules===0,"bounded dual");
      check(row.totals.boundedSingle.invalid_schedules===0,"bounded single");
    }
    result.push(row);
  }
  return {scope:"Synthetic logical display lease audit, not calibrated clocks or physical geometry",
    fixture_seed:fixture.seed,clock_bound_us:clockBound,offsets_us:offsets,arrival_ages_us:ages,
    sample_step_us:step,horizon_after_arrival_us:horizon,checks,result};
}

import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const bytes=readFileSync(new URL('./paired-reference-display-results.json',import.meta.url));
if(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')!=='eb65aee72c65148c560adb4634eba3dde874323b')throw Error('fixture mismatch');
console.log(JSON.stringify(audit(JSON.parse(bytes.toString('utf8'))),null,2));
