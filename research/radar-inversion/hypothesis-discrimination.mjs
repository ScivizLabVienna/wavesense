// Radar-only alternative generation and SDR hypothesis discrimination, synthetic only.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function discrimination(s){
 const rep=(a,b)=>{if(s.split(a).length!==2)throw Error("marker "+a);s=s.replace(a,b)};
 s=s.replaceAll("261271993","261281019");
 rep("for(let k=0;k<1;k++)","for(let k=0;k<2;k++)");
 // Add a pure ranking function; no labels or radar truth accepted by its interface.
 rep(" let body=parent.slice",` function rankPair(base,alt,s,sensors){
  const key=q=>JSON.stringify(q.map(x=>JSON.stringify(x.p)).sort());
  const comparable=base.length>0&&base.length===alt.length&&key(base)!==key(alt);
  const eligible=comparable&&s.valid&&s.pairEnough;
  if(!eligible)return {comparable,eligible,linear:false,quadratic:false,consensus:false,dl:null,dq:null,min:null};
  const delta=(mode,source)=>linkLoss(base,{...source,mode},sensors)-linkLoss(alt,{...source,mode},sensors);
  const dl=delta("pairlin",s),dq=delta("pairquad",s);
  const enough=s.pairModels.every(row=>row.filter(m=>m.enabled).length>=4);
  const drops=[];
  if(enough)for(let i=0;i<5;i++){
   const source={...s,pairModels:s.pairModels.map(row=>row.map((m,j)=>({...m,enabled:m.enabled&&j!==i})))};
   for(const mode of ["pairlin","pairquad"])drops.push(delta(mode,source));
  }
  const min=enough?Math.min(dl,dq,...drops):null;
  return {comparable,eligible,linear:dl>0,quadratic:dq>0,consensus:min!==null&&min>.02,dl,dq,min};
 }
 let body=parent.slice`);
 rep('Function("features","linkLoss","accept",body','Function("features","linkLoss","accept","rankPair",body');
 rep(')(features,linkLoss,accept);',')(features,linkLoss,accept,rankPair);');
 const a=s.indexOf(' const mixed=s.valid&&s.pairEnough?pursuit'),b=s.indexOf('\n `+body.slice(end);',a);
 if(a<0||b<a)throw Error("candidate body");
 s=s.slice(0,a)+` // Independent radar-only candidate generation. Calibration weights predate occupied frames.
 const alternate=pursuit(maps,bg,b.scored,10,weights.map(w=>.5+.5*w)).filter(q=>q.support>=3);
 const decision=rankPair(base,alternate,s,sensors);
 const linear=decision.linear?alternate:base,quadratic=decision.quadratic?alternate:base,consensus=decision.consensus?alternate:base;
 if(!s.valid&&[linear,quadratic,consensus].some(q=>q!==base))throw Error("invalid fallback");
 if(decision.consensus&&(!decision.linear||!decision.quadratic))throw Error("consensus invariant");
 for(const [method,peaks] of Object.entries({raw:a.peaks,column:columns(a.scored),radar:base,alternate,linear,quadratic,consensus}))
 for(const radius of [.75,1.25])rows.push({seed,layout,regime,condition,frame,method,radius,...evaluate(truth,peaks,radius),changed:Number(JSON.stringify(peaks)!==JSON.stringify(base)),valid:s.valid,...(method==="radar"?{decision,altTP:evaluate(truth,alternate,radius).tp}: {})});
 `+s.slice(b);
 rep('["raw","column","radar"].includes(a.method)','["raw","column","radar","alternate"].includes(a.method)');
 rep('rows.length===1152','rows.length===2688');
 return s;
}
function summarize(o){
 const rank={};let extraChecks=0;
 const ok=(b,m)=>{extraChecks++;if(!b)throw Error(m)};
 for(const a of o.rows.filter(r=>r.method==="radar")){
  const k=[a.condition,a.radius].join("|"),v=rank[k]??={frames:0,comparable:0,eligible:0,altBetter:0,baseBetter:0,tied:0,oracleTP:0,radarTP:0,linear:{switches:0,help:0,harm:0,tie:0},quadratic:{switches:0,help:0,harm:0,tie:0},consensus:{switches:0,help:0,harm:0,tie:0}};
  const d=a.decision;v.frames++;v.comparable+=Number(d.comparable);v.eligible+=Number(d.eligible);v.radarTP+=a.tp;v.oracleTP+=d.eligible?Math.max(a.tp,a.altTP):a.tp;
  if(d.eligible){const c=a.altTP-a.tp;v.altBetter+=Number(c>0);v.baseBetter+=Number(c<0);v.tied+=Number(c===0);for(const m of ["linear","quadratic","consensus"])if(d[m]){v[m].switches++;v[m].help+=Number(c>0);v[m].harm+=Number(c<0);v[m].tie+=Number(c===0);}}
  else ok(!d.linear&&!d.quadratic&&!d.consensus,"ineligible switch");
  ok(!d.consensus||(d.linear&&d.quadratic),"consensus subset");
 }
 for(const v of Object.values(rank)){ok(v.eligible===v.altBetter+v.baseBetter+v.tied,"rank partition");for(const m of ["linear","quadratic","consensus"])ok(v[m].switches===v[m].help+v[m].harm+v[m].tie,"switch partition");}
 return {...o,rank,extraChecks};
}
const load=(name,sha)=>{const p=readFileSync(new URL(name,import.meta.url),'utf8');if(createHash('sha1').update('blob '+Buffer.byteLength(p)+'\0').update(p).digest('hex')!==sha)throw Error('parent blob mismatch: '+name);return p};
const prior=load('./pair-probe-fusion.mjs','74b2ac8dbcab13de2e3e07da1d157f84b150924b');
const defs=prior.slice(prior.indexOf("function modify("),prior.indexOf("\nconst load="));
const f=load('./frequency-resolved-fusion.mjs','e5d32614377fdba5c99b7a053a0769935a7c1643'),p=load('./heldout-receiver.mjs','9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6');
const {modify,extend}=Function(defs+"\nreturn {modify,extend};")();
console.log(JSON.stringify(summarize(Function(discrimination(extend(modify(f)))+'\nreturn experiment;')()(p))));
