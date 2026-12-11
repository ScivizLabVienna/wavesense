// Frequency-selective mixed-IQ fingerprint audit. Parent a2fb97e6c366fdd926927ad86046530bbdfdfb09, source blob a87cd7a672a555a1eb0eff7e3265e98d6dbcda9b. Synthetic only.
// Gain nuisance / normalized mixed-IQ moment audit. Derived from 0fdbaba1861f11bd1f104637a8698810e3fd2bcd blob 4059e5a60128b0ee8e243616f5e5d7d186a40bee
// Count-conditioned covariance and nonadditive pair residual audit. Synthetic only, no hardware I/O.
// Derived from aggregate-fingerprint.mjs at 6b18e05fac885952b62cca6eb12197dac998ca08; old arms retained for paired comparison.
function experiment(feature){
const seed=2612112223,N=64,R=16,D=20,L=5,lambda=.125,rx=[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],src=[[0,5,1.3],[10,5,2.1]];
const grid=Array.from({length:100},(_,i)=>[i%10+.5,Math.floor(i/10)+.5,1.2]), modes=['center','offgrid','weak','two','stationary','empty','multipath','hidden_mix','hidden_gain','dropout','clock','expiry','revoked','switch','radar_outage','empty_gain','empty_mix','empty_multipath','common_gain','empty_common_gain','gain_step','empty_gain_step','source_shape','empty_source_shape','noise_shift','empty_noise_shift','hidden_freq','empty_hidden_freq','hidden_overlap','empty_hidden_overlap','hidden_filter','empty_hidden_filter','flagged_freq'];
const rng=s=>{let q=s>>>0;const u=()=>{q=(Math.imul(q,1664525)+1013904223)>>>0;return(q+.5)/4294967296};return{u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}};
const dist=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k])),g=x=>Math.exp(-.5*x*x),avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
const near=p=>grid.reduce((a,x,i)=>dist(p,x)<dist(p,grid[a])?i:a,0);
let blocks=0,tensors=0,checks=0,scored=0,fallback=0,probeCount=0,covFactors=0,covScores=0;function check(x,m){checks++;if(!x)throw Error(m)}
const rad=grid.map(p=>rx.flatMap(b=>Array.from({length:R},(_,r)=>g((r+.5-dist(p,b)/.7)/.85))));
function layout(l){
 const r=rng(seed+l*90001), phase=rx.map(()=>src.map(()=>r.u()*2*Math.PI)),direct=rx.map(()=>src.map(()=>.09+.13*r.u())),scatter=rx.map(()=>src.map(()=>r.u()*2*Math.PI));
 const clutter=rx.map(()=>Array.from({length:R*D},(_,i)=>.18+.08*r.u()+.3*g((Math.floor(i/R)-9.5)/1.4)));
 return {phase,direct,scatter,clutter};
}
// A single mixed complex observation; independent zero-mean source symbols.
// Within each source, direct and reflected fields add before detection.
function observe(l,people,r,mode,common=0){
 const out=[];
 for(let j=0;j<5;j++){
  if(mode==='dropout'&&j%3===0){out.push(null);continue}
  const h=src.map((a,k)=>{
   const ap=mode==='hidden_mix'&&k===0?[2,3,1.3]:a;
   const amp=l.direct[j][k],ph=l.phase[j][k];
   let re=amp*Math.cos(ph),im=amp*Math.sin(ph);
   for(const p of people){
    const path=dist(p,ap)+dist(p,rx[j]),ex=Math.max(0,path-dist(ap,rx[j]));
    const sh=.18*Math.exp(-ex/.9);re-=amp*sh*Math.cos(ph);im-=amp*sh*Math.sin(ph);
    const a2=.075*Math.exp(-ex/5)*(mode==='weak'?.12:1),theta=l.scatter[j][k]-2*Math.PI*path/lambda+(mode==='multipath'?.8*r.n():0);
    re+=a2*Math.cos(theta);im+=a2*Math.sin(theta);
   }
   if(mode==='multipath'){const t=r.u()*2*Math.PI;re+=.035*Math.cos(t);im+=.035*Math.sin(t)}
   const weight=10**((common+(mode==='hidden_mix'?(k===0?4:-3):0))/20);
   return [re*weight,im*weight];
  });
  const gain=mode==='common_gain'?1.5:mode==='hidden_gain'&&j%2===0?1.5:1;let sum=0,fourth=0,clip=0,band=[0,0],sym=[],acc=[[0,0],[0,0]];
  // Two hypothetical narrowband carriers at +/- Fs/8; independent symbols
  // held for 8 samples, rectangular 8-sample projection, averaged powers.
  // Local frequency grid only. No cross-node phase, no source decoder.
  for(let n=0;n<N;n++){
   if(n%8===0){sym=h.map((_,k)=>{if(mode==='source_shape'&&k===0)return [r.n()/Math.SQRT2,r.n()/Math.SQRT2];const q=Math.floor(r.u()*4);return [[1,0],[0,1],[-1,0],[0,-1]][q]});acc=[[0,0],[0,0]];}
   let ns=mode==='noise_shift'&&j%2===0?.08:.012;let re=ns*r.n(),im=ns*r.n();
   for(let k=0;k<h.length;k++){const [a,b]=h[k],[u,v]=sym[k];
    const f=k===1?-1:mode==='hidden_overlap'?-1:(mode==='hidden_freq'||mode==='flagged_freq')&&j%2===0?2:1;
    const theta=2*Math.PI*f*(n%8)/8,c=Math.cos(theta),d=Math.sin(theta);
    const ar=a*u-b*v,ai=a*v+b*u,filter=mode==='hidden_filter'&&j%2===0&&k===0?1.8:1;
    re+=filter*(ar*c-ai*d);im+=filter*(ar*d+ai*c);
   }
   const quant=x=>{let y=Math.round(x*gain*(mode==='gain_step'&&j%2===0&&n>=N/2?1.8:1)*32767);clip+=+(y>32767||y< -32768);return Math.max(-32768,Math.min(32767,y))/32767};
   const a=quant(re),b=quant(im);const p=a*a+b*b;sum+=p;fourth+=p*p;
   for(let k=0;k<2;k++){const t=2*Math.PI*(k===0?1:-1)*(n%8)/8,c=Math.cos(t),d=Math.sin(t);acc[k][0]+=a*c+b*d;acc[k][1]+=b*c-a*d;}
   if(n%8===7)for(let k=0;k<2;k++)band[k]+=(acc[k][0]**2+acc[k][1]**2)/64;
  } blocks++;out.push({p:sum/N,k:(fourth/N)/(sum/N)**2,ratio:Math.log(Math.max(1e-12,band[0])/Math.max(1e-12,band[1])),clip});
 }return out;
}
const value=x=>feature==='band'?x.ratio:feature==='moment'?x.k:feature==='log'?Math.log(x.p):x.p;
function relative(obs,base){return obs.map((x,j)=>x===null?null:feature==='relative'?x.p/base[j]-1:value(x)-base[j])}
function fit(l,idx){
 const r=rng(seed+500000+idx*7091),base=Array(5).fill(0);
 for(let k=0;k<16;k++)observe(l,[],r,'center').forEach((x,j)=>base[j]+=value(x)/16);
 const maps={};
 // Equal independent probe budget: center repeats versus spread over a 1m cell.
 for(const type of ['point','area']){
  maps[type]=grid.map(p=>{
   const vals=[];for(let k=0;k<6;k++){
    const q=type==='point'?p:[p[0]+(r.u()-.5)*.98,p[1]+(r.u()-.5)*.98,p[2]];
    vals.push(relative(observe(l,[q],r,'center'),base));
   }
   return {mu:Array.from({length:5},(_,j)=>avg(vals.map(x=>x[j]))),v:Array.from({length:5},(_,j)=>{let a=vals.map(x=>x[j]),m=avg(a);return avg(a.map(x=>(x-m)**2))+.025})};
  });
 }// Independent residual probes, not reused single-target map samples.
 const bins=[[],[],[],[]], pr=rng(seed+730001+idx*12137);
 const jitter=i=>[grid[i][0]+(pr.u()-.5)*.98,grid[i][1]+(pr.u()-.5)*.98,grid[i][2]];
 const group=h=>h.length<2?h.length:dist(grid[h[0]],grid[h[1]])<3?2:3;
 for(let b=0;b<4;b++)for(let n=0;n<32;n++){
   let h=[];if(b>0)h.push(Math.floor(pr.u()*100));
   if(b>=2){let i;do{i=Math.floor(pr.u()*100)}while(dist(grid[h[0]],grid[i])<1.1||group([h[0],i])!==b);h.push(i)}
   const z=relative(observe(l,h.map(jitter),pr,'center'),base);
   bins[b].push(z.map((v,j)=>v-h.reduce((a,i)=>a+maps.area[i].mu[j],0)));probeCount++;
 }
 // Mean pair residual is estimated in two broad separation bins, not per pair.
 // A shrinkage covariance is estimated from independent residual probes for every count/bin.
 const models=bins.map(rows=>{
   const mean=Array.from({length:5},(_,i)=>avg(rows.map(v=>v[i])));
   const cov=Array.from({length:5},(_,i)=>Array.from({length:5},(_,j)=>
     rows.reduce((a,v)=>a+(v[i]-mean[i])*(v[j]-mean[j]),0)/(rows.length-1)));
   return {mean,cov};
 });
 return {base,maps,models};
}
function radar(l,people,r,mode){
 const y=[],nodes=[];
 for(let j=0;j<5;j++){
  if(mode==='radar_outage'||mode==='dropout'&&j%3===0){y.push(...Array(R).fill(null));continue}
  nodes.push(j);let profile=Array(R).fill(0);
  // Four independent empty calibration tensors, then one scene tensor.
  const bg=l.clutter[j].map(b=>{let s=0;for(let k=0;k<4;k++)s+=Math.max(0,b+.055*r.n());return s/4});tensors+=5;
  for(let i=0;i<R*D;i++){
   let a=i%R,d=Math.floor(i/R),value=l.clutter[j][i]+.07*r.n();
   for(let q=0;q<people.length;q++){const p=people[q],range=dist(p,rx[j]),v=mode==='stationary'?0:(q%2?-.4:.4)*(p[0]-rx[j][0])/range;value+=(mode==='stationary'?.34:.53)*g((a+.5-range/.7)/.85)*g((d-9.5-v/.2)/.85);if(mode==='multipath')value+=.25*g((a+.5-range/.7-2)/1.0)*g((d-12)/1.2)}
   profile[a]+=(Math.max(0,value)-bg[i])/1.13;
  }y.push(...profile);
 }return {y,nodes};
}
function hypotheses(short){
 const hs=[[]];for(const i of short)hs.push([i]);for(let a=0;a<short.length;a++)for(let b=a+1;b<short.length;b++)if(dist(grid[short[a]],grid[short[b]])>=1.1)hs.push([short[a],short[b]]);return hs;
}
function sample(l,fit,id,mode){
 const r=rng(seed+id*1973),s=rng((seed+id*1973)^0x14e54);
 const n=mode.startsWith('empty')?0:mode==='two'?2:id%5===0?2:1,people=[];
 for(let k=0;k<n;k++){let i=Math.floor(r.u()*100);if(k&&dist(grid[i],people[0])<2)i=(i+55)%100;const p=grid[i];people.push(mode==='center'?p:[p[0]+(r.u()-.5)*.96,p[1]+(r.u()-.5)*.96,p[2]])}
 // Same seed and scene draw for modes of same count; independent receiver RNG.
 const rfMode=({empty_gain:'hidden_gain',empty_mix:'hidden_mix',empty_multipath:'multipath',empty_common_gain:'common_gain',empty_gain_step:'gain_step',empty_source_shape:'source_shape',empty_noise_shift:'noise_shift',empty_hidden_freq:'hidden_freq',empty_hidden_overlap:'hidden_overlap',empty_hidden_filter:'hidden_filter'})[mode]||mode;
 const {y,nodes}=radar(l,people,r,mode),obs=observe(l,people,s,rfMode,rfMode==='hidden_mix'?1:0),z=relative(obs,fit.base);
 const ls=z.flatMap((v,j)=>v===null?[]:[j]);
 const now=1000,deadline=mode==='expiry'?1000:1600,revoked=mode==='revoked';
 // External synthetic metadata, not oracle location or inferred accuracy.
 const clockBound=mode==='clock'?120:5,referenceEpoch=(mode==='switch'||mode==='flagged_freq')?2:1,calibrationEpoch=1;
 const valid=ls.length>=3&&obs.every(x=>x===null||x.clip===0)&&now<deadline&&!revoked&&clockBound<=20&&referenceEpoch===calibrationEpoch;
 // Common-mode residual projected out as one nuisance degree of freedom.
 function es(h,type){
  const map=fit.maps[type],err=ls.map(j=>z[j]-h.reduce((a,i)=>a+map[i].mu[j],0));
  if(!err.length)return 0;
  let m=avg(err);return ls.reduce((a,j,k)=>a+Math.min(16,(err[k]-m)**2/(.07+h.reduce((b,i)=>b+map[i].v[j],0))),0)/Math.max(1,ls.length-1);
 }

 // Do not feed stationary truth into radar scoring: fixed amplitude bank via
 // min over common amplitude factors, a nuisance parameter for all candidates.
 function erBlind(h){let best=Infinity;for(const amp of [.6,1]){let loss=0;for(let k=0;k<y.length;k++)if(y[k]!==null){let mu=h.reduce((a,i)=>a+rad[i][k]*amp,0);loss+=(y[k]-mu)**2/(2*.36**2)}best=Math.min(best,loss)}return best}
 // Differences to a common active receiver remove one additive common-mode nuisance.
 // This is a fixed contrast transform, not independent receiver evidence.
 const cache=new Map(),group=h=>h.length<2?h.length:dist(grid[h[0]],grid[h[1]])<3?2:3;
 function factor(b,diag){
   const key=b+':'+diag;if(cache.has(key))return cache.get(key);
   const C=fit.models[b].cov,ref=ls[ls.length-1],ix=ls.slice(0,-1),d=ix.length;
   const V=(i,j)=>(i===j?C[i][j]+.015:diag?0:.75*C[i][j]);
   const A=ix.map(i=>ix.map(j=>V(i,j)-V(i,ref)-V(ref,j)+V(ref,ref)));
   const L=Array.from({length:d},()=>Array(d).fill(0));
   for(let i=0;i<d;i++)for(let j=0;j<=i;j++){let v=A[i][j];for(let k=0;k<j;k++)v-=L[i][k]*L[j][k];if(i===j){check(v>0,'positive covariance');L[i][j]=Math.sqrt(v)}else L[i][j]=v/L[j][j]}
   const f={L,logdet:2*L.reduce((a,row,i)=>a+Math.log(row[i]),0)};cache.set(key,f);covFactors++;return f;
 }
 // Twice Gaussian NLL (constant common to hypotheses omitted). Count-dependent
 // covariance must pay log determinant; no treating 5 correlated features as independent.
 function ec(h,diag,bias){
   if(ls.length<2)return 0;const b=group(h),m=fit.models[b].mean;
   const e=ls.map(j=>z[j]-h.reduce((a,i)=>a+fit.maps.area[i].mu[j],0)-(bias?m[j]:0));
   const {L,logdet}=factor(b,diag),q=[];let sq=0;
   for(let i=0;i<L.length;i++){let v=e[i]-e[e.length-1];for(let j=0;j<i;j++)v-=L[i][j]*q[j];q[i]=v/L[i][i];sq+=q[i]**2}
   covScores++;return sq+logdet;
 }
 const top=f=>grid.map((_,i)=>[f([i]),i]).sort((a,b)=>a[0]-b[0]).slice(0,10).map(x=>x[1]);
 const rh=hypotheses(top(erBlind)),sh=hypotheses(top(h=>ec(h,false,true)));
 function cost(hs){return hs.map(h=>{scored++;return {h,r:erBlind(h)+3*h.length,p:es(h,'point'),a:es(h,'area'),diag:ec(h,true,true),cov:ec(h,false,false),pair:ec(h,false,true),count:h.length}})}
 return {people,nodes,ls,valid,now,deadline,revoked,referenceEpoch,calibrationEpoch,clockBound,rh:cost(rh),sh:cost(sh)};
}
function predict(row,method,w=0){
 const sdr=method==='sdr',unknown=sdr?row.ls.length<3:row.nodes.length<3;
 if(unknown)return {unknown:true};
 const hs=sdr?row.sh:row.rh;
 const weight=method==='radar'?0:method==='guard'?(row.valid?w:0):method==='sdr'?1:1;
 const cs=hs.map(x=>sdr?x.pair+2*x.count:x.r+weight*(method==='point'?x.p*5:method==='area'?x.a*5:method==='diag'?x.diag:method==='cov'?x.cov:x.pair));
 const min=Math.min(...cs),ws=cs.map(x=>Math.exp(-(x-min)/2)),total=ws.reduce((a,b)=>a+b,0),map=hs[cs.indexOf(min)].h,any=1-ws[0]/total;
 const support=[...new Set(hs.flatMap(x=>x.h))],prob=Object.fromEntries(support.map(i=>[i,0]));
 for(let k=0;k<hs.length;k++)for(const i of hs[k].h)prob[i]+=ws[k]/total;
 return {unknown:false,map,any,support,prob};
}
function match(pred,truth){let best={n:-1,e:Infinity};function f(i,seen,n,e){if(i===pred.length){if(n>best.n||n===best.n&&e<best.e)best={n,e};return}f(i+1,seen,n,e);for(let j=0;j<truth.length;j++){let d=dist(grid[pred[i]],truth[j]);if(!seen.includes(j)&&d<=1.25)f(i+1,[...seen,j],n+1,e+d)}}f(0,[],0,0);return best}
function metrics(rows,m,w){let tp=0,fp=0,fn=0,unknown=0,brier=0,used=0,err=0,omit=0,emptyFP=0,empty=0,cellLoss=0,cellN=0,positiveCellLoss=0,positiveCellN=0;const bins=Array.from({length:5},()=>[0,0,0]);for(const r of rows){const o=predict(r,m,w);if(o.unknown){unknown++;fn+=r.people.length;continue}const b=match(o.map,r.people);tp+=b.n;fp+=o.map.length-b.n;fn+=r.people.length-b.n;err+=b.e;let y=+(r.people.length>0);brier+=(o.any-y)**2;used++;const bin=bins[Math.min(4,Math.floor(o.any*5))];bin[0]++;bin[1]+=o.any;bin[2]+=y;const occupied=new Set(r.people.map(near));omit+=r.people.filter(p=>!o.support.includes(near(p))).length;for(const i of o.support){const y=+occupied.has(i),loss=(o.prob[i]-y)**2;cellLoss+=loss;cellN++;if(y){positiveCellLoss+=loss;positiveCellN++}}if(!y){empty++;emptyFP+=+(o.map.length>0)}}return {tp,fp,fn,f1:2*tp/Math.max(1,2*tp+fp+fn),unknown,used,brier:used?brier/used:null,ece:used?bins.reduce((a,[n,p,y])=>a+Math.abs(p-y),0)/used:null,matched_mean_m:tp?err/tp:null,truth_outside:omit,conditional_cell_brier:cellN?cellLoss/cellN:null,positive_cell_brier:positiveCellN?positiveCellLoss/positiveCellN:null,cellN,positiveCellN,empty,emptyFP}}
const tune=[],test=[];
for(let l=0;l<L;l++){const room=layout(l),f=fit(room,l);
 for(const mode of modes){if(l<2){for(let i=0;i<4;i++)tune.push({mode,...sample(room,f,1000+l*100+i,mode)})}else{for(let i=0;i<6;i++)test.push({mode,...sample(room,f,3000+l*100+i,mode)})}}}
