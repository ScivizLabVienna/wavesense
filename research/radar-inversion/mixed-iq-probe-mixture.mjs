// Synthetic mixed-IQ independent occupied-probe mixture fitting. Derived from paired-link-pursuit and mixed-iq-empty-contrast. No physical data.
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
 rep('function pursuit(maps,bg,scored,stop,weights){','function pursuit(maps,bg,scored,stop,weights,source=null,lambda=0){');
 rep('let best=null, gain=0, amp=0;','let best=null, gain=0, amp=0, rank=-Infinity; const oldLoss=source?linkLoss(peaks,source,sensors):0;');
 rep('if(alpha>=.15&&reduction>gain){best=a;gain=reduction;amp=alpha;}','if(alpha>=.15&&reduction>0){const radar=Math.sqrt(reduction)/.05; if(source&&radar<stop)continue;const score=radar+(source?lambda*(oldLoss-linkLoss([...peaks,a.q],source,sensors)):0);if(score>rank){rank=score;best=a;gain=reduction;amp=alpha;}}');
 const start=body.indexOf('  const cv=validateFolds(maps,bg,p,frame===0');
 const end=body.indexOf('\n }\n return rows;',start);
 if(start<0||end<0)throw Error('body boundary');
 body=body.slice(0,start)+`
  const base=p.filter(q=>q.support>=3);
  const links=makeLinks(seed,frame,truth,sensors,condition,previous);
  previous=links.selected?.id??null;
  const naive=pursuit(maps,bg,b.scored,10,[1,1,1,1,1],links.candidates[0].values?links.candidates[0]:null,4).filter(q=>q.support>=3);
  const guarded=links.selected?pursuit(maps,bg,b.scored,10,[1,1,1,1,1],links.selected,1).filter(q=>q.support>=3):base;
  const contrast=links.selected?pursuit(maps,bg,b.scored,10,[1,1,1,1,1],{...links.selected,profile:true},1).filter(q=>q.support>=3):base;
  const probe=links.selected?.probeValid?pursuit(maps,bg,b.scored,10,[1,1,1,1,1],{...links.selected,profile:true,w:links.selected.fitW},1).filter(q=>q.support>=3):base;
  if(!links.selected?.probeValid&&JSON.stringify(probe)!==JSON.stringify(base))throw Error('probe fallback');
  if(probe.some(q=>q.support<3))throw Error('probe radar support');
  if(!links.selected&&JSON.stringify(contrast)!==JSON.stringify(base))throw Error('contrast fallback');
  if(contrast.some(q=>q.support<3))throw Error('radar support');
  const sdr=links.selected?sdrOnly(grid,links.selected,sensors):[];
  if(!links.selected&&JSON.stringify(guarded)!==JSON.stringify(base))throw Error('fallback identity');
  if(guarded.some(q=>q.support<3))throw Error('radar support');
  for(const [method,peaks] of Object.entries({raw:a.peaks,column:columns(a.scored),radar:base,naive,guarded,contrast,probe,sdr}))
   for(const radius of [.75,1.25])rows.push({seed,layout,regime,condition,frame,method,radius,...evaluate(truth,peaks,radius),...((method==='guarded'||method==='contrast'||method==='probe')?{selected:links.selected?.id??null,changed:Number(JSON.stringify(peaks)!==JSON.stringify(base)),probeValid:links.selected?.probeValid??false,fitW:links.selected?.fitW??null,probeError:links.selected?.probeError??null}:{} )});
 `+body.slice(end);
 const run=Function('makeLinks','linkLoss','sdrOnly',body+'\nreturn {runScene,testWeights,testConsistency};')(makeLinks,linkLoss,sdrOnly);
 let checks=run.testWeights()+run.testConsistency();
 const ok=(v,m)=>{if(!v)throw Error(m);checks++};
 const rows=[],conditions=['nominal','mix_calibrated','mix_hidden','geometry_shift','weak_probe','invalid'],regimes=['mixed','stationary','dropout','empty_drift'];
 for(let l=0;l<3;l++)for(let r=0;r<regimes.length;r++)for(const c of conditions)rows.push(...run.runScene(261231731+997*l+179*r,regimes[r],c,l));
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
 for(const z of Object.values(metrics)){z.f1=(2*z.tp+z.fp+z.fn)?2*z.tp/(2*z.tp+z.fp+z.fn):null;z.mean_error=z.tp?z.err/z.tp:null;z.mean_z=z.tp?z.zerr/z.tp:null;}
 const diag={};
 for(const c of conditions){const a=rows.filter(x=>x.condition===c&&x.method==='guarded'&&x.radius===1.25);
  diag[c]={frames:a.length,unavailable:a.filter(x=>x.selected===null).length,source0:a.filter(x=>x.selected===0).length,source1:a.filter(x=>x.selected===1).length,changed:a.reduce((s,x)=>s+x.changed,0)};
  if(c==='invalid')ok(diag[c].changed===0&&diag[c].unavailable===a.length,'invalid fallback');
 }
 ok(rows.length===2304,'row count');
 for(const a of rows.filter(x=>x.method==='probe')){ok(a.probeValid||a.changed===0,'probe gate fallback');ok(a.fitW===null||a.fitW>=0&&a.fitW<=1,'mixture bounds');}
 const invalid=rows.filter(x=>x.condition==='invalid'&&x.method==='contrast');
 ok(invalid.length===48&&invalid.every(x=>x.changed===0&&x.selected===null),'contrast invalid fallback');
 const ss=[[0,0,1],[10,0,1],[10,10,1],[0,10,1],[5,0,2.7]], ps=[{p:[4,3,1]}], source={a:[2,10,1.6],a2:[9,2,2.2],values:[.3,.7,.1,1.2,.9],profile:true};
 const baseLoss=linkLoss(ps,source,ss);
 for(const shift of [-10,-1.5,.5,1.5,10])ok(Math.abs(linkLoss(ps,{...source,values:source.values.map(v=>v+shift)},ss)-baseLoss)<1e-12,'common shift invariance');
 // Exact confounding in the log-power observation model: target-induced attenuation
 // is observationally identical to an opposite node-specific gain change.
 const atten=[.2,.4,1.1,.7,.1],g=[.1,.3,-.4,.8,-.2];
 for(let i=0;i<5;i++){const occupied=10**(g[i]/10)*10**(-atten[i]/10), emptyWithChangedGain=10**((g[i]-atten[i])/10);ok(Math.abs(occupied-emptyWithChangedGain)<1e-12,'gain ambiguity');}
 
 return {synthetic:true,parent_blob:'9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6',seed_formula:'261231731+997*layout+179*regime_index',checks,metrics,diag,rows};
}
const d3=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
// Illustrative positive attenuation kernel; no propagation delay is measured.
function link(p,a,b){return 1.8*Math.exp(-Math.max(0,d3(p,a)+d3(p,b)-d3(a,b))/.65);}

