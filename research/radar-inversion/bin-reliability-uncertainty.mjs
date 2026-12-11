// Paired layout-stratified scene bootstrap; synthetic aggregate only.
// Run: node research/radar-inversion/bin-reliability-uncertainty.mjs
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function audit(input){
 const seed=26121107, B=10000, methods=["raw","column","consistency","soft","bin"], conditions=["clean","fault"], radii=[.75,1.25];
 let checks=0; const ok=(x,m)=>{if(!x)throw Error(m);checks++};
 const keys=["tp","fp","fn"], zero=()=>[0,0,0], add=(a,b)=>a.map((x,i)=>x+b[i]), f1=a=>2*a[0]/(2*a[0]+a[1]+a[2]), sum=xs=>xs.reduce(add,zero());
 const scenes=[...new Set(input.rows.map(r=>r.seed))].sort((a,b)=>a-b);
 const meta=new Map(), table=new Map(), unique=new Set();
 for(const r of input.rows){
  ok(methods.includes(r.method)&&conditions.includes(r.condition)&&radii.includes(r.radius),"domain");
  ok(keys.every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&r.tp+r.fn===3,"counts");
  const uid=JSON.stringify([r.seed,r.condition,r.radius,r.method,r.frame]);ok(!unique.has(uid),"duplicate");unique.add(uid);
  const old=meta.get(r.seed);ok(!old||old.layout===r.layout&&old.regime===r.regime,"scene labels");meta.set(r.seed,{layout:r.layout,regime:r.regime});
  const k=JSON.stringify([r.seed,r.condition,r.radius,r.method]);let t=table.get(k)||{n:0,v:zero()};t.n++;t.v=add(t.v,keys.map(k=>r[k]));table.set(k,t);
 }
 ok(scenes.length===12&&input.rows.length===480,"expected input");
 const get=(s,c,r,m)=>{const a=table.get(JSON.stringify([s,c,r,m]));if(!a||a.n!==2)throw Error("missing paired frames");return a.v};
 const layouts=[...new Set(scenes.map(s=>meta.get(s).layout))].sort();
 const groups=layouts.map(l=>scenes.filter(s=>meta.get(s).layout===l));ok(groups.length===3&&groups.every(g=>g.length===4),"layout sizes");
 for(const c of conditions)for(const r of radii)for(const m of methods)for(const s of scenes)ok(get(s,c,r,m)[0]+get(s,c,r,m)[2]===6,"complete paired scene");
 ok(f1([2,1,1])===2/3&&f1([0,2,2])===0,"F1 fixtures");
 let state=seed;const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const draws=Array.from({length:B},()=>groups.flatMap(g=>g.map(()=>g[Math.floor(next()*g.length)])));
 ok(draws.every(d=>d.length===12&&groups.every(g=>d.filter(s=>g.includes(s)).length===4)),"bootstrap strata");
 const quantile=(x,q)=>{const p=(x.length-1)*q,i=Math.floor(p);return x[i]+(x[Math.min(i+1,x.length-1)]-x[i])*(p-i)};
 const results=[];
 for(const c of conditions)for(const r of radii){
  const values=Object.fromEntries(methods.map(m=>[m,Object.fromEntries(scenes.map(s=>[s,get(s,c,r,m)]))]));
  const score=(m,ss)=>f1(sum(ss.map(s=>values[m][s])));
  const point=Object.fromEntries(methods.map(m=>[m,score(m,scenes)]));
  for(const m of methods){ok(Math.abs(point[m]-input.metrics[[c,"all",r,m].join("|")].f1)<1e-12,"published aggregate mismatch");}
  const contrasts=[];
  for(const [a,b] of [["soft","consistency"],["bin","consistency"],["bin","soft"]]){
   const delta=ss=>score(a,ss)-score(b,ss);
   const v=draws.map(delta).sort((a,b)=>a-b);
   const obs=delta(scenes), perScene=scenes.map(s=>({seed:s,...meta.get(s),delta:delta([s])}));
   const leaveLayout=layouts.map(l=>({omitted:l,delta:delta(scenes.filter(s=>meta.get(s).layout!==l))}));
   const perLayout=layouts.map((l,i)=>({layout:l,delta:delta(groups[i])}));
   contrasts.push({a,b,delta:obs,percentile95:[quantile(v,.025),quantile(v,.975)],fraction_positive:v.filter(x=>x>0).length/B,scene_signs:[perScene.filter(x=>x.delta>1e-12).length,perScene.filter(x=>Math.abs(x.delta)<=1e-12).length,perScene.filter(x=>x.delta< -1e-12).length],leaveLayout,perLayout,perScene});
  }
  results.push({condition:c,radius:r,point,contrasts});
 }
 ok(draws.map(d=>d.length).every(n=>n===12),"draw lengths");
 ok(quantile([0,1,2],.25)===.5,"quantile");
 return {input_blob:"07e39518fb4ef4e8486ce3ceec16b3eef344f95c",seed,replicates:B,scenes:scenes.length,layouts:layouts.length,rows:input.rows.length,checks,results};
}
const raw=readFileSync(new URL('./bin-reliability-results.json',import.meta.url));
if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!=='07e39518fb4ef4e8486ce3ceec16b3eef344f95c')throw Error('input blob mismatch');
console.log(JSON.stringify(audit(JSON.parse(raw.toString('utf8'))),null,2));
