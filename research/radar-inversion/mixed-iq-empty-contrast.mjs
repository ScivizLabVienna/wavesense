// Synthetic reference-free mixed-IQ empty-window contrast ablation.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function transform(src){
 const rep=(a,b)=>{if(src.split(a).length!==2)throw Error('marker '+a);src=src.replace(a,b)};
 rep("  const sdr=links.selected?sdrOnly(grid,links.selected,sensors):[];",`  const contrast=links.selected?pursuit(maps,bg,b.scored,10,[1,1,1,1,1],{...links.selected,profile:true},1).filter(q=>q.support>=3):base;
  if(!links.selected&&JSON.stringify(contrast)!==JSON.stringify(base))throw Error('contrast fallback');
  if(contrast.some(q=>q.support<3))throw Error('radar support');
  const sdr=links.selected?sdrOnly(grid,links.selected,sensors):[];`);
 rep("radar:base,naive,guarded,sdr}","radar:base,naive,guarded,contrast,sdr}");
 rep("method==='guarded'?","(method==='guarded'||method==='contrast')?");
 rep("JSON.stringify(guarded)!==JSON.stringify(base))}:{}","JSON.stringify(peaks)!==JSON.stringify(base))}:{}");
 rep("['nominal','switch','invalid','unflagged_shift','common_bias']","['nominal','persistent_gain','hidden_gain','common_bias','mix_shift','invalid']");
 rep("261211731+997*l+179*r","261220731+997*l+179*r");
 rep("'261211731+997*layout+179*regime_index'","'261220731+997*layout+179*regime_index'");
 rep("ok(rows.length===1440,'row count');",`ok(rows.length===2016,'row count');
 const invalid=rows.filter(x=>x.condition==='invalid'&&x.method==='contrast');
 ok(invalid.length===48&&invalid.every(x=>x.changed===0&&x.selected===null),'contrast invalid fallback');
 const ss=[[0,0,1],[10,0,1],[10,10,1],[0,10,1],[5,0,2.7]], ps=[{p:[4,3,1]}], source={a:[2,10,1.6],a2:[9,2,2.2],values:[.3,.7,.1,1.2,.9],profile:true};
 const baseLoss=linkLoss(ps,source,ss);
 for(const shift of [-10,-1.5,.5,1.5,10])ok(Math.abs(linkLoss(ps,{...source,values:source.values.map(v=>v+shift)},ss)-baseLoss)<1e-12,'common shift invariance');
 // Exact confounding in the log-power observation model: target-induced attenuation
 // is observationally identical to an opposite node-specific gain change.
 const atten=[.2,.4,1.1,.7,.1],g=[.1,.3,-.4,.8,-.2];
 for(let i=0;i<5;i++){const occupied=10**(g[i]/10)*10**(-atten[i]/10), emptyWithChangedGain=10**((g[i]-atten[i])/10);ok(Math.abs(occupied-emptyWithChangedGain)<1e-12,'gain ambiguity');}
 `);
 const start=src.indexOf('function makeLinks('),end=src.indexOf('// SDR-only greedy',start);
 if(start<0||end<0)throw Error('bounds');
 src=src.slice(0,start)+String.raw`
function makeLinks(seed,frame,truth,sensors,condition,previous){
 const rng=s=>{let state=s>>>0;return()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296}};
 const cal=rng(seed^0x72173),live=rng(seed^Math.imul(frame+1,0x9e3779b9));
 const g=u=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const a=[2,10,1.6],a2=[9,2,2.2];
 // Two unresolved-in-feature tones; one mixed IQ block, no independent source monitor.
 // Orthogonal frequencies and equal nominal received component power are optimistic assumptions.
 function power(u,db1,db2,gain){
  const A=10**((db1+gain)/20),B=10**((db2+gain)/20);
  const p1=2*Math.PI*u(),p2=2*Math.PI*u();let p=0;
  for(let n=0;n<64;n++){
   const t1=p1+2*Math.PI*3*n/64,t2=p2+2*Math.PI*10*n/64;
   const I=A*Math.cos(t1)+B*Math.cos(t2)+.035*g(u),Q=A*Math.sin(t1)+B*Math.sin(t2)+.035*g(u);
   p+=I*I+Q*Q;
  }
  return 10*Math.log10(p/64);
 }
 const gains=sensors.map((b,i)=>.3*g(cal)+(condition==='persistent_gain'&&i===0?1.5:0));
 const baselines=sensors.map((b,i)=>{
  let sum=0;for(let k=0;k<8;k++){const common=.15*g(cal);sum+=power(cal,common,common,gains[i]);}return sum/8;
 });
 const common=.15*g(live)+(condition==='common_bias'?1.5:0);
 const values=sensors.map((b,i)=>{
  const t1=truth.reduce((s,t)=>s+link(t.p,a,b),0);
  const t2=truth.reduce((s,t)=>s+link(t.p,a2,b),0);
  const shift=condition==='mix_shift'?3:0;
  const gain=gains[i]+(condition==='hidden_gain'&&i===0?1.5:0);
  return baselines[i]-power(live,common-t1+shift+.18*g(live),common-t2+.18*g(live),gain);
 });
 const valid=condition!=='invalid';
 const candidate={id:0,a,a2,values:valid?values:null,age:valid?20:400,eligible:valid};
 return {selected:valid?candidate:null,candidates:[candidate]};
}
function linkLoss(peaks,source,sensors){
 const pred=sensors.map(b=>{
  const a=peaks.reduce((sum,q)=>sum+link(q.p,source.a,b),0);
  const c=peaks.reduce((sum,q)=>sum+link(q.p,source.a2,b),0);
  return -10*Math.log10((10**(-a/10)+10**(-c/10))/2);
 });
 const residual=pred.map((v,i)=>v-source.values[i]);
 const offset=source.profile?residual.reduce((a,b)=>a+b,0)/residual.length:0;
 return residual.reduce((sum,v)=>sum+Math.min(4,((v-offset)/.5)**2),0)/pred.length;
}
`+src.slice(end);
 return src;
}
const prev=readFileSync(new URL('./paired-link-pursuit.mjs',import.meta.url),'utf8');
const parent=readFileSync(new URL('./heldout-receiver.mjs',import.meta.url),'utf8');
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
if(blob(prev)!=='1e4c989720b7ab291c1d9adde6bb5ad70427e987'||blob(parent)!=='9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6')throw Error('parent blob mismatch');
const transformed=transform(prev);
const run=Function('parent',transformed.slice(transformed.indexOf('function experiment('),transformed.indexOf('const parent=readFileSync'))+'\nreturn experiment(parent);');
console.log(JSON.stringify(run(parent)));
