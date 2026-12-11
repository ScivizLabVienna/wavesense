// Shift-marginalized contamination diagnostic. Synthetic only.
// Run: node research/radar-inversion/shifted-contamination.mjs [--fixture-only]
import {readFileSync} from 'node:fs';
const logsum=a=>{const m=Math.max(...a);return m+Math.log(a.reduce((s,x)=>s+Math.exp(x-m),0))};
const logmix=(a,b,p)=>p===0?a:p===1?b:logsum([Math.log1p(-p)+a,Math.log(p)+b]);
function partitions(R,D,b,or,od){
 const rows=Math.floor((R-1+or)/b)+1,cols=Math.floor((D-1+od)/b)+1;
 const ids=Int32Array.from({length:R*D},(_,i)=>Math.floor((Math.floor(i/D)+or)/b)*cols+Math.floor((i%D+od)/b));
 return {ids,n:rows*cols};
}
function models(x,columns,sigma,p,mult,R,D){
 if(x.length!==R*D||!(sigma>0&&p>=0&&p<=1&&mult>=1)||columns.some(c=>c.length!==x.length))throw Error('invalid model');
 const a=new Float64Array(x.length),b=new Float64Array(x.length);
 for(let i=0;i<x.length;i++){
  const sv=columns.reduce((v,c)=>v+c[i]**2,0),v0=sv+sigma**2,v1=sv+(sigma*mult)**2;
  a[i]=-.5*(Math.log(2*Math.PI*v0)+x[i]**2/v0);b[i]=-.5*(Math.log(2*Math.PI*v1)+x[i]**2/v1);
 }
 function score(B,or=0,od=0){
  const {ids,n}=partitions(R,D,B,or,od),aa=new Float64Array(n),bb=new Float64Array(n);
  for(let i=0;i<x.length;i++){aa[ids[i]]+=a[i];bb[ids[i]]+=b[i]}
  return aa.reduce((s,v,i)=>s+logmix(v,bb[i],p),0);
 }
 function shifted(B){
  const ls=[];for(let r=0;r<B;r++)for(let d=0;d<B;d++)ls.push(score(B,r,d));
  return logsum(ls)-Math.log(ls.length);
 }
 const iid=score(1),fixed2=score(2),fixed4=score(4),shift2=shifted(2),shift4=shifted(4),frame=score(Math.max(R,D));
 // Uniform mixture over model families, not per-tensor selection by observed residual.
 const multi=logsum([iid,shift2,shift4,frame])-Math.log(4);
 return Object.fromEntries(Object.entries({iid,fixed2,fixed4,shift2,shift4,frame,multi}).map(([k,v])=>[k,-v]));
}
function tests(){
 let n=0;const ok=(x,msg)=>{if(!x)throw Error(msg);n++};
 const near=(a,b)=>Math.abs(a-b)<1e-9;
 const a=[1,-2,3,4,0,-1],c=[[.1,.2,0,.2,0,.1]];
 for(const [p,m] of [[0,4],[.15,1],[1,4]]){
  const z=models(a,c,.5,p,m,2,3);
  ok(Object.values(z).every(v=>near(v,z.iid)),'identical components');
 }
 const z=models(a,c,.5,.15,4,2,3),flip=models(a.map(x=>-x),c,.5,.15,4,2,3);
 ok(Object.keys(z).every(k=>near(z[k],flip[k])),'sign symmetry');
 const single=models([2],[],1,.15,4,1,1);
 ok(Object.values(single).every(v=>near(v,single.iid)),'singleton');
 ok(Object.values(models([1000,-1000],[],1,.15,4,1,2)).every(Number.isFinite),'extreme');
 for(const B of [2,4])for(let r=0;r<B;r++)for(let d=0;d<B;d++){
  const {ids,n}=partitions(16,20,B,r,d);
  ok(ids.length===320&&ids.every(v=>v>=0&&v<n),'partition coverage');
 }
 // Numerically integrate the two-bin joint density; all models are normalized.
 const sum=Object.fromEntries(Object.keys(z).map(k=>[k,0])),h=.25;
 for(let a=-24+h/2;a<24;a+=h)for(let b=-24+h/2;b<24;b+=h){
  const s=models([a,b],[],1,.15,4,1,2);
  for(const k in s)sum[k]+=Math.exp(-s[k])*h*h;
 }
 ok(Object.values(sum).every(v=>Math.abs(v-1)<1e-6),'joint normalization');
 // Each model must have the same single-bin marginal: integrate over second variable.
 const marginal=Object.fromEntries(Object.keys(z).map(k=>[k,0]));
 for(let b=-24+h/2;b<24;b+=h){
  const s=models([2,b],[],1,.15,4,1,2);
  for(const k in s)marginal[k]+=Math.exp(-s[k])*h;
 }
 ok(Object.values(marginal).every(v=>Math.abs(v-Math.exp(-models([2],[],1,.15,4,1,1).iid))<1e-7),'same marginal');
 return n;
}
function fixture(){
 const seed=1804517,R=16,D=20,n=200,p=.15,mult=4;
 let state=seed;
 const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
 const norm=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const results={};
 for(const regime of ['iid','aligned2','offset2','random2','random4','local_offsets','frame']){
  const sum={},win={};
  for(let f=0;f<n;f++){
   const B=regime==='random4'?4:2;
   const ro=regime==='offset2'?1:regime.startsWith('random')?Math.floor(u()*B):0;
   const doff=regime==='offset2'?1:regime.startsWith('random')?Math.floor(u()*B):0;
   const states=new Map();
   const x=Float64Array.from({length:R*D},(_,i)=>{
    const r=Math.floor(i/D),d=i%D,left=d<D/2,local=regime==='local_offsets'&&!left?1:0;
    const k=regime==='iid'?i:regime==='frame'?0:(regime==='local_offsets'?String(left)+':':'')+Math.floor((r+ro+local)/B)+','+Math.floor((d+doff+local)/B);
    if(!states.has(k))states.set(k,u()<p?mult:1);
    return norm()*states.get(k);
   });
   const scores=models(x,[],1,p,mult,R,D);
   for(const k in scores){sum[k]=(sum[k]||0)+scores[k];win[k]=(win[k]||0)+Number(scores[k]<scores.iid)}
  }
  results[regime]={nll_per_bin:Object.fromEntries(Object.entries(sum).map(([k,v])=>[k,v/(n*R*D)])),frames_beating_iid:win};
 }
 return {seed,frames_per_regime:n,bins_per_frame:R*D,results};
}
function sceneSuite(parent){
 const marker='   if(uncertainty.diag_amp_shift.covered';
 const end='console.log(JSON.stringify(suite(),null,2));';
 if(parent.split(marker).length!==2||!parent.trimEnd().endsWith(end))throw Error('unexpected parent source');
 const inject=`   for(const p of [.05,.15]){
    const ref=uncertainty[p===.05?'mix_05':'mix_15'];
    const extra=shiftedModels(residual,[...amp,...shifts],calSigma[i],p,4,R,D);
    for(const [tag,nll] of Object.entries(extra))uncertainty['shifted_'+tag+'_p'+Math.round(p*100)]={...ref,nll};
    if(Math.abs(extra.iid-ref.nll)>1e-8||Math.abs(extra.fixed2-uncertainty['tile2_p'+Math.round(p*100)].nll)>1e-8||Math.abs(extra.fixed4-uncertainty['tile4_p'+Math.round(p*100)].nll)>1e-8)throw Error('parent score parity');
   }
`;
 const body=parent.trimEnd().slice(0,-end.length).replace(marker,inject+marker);
 const run=Function('shiftedModels',body+'\nreturn runScene;')(models);
 const rows=[],regimes=['empty_drift','mixed','dropout'];
 for(const condition of ['nominal','noise_shift','aspect_shift'])for(let i=0;i<regimes.length;i++)for(let layout=0;layout<2;layout++)
  rows.push(...run(1905029+271*i+89*layout,regimes[i],condition,layout));
 const folds=[],detection={},scores={};
 for(const r of rows){
  const k=[r.condition,r.method,r.radius].join('|'),v=detection[k]??={tp:0,fp:0,fn:0,stat_tp:0,stat_total:0};
  for(const key of Object.keys(v))v[key]+=r[key];
  if(r.method!=='pursuit_10'||r.radius!==1.25)continue;
  for(const f of r.folds){
   const u=Object.fromEntries(Object.entries(f.uncertainty).filter(([k])=>k.startsWith('shifted_')));
   folds.push({condition:r.condition,regime:r.regime,seed:r.seed,layout:r.layout,receiver:f.receiver,uncertainty:u});
   for(const [method,z] of Object.entries(u)){
    const key=[r.condition,method].join('|'),s=scores[key]??={n:0,nll:0,covered:0,width:0};
    for(const key of Object.keys(s))s[key]+=z[key];
   }
  }
 }
 if(rows.length!==288||folds.length!==84)throw Error('unexpected counts '+rows.length+' '+folds.length);
 return {seed_formula:'1905029+271*regime_index+89*layout',scene_frames:18,folds:folds.length,scores:Object.fromEntries(Object.entries(scores).map(([k,v])=>[k,{...v,nll_per_bin:v.nll/v.n,coverage:v.covered/v.n,mean_width:v.width/v.n}])),detection:Object.fromEntries(Object.entries(detection).map(([k,v])=>[k,{...v,f1:2*v.tp+v.fp+v.fn?2*v.tp/(2*v.tp+v.fp+v.fn):null}])),foldRows:folds};
}
function run(parent=null){return {unit_assertions:tests(),fixture:fixture(),...(parent===null?{}:{scene_suite:sceneSuite(parent)})}}
const parent=process.argv.includes('--fixture-only')?null:readFileSync(new URL('./block-contamination.mjs',import.meta.url),'utf8');
console.log(JSON.stringify(run(parent),null,2));
