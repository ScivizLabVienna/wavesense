// Synthetic reference incarnation rejoin audit; see paired-incarnation-rejoin.md.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function audit(fixture){
  const step=10000, policies=["slotReuse","permanentBan","incarnation"], ttls=[300000,600000];
  let checks=0; const check=(v,m)=>{checks++;if(!v)throw Error(m)};
  const orders=[];
  function perm(p,r){if(!r.length){orders.push(p);return}for(let i=0;i<r.length;i++)perm([...p,r[i]],r.filter((_,j)=>i!==j))}
  perm([],[0,1,2,3,4,5]);
  const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
  const stats=()=>({schedules:0,invalid_schedules:0,invalid_intervals:0,valid_rejoin_intervals:0,valid_radar_intervals:0,withheld_intervals:0,gen2_intervals:0});
  function receiver(epoch,policy,initial){
    const s={gen:0,hi:[1,1],active:[1,1],latest:initial,seq:initial?.seq??-1,fault:false};
    const fault=()=>{s.fault=true;s.latest=null};
    function apply(c){
      if(!Number.isSafeInteger(c.gen)||c.gen<0){fault();return}
      if(c.gen<s.gen)return;
      if(!Array.isArray(c.hi)||!Array.isArray(c.active)||c.hi.length!==2||c.active.length!==2||
         c.hi.some((h,i)=>!Number.isSafeInteger(h)||h<1||!(c.active[i]===0||c.active[i]===h))){fault();return}
      if(c.gen===s.gen){if(!eq(c.hi,s.hi)||!eq(c.active,s.active))fault();return}
      if(c.hi.some((h,i)=>h<s.hi[i]||(!s.active[i]&&c.active[i]&&h===s.hi[i]))){fault();return}
      s.gen=c.gen;s.hi=[...c.hi];s.active=[...c.active];s.latest=null;s.seq=-1;
    }
    function receive(p){
      if(p.epoch!==epoch||s.fault)return;
      const c=p.kind==="tx"?p.control:p.kind==="control"?p:null;
      if(c)apply(c);
      if(s.fault)return;
      const q=p.kind==="tx"?p.scene:p.kind==="scene"?p:null;
      if(!q||q.gen!==s.gen||q.seq<=s.seq)return;
      if(q.deps.some(([i,id])=>policy==="slotReuse"?!s.active[i]:policy==="permanentBan"?s.hi[i]>1||!s.active[i]:s.active[i]!==id))return;
      s.latest=q;s.seq=q.seq;
    }
    return {s,receive,visible:t=>!s.fault&&s.latest&&s.latest.points.length&&t<s.latest.deadline?s.latest:null};
  }
  const cases=ttls.map(ttl=>({ttl_us:ttl,pairs:0,eligible_rejoin_orders:0,old_lease_alive_at_zero:0,totals:Object.fromEntries(policies.map(p=>[p,stats()]))}));
  for(const old of fixture.frames){
    if(old.f!==18||old.revocations.length!==2||!old.full.length)continue;
    const fresh=fixture.frames.find(x=>x.mode===old.mode&&x.rep===old.rep&&x.f===19);
    if(!fresh||fresh.revocations.length!==2||!fresh.full.length)continue;
    const offset=Math.round((old.simulated_time_s-fresh.simulated_time_s)*1e6);
    check(offset===-250000,"adjacent sample spacing");
    // All acquisition-end lower bounds for the rejoined group must follow the
    // old frame timestamp. Starts are unavailable: this is not a validation gate.
    for(const result of cases){
      const ttl=result.ttl_us; result.pairs++;
      function deadline(row){return Math.min(Math.round((row.simulated_time_s-fresh.simulated_time_s)*1e6)-50000,...row.reference_slots.map(l=>Math.floor(1e6*(l.end_s-fresh.simulated_time_s-l.clock_bound_s))))+ttl}
      for(let a=0;a<2;a++){
        if(fresh.reference_slots.filter(l=>l.slot===a).some(l=>l.end_s-l.clock_bound_s<=old.simulated_time_s))continue;
        result.eligible_rejoin_orders++;
        const epoch=old.mode+":"+old.rep+":"+a, hi=[1,1], active=[1,1];
        const control=(gen,h,v)=>({kind:"control",epoch,gen,hi:h,active:v});
        const scene=(gen,seq,deps,points,deadline)=>({kind:"scene",epoch,gen,seq,deps,points,deadline});
        const tx=(control,scene)=>({kind:"tx",epoch,control,scene});
        const c1active=[...active];c1active[a]=0;
        const c2hi=[...hi];c2hi[a]=2;
        const c1=control(1,hi,c1active),c2=control(2,c2hi,c2hi);
        const initial=scene(0,0,[[0,1],[1,1]],old.full,deadline(old));
        if(initial.deadline>0)result.old_lease_alive_at_zero++;
        const stale={...initial,gen:2,seq:999};
        const newScene=scene(2,2,[[0,c2hi[0]],[1,c2hi[1]]],fresh.full,deadline(fresh));
        const radar=scene(2,1,[],fresh.radar_only,ttl-50000);
        const messages=[c1,c2,tx(c2,newScene),stale,radar,{...initial,seq:1000}];
        for(const order of orders)for(const policy of policies){
          const q=receiver(epoch,policy,initial),m=result.totals[policy];m.schedules++;
          let invalid=false,prior=0;
          for(let i=0;i<order.length;i++){
            q.receive(messages[order[i]]);
            check(q.s.gen>=prior,"monotonic generation");prior=q.s.gen;
            check(!q.s.fault,"honest snapshots");
            if(q.s.gen!==2)continue;
            m.gen2_intervals++;
            const v=q.visible(i*step);
            if(!v)m.withheld_intervals++;
            else if(v===stale){m.invalid_intervals++;invalid=true}
            else if(v===newScene)m.valid_rejoin_intervals++;
            else {check(v===radar,"exact radar fallback");m.valid_radar_intervals++}
            if(policy==="incarnation")check(!v||v===newScene||v===radar,"rejoin guard");
          }
          m.invalid_schedules+=+invalid;
        }
        // Explicit omitted revocation, conflict, stale identity and expiry tests.
        const q=receiver(epoch,"incarnation",initial);
        q.receive(tx(c2,newScene));q.receive(stale);q.receive(c1);
        check(q.s.latest===newScene&&!q.s.fault,"skipped invalidation and delayed worker");
        check(!q.visible(newScene.deadline),"no deadline renewal");
        q.receive({...c2,active:c1active});check(q.s.fault&&!q.s.latest,"same generation conflict");
        const q2=receiver(epoch,"incarnation",initial);
        q2.receive(c1);q2.receive(control(2,hi,active));
        check(q2.s.fault&&!q2.s.latest,"retired incarnation cannot rejoin");
        const q3=receiver(epoch,"incarnation",initial);
        q3.receive(c2);q3.receive(control(3,hi,active));check(q3.s.fault,"watermark rollback");
        const q4=receiver(epoch+":new","incarnation",null);
        for(const p of messages)q4.receive(p);
        check(q4.s.gen===0&&!q4.s.latest,"session isolation");
      }
      for(const m of Object.values(result.totals)){
        check(m.schedules===result.eligible_rejoin_orders*orders.length,"schedule count");
        check(m.gen2_intervals===m.invalid_intervals+m.valid_rejoin_intervals+m.valid_radar_intervals+m.withheld_intervals,"partition");
      }
    }
  }
  // 10,000 churn cycles without tombstones. Model fixed slot allocation and
  // monotonic, non-reused counters. No claim about JS heap or wire size.
  const churn=receiver("churn","incarnation",null);let hi=[1,1];
  for(let n=0;n<10000;n++){
    const a=n%2, off=[...hi];off[a]=0;
    churn.receive({kind:"control",epoch:"churn",gen:2*n+1,hi,active:off});
    hi=[...hi];hi[a]++;
    churn.receive({kind:"control",epoch:"churn",gen:2*n+2,hi,active:hi});
    check(!churn.s.fault&&eq(churn.s.hi,hi)&&eq(churn.s.active,hi),"bounded churn");
  }
  for(const t of cases){check(t.totals.incarnation.invalid_schedules===0,"zero old incarnation display");check(t.totals.permanentBan.valid_rejoin_intervals===0,"permanent ban cannot rejoin")}
  return {scope:"synthetic logical receiver, reference slot rejoin with monotonic incarnation counters; no physical validation or presentation timing",seed:fixture.seed,step_us:step,permutations:orders.length,checks,churn_cycles:10000,churn_final_watermarks:hi,cases};
}
const bytes=readFileSync(new URL('./paired-reference-display-results.json',import.meta.url));
if(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')!=='eb65aee72c65148c560adb4634eba3dde874323b')throw Error('fixture mismatch');
console.log(JSON.stringify(audit(JSON.parse(bytes.toString('utf8'))),null,2));
