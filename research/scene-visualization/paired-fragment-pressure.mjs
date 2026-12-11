// See paired-fragment-pressure.md. cap=0 is one whole scene packet.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
function audit(fixture) {
  const revTime=30000,end=330000,ttl=300000,header=12;
  const rates=[8000,32000,128000], caps=[0,32,64,128], bursts=[0,4,16], controls=[30000,70000], reissues=[45000,85000];
  let checks=0,cases=0;
  const check=(c,m)=>{checks++;if(!c)throw Error(m)};
  const mask=refs=>refs.reduce((m,x)=>m|(1<<x.slot),0);
  const stats=()=>({cases:0,valid_us:0,revoked_before_signal_us:0,revoked_after_signal_us:0,withheld_us:0,signal_cases:0,max_signal_lag_us:0,signal_lag_sum_us:0,cases_with_reissue:0,max_pending:0,max_partial_bytes:0,wire_bytes_started:0,fragments_started:0,abandoned_partial:0});
  const totals=Object.fromEntries(caps.map(c=>[c,stats()]));
  const byRate=Object.fromEntries(rates.map(r=>[r,Object.fromEntries(caps.map(c=>[c,stats()]))]));
  function add(a,b){for(const k of Object.keys(a))a[k]=k.startsWith("max_")?Math.max(a[k],b[k]):a[k]+b[k];}
  function simulate(row,rev,rate,cap,burst,controlAt,freshAt){
    const epoch=row.mode+":"+row.rep+":"+row.f, denied=1<<rev.revoked_slot, refs=mask(row.reference_slots), remaining=mask(rev.remaining_slots);
    check((refs&denied)!==0&&remaining===(refs&~denied),"reference subset");
    const deadline=Math.min(-50000,...row.reference_slots.map(l=>Math.floor(1e6*(l.end_s-row.simulated_time_s-l.clock_bound_s))))+ttl;
    const c1={kind:"control",epoch,gen:1,denied};
    const old={kind:"scene",epoch,gen:0,seq:0,refs,deadline,points:row.full};
    const fresh={kind:"scene",epoch,gen:1,seq:100,refs:remaining,deadline,points:rev.candidates};
    const tx=s=>({kind:"transaction",epoch,control:c1,scene:s});
    const events=[];
    for(let i=0;i<burst;i++)events.push({t:5000+i*1000,p:{...old,seq:i+1}});
    events.push({t:revTime,revoke:true},{t:controlAt,p:c1},{t:freshAt,p:tx(fresh)},
      {t:50000,p:{...old,seq:60}},{t:95000,p:{...old,seq:61}},{t:150000,p:tx({...fresh,seq:101})});
    events.sort((a,b)=>a.t-b.t);
    const m=stats();m.cases=1;
    let pending=null,control=null,active=null,flight=null,partial=null,idx=0,gen=0,authority=0,latest=old,maxSeq=0,signal=null,now=0,id=0;
    const packetGen=p=>p.kind==="transaction"?p.scene.gen:p.gen;
    const encode=p=>JSON.stringify(p)+"\n";
    function enqueue(p){
      if(p.kind==="control")control=p;
      else if(packetGen(p)>=gen)pending=p;
      m.max_pending=Math.max(m.max_pending,+!!pending + +!!control);
      check(+!!pending + +!!control<=2,"pending cap");
    }
    function start(t){
      if(flight)return;
      if(control){
        const p=control;control=null;const data=encode(p);
        flight={control:p,data,done:t+Math.ceil((data.length+header)*8e6/rate)};
      }else{
        if(active&&packetGen(active.p)<gen)active=null;
        if(!active&&pending){active={p:pending,data:encode(pending),offset:0,id:++id};pending=null;}
        if(!active)return;
        const a=active, data=a.data.slice(a.offset,a.offset+(cap||a.data.length));
        flight={a,data,offset:a.offset,done:t+Math.ceil((data.length+header)*8e6/rate)};
      }
      m.wire_bytes_started+=flight.data.length+header;m.fragments_started++;
    }
    function receive(p,t){
      if(p.kind==="control"||p.kind==="transaction"){
        const c=p.kind==="control"?p:p.control;
        if(c.gen>authority){authority=c.gen;latest=null;}
        if(c.gen===1&&signal===null)signal=t;
        if(partial&&partial.gen<authority){partial=null;m.abandoned_partial++;}
      }
      const s=p.kind==="transaction"?p.scene:p.kind==="scene"?p:null;
      if(s&&s.gen===authority&&!(s.refs&(authority?denied:0))&&s.seq>maxSeq){
        maxSeq=s.seq;latest=s;
      }
      if(authority===1)check(!latest||(latest.gen===1&&!(latest.refs&denied)),"receive fence");
    }
    function finish(t){
      const f=flight;flight=null;
      if(f.control){check(JSON.stringify(JSON.parse(f.data))===JSON.stringify(f.control),"control roundtrip");receive(f.control,t);return;}
      const a=f.a;
      if(f.offset===0){
        if(partial)m.abandoned_partial++;
        partial=packetGen(a.p)>=authority?{id:a.id,gen:packetGen(a.p),data:""}:null;
      }
      if(partial&&partial.id===a.id){
        check(partial.data.length===f.offset,"contiguous fragment");
        partial.data+=f.data;
        m.max_partial_bytes=Math.max(m.max_partial_bytes,partial.data.length);
        if(partial.data.length===a.data.length){
          check(partial.data===a.data,"byte exact complete packet");
          const p=JSON.parse(partial.data);partial=null;
          check(JSON.stringify(p)===JSON.stringify(a.p),"atomic scene roundtrip");
          receive(p,t);
        }
      }
      a.offset+=f.data.length;
      if(a.offset===a.data.length||packetGen(a.p)<gen)active=null;
      check(!partial||partial.data.length<a.data.length,"no complete partial");
    }
    function integrate(t){
      const lo=Math.max(now,revTime),hi=Math.min(t,end);
      if(hi>lo){
        const visible=latest&&latest.points.length?Math.max(0,Math.min(hi,latest.deadline)-lo):0;
        m.withheld_us+=hi-lo-visible;
        if(visible){
          check(latest.gen===authority,"authority over interval");
          check(JSON.stringify(latest.points)===JSON.stringify(latest.gen===0?row.full:rev.candidates),"unchanged candidates");
          if(latest.gen===1)m.valid_us+=visible;
          else if(signal===null)m.revoked_before_signal_us+=visible;
          else m.revoked_after_signal_us+=visible;
        }
      }
      now=t;
    }
    while(now<end){
      const t=Math.min(end,events[idx]?.t??Infinity,flight?.done??Infinity);
      integrate(t);
      if(t===end)break;
      if(flight?.done===t)finish(t);
      while(events[idx]?.t===t){
        const e=events[idx++];
        if(e.revoke){gen=1;if(pending&&packetGen(pending)<gen)pending=null;}
        else enqueue(e.p);
      }
      start(t);
    }
    if(signal!==null){m.signal_cases=1;m.max_signal_lag_us=signal-revTime;m.signal_lag_sum_us=signal-revTime;}
    m.cases_with_reissue=+(m.valid_us>0);
    check(m.revoked_after_signal_us===0,"zero postnotification modeled exposure");
    check(m.valid_us+m.revoked_before_signal_us+m.revoked_after_signal_us+m.withheld_us===end-revTime,"exact interval partition");
    return m;
  }
  for(const row of fixture.frames)for(const rev of row.revocations)for(const rate of rates)for(const burst of bursts)for(const c of controls)for(const s of reissues){
    cases++;
    for(const cap of caps){const m=simulate(row,rev,rate,cap,burst,c,s);add(totals[cap],m);add(byRate[rate][cap],m);}
  }
  check(cases===fixture.totals.revocations*rates.length*bursts.length*controls.length*reissues.length,"case count");
  return {scope:"synthetic ideal nonpreemptive fragments, continuous logical display intervals; no actual transport or display",seed:fixture.seed,cases_per_policy:cases,checks,rates_bps:rates,scene_fragment_payload_caps_bytes:caps,header_bytes_per_fragment:header,burst_packets:bursts,control_enqueue_us:controls,reissue_enqueue_us:reissues,revocation_us:revTime,horizon_us:end,ttl_us:ttl,totals,byRate};
}
const bytes=readFileSync(new URL("./paired-reference-display-results.json",import.meta.url));
if(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex")!=="eb65aee72c65148c560adb4634eba3dde874323b")throw Error("fixture mismatch");
console.log(JSON.stringify(audit(JSON.parse(bytes.toString("utf8"))),null,2));
