// Synthetic paired radar tensors + noncoherent SDR I/Q local spatial refinement.
// Run from repository root: node research/radar-inversion/paired-link-refinement.mjs
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function experiment(parent){
 const unique=(s,a,b)=>{if(s.split(a).length!==2)throw Error('marker '+a);return s.replace(a,b)};
 let body=parent.slice(0,parent.indexOf('function suite(){'));
 const rep=(a,b)=>{body=unique(body,a,b)};
 rep('step=.35, maxRange=10','step=.7, maxRange=10');
 rep('const mismatch=condition!==\'nominal\';','const mismatch=true;');
 rep(':[[0,1,1.0],[9,0,1.3],[10,9,1.05],[1,10,1.35],[10,5,2.5]];',':layout===1?[[0,1,1.0],[9,0,1.3],[10,9,1.05],[1,10,1.35],[10,5,2.5]]:[[0,3,.9],[7,0,1.4],[10,7,1.2],[3,10,1.1],[5,10,2.65]];');
 // Separate SDR RNG; radar observations and calibration identical across SDR conditions.
 rep(' const rows=[];\n for(let frame=0;frame<2;frame++){',' const rows=[]; let previous=null;\n for(let frame=0;frame<2;frame++){');
 const start=body.indexOf('  const cv=validateFolds(maps,bg,p,frame===0');
 const end=body.indexOf('\n }\n return rows;',start);
 if(start<0||end<0)throw Error('body boundary');
 body=body.slice(0,start)+`
  const base=p.filter(q=>q.support>=3);
  const links=makeLinks(seed,frame,truth,sensors,condition,previous);
  previous=links.selected?.id??null;
  const naive=refine(base,b.scored,links.candidates[0],sensors,false);
  const guarded=refine(base,b.scored,links.selected,sensors,true);
  if(!links.selected&&JSON.stringify(guarded)!==JSON.stringify(base))throw Error('fallback identity');
  if(guarded.length!==base.length||naive.length!==base.length)throw Error('count changed');
  if(guarded.some((q,i)=>dist(q.p,base[i].p)>1.05+1e-8))throw Error('trust region');
  for(const [method,peaks] of Object.entries({raw:a.peaks,column:columns(a.scored),radar:base,naive,guarded}))
   for(const radius of [.75,1.25])rows.push({seed,layout,regime,condition,frame,method,radius,...evaluate(truth,peaks,radius),...(method==='guarded'?{selected:links.selected?.id??null,changed:guarded.filter((q,i)=>dist(q.p,base[i].p)>1e-8).length}:{} )});
 `+body.slice(end);
 const run=Function('makeLinks','refine',body+'\nreturn {runScene,testWeights,testConsistency};')(makeLinks,refine);
 let checks=run.testWeights()+run.testConsistency();
 const ok=(v,m)=>{if(!v)throw Error(m);checks++};
 const rows=[],conditions=['nominal','switch','invalid','unflagged_shift'],regimes=['mixed','stationary','dropout','empty_drift'];
 for(let l=0;l<3;l++)for(let r=0;r<regimes.length;r++)for(const c of conditions)rows.push(...run.runScene(261211411+997*l+179*r,regimes[r],c,l));
 const metrics={},paired={};
 for(const a of rows){
  ok(a.tp+a.fn===(a.regime==='empty_drift'?0:3),'truth count');
  const k=[a.condition,a.radius,a.method].join('|');
  const z=metrics[k]??={frames:0,tp:0,fp:0,fn:0,stat_tp:0,stat_total:0,err:0,zerr:0};z.frames++;
  for(const j of ['tp','fp','fn','stat_tp','stat_total','err','zerr'])z[j]+=a[j];
  if(a.method==='radar'||a.method==='raw'||a.method==='column'){
   const key=[a.seed,a.frame,a.radius,a.method].join('|'),v=JSON.stringify([a.tp,a.fp,a.fn,a.err,a.zerr]);
   if(key in paired)ok(paired[key]===v,'radar parity');else paired[key]=v;
  }
 }
 for(const z of Object.values(metrics)){z.f1=2*z.tp/(2*z.tp+z.fp+z.fn);z.mean_error=z.tp?z.err/z.tp:null;z.mean_z=z.tp?z.zerr/z.tp:null;}
 const diag={};
 for(const c of conditions){const a=rows.filter(x=>x.condition===c&&x.method==='guarded'&&x.radius===1.25);
  diag[c]={frames:a.length,unavailable:a.filter(x=>x.selected===null).length,source0:a.filter(x=>x.selected===0).length,source1:a.filter(x=>x.selected===1).length,changed:a.reduce((s,x)=>s+x.changed,0)};
  if(c==='invalid')ok(diag[c].changed===0&&diag[c].unavailable===a.length,'invalid fallback');
 }
 ok(rows.length===960,'row count');
 return {synthetic:true,parent_blob:'9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6',seed_formula:'261211411+997*layout+179*regime_index',checks,metrics,diag,rows};
}
const d3=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
// Illustrative positive attenuation kernel; no propagation delay is measured.
function link(p,a,b){return 1.8*Math.exp(-Math.max(0,d3(p,a)+d3(p,b)-d3(a,b))/.65);}
function makeLinks(seed,frame,truth,sensors,condition,previous){
 let rng=(seed^Math.imul(frame+1,0x9e3779b9))>>>0;
 const u=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return(rng+.5)/4294967296};
 const g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const sources=[[2,10,1.6],[9,2,2.2]];
 // Separate short IQ bursts with arbitrary phase/CFO, source power variation,
 // additive complex noise, and optimistic independent source/gain monitor.
 // A feature is a log power ratio, not phase or decoded payload.
 function power(db){
  const A=10**(db/20),phase=2*Math.PI*u();let p=0;
  for(let n=0;n<64;n++){const ph=phase+.37*n,I=A*Math.cos(ph)+.035*g(),Q=A*Math.sin(ph)+.035*g();p+=I*I+Q*Q;}
  return 10*Math.log10(p/64);
 }
 const candidates=sources.map((a,id)=>{
  const actual=condition==='unflagged_shift'? [a[0]-2,a[1]+1.5,a[2]+.3]:a;
  const common=2*g(),age=condition==='invalid'?400:condition==='switch'&&frame===1&&id===0?400:20;
  const quality=id===0?.85:.78,bandwidth=id===0?.8:.9,stability=id===0?.9:.85,geometry=.8,clock=12;
  const values=sensors.map((b,i)=>{
   const attenuation=truth.reduce((s,t)=>s+link(t.p,actual,b),0);
   const gain=.12*g(),multipath=.22*g();
   // Monitor is independently simulated and observes common power, not truth.
   return power(common)-power(common-attenuation+gain+multipath);
  });
  const eligible=age<=100&&quality>=.6&&geometry>=.6&&clock<=30;
  const score=quality*bandwidth*stability*geometry/(1+clock/100);
  return {id,a,values,age,quality,bandwidth,stability,geometry,clock,eligible,score};
 });
 // At most one correlated source group used; no multiplication of same-source
 // likelihoods across receivers. Keep previous valid candidate within 0.1 score.
 const eligible=candidates.filter(x=>x.eligible).sort((a,b)=>b.score-a.score);
 let selected=eligible[0]??null;
 const old=eligible.find(x=>x.id===previous);
 if(old&&selected.score-old.score<.1)selected=old;
 return {selected,candidates};
}
function refine(base,scored,source,sensors,guard){
 if(!source||(guard&&!source.eligible)||base.length===0)return base;
 const predicted=ps=>sensors.map(b=>ps.reduce((s,q)=>s+link(q.p,source.a,b),0));
 // Robust capped mean link error; conservative heuristic, not a posterior.
 const loss=ps=>{const pred=predicted(ps);return pred.reduce((s,v,i)=>s+Math.min(4,((v-source.values[i])/.5)**2),0)/pred.length;};
 const out=base.map(q=>({...q}));
 for(let i=0;i<out.length;i++){
  const origin=base[i],near=scored.filter(q=>d3(q.p,origin.p)<=1.05&&q.score>=.35);
  let best=out[i],bestCost=loss(out);
  const maxRadar=Math.max(.35,...near.map(q=>q.score));
  for(const q of near){
   if(out.some((p,j)=>j!==i&&Math.hypot(p.p[0]-q.p[0],p.p[1]-q.p[1])<=1.3))continue;
   const candidate={...origin,p:q.p};
   const trial=out.map((x,j)=>j===i?candidate:x);
   const cost=loss(trial)+.8*(d3(q.p,origin.p)/1.05)**2+2*Math.max(0,maxRadar-q.score);
   if(cost<bestCost-1e-10){bestCost=cost;best=candidate;}
  }
  out[i]=best;
 }
 return out;
}
const parent=readFileSync(new URL('./heldout-receiver.mjs',import.meta.url),'utf8');
if(createHash('sha1').update('blob '+Buffer.byteLength(parent)+'\0').update(parent).digest('hex')!=='9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6')throw Error('parent blob mismatch');
console.log(JSON.stringify(experiment(parent),null,2));
