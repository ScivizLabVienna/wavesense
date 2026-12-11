// Deterministic paired transport audit. See paired-control-lanes.md.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
function audit(fixture) {
  const revTime=30000,end=330000,ttl=300000,header=12;
  const rates=[8000,32000,128000],bursts=[0,4,16],controls=[30000,70000],reissues=[45000,85000];
  // Fixed TOTAL payload rate for split policies. extraFull is intentionally not equal-budget.
  const policies=[
    {name:"shared",share:0},
    {name:"split10",share:.10},
    {name:"split25",share:.25},
    {name:"split50",share:.50},
    {name:"extraFull",share:1,extra:true},
    {name:"split25Lost",share:.25,loss:true}
  ];
  let checks=0,cases=0;
  const check=(c,m)=>{checks++;if(!c)throw Error(m)};
  const mask=refs=>refs.reduce((m,x)=>m|(1<<x.slot),0);
  const stats=()=>({cases:0,valid_us:0,revoked_before_signal_us:0,revoked_after_signal_us:0,withheld_us:0,signal_cases:0,max_signal_lag_us:0,signal_lag_sum_us:0,cases_with_reissue:0,max_pending:0,wire_bytes_started:0,control_lost:0,first_control:0,first_transaction:0});
  const totals=Object.fromEntries(policies.map(p=>[p.name,stats()]));
  const byRate=Object.fromEntries(rates.map(r=>[r,Object.fromEntries(policies.map(p=>[p.name,stats()]))]));
  function add(a,b){for(const k of Object.keys(a))a[k]=k.startsWith("max_")?Math.max(a[k],b[k]):a[k]+b[k];}
  function simulate(row,rev,rate,policy,burst,controlAt,freshAt){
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
    let pending=null,control=null,dataFlight=null,controlFlight=null,idx=0,gen=0,authority=0,latest=old,maxSeq=0,signal=null,now=0;
    const dataRate=policy.extra?rate:rate*(1-policy.share);
    const controlRate=rate*policy.share;
    check(dataRate>0&&(!policy.share||controlRate>0),"positive lanes");
    if(!policy.extra)check(dataRate+controlRate===rate,"equal capacity");
    const packetGen=p=>p.kind==="transaction"?p.scene.gen:p.gen;
    function enqueue(p){
      if(p.kind==="control")control=p;
      else if(packetGen(p)>=gen)pending=p;
      m.max_pending=Math.max(m.max_pending,+!!pending + +!!control);
      check(+!!pending + +!!control<=2,"pending cap");
    }
    function flight(p,t,r){
      const data=JSON.stringify(p)+"\n",size=data.length+header;
      m.wire_bytes_started+=size;
      return {p,data,done:t+Math.ceil(size*8e6/r)};
    }
    function start(t){
      if(policy.share&&!controlFlight&&control){controlFlight=flight(control,t,controlRate);control=null;}
      if(!dataFlight){
        if(!policy.share&&control){dataFlight=flight(control,t,dataRate);control=null;}
        else if(pending){dataFlight=flight(pending,t,dataRate);pending=null;}
      }
    }
    function receive(f,t,drop){
      check(JSON.stringify(JSON.parse(f.data))===JSON.stringify(f.p),"exact packet");
      if(drop){check(f.p.kind==="control","only independent control lost");m.control_lost++;return;}
      const p=JSON.parse(f.data);
      if(p.kind==="control"||p.kind==="transaction"){
        const c=p.kind==="control"?p:p.control;
        if(c.gen>authority){authority=c.gen;latest=null;}
        if(c.gen===1&&signal===null){signal=t;if(p.kind==="control")m.first_control++;else m.first_transaction++;}
      }
      const s=p.kind==="transaction"?p.scene:p.kind==="scene"?p:null;
      if(s&&s.gen===authority&&!(s.refs&(authority?denied:0))&&s.seq>maxSeq){
        maxSeq=s.seq;latest=s;
      }
      if(authority===1)check(!latest||(latest.gen===1&&!(latest.refs&denied)),"receive fence");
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
      const t=Math.min(end,events[idx]?.t??Infinity,dataFlight?.done??Infinity,controlFlight?.done??Infinity);
      integrate(t);
      if(t===end)break;
      // Control first if simultaneous. No display duration between tied events.
      if(controlFlight?.done===t){const f=controlFlight;controlFlight=null;receive(f,t,policy.loss);}
      if(dataFlight?.done===t){const f=dataFlight;dataFlight=null;receive(f,t,false);}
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
    check(m.first_control+m.first_transaction===m.signal_cases,"first signal attribution");
    if(policy.loss)check(m.first_control===0,"lost control cannot notify");
    return m;
  }
  for(const row of fixture.frames)for(const rev of row.revocations)for(const rate of rates)for(const burst of bursts)for(const c of controls)for(const s of reissues){
    cases++;
    for(const policy of policies){const m=simulate(row,rev,rate,policy,burst,c,s);add(totals[policy.name],m);add(byRate[rate][policy.name],m);}
  }
  check(cases===fixture.totals.revocations*rates.length*bursts.length*controls.length*reissues.length,"case count");
  return {scope:"synthetic ideal whole packet service, reserved independent lanes, continuous logical visibility; not measured transport or display",seed:fixture.seed,cases_per_policy:cases,checks,rates_bps:rates,policies,header_bytes_per_packet:header,burst_packets:bursts,control_enqueue_us:controls,reissue_enqueue_us:reissues,revocation_us:revTime,horizon_us:end,ttl_us:ttl,totals,byRate};
}
const bytes=readFileSync(new URL("./paired-reference-display-results.json",import.meta.url));
if(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex")!=="eb65aee72c65148c560adb4634eba3dde874323b")throw Error("fixture mismatch");
console.log(JSON.stringify(audit(JSON.parse(bytes.toString("utf8"))),null,2));
