// Two-revocation cumulative authority audit; see paired-cumulative-revocation.md.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function audit(fixture){
  const step=10000,ttl=300000,policies=["deltaReplace","deltaUnion","cumulative"];
  let checks=0,rows=0,cases=0;
  const check=(v,m)=>{checks++;if(!v)throw Error(m)};
  const mask=refs=>refs.reduce((m,x)=>m|(1<<x.slot),0);
  const stats=()=>({schedules:0,schedules_invalid_after_gen2:0,invalid_after_gen2_intervals:0,valid_after_gen2_intervals:0,withheld_after_gen2_intervals:0,gen2_intervals:0,final_invalid:0,final_valid:0,final_withheld:0});
  const totals=Object.fromEntries(policies.map(p=>[p,stats()]));
  const orders=[];
  function perm(prefix,rest){if(!rest.length){orders.push(prefix);return}for(let i=0;i<rest.length;i++)perm([...prefix,rest[i]],rest.filter((_,j)=>i!==j))}
  perm([],[0,1,2,3,4,5]);
  function receiver(epoch,policy,initial){
    const s={epoch,gen:0,denied:0,latest:initial,seq:initial?.seq??-1,fault:false};
    function fault(){s.latest=null;s.fault=true;}
    function receive(p){
      if(p.epoch!==s.epoch||s.fault)return;
      const c=p.kind==="tx"?p.control:p.kind==="control"?p:null;
      if(c&&c.gen>=s.gen){
        const next=policy==="cumulative"?c.cumulative:policy==="deltaUnion"?s.denied|c.delta:c.delta;
        if(policy==="cumulative"&&((s.denied&next)!==s.denied||(c.gen===s.gen&&s.denied!==next))){fault();return}
        if(c.gen>s.gen){s.gen=c.gen;s.denied=next;s.latest=null;s.seq=-1}
        else if(policy!=="cumulative"){s.denied=next;if(s.latest&&(s.latest.refs&next))s.latest=null;}
      }
      const q=p.kind==="tx"?p.scene:p.kind==="scene"?p:null;
      if(q&&q.gen===s.gen&&!(q.refs&s.denied)&&q.seq>s.seq){s.latest=q;s.seq=q.seq;}
    }
    function visible(t){return !s.fault&&s.latest&&s.latest.points.length&&t<s.latest.deadline?s.latest:null}
    return {s,receive,visible};
  }
  for(const row of fixture.frames){
    if(row.revocations.length!==2)continue;
    rows++;
    const all=mask(row.reference_slots);
    check(all===3,"two groups");
    const deadline=Math.min(-50000,...row.reference_slots.map(l=>Math.floor(1e6*(l.end_s-row.simulated_time_s-l.clock_bound_s))))+ttl;
    for(const first of row.revocations){
      const second=row.revocations.find(x=>x.revoked_slot!==first.revoked_slot);
      const a=1<<first.revoked_slot,b=1<<second.revoked_slot;
      check(mask(first.remaining_slots)===b&&mask(second.remaining_slots)===a,"counterfactual dependencies");
      const epoch=row.mode+":"+row.rep+":"+row.f;
      const control=(gen,delta,cumulative)=>({kind:"control",epoch,gen,delta,cumulative});
      const scene=(gen,seq,refs,points)=>({kind:"scene",epoch,gen,seq,refs,points,deadline});
      const tx=(control,scene)=>({kind:"tx",epoch,control,scene});
      const c1=control(1,a,a),c2=control(2,b,a|b),old=scene(0,0,all,row.full);
      const s1=scene(1,1,b,first.candidates),s2=scene(2,1,0,row.radar_only);
      // A stale worker carries the *true old dependency mask*, but incorrectly tags its
      // output with the current authority generation. Candidate positions are not fabricated.
      const bad=scene(2,999,a,second.candidates);
      const messages=[c1,tx(c1,s1),c2,tx(c2,s2),bad,{...old,seq:1000}];
      for(const order of orders){
        cases++;
        for(const policy of policies){
          const q=receiver(epoch,policy,old),m=totals[policy];m.schedules++;
          let anyInvalid=false,final="withheld",prior=0;
          for(let i=0;i<order.length;i++){
            q.receive(messages[order[i]]);
            check(q.s.gen>=prior,"generation monotonic");prior=q.s.gen;
            const v=q.visible(i*step);
            if(q.s.gen!==2)continue;
            m.gen2_intervals++;
            if(!v){m.withheld_after_gen2_intervals++;final="withheld";}
            else if(v.refs&all){m.invalid_after_gen2_intervals++;anyInvalid=true;final="invalid";}
            else{check(v===s2,"exact radar-only fixture");m.valid_after_gen2_intervals++;final="valid";}
            if(policy==="cumulative")check(!q.s.fault&&(!v||v===s2),"cumulative full barrier");
          }
          check(q.s.gen===2,"all notifications delivered");
          m.schedules_invalid_after_gen2+=+anyInvalid;
          m["final_"+final]++;
        }
      }
      // Missing first notification, then delayed lower generation; conflict, expiry,
      // and session isolation checks are separate from the permutation counts.
      const q=receiver(epoch,"cumulative",old);
      q.receive(tx(c2,s2));q.receive(bad);q.receive(tx(c1,s1));
      check(q.s.latest===s2&&!q.s.fault&&q.s.denied===all,"jump catches omitted revocation");
      check(!q.visible(deadline),"original deadline expires");
      q.receive({...c2,cumulative:b});
      check(q.s.fault&&!q.s.latest,"conflicting same-generation authority fails closed");
      q.receive(tx(c2,s2));check(q.s.fault&&!q.s.latest,"retry cannot clear conflict");
      const q2=receiver(epoch,"cumulative",old);q2.receive(c1);q2.receive({...c2,cumulative:b});
      check(q2.s.fault&&!q2.s.latest,"higher generation may not remove revoked group");
      // A fresh epoch is explicitly armed empty; incoming packets cannot rearm it.
      const next=receiver(epoch+":new","cumulative",null);
      for(const p of messages)next.receive(p);
      check(next.s.gen===0&&!next.s.latest&&!next.s.fault,"old session traffic ignored");
      // Identical control repeated within a valid epoch is idempotent.
      const q3=receiver(epoch,"cumulative",old);q3.receive(tx(c2,s2));q3.receive(tx(c2,s2));
      check(q3.s.latest===s2&&!q3.s.fault,"duplicate idempotent");
    }
  }
  for(const m of Object.values(totals)){
    check(m.schedules===cases,"case count");
    check(m.gen2_intervals===m.invalid_after_gen2_intervals+m.valid_after_gen2_intervals+m.withheld_after_gen2_intervals,"partition");
    check(m.final_invalid+m.final_valid+m.final_withheld===cases,"final partition");
  }
  check(totals.cumulative.schedules_invalid_after_gen2===0,"zero invalid schedules");
  return {scope:"synthetic logical receiver, two reference-group revocations in one immutable epoch; no network or presentation timing",seed:fixture.seed,fixture_rows_with_two_groups:rows,orders:orders.length,revocation_orders:2,cases_per_policy:cases,checks,step_us:step,ttl_us:ttl,totals};
}
const bytes=readFileSync(new URL('./paired-reference-display-results.json',import.meta.url));
if(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')!=='eb65aee72c65148c560adb4634eba3dde874323b')throw Error('fixture mismatch');
console.log(JSON.stringify(audit(JSON.parse(bytes.toString('utf8'))),null,2));
