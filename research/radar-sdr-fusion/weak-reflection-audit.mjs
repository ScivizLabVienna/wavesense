// Weak-reflection stress audit: frozen robust-motion models, new paired synthetic sessions; receive-only, no geometry.
function experiment(){
const seed=261212931,R=16,D=20,T=16,N=48,dt=.05,lambda=.125,rx=[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],tx=[[0,5,1.3],[10,5,2.1]];
const modes=["clean","weak_radar","slow","two","common_burst","hidden_gain","known_offset","multipath","independent_burst","hidden_move","dropout","clock","expiry","revocation","radar_outage","hidden_offset","uncertain_offset","mixed_offset_gain","no_overlap","hidden_offset_move","hidden_offset_multipath"];
const rng=seed=>{let s=seed>>>0;const u=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return(s+.5)/4294967296};return{u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}};
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length,med=a=>{let b=[...a].sort((a,b)=>a-b),i=Math.floor(b.length/2);return b.length%2?b[i]:(b[i-1]+b[i])/2},variance=a=>{let m=avg(a);return avg(a.map(x=>(x-m)**2))},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),g=x=>Math.exp(-.5*x*x),sig=x=>1/(1+Math.exp(-Math.max(-35,Math.min(35,x))));
let checks=0,tensors=0,iq=0,fall=0,matchedTiles=0,attemptedTiles=0;const check=(v,m)=>{checks++;if(!v)throw Error(m)};
function session(id,mode,label,reflectionScale){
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
       const amp=reflectionScale*.065*Math.exp(-Math.max(0,path-dist(ap,rx[j]))/9);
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

const frozen=[{"mu":[2.918853126691362],"sd":[0.39291065108814766],"w":[-0.8071199713417244,1.4306629195223297]},{"mu":[-2.278362237018848,-3.220475914409988],"sd":[2.389325371596183,1.9807461626599154],"w":[-0.7251582311328529,0.07217933280574045,0.44707331727379024]},{"mu":[2.918853126691362,-2.278362237018848,-3.220475914409988],"sd":[0.39291065108814766,2.389325371596183,1.9807461626599154],"w":[-0.8285070631180083,1.3906873018229478,0.01634973804857764,0.4067010239889761]},{"mu":[2.918853126691362,-2.2910307965709498,-3.989972432463848],"sd":[0.39291065108814766,2.3766805652098677,1.022352765502667],"w":[-0.915339487307494,1.2649891598540168,0.09629321532307464,1.0387497149422524]}];
const P=(k,x)=>x===null?null:sig(frozen[k].w[0]+x.reduce((s,v,i)=>s+frozen[k].w[i+1]*(v-frozen[k].mu[i])/frozen[k].sd[i],0));
const scales=[0,.1,.25,.5,1,1.5], regimes=["clean","weak_radar","common_burst","hidden_offset","multipath","dropout","expiry","revocation"], labels=["empty","stationary","motion"];
const banks=[[],[]], reps=[4,8];
for(let split=0;split<2;split++)for(let m=0;m<regimes.length;m++)for(let l=0;l<3;l++)for(let i=0;i<reps[split];i++){
 const id=500000+split*100000+m*1000+l*100+i;
 let baseline;
 for(let scale of scales){
  let rows=session(id,regimes[m],labels[l],scale);
  if(!baseline)baseline=rows.map(r=>r.rad);
  check(rows.every((r,j)=>r.rad===baseline[j]),"paired radar invariant");
  for(let r of rows){
   r.scale=scale;r.id=id;r.rp=P(0,r.rad===null?null:[r.rad]);r.sp=P(1,r.all);
   r.np=r.rad===null||!r.all? r.rp:P(2,[r.rad,...r.all]);
   r.jp=r.rad===null||!r.guard?r.rp:P(3,[r.rad,...r.guard]);
   banks[split].push(r);
  }
 }
}
const down=(r,a)=>r.rp===null?null:r.jp===null||r.jp>=r.rp||a===0?r.rp:r.rp+a*(r.jp-r.rp);
const arms={radar:r=>r.rp,sdr:r=>r.sp,naive:r=>r.np,guarded:r=>r.jp,frozen_asym:r=>down(r,1)};
function metrics(rows,pred){let n=0,tp=0,fp=0,fn=0,tn=0,unknown=0,brier=0,bins=Array.from({length:5},()=>({n:0,p:0,y:0}));for(let r of rows){let p=pred(r);if(p===null){unknown++;continue}check(Number.isFinite(p)&&p>=0&&p<=1,"probability");n++;brier+=(p-r.y)**2;let b=bins[Math.min(4,Math.floor(p*5))];b.n++;b.p+=p;b.y+=r.y;if(p>=.5){if(r.y)tp++;else fp++}else{if(r.y)fn++;else tn++}}return{n,unknown,tp,fp,fn,tn,brier:n?brier/n:null,ece:n?bins.reduce((s,b)=>s+Math.abs(b.p-b.y),0)/n:null,f1:2*tp+fp+fn?2*tp/(2*tp+fp+fn):null}}
const groups=rows=>Object.fromEntries(regimes.flatMap(m=>scales.map(s=>[m+"/"+s,rows.filter(r=>r.mode===m&&r.scale===s)])));
const tuning=Object.entries(groups(banks[0])).map(([k,rs])=>({k,rs,base:metrics(rs,arms.radar)}));
const trials=[0,.025,.05,.1,.25,.5,1].map(a=>{
 let d=tuning.map(({k,rs,base})=>{let v=metrics(rs,r=>down(r,a));return{k,brier:v.brier-base.brier,fp:v.fp-base.fp,fn:v.fn-base.fn}});
 return{a,mean:avg(d.map(x=>x.brier)),max_brier:Math.max(...d.map(x=>x.brier)),max_fp:Math.max(...d.map(x=>x.fp)),max_fn:Math.max(...d.map(x=>x.fn)),worst:d.sort((a,b)=>b.brier-a.brier)[0]};
});
const chosen=trials.filter(v=>v.max_brier<=1e-12&&v.max_fp<=0&&v.max_fn<=0).sort((a,b)=>a.mean-b.mean||a.a-b.a)[0];
arms.retuned=r=>down(r,chosen.a);
const test=banks[1];
for(let r of test){check(down(r,1)<=r.rp+1e-12,"asymmetric monotonicity");if(!r.guard){check(r.jp===r.rp&&arms.retuned(r)===r.rp,"fallback");fall++}}
const summary=rs=>Object.fromEntries(Object.entries(arms).map(([k,p])=>[k,metrics(rs,p)]));
const results={all:summary(test),by_scale:Object.fromEntries(scales.map(s=>[s,summary(test.filter(r=>r.scale===s))])),by_regime_scale:Object.fromEntries(Object.entries(groups(test)).map(([k,rs])=>[k,summary(rs)]))};
return {seed,scales,regimes,independent_session_ids:banks.map(b=>new Set(b.map(r=>r.id)).size),windows:banks.map(b=>b.length),tensors,iq,checks,fall,matchedTiles,attemptedTiles,trials,chosen,results,replay_contract:{synthetic:true,scope:"room_motion_only",geometry:"unknown",production_sdr_geometry:false,rule:"retain radar geometry; never create geometry from this correction; original dependency lease, generation and acquisition interval must be preserved; no TD transport implementation"}};
}
console.log(JSON.stringify(experiment(),null,2));
