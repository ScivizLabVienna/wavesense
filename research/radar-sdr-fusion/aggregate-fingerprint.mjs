// Synthetic planar aggregate-IQ fingerprint transfer; no hardware I/O.
function experiment(){
const seed=2612111925,N=96,R=16,D=20,L=3,lambda=.125,rx=[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],src=[[0,5,1.3],[10,5,2.1]];
const grid=Array.from({length:100},(_,i)=>[i%10+.5,Math.floor(i/10)+.5,1.2]), modes=['center','offgrid','weak','two','stationary','empty','multipath','hidden_mix','hidden_gain','dropout','clock','expiry','revoked','switch','radar_outage'];
const rng=s=>{let q=s>>>0;const u=()=>{q=(Math.imul(q,1664525)+1013904223)>>>0;return(q+.5)/4294967296};return{u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}};
const dist=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k])),g=x=>Math.exp(-.5*x*x),avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
const near=p=>grid.reduce((a,x,i)=>dist(p,x)<dist(p,grid[a])?i:a,0);
let blocks=0,tensors=0,checks=0,scored=0,fallback=0;function check(x,m){checks++;if(!x)throw Error(m)}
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
  const gain=mode==='hidden_gain'&&j%2===0?1.5:1;let sum=0,clip=0;
  for(let n=0;n<N;n++){
   let re=.012*r.n(),im=.012*r.n();
   for(const [a,b] of h){const q=Math.floor(r.u()*4);re+=q===0?a:q===1?-b:q===2?-a:b;im+=q===0?b:q===1?a:q===2?-b:-a}
   const quant=x=>{let y=Math.round(x*gain*32767);clip+=+(y>32767||y< -32768);return Math.max(-32768,Math.min(32767,y))/32767};
   const a=quant(re),b=quant(im);sum+=a*a+b*b;
  } blocks++;out.push({p:sum/N,clip});
 }return out;
}
function relative(obs,base){return obs.map((x,j)=>x===null?null:x.p/base[j]-1)}
function fit(l,idx){
 const r=rng(seed+500000+idx*7091),base=Array(5).fill(0);
 for(let k=0;k<16;k++)observe(l,[],r,'center').forEach((x,j)=>base[j]+=x.p/16);
 const maps={};
 // Equal independent probe budget: center repeats versus spread over a 1m cell.
 for(const type of ['point','area']){
  maps[type]=grid.map(p=>{
   const vals=[];for(let k=0;k<12;k++){
    const q=type==='point'?p:[p[0]+(r.u()-.5)*.98,p[1]+(r.u()-.5)*.98,p[2]];
    vals.push(relative(observe(l,[q],r,'center'),base));
   }
   return {mu:Array.from({length:5},(_,j)=>avg(vals.map(x=>x[j]))),v:Array.from({length:5},(_,j)=>{let a=vals.map(x=>x[j]),m=avg(a);return avg(a.map(x=>(x-m)**2))+.025})};
  });
 }return {base,maps};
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
 const n=mode==='empty'?0:mode==='two'?2:id%5===0?2:1,people=[];
 for(let k=0;k<n;k++){let i=Math.floor(r.u()*100);if(k&&dist(grid[i],people[0])<2)i=(i+55)%100;const p=grid[i];people.push(mode==='center'?p:[p[0]+(r.u()-.5)*.96,p[1]+(r.u()-.5)*.96,p[2]])}
 // Same seed and scene draw for modes of same count; independent receiver RNG.
 const {y,nodes}=radar(l,people,r,mode),obs=observe(l,people,s,mode,mode==='hidden_mix'?1:0),z=relative(obs,fit.base);
 const ls=z.flatMap((v,j)=>v===null?[]:[j]);
 const now=1000,deadline=mode==='expiry'?1000:1600,revoked=mode==='revoked';
 // External synthetic metadata, not oracle location or inferred accuracy.
 const clockBound=mode==='clock'?120:5,referenceEpoch=mode==='switch'?2:1,calibrationEpoch=1;
 const valid=ls.length>=3&&obs.every(x=>x===null||x.clip===0)&&now<deadline&&!revoked&&clockBound<=20&&referenceEpoch===calibrationEpoch;
 // Common-mode residual projected out as one nuisance degree of freedom.
 function es(h,type){
  const map=fit.maps[type],err=ls.map(j=>z[j]-h.reduce((a,i)=>a+map[i].mu[j],0));
  if(!err.length)return 0;
  let m=avg(err);return ls.reduce((a,j,k)=>a+Math.min(16,(err[k]-m)**2/(.07+h.reduce((b,i)=>b+map[i].v[j],0))),0)/Math.max(1,ls.length-1);
 }
 function er(h){let loss=0;for(let k=0;k<y.length;k++)if(y[k]!==null){let mu=h.reduce((a,i)=>a+rad[i][k]*(mode==='stationary'?.64:1),0);loss+=(y[k]-mu)**2/(2*.36**2)}return loss}
 // Do not feed stationary truth into radar scoring: fixed amplitude bank via
 // min over common amplitude factors, a nuisance parameter for all candidates.
 function erBlind(h){let best=Infinity;for(const amp of [.6,1]){let loss=0;for(let k=0;k<y.length;k++)if(y[k]!==null){let mu=h.reduce((a,i)=>a+rad[i][k]*amp,0);loss+=(y[k]-mu)**2/(2*.36**2)}best=Math.min(best,loss)}return best}
 const top=f=>grid.map((_,i)=>[f([i]),i]).sort((a,b)=>a[0]-b[0]).slice(0,16).map(x=>x[1]);
 const rh=hypotheses(top(erBlind)),sh=hypotheses(top(h=>es(h,'area')));
 function cost(hs){return hs.map(h=>{scored++;return {h,r:erBlind(h)+3*h.length,p:es(h,'point'),a:es(h,'area'),count:h.length}})}
 return {people,nodes,ls,valid,now,deadline,revoked,referenceEpoch,calibrationEpoch,clockBound,rh:cost(rh),sh:cost(sh)};
}
function predict(row,method,w=0){
 const sdr=method==='sdr',unknown=sdr?row.ls.length<3:row.nodes.length<3;
 if(unknown)return {unknown:true};
 const hs=sdr?row.sh:row.rh;
 const weight=method==='radar'?0:method==='guard'?(row.valid?w:0):method==='sdr'?1:1;
 const cs=hs.map(x=>sdr?x.a*5+2*x.count:x.r+weight*(method==='point'?x.p:x.a)*5);
 const min=Math.min(...cs),ws=cs.map(x=>Math.exp(-(x-min)/2)),total=ws.reduce((a,b)=>a+b,0),map=hs[cs.indexOf(min)].h,any=1-ws[0]/total;
 return {unknown:false,map,any,support:[...new Set(hs.flatMap(x=>x.h))]};
}
function match(pred,truth){let best={n:-1,e:Infinity};function f(i,seen,n,e){if(i===pred.length){if(n>best.n||n===best.n&&e<best.e)best={n,e};return}f(i+1,seen,n,e);for(let j=0;j<truth.length;j++){let d=dist(grid[pred[i]],truth[j]);if(!seen.includes(j)&&d<=1.25)f(i+1,[...seen,j],n+1,e+d)}}f(0,[],0,0);return best}
function metrics(rows,m,w){let tp=0,fp=0,fn=0,unknown=0,brier=0,used=0,err=0,omit=0,emptyFP=0,empty=0;const bins=Array.from({length:5},()=>[0,0,0]);for(const r of rows){const o=predict(r,m,w);if(o.unknown){unknown++;fn+=r.people.length;continue}const b=match(o.map,r.people);tp+=b.n;fp+=o.map.length-b.n;fn+=r.people.length-b.n;err+=b.e;let y=+(r.people.length>0);brier+=(o.any-y)**2;used++;const bin=bins[Math.min(4,Math.floor(o.any*5))];bin[0]++;bin[1]+=o.any;bin[2]+=y;omit+=r.people.filter(p=>!o.support.includes(near(p))).length;if(!y){empty++;emptyFP+=+(o.map.length>0)}}return {tp,fp,fn,f1:2*tp/Math.max(1,2*tp+fp+fn),unknown,used,brier:used?brier/used:null,ece:used?bins.reduce((a,[n,p,y])=>a+Math.abs(p-y),0)/used:null,matched_mean_m:tp?err/tp:null,truth_outside:omit,empty,emptyFP}}
const tune=[],test=[];
for(let l=0;l<L;l++){const room=layout(l),f=fit(room,l);
 for(const mode of modes){for(let i=0;i<8;i++)tune.push({mode,...sample(room,f,1000+l*100+i,mode)});for(let i=0;i<20;i++)test.push({mode,...sample(room,f,3000+l*100+i,mode)})}}
