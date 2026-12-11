// Worst-regime calibration audit; standalone derivative of overlap-motion.mjs at 4c8f78a3bf08b003ec949a91a243dd159a6cf498. Derived from mixed-iq-motion.mjs at 592950b962c289e5f95d0bc0880105b0e6c07734. No hardware or geometry.
function experiment(){
const seed=261212531,R=16,D=20,T=16,N=48,dt=.05,lambda=.125,rx=[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],tx=[[0,5,1.3],[10,5,2.1]];
const modes=["clean","weak_radar","slow","two","common_burst","hidden_gain","known_offset","multipath","independent_burst","hidden_move","dropout","clock","expiry","revocation","radar_outage","hidden_offset","uncertain_offset","mixed_offset_gain","no_overlap","hidden_offset_move","hidden_offset_multipath"];
const rng=seed=>{let s=seed>>>0;const u=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return(s+.5)/4294967296};return{u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}};
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length,med=a=>{let b=[...a].sort((a,b)=>a-b),i=Math.floor(b.length/2);return b.length%2?b[i]:(b[i-1]+b[i])/2},variance=a=>{let m=avg(a);return avg(a.map(x=>(x-m)**2))},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),g=x=>Math.exp(-.5*x*x),sig=x=>1/(1+Math.exp(-Math.max(-35,Math.min(35,x))));
let checks=0,tensors=0,iq=0,fall=0,matchedTiles=0,attemptedTiles=0;const check=(v,m)=>{checks++;if(!v)throw Error(m)};
function session(id,mode,label){
 const r=rng(seed+id*1109), rows=[],count=label==="empty"?0:mode==="two"?2:1, moving=label==="motion";
 const people=Array.from({length:count},()=>{let a=r.u()*Math.PI*2,s=mode==="slow"?.09:.22+.55*r.u();return {p:[2+6*r.u(),2+6*r.u(),.8+.9*r.u()],v:moving?[s*Math.cos(a),s*Math.sin(a),0]:[0,0,0]}});
 const bg=rx.map(()=>Array.from({length:R*D},(_,i)=>.20+.09*r.u()+.25*g((Math.floor(i/R)-9.5)/1.4)));
 const calib=bg.map(b=>b.map(x=>Math.max(0,x+.025*r.n())));
 const staticPhase=rx.map(()=>tx.map(()=>2*Math.PI*r.u())), echoPhase=rx.map(()=>tx.map(()=>people.map(()=>2*Math.PI*r.u())));
 const baseAmp=rx.map(()=>tx.map(()=>.14+.15*r.u()));
 for(let epoch=0;epoch<2;epoch++){
  const now=1000+epoch*1000, p=people.map(o=>({p:o.p.map((x,i)=>x+o.v[i]*epoch),v:o.v}));
  const radar=rx.flatMap((b,j)=>{
    if(mode==="radar_outage"||mode==="dropout"&&(j+epoch)%3===0)return [];
    tensors++;let sum=0;
    for(let i=0;i<R*D;i++){
     let rr=i%R,dd=Math.floor(i/R),val=bg[j][i]+.10*r.n();
     for(const t of p){let d=dist(t.p,b),vr=t.p.reduce((s,x,k)=>s+(x-b[k])*t.v[k],0)/d;
      val+=(mode==="weak_radar"?.16:.50)*g((rr+.5-d/.7)/.8)*g((dd-9.5-vr/.2)/.85);
     }
     if(["multipath","hidden_offset_multipath"].includes(mode))val+=.17*g((rr-7-j*.25)/1.1)*g((dd-13)/1.2);
     if(Math.abs(dd-9.5)>1.5)sum+=Math.max(0,Math.max(0,val)-calib[j][i]-.09);
    }return [sum];
  });
  const links=[];
  const burstModes=["common_burst","known_offset","hidden_offset","uncertain_offset","mixed_offset_gain","no_overlap","hidden_offset_move","hidden_offset_multipath"];
  const offsetModes=burstModes.slice(1);
  const common=t=>burstModes.includes(mode)?((Math.floor((t+1e-8)/dt)%5<2)?.25:1.55):1;
  // One complex mixture per receiver; no separated reference, no data/payload extraction.
  for(let j=0;j<5;j++){
   let tiles=[],clip=0;
   const trueOffset=mode==="no_overlap"?j*.8:offsetModes.includes(mode)?j*.025:0;
   const reportedOffset=["hidden_offset","hidden_offset_move","hidden_offset_multipath"].includes(mode)?0:trueOffset;
   const uncertainty=mode==="uncertain_offset"?.035:.002;
   const available=!(mode==="dropout"&&(j+epoch)%3===0);
   if(!available)continue;
   for(let t=0;t<T;t++){
    let power=0,time=epoch+t*dt+trueOffset;
    const gain=(["hidden_gain","declared_gain","mixed_offset_gain"].includes(mode))&&j%2===0&&t>=T/2?1.8:1;
    const weights=tx.map((_,k)=>common(time)*(mode==="independent_burst"&&k===j%2&&t%4<2?.13:1));
    const h=tx.map((a,k)=>{
      const ap=["hidden_move","hidden_offset_move"].includes(mode)&&k===0?[2+1.6*Math.sin(time*5),4,1.3]:a;
      let re=baseAmp[j][k]*Math.cos(staticPhase[j][k]),im=baseAmp[j][k]*Math.sin(staticPhase[j][k]);
      for(let q=0;q<people.length;q++){
       const o=people[q],pt=o.p.map((x,i)=>x+o.v[i]*time),path=dist(pt,ap)+dist(pt,rx[j]),ref=dist(o.p,a)+dist(o.p,rx[j]),ph=echoPhase[j][k][q]-2*Math.PI*(path-ref)/lambda;
       const amp=.065*Math.exp(-Math.max(0,path-dist(ap,rx[j]))/9);
       re+=amp*Math.cos(ph);im+=amp*Math.sin(ph);
      }
      if(["multipath","hidden_move","hidden_offset_move","hidden_offset_multipath"].includes(mode)){let ph=staticPhase[j][k]+2*Math.PI*(2+j*.2)*time;re+=.065*Math.cos(ph);im+=.065*Math.sin(ph)}
      return [re*weights[k],im*weights[k]];
    });
    for(let n=0;n<N;n++){
     let re=.025*r.n(),im=.025*r.n();
     for(const [a,b] of h){let k=Math.floor(r.u()*4);re+=k===0?a:k===1?-b:k===2?-a:b;im+=k===0?b:k===1?a:k===2?-b:-a}
     const quant=x=>{let z=Math.round(x*gain*32767);clip+=+(z>32767||z< -32768);return Math.max(-32768,Math.min(32767,z))/32767};
     let a=quant(re),b=quant(im);power+=a*a+b*b;iq++;
    }
    tiles.push({v:Math.log(Math.max(1e-8,power/N)),t:epoch+t*dt+reportedOffset,uncertainty});
   }
   const expires=mode==="expiry"?2000:10000,revoked=mode==="revocation"&&epoch===1;
   const valid=clip===0&&mode!=="clock"&&mode!=="declared_gain"&&now<expires&&!revoked;
   links.push({j,tiles,valid,expires,revoked});
  }
  function features(ls){
   if(ls.length<3)return null;
   let centered=ls.map(l=>{let v=l.tiles.map(x=>x.v);return v.map(x=>x-avg(v))}),common=Array.from({length:T},(_,i)=>med(centered.map(x=>x[i])));
   return [Math.log(1e-5+avg(centered.map(variance))),Math.log(1e-5+avg(centered.map(x=>variance(x.map((v,i)=>v-common[i])))))];
  }
  // Point-like reduced tiles have time uncertainty, not a verified acquisition duration.
  // Match a subset of >=3 receivers at near-identical nominal times; require
  // worst-case difference <= 10 ms. Use a single fixed group per window to avoid
  // false contrast induced by changing membership. No sample reuse within group.
  function aligned(ls){
   let best=null;
   for(let mask=1;mask<(1<<ls.length);mask++){
    let group=ls.filter((_,k)=>mask&(1<<k));if(group.length<3)continue;
    let used=group.map(()=>-1), tuples=[];
    for(const a of group[0].tiles){
     attemptedTiles++;
     let chosen=group.map((l,k)=>{let ix=-1,delta=Infinity;for(let i=used[k]+1;i<l.tiles.length;i++){let d=Math.abs(l.tiles[i].t-a.t);if(d<delta){ix=i;delta=d}}return ix});
     if(chosen.some(i=>i<0))continue;
     let samples=chosen.map((i,k)=>group[k].tiles[i]);
     let span=Math.max(...samples.map(x=>x.t+x.uncertainty))-Math.min(...samples.map(x=>x.t-x.uncertainty));
     if(span>.010)continue;
     check(chosen.every((i,k)=>i>used[k]),"no reuse");
     used=chosen;tuples.push(samples.map(x=>x.v));matchedTiles++;
    }
    if(tuples.length<10)continue;
    if(!best||group.length>best.group.length||group.length===best.group.length&&tuples.length>best.tuples.length)best={group,tuples};
   }
   if(!best)return null;
   let centered=best.group.map((_,j)=>{let v=best.tuples.map(t=>t[j]);return v.map(x=>x-avg(v))});
   let common=centered[0].map((_,i)=>med(centered.map(x=>x[i])));
   return {x:[Math.log(1e-5+avg(centered.map(variance))),Math.log(1e-5+avg(centered.map(x=>variance(x.map((v,i)=>v-common[i])))))],groups:best.group.map(l=>l.j),deadline:Math.min(...best.group.map(l=>l.expires)),tiles:best.tuples.length};
  }
  const eligible=links.filter(l=>l.valid), all=features(links),alignedResult=aligned(eligible),guard=alignedResult?.x??null;
  check(eligible.every(l=>now<l.expires&&!l.revoked),"lease");
  rows.push({mode,label,y:+moving,rad:radar.length>=3?avg(radar):null,all,guard,now,groups:alignedResult?.groups??[],deadline:alignedResult?.deadline??null,matched:alignedResult?.tiles??0});
 }return rows;
}
const partitions=[[],[],[],[]], reps=[8,8,10,10], labels=["empty","stationary","motion"];
// Fit/tune clean/weak/slow/two plus common bursts, hidden gain and known offset on disjoint seeds; all other stress families held out. Radar gets identical nuisance training.
for(let split=0;split<4;split++)for(let m=0;m<(split===2?modes.length:split===3?modes.length-2:7);m++)for(let l=0;l<3;l++)for(let i=0;i<reps[split];i++)partitions[split].push(...session(split*100000+m*1000+l*100+i,modes[m],labels[l]));
function fit(rows,feature){
 let a=rows.flatMap(r=>{let x=feature(r);return x===null?[]:[{x,y:r.y}]});
 let mu=a[0].x.map((_,i)=>avg(a.map(v=>v.x[i]))),sd=mu.map((_,i)=>Math.max(1e-6,Math.sqrt(variance(a.map(v=>v.x[i])))));
 let z=a.map(v=>({x:[1,...v.x.map((x,i)=>(x-mu[i])/sd[i])],y:v.y})),w=Array(mu.length+1).fill(0);
 for(let it=0;it<800;it++){let grad=w.map(()=>0);for(let v of z){let e=sig(v.x.reduce((s,x,i)=>s+x*w[i],0))-v.y;for(let i=0;i<w.length;i++)grad[i]+=e*v.x[i]}for(let i=0;i<w.length;i++)w[i]-=.12*(grad[i]/z.length+(i?.02*w[i]:0))}
 return {mu,sd,w,p:x=>x===null?null:sig(w[0]+x.reduce((s,v,i)=>s+w[i+1]*(v-mu[i])/sd[i],0))};
}
const rad=r=>r.rad===null?null:[r.rad], sdr=r=>r.all, naive=r=>r.rad===null||!r.all?null:[r.rad,...r.all], guard=r=>r.rad===null||!r.guard?null:[r.rad,...r.guard];
const models=[rad,sdr,naive,guard].map(f=>fit(partitions[0],f));
function blend(r,alpha){let p=models[0].p(rad(r)),q=models[3].p(guard(r));return p===null?null:q===null||alpha===0?p:p+alpha*(q-p)}
const tuning=[0,.25,.5,.75,1].map(alpha=>({alpha,brier:avg(partitions[1].filter(r=>r.rad!==null).map(r=>(blend(r,alpha)-r.y)**2))}));tuning.sort((a,b)=>a.brier-b.brier||a.alpha-b.alpha);const alpha=tuning[0].alpha;
// No regime label at inference. Separate positive and negative corrections; one
// global policy selected on disjoint known-stress sessions, never the test bank.
const radarP=r=>models[0].p(rad(r)), jointP=r=>models[3].p(guard(r));
function policy(r,up,down){let p=radarP(r),q=jointP(r);if(p===null||q===null)return p;let a=q>p?up:down;return a===0?p:p+a*(q-p)}
const stress=partitions[3].filter(r=>r.rad!==null), stressModes=modes.slice(0,-2).filter(m=>stress.some(r=>r.mode===m));
function auditPolicy(up,down){
 let parts=stressModes.map(mode=>{let rows=stress.filter(r=>r.mode===mode),neg=rows.filter(r=>!r.y);return {mode,delta:avg(rows.map(r=>(policy(r,up,down)-r.y)**2-(radarP(r)-r.y)**2)),fpDelta:avg(neg.map(r=>+(policy(r,up,down)>=.5)-+(radarP(r)>=.5)))}});
 return {up,down,pooledDelta:avg(stress.map(r=>(policy(r,up,down)-r.y)**2-(radarP(r)-r.y)**2)),maxDelta:Math.max(...parts.map(x=>x.delta)),maxFpDelta:Math.max(...parts.map(x=>x.fpDelta)),parts};
}
const candidates=[];for(let up of [0,.025,.05,.1,.25,.5,1])for(let down of [0,.025,.05,.1,.25,.5,1])candidates.push(auditPolicy(up,down));
const pooled=[...candidates].sort((a,b)=>a.pooledDelta-b.pooledDelta||a.up+a.down-b.up-b.down)[0];
const strict=candidates.filter(x=>x.maxDelta<=1e-12&&x.maxFpDelta<=1e-12).sort((a,b)=>a.pooledDelta-b.pooledDelta||a.up+a.down-b.up-b.down)[0];
const tolerant=candidates.filter(x=>x.maxDelta<=.005&&x.maxFpDelta<=.02).sort((a,b)=>a.pooledDelta-b.pooledDelta||a.up+a.down-b.up-b.down)[0];
const predictors={radar:radarP,sdr:r=>models[1].p(sdr(r)),naive:r=>models[2].p(naive(r))??radarP(r),guarded:r=>blend(r,alpha),guarded_full:r=>blend(r,1),stress_pooled:r=>policy(r,pooled.up,pooled.down),stress_strict:r=>policy(r,strict.up,strict.down),stress_tolerant:r=>policy(r,tolerant.up,tolerant.down)};
for(const r of partitions[2])if(!r.guard||r.rad===null){for(const n of ["guarded","stress_pooled","stress_strict","stress_tolerant"]) {check(predictors[n](r)===predictors.radar(r),"fallback");fall++}}
function metrics(rows,pred){let n=0,tp=0,fp=0,fn=0,tn=0,unknown=0,brier=0,bins=Array.from({length:5},()=>({n:0,p:0,y:0}));for(const r of rows){let p=pred(r);if(p===null){unknown++;continue}check(Number.isFinite(p)&&p>=0&&p<=1,"probability");n++;brier+=(p-r.y)**2;let b=bins[Math.min(4,Math.floor(p*5))];b.n++;b.p+=p;b.y+=r.y;if(p>=.5){if(r.y)tp++;else fp++}else{if(r.y)fn++;else tn++}}return {n,unknown,tp,fp,fn,tn,f1:2*tp+fp+fn?2*tp/(2*tp+fp+fn):null,brier:n?brier/n:null,ece:n?bins.reduce((s,b)=>s+Math.abs(b.p-b.y),0)/n:null,bins:bins.map(b=>({n:b.n,mean:b.n?b.p/b.n:null,frequency:b.n?b.y/b.n:null}))}}
const test=partitions[2], groups={all:test,radar_available:test.filter(r=>r.rad!==null),paired_available:test.filter(r=>r.rad!==null&&r.all!==null),...Object.fromEntries(modes.map(m=>[m,test.filter(r=>r.mode===m)]))};
const results=Object.fromEntries(Object.entries(groups).map(([k,rs])=>[k,Object.fromEntries(Object.entries(predictors).map(([n,f])=>[n,metrics(rs,f)]))]));
// Exact single-channel multiplicative ambiguity: two physically distinct descriptions, same samples.
for(let t=0;t<32;t++){let a=.2+.08*Math.sin(t*.3),s=[Math.cos(t),Math.sin(t)];for(let x of s)check(a*x===(a/.2)*(.2*x)||Math.abs(a*x-(a/.2)*(.2*x))<1e-15,"gain ambiguity")}
let sample=test.find(r=>r.mode==="revocation"&&r.now===2000);
for(const r of test.filter(r=>["uncertain_offset","no_overlap"].includes(r.mode)))check(r.guard===null&&r.groups.length===0,"uncertain or disjoint tiles must abstain");
// Paired session bootstrap (two windows per session, not independent windows).
const bootRng=rng(261212532), boot={};
for(const name of ["naive","guarded","stress_pooled","stress_strict","stress_tolerant"]){
 let deltas=[];for(let i=0;i<test.length;i+=2){let rs=test.slice(i,i+2).filter(r=>r.rad!==null);if(rs.length===2)deltas.push(avg(rs.map(r=>(predictors[name](r)-r.y)**2-(radarP(r)-r.y)**2)))}
 let draws=Array.from({length:600},()=>{let sum=0;for(let i=0;i<deltas.length;i++)sum+=deltas[Math.floor(bootRng.u()*deltas.length)];return sum/deltas.length}).sort((a,b)=>a-b);
 boot[name]={sessions:deltas.length,mean:avg(deltas),lo:draws[15],hi:draws[584]};
}
const alignment=Object.fromEntries(modes.map(m=>{let a=test.filter(r=>r.mode===m);return [m,{n:a.length,eligible:a.filter(r=>r.guard).length,mean_matched_tiles:avg(a.map(r=>r.matched))}]}));
return {seed,tiles:T,samples_per_tile:N,synthetic_tile_spacing_s:dt,sessions:partitions.map(a=>a.length/2),frames:partitions.map(a=>a.length),tensors,iq,fall,checks,matchedTiles,attemptedTiles,alignment,model_parameters:models.map(({mu,sd,w})=>({mu,sd,w})),tuning,alpha,robust_tuning:{candidate_count:candidates.length,known_regimes:stressModes,pooled,strict,tolerant},session_bootstrap:boot,results,replay_example:{synthetic:true,scope:"room_motion_only",now_ms:sample.now,radar_probability:predictors.radar(sample),guarded_probability:predictors.guarded(sample),sdr_groups:sample.groups,sdr_deadline_ms:sample.deadline,geometry:"unknown",production_sdr_geometry:false}};
}
console.log(JSON.stringify(experiment(),null,2));
