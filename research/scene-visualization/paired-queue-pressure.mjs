// See paired-queue-pressure.md; deterministic synthetic audit.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
function audit(fixture) {
  // All times are integer microseconds; payload link is hypothetical, not radar UART.
  const revTime=30000, step=5000, end=330000, ttl=300000, policies=["fifo","controlPriority","boundedLatest"];
  const rates=[8000,32000,128000], bursts=[0,4,16], controls=[30000,70000], reissues=[45000,85000];
  let checks=0,cases=0; const check=(c,m)=>{checks++;if(!c)throw Error(m)};
  const mask=refs=>refs.reduce((m,x)=>m|(1<<x.slot),0);
  const stats=()=>({cases:0,valid_reissue_ticks:0,revoked_before_signal_ticks:0,revoked_after_signal_ticks:0,withheld_ticks:0,control_delivered:0,any_signal_delivered:0,signal_lag_sum_us:0,max_signal_lag_us:0,max_pending:0,max_pending_bytes:0,discarded_scene_packets:0,wire_bytes_started:0,cases_with_reissue:0});
  const totals=Object.fromEntries(policies.map(p=>[p,stats()]));
  const byRate=Object.fromEntries(rates.map(r=>[r,Object.fromEntries(policies.map(p=>[p,stats()]))]));
  const bytes=p=>JSON.stringify(p).length+1; // all fixture identifiers and coordinates are ASCII
  function simulate(row,rev,rate,burst,controlAt,freshAt,policy) {
    const epoch=row.mode+":"+row.rep+":"+row.f, denied=1<<rev.revoked_slot, refs=mask(row.reference_slots), remaining=mask(rev.remaining_slots);
    check((refs&denied)!==0&&remaining===(refs&~denied),"reference subset");
    const deadline=Math.min(-50000,...row.reference_slots.map(l=>Math.floor(1e6*(l.end_s-row.simulated_time_s-l.clock_bound_s))))+ttl;
    const c0={kind:"control",epoch,gen:0,denied:0}, c1={kind:"control",epoch,gen:1,denied};
    const old={kind:"scene",epoch,gen:0,seq:0,refs,deadline,points:row.full};
    const fresh={kind:"scene",epoch,gen:1,seq:100,refs:remaining,deadline,points:rev.candidates};
    const tx=s=>({kind:"transaction",epoch,control:c1,scene:s});
    const events=[];
    for(let i=0;i<burst;i++)events.push({t:5000+i*1000,p:{...old,seq:i+1}});
    events.push({t:revTime,revoke:true},{t:controlAt,p:c1},{t:freshAt,p:tx(fresh)},
      {t:50000,p:{...old,seq:60}},{t:95000,p:{...old,seq:61}},
      {t:150000,p:tx({...fresh,seq:101})});
    events.sort((a,b)=>a.t-b.t);
    const m=stats();m.cases=1;
    let queue=[],flight=null,idx=0,gen=0,authority=0,latest=old,maxSeq=0,signal=null,controlSeen=false;
    const packetGen=p=>p.kind==="transaction"?p.scene.gen:p.gen;
    function enqueue(p) {
      if(policy==="boundedLatest"&&p.kind!=="control"){
        if(packetGen(p)<gen){m.discarded_scene_packets++;return;}
        const n=queue.length;queue=queue.filter(q=>q.kind==="control");m.discarded_scene_packets+=n-queue.length;
      }
      queue.push(p);m.max_pending=Math.max(m.max_pending,queue.length);
      m.max_pending_bytes=Math.max(m.max_pending_bytes,queue.reduce((s,q)=>s+bytes(q),0));
      if(policy==="boundedLatest")check(queue.length<=2,"bounded application queue");
    }
    function start(t) {
      if(flight||!queue.length)return;
      const ci=policy==="fifo"?-1:queue.findIndex(p=>p.kind==="control");
      const p=queue.splice(ci<0?0:ci,1)[0], size=bytes(p);
      m.wire_bytes_started+=size;
      flight={p,done:t+Math.ceil(size*8e6/rate)};
    }
    function receive(p,t){
      if(p.kind==="control"||p.kind==="transaction"){
        const c=p.kind==="control"?p:p.control;
        if(c.gen>authority){authority=c.gen;latest=null;}
        if(c.gen===1&&signal===null)signal=t;
        if(p.kind==="control")controlSeen=true;
      }
      const s=p.kind==="transaction"?p.scene:p.kind==="scene"?p:null;
      if(s&&s.gen===authority&&!(s.refs&(authority?denied:0))&&s.seq>maxSeq){
        maxSeq=s.seq;latest=s;
      }
      if(authority===1)check(!latest||(latest.gen===1&&!(latest.refs&denied)),"receive fence");
    }
    function advance(t){
      for(;;){
        const next=Math.min(events[idx]?.t??Infinity,flight?.done??Infinity);
        if(next>t)break;
        if(flight?.done===next){receive(flight.p,next);flight=null;}
        while(events[idx]?.t===next){
          const e=events[idx++];
          if(e.revoke){
            gen=1;
            if(policy==="boundedLatest"){const n=queue.length;queue=queue.filter(p=>p.kind==="control"||packetGen(p)>=gen);m.discarded_scene_packets+=n-queue.length;}
          }else enqueue(e.p);
        }
        start(next);
      }
    }
    for(let t=0;t<end;t+=step){
      advance(t);
      const v=latest&&latest.points.length&&latest.deadline>=t+step?latest:null;
      if(v){
        check(v.gen===authority&&v.deadline>=t+step,"original lease and authority");
        check(JSON.stringify(v.points)===JSON.stringify(v.gen===0?row.full:rev.candidates),"unchanged candidates");
      }
      if(t>=revTime){
        if(!v)m.withheld_ticks++;
        else if(v.gen===1)m.valid_reissue_ticks++;
        else if(signal===null||t<signal)m.revoked_before_signal_ticks++;
        else m.revoked_after_signal_ticks++;
      }
    }
    advance(end);
    m.control_delivered=+controlSeen;
    if(signal!==null){m.any_signal_delivered=1;m.signal_lag_sum_us=signal-revTime;m.max_signal_lag_us=signal-revTime;}
    m.cases_with_reissue=+(m.valid_reissue_ticks>0);
    check(m.revoked_after_signal_ticks===0,"no post-notification display at sample instants");
    check(m.valid_reissue_ticks+m.revoked_before_signal_ticks+m.revoked_after_signal_ticks+m.withheld_ticks===(end-revTime)/step,"tick partition");
    return m;
  }
  function add(a,b){for(const k of Object.keys(a))a[k]=k.startsWith("max_")?Math.max(a[k],b[k]):a[k]+b[k];}
  for(const row of fixture.frames)for(const rev of row.revocations)for(const rate of rates)for(const burst of bursts)for(const c of controls)for(const s of reissues){
    cases++;
    for(const p of policies){const m=simulate(row,rev,rate,burst,c,s,p);add(totals[p],m);add(byRate[rate][p],m);}
  }
  check(cases===fixture.totals.revocations*rates.length*bursts.length*controls.length*reissues.length,"case count");
  check(totals.boundedLatest.max_pending<=2,"queue cap");
  check(totals.fifo.max_pending>totals.boundedLatest.max_pending,"queue pressure");
  return {scope:"synthetic application queue + ideal nonpreemptive serial payload model; no physical network or sensor timing",seed:fixture.seed,cases_per_policy:cases,checks,rates_bps:rates,burst_packets:bursts,control_enqueue_us:controls,reissue_enqueue_us:reissues,revocation_us:revTime,tick_us:step,horizon_us:end,ttl_us:ttl,totals,byRate};
}
const bytes=readFileSync(new URL("./paired-reference-display-results.json",import.meta.url));
if(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex")!=="eb65aee72c65148c560adb4634eba3dde874323b")throw Error("fixture mismatch");
console.log(JSON.stringify(audit(JSON.parse(bytes.toString("utf8"))),null,2));