const weights=[0,.125,.25,.5,1],tuning={};
for(const w of weights){let safe=true,delta=0;for(const mode of modes){const rows=tune.filter(x=>x.mode===mode),b=metrics(rows,'radar'),a=metrics(rows,'guard',w);if(a.fn>b.fn||a.fp>b.fp||(a.brier!==null&&a.brier>b.brier+1e-12))safe=false;delta+=(a.brier??0)-(b.brier??0)}tuning[w]={safe,delta}}
const w=weights.filter(x=>tuning[x].safe).sort((a,b)=>tuning[a].delta-tuning[b].delta)[0];check(w!==undefined,'zero safe');
for(const row of test){if(!row.valid||w===0){check(JSON.stringify(predict(row,'guard',w))===JSON.stringify(predict(row,'radar')),'exact radar fallback');fallback++}check(row.valid===false||row.now<row.deadline&&!row.revoked&&row.referenceEpoch===row.calibrationEpoch,'lease');}
const out={};for(const mode of ['all',...modes]){let rows=mode==='all'?test:test.filter(x=>x.mode===mode);out[mode]=Object.fromEntries(['radar','sdr','point','area','diag','cov','pair','guard'].map(m=>[m,metrics(rows,m,w)]))}
const r=test.find(x=>x.valid&&x.nodes.length===5&&x.people.length===2),p=predict(r,'guard',w);
const replay={schema:'synthetic-fingerprint-diagnostic-v1',synthetic:true,physical_validated:false,production_eligible:false,radar_nodes:r.nodes,sdr_nodes:w>0?r.ls:[],reference_epoch:r.referenceEpoch,calibration_epoch:r.calibrationEpoch,correlation_group:'aggregate-two-source-mixture',acquisition_end_ms:r.now,clock_uncertainty_ms:r.clockBound,radar_only_candidates:predict(r,'radar').map.map(i=>grid[i]),fused_candidates:p.map.map(i=>grid[i]),support:p.support.map(i=>grid[i]),outside_support:'unknown',inside_support:'candidate-not-free-space',sdr_lease_until_ms:r.deadline};
return {feature,seed,layouts:L,probe_blocks_per_cell_per_map:6,tune_windows:tune.length,test_windows:test.length,distinct_test_layout_seed_pairs:3*6,independent_residual_probes:probeCount,covFactors,covScores,blocks,complex_samples:blocks*N,tensors,scored,checks,fallback,weight:w,tuning,metrics:out,replay,notes:'Synthetic only. Two tuning and three disjoint test layouts, each with independently surveyed synthetic maps and residual probes; regime seeds repeated. Count/separation-conditioned residual covariance and pair bias learned from 32 independent probes per bin per layout. Shrinkage and fixed count prior heuristic. No physical calibration, unknown outside support. No cross-node phase, payload or TX.'}
}
function audit(){
  const a=[.12,.4,.03,.18], m=x=>x.reduce((s,v)=>s+v*v,0)/x.length/(x.reduce((s,v)=>s+v,0)/x.length)**2;
  for(const g of [.25,2,9])if(Math.abs(m(a)-m(a.map(v=>v*g*g)))>1e-12)throw Error('ideal gain invariance');
  const arms=['moment','band'].map(experiment);
  for(const b of arms.slice(1))for(const mode of Object.keys(arms[0].metrics)){
    if(JSON.stringify(b.metrics[mode].radar)!==JSON.stringify(arms[0].metrics[mode].radar))throw Error('radar pairing mismatch '+mode);
  }
  for(const x of arms)for(const mode of Object.keys(x.metrics))for(const k of Object.keys(x.metrics[mode]))if(!['radar','sdr','pair','guard'].includes(k))delete x.metrics[mode][k];
  return {ideal_gain_checks:3,radar_metric_pair_checks:Object.keys(arms[0].metrics).length,arms,notes:'Two exact same-seed simulation arms; work counts per arm, not independent samples. Local two-bin log power ratio is not source identity, calibration, or RF frequency verification.'};
}
console.log(JSON.stringify(audit(),null,2));