const weights=[0,.125,.25,.5,1],tuning={};
for(const w of weights){let safe=true,delta=0;for(const mode of modes){const rows=tune.filter(x=>x.mode===mode),b=metrics(rows,'radar'),a=metrics(rows,'guard',w);if(a.fn>b.fn||a.fp>b.fp||(a.brier!==null&&a.brier>b.brier+1e-12))safe=false;delta+=(a.brier??0)-(b.brier??0)}tuning[w]={safe,delta}}
const w=weights.filter(x=>tuning[x].safe).sort((a,b)=>tuning[a].delta-tuning[b].delta)[0];check(w!==undefined,'zero safe');
for(const row of test){if(!row.valid||w===0){check(JSON.stringify(predict(row,'guard',w))===JSON.stringify(predict(row,'radar')),'exact radar fallback');fallback++}check(row.valid===false||row.now<row.deadline&&!row.revoked&&row.referenceEpoch===row.calibrationEpoch,'lease');}
const out={};for(const mode of ['all',...modes]){let rows=mode==='all'?test:test.filter(x=>x.mode===mode);out[mode]=Object.fromEntries(['radar','sdr','point','area','guard'].map(m=>[m,metrics(rows,m,w)]))}
const r=test.find(x=>x.valid&&x.nodes.length===5&&x.people.length===2),p=predict(r,'guard',w);
const replay={schema:'synthetic-fingerprint-diagnostic-v1',synthetic:true,physical_validated:false,production_eligible:false,radar_nodes:r.nodes,sdr_nodes:w>0?r.ls:[],reference_epoch:r.referenceEpoch,calibration_epoch:r.calibrationEpoch,correlation_group:'aggregate-two-source-mixture',acquisition_end_ms:r.now,clock_uncertainty_ms:r.clockBound,radar_only_candidates:predict(r,'radar').map.map(i=>grid[i]),fused_candidates:p.map.map(i=>grid[i]),support:p.support.map(i=>grid[i]),outside_support:'unknown',inside_support:'candidate-not-free-space',sdr_lease_until_ms:r.deadline};
return {seed,layouts:L,probe_blocks_per_cell_per_map:12,tune_windows:tune.length,test_windows:test.length,distinct_test_layout_seed_pairs:L*20,blocks,complex_samples:blocks*N,tensors,scored,checks,fallback,weight:w,tuning,metrics:out,replay,notes:'Synthetic only. Known fixed height, static layouts, independent probe/test random draws but shared layouts and paired regime seeds; no physical calibration. Point and area maps learned from equal single-target probe budgets. Pair prediction additive in relative linear power, despite nonlinear field scattering. Fixed posterior temperature and count prior heuristic. SDR-only unguarded. Unknown outside support. No cross-node phase, payload or TX.'}
}
console.log(JSON.stringify(experiment(),null,2));
