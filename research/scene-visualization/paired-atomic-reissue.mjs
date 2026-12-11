// Synthetic audit; see paired-atomic-reissue.md.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
function audit(fixture) {
  const TTL=300,step=5,stop=330,revTime=30,radarOldest=-50;
  let checks=0,cases=0,bytesSeparate=0,bytesAtomic=0,positiveCases=0;
  const check=(c,m)=>{checks++;if(!c)throw Error(m)};
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const mask=refs=>refs.reduce((m,x)=>m|(1<<x.slot),0);
  const keys=["split","atomic"];
  const metrics=()=>({valid_reissue_ticks:0,revoked_before_signal_ticks:0,revoked_after_signal_ticks:0,withheld_after_revocation_ticks:0,cases_with_reissue:0});
  const totals=Object.fromEntries(keys.map(k=>[k,metrics()]));
  function receiver(epoch,atomic) {
    let control=-1,required=0,denied=0,latest=null,maxSeq=-1,fault=false;
    const fail=()=>{fault=true;latest=null};
    function authority(p) {
      if(p.gen<control)return;
      if(p.gen===control){if(p.denied!==denied)fail();return;}
      if((p.denied&denied)!==denied){fail();return;}
      control=p.gen;denied=p.denied;required=Math.max(required,p.gen);
      if(latest&&latest.gen!==control)latest=null;
    }
    function scene(p) {
      if(p.gen>required){required=p.gen;latest=null;}
      if(p.gen!==required||p.gen!==control||(p.refs&denied))return;
      if(p.seq<maxSeq)return;
      if(p.seq===maxSeq){if(atomic&&latest&&!equal(p,latest))fail();return;}
      maxSeq=p.seq;latest=p;
    }
    return {
      get state(){return {control,required,denied,fault}},
      ingest(p){
        if(p.epoch!==epoch||fault)return;
        if(p.kind==="control")authority(p);
        else if(p.kind==="scene")scene(p);
        else if(atomic&&p.kind==="transaction"){
          // Validate the entire envelope before changing any authority state.
          const c=p.control,s=p.scene;
          if(!c||!s||c.kind!=="control"||s.kind!=="scene"||c.epoch!==epoch||s.epoch!==epoch||c.gen!==s.gen||!Number.isInteger(c.gen)||c.gen<0||!Number.isInteger(c.denied)||c.denied<0||!Number.isInteger(s.refs)||s.refs<0||!Number.isSafeInteger(s.seq)||s.seq<0||!Number.isFinite(s.deadline)||!Array.isArray(s.points)||s.points.length>100||!s.points.every(x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite))||(s.refs&c.denied)){fail();return;}
          if(c.gen<required)return;
          authority(c);
          if(!fault)scene(s);
        }
      },
      visible(t){return !fault&&latest&&latest.points.length&&latest.deadline>=t+step?latest:null;}
    };
  }
  for(const row of fixture.frames)for(const rev of row.revocations){
    const epoch=`${row.mode}:${row.rep}:${row.f}`,denied=1<<rev.revoked_slot,refs=mask(row.reference_slots),remaining=mask(rev.remaining_slots);
    check((refs&denied)!==0&&remaining===(refs&~denied),"reference subset");
    const deadline=Math.min(radarOldest,...row.reference_slots.map(l=>Math.floor(1000*(l.end_s-row.simulated_time_s-l.clock_bound_s))))+TTL;
    const c0={kind:"control",epoch,gen:0,denied:0},c1={kind:"control",epoch,gen:1,denied};
    const old={kind:"scene",epoch,gen:0,seq:0,refs,deadline,points:row.full};
    const late={...old,seq:2},fresh={kind:"scene",epoch,gen:1,seq:1,refs:remaining,deadline,points:rev.candidates},retry={...fresh,seq:3};
    const tx=(c,s)=>({kind:"transaction",epoch,control:c,scene:s});
    const firstTx=tx(c1,fresh),retryTx=tx(c1,retry);
    for(const [s,t] of [[fresh,firstTx],[retry,retryTx]]){
      const a=JSON.stringify(s)+"\n",z=JSON.stringify(t)+"\n";
      check(equal(JSON.parse(z),t),"transaction roundtrip");
      bytesSeparate+=a.length;bytesAtomic+=z.length;
    }
    for(const controlAt of [30,55,100,null])for(const freshAt of [45,85,130,null])for(const lateAt of [50,95,140])for(const retryAt of [150,null]){
      cases++;
      const schedule=[[0,c0,c0],[0,old,old],[25,old,old],[75,c0,c0],[90,{...late,epoch:"previous-session",seq:999},{...late,epoch:"previous-session",seq:999}],[lateAt,late,late]];
      if(controlAt!==null)schedule.push([controlAt,c1,c1],[controlAt+10,c1,c1]);
      if(freshAt!==null)schedule.push([freshAt,fresh,firstTx]);
      if(retryAt!==null)schedule.push([retryAt,retry,retryTx]);
      schedule.sort((a,b)=>a[0]-b[0]);
      const signal=Math.min(controlAt??Infinity,freshAt??Infinity,retryAt??Infinity);
      const states=[receiver(epoch,false),receiver(epoch,true)],reissue=[0,0];let i=0;
      for(let t=0;t<stop;t+=step){
        while(i<schedule.length&&schedule[i][0]<=t){states[0].ingest(schedule[i][1]);states[1].ingest(schedule[i][2]);i++;}
        for(let k=0;k<2;k++){
          const s=states[k],v=s.visible(t),m=totals[keys[k]];
          if(v){
            check(v.deadline>=t+step&&v.epoch===epoch,"lease and epoch");
            check(v.gen===s.state.control&&v.gen===s.state.required&&!(v.refs&s.state.denied),"authority fence");
            check(equal(v.points,v.gen===0?row.full:rev.candidates),"unchanged reconstruction");
            if(t>=revTime&&(v.refs&denied)){if(t>=signal)m.revoked_after_signal_ticks++;else m.revoked_before_signal_ticks++;}
            else if(t>=revTime&&v.gen===1){m.valid_reissue_ticks++;reissue[k]++;}
            check(t<signal||!(v.refs&denied),"post-signal invalid evidence");
          } else if(t>=revTime)m.withheld_after_revocation_ticks++;
        }
      }
      check(reissue[1]>=reissue[0],"availability nonregression in sweep");
      positiveCases+=+(reissue[1]>reissue[0]);
      for(let k=0;k<2;k++)totals[keys[k]].cases_with_reissue+=+(reissue[k]>0);
    }
    // Malformed atomic transaction, same-generation contradictory authority,
    // contradictory latest payload, wrong session, expired lease, and old worker.
    const init=()=>{const s=receiver(epoch,true);s.ingest(c0);s.ingest(old);return s;};
    let s=init();s.ingest(tx(c1,{...fresh,gen:0}));check(s.state.fault&&!s.visible(0),"mismatched transaction");
    s=init();s.ingest(tx(c1,{...fresh,refs}));check(s.state.fault&&!s.visible(0),"revoked dependency");
    s=init();s.ingest(firstTx);s.ingest(tx({...c1,denied:0},fresh));check(s.state.fault&&!s.visible(0),"authority conflict");
    s=init();s.ingest(firstTx);s.ingest(tx(c1,{...fresh,deadline:deadline+1}));check(s.state.fault&&!s.visible(0),"latest duplicate conflict");
    s=init();s.ingest({...firstTx,epoch:"wrong"});check(s.state.control===0&&!s.state.fault,"wrong session");
    s=init();s.ingest(firstTx);s.ingest(late);check(s.state.control===1&&!s.state.fault&&(!s.visible(0)||s.visible(0).gen===1),"late worker");
    s.ingest(retryTx);check(!s.visible(deadline),"retry does not renew lease");
    s=init();s.ingest(tx(c1,{...fresh,points:[]}));check(!s.visible(0)&&s.state.control===1,"empty clears");
  }
  check(cases===fixture.totals.revocations*96,"case accounting");
  check(totals.split.revoked_after_signal_ticks===0&&totals.atomic.revoked_after_signal_ticks===0,"safety");
  check(totals.split.revoked_before_signal_ticks===totals.atomic.revoked_before_signal_ticks&&totals.atomic.revoked_before_signal_ticks>0,"information gap");
  check(positiveCases>0,"availability gain");
  return {scope:"synthetic atomic control+scene replay, no live acquisition or physical scanout",seed:fixture.seed,ttl_ms:TTL,assumed_radar_oldest_ms:radarOldest,tick_ms:step,cases,checks,positiveCases,bytesSeparate,bytesAtomic,totals};
}
const bytes=readFileSync(process.argv[2]??new URL("./paired-reference-display-results.json",import.meta.url));
if(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex")!=="eb65aee72c65148c560adb4634eba3dde874323b")throw Error("fixture mismatch");
console.log(JSON.stringify(audit(JSON.parse(bytes.toString("utf8"))),null,2));