function makeLinks(seed,frame,truth,sensors,condition,previous){
 const rng=s=>{let state=s>>>0;return()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296}};
 const cal=rng(seed^0x29351),live=rng(seed^Math.imul(frame+1,0x9e3779b9));
 const g=u=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const a=[2,10,1.6],a2=[9,2,2.2],actual2=condition==='geometry_shift'?[7,4,2.2]:a2;
 const mix=condition==='mix_calibrated'||condition==='mix_hidden'?6:0;
 const gains=sensors.map(()=>.3*g(cal));
 const probe1=condition==='weak_probe'?[5,5,9]:[2.2,8.2,1.2],probe2=[8.1,3.8,1.2];
 function power(u,db1,db2,gain){
  const A=10**((db1+gain)/20),B=10**((db2+gain)/20),p1=2*Math.PI*u(),p2=2*Math.PI*u();let p=0;
  for(let n=0;n<64;n++){
   const t1=p1+2*Math.PI*3*n/64,t2=p2+2*Math.PI*10*n/64;
   const I=A*Math.cos(t1)+B*Math.cos(t2)+.035*g(u),Q=A*Math.sin(t1)+B*Math.sin(t2)+.035*g(u);p+=I*I+Q*Q;
  }return 10*Math.log10(p/64);
 }
 function measured(u,points,shift,reps){return sensors.map((b,i)=>{
  const t1=points.reduce((s,p)=>s+link(p,a,b),0),t2=points.reduce((s,p)=>s+link(p,actual2,b),0);
  let sum=0;for(let k=0;k<reps;k++){const common=.15*g(u);sum+=power(u,common-t1+shift+.08*g(u),common-t2+.08*g(u),gains[i]);}return sum/reps;
 });}
 const empty=measured(cal,[],mix,8);
 const contrast=obs=>empty.map((v,i)=>v-obs[i]);
 const y1=contrast(measured(cal,[probe1],mix,8)),y2=contrast(measured(cal,[probe2],mix,8));
 const model=(p,w)=>sensors.map(b=>-10*Math.log10(w*10**(-link(p,a,b)/10)+(1-w)*10**(-link(p,a2,b)/10)));
 const center=x=>{const mean=x.reduce((s,v)=>s+v,0)/x.length;return x.map(v=>v-mean)};
 const rmse=(x,y)=>Math.sqrt(center(x.map((v,i)=>v-y[i])).reduce((s,v)=>s+v*v,0)/x.length);
 let fitW=0,fitError=Infinity;
 for(let j=0;j<=100;j++){const w=j/100,e=rmse(model(probe1,w),y1);if(e<fitError){fitW=w;fitError=e;}}
 const probeError=rmse(model(probe2,fitW),y2);
 const leverage=rmse(model(probe1,0),model(probe1,1));
 const probeValid=fitError<=.18&&probeError<=.18&&leverage>=.2;
 const liveShift=condition==='mix_hidden'?-6:mix;
 const values=contrast(measured(live,truth.map(t=>t.p),liveShift,1));
 const valid=condition!=='invalid';
 const candidate={id:0,a,a2,values:valid?values:null,age:valid?20:400,eligible:valid,probeValid,fitW,probeError,fitError,leverage};
 return {selected:valid?candidate:null,candidates:[candidate]};
}
function linkLoss(peaks,source,sensors){
 const w=source.w??.5;
 const pred=sensors.map(b=>{
  const a=peaks.reduce((sum,q)=>sum+link(q.p,source.a,b),0);
  const c=peaks.reduce((sum,q)=>sum+link(q.p,source.a2,b),0);
  return -10*Math.log10(w*10**(-a/10)+(1-w)*10**(-c/10));
 });
 const residual=pred.map((v,i)=>v-source.values[i]);
 const offset=source.profile?residual.reduce((a,b)=>a+b,0)/residual.length:0;
 return residual.reduce((sum,v)=>sum+Math.min(4,((v-offset)/.5)**2),0)/pred.length;
}
// SDR-only greedy, no radar shortlist; fixed illustrative complexity penalty.
function sdrOnly(grid,source,sensors){
 const out=[];
 for(let i=0;i<8;i++){
  const before=linkLoss(out,source,sensors);let best=null,gain=.25;
  for(const q of grid){
   if(out.some(p=>Math.hypot(p.p[0]-q.p[0],p.p[1]-q.p[1])<=1.3))continue;
   const reduction=before-linkLoss([...out,q],source,sensors);
   if(reduction>gain){best=q;gain=reduction;}
  }
  if(!best)break;out.push(best);
 }
 return out;
}

const parent=readFileSync(new URL('./heldout-receiver.mjs',import.meta.url),'utf8');
if(createHash('sha1').update('blob '+Buffer.byteLength(parent)+'\0').update(parent).digest('hex')!=='9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6')throw Error('parent blob mismatch');
console.log(JSON.stringify(experiment(parent)));