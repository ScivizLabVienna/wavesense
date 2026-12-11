// Regional sensitivity audit; derived from weak-reflection-audit.mjs at 99a3b68a04cd96aeb393b263efcea6fe1e02df47. Receive-only synthetic, no geometry.
function experiment(){
const seed=261213857,R=16,D=20,T=16,N=48,dt=.05,lambda=.125,rx=[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],tx=[[0,5,1.3],[10,5,2.1]];
const modes=["clean","weak_radar","slow","two","common_burst","hidden_gain","known_offset","multipath","independent_burst","hidden_move","dropout","clock","expiry","revocation","radar_outage","hidden_offset","uncertain_offset","mixed_offset_gain","no_overlap","hidden_offset_move","hidden_offset_multipath"];
const rng=seed=>{let s=seed>>>0;const u=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return(s+.5)/4294967296};return{u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}};
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length,med=a=>{let b=[...a].sort((a,b)=>a-b),i=Math.floor(b.length/2);return b.length%2?b[i]:(b[i-1]+b[i])/2},variance=a=>{let m=avg(a);return avg(a.map(x=>(x-m)**2))},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),g=x=>Math.exp(-.5*x*x),sig=x=>1/(1+Math.exp(-Math.max(-35,Math.min(35,x))));
let checks=0,tensors=0,iq=0,fall=0,matchedTiles=0,attemptedTiles=0;const check=(v,m)=>{checks++;if(!v)throw Error(m)};
const region=p=>+(p[0]>=5)+2*+(p[1]>=5);
const regionalScale=[1.8,1.2,.25,.05];
function session(id,mode,label,reflectionScale,probeRegion){
 const r=rng(seed+id*1109), rows=[],count=label==="empty"?0:mode==="two"?2:1, moving=label==="motion";
 const people=Array.from({length:count},(_,q)=>{let a=r.u()*Math.PI*2,s=mode==="slow"?.09:.22+.55*r.u(),k=(probeRegion+2*q)%4;return {p:[1.6+5*(k%2)+1.8*r.u(),1.6+5*Math.floor(k/2)+1.8*r.u(),.8+.9*r.u()],v:moving?[s*Math.cos(a),s*Math.sin(a),0]:[0,0,0]}});
 const bg=rx.map(()=>Array.from({length:R*D},(_,i)=>.20+.09*r.u()+.25*g((Math.floor(i/R)-9.5)/1.4)));
 const calib=bg.map(b=>b.map(x=>Math.max(0,x+.025*r.n())));
 const staticPhase=rx.map(()=>tx.map(()=>2*Math.PI*r.u())), echoPhase=rx.map(()=>tx.map(()=>people.map(()=>2*Math.PI*r.u())));
 const baseAmp=rx.map(()=>tx.map(()=>.14+.15*r.u()));
 for(let epoch=1;epoch<2;epoch++){
  const now=1000+epoch*1000, p=people.map(o=>({p:o.p.map((x,i)=>x+o.v[i]*epoch),v:o.v}));
  const profiles=[];
  const radar=rx.flatMap((b,j)=>{
    if(mode==="radar_outage"||mode==="dropout"&&(j+epoch)%3===0)return [];
    tensors++;let sum=0,profile=Array(R).fill(0);
    for(let i=0;i<R*D;i++){
     let rr=i%R,dd=Math.floor(i/R),val=bg[j][i]+.10*r.n();
     for(const t of p){let d=dist(t.p,b),vr=t.p.reduce((s,x,k)=>s+(x-b[k])*t.v[k],0)/d;
      val+=(mode==="weak_radar"?.16:.50)*g((rr+.5-d/.7)/.8)*g((dd-9.5-vr/.2)/.85);
     }
     if(["multipath","hidden_offset_multipath"].includes(mode))val+=.17*g((rr-7-j*.25)/1.1)*g((dd-13)/1.2);
     if(Math.abs(dd-9.5)>1.5){let e=Math.max(0,Math.max(0,val)-calib[j][i]-.09);sum+=e;profile[rr]+=e}
    }profiles.push({j,profile});return [sum];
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
       const amp=reflectionScale*regionalScale[region(o.p)]*.065*Math.exp(-Math.max(0,path-dist(ap,rx[j]))/9);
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
  // Approximate support set from moving-energy profiles, not an occupancy map.
  let rs=Array(4).fill(-Infinity);
  if(profiles.length>=3)for(let x=.5;x<10;x++)for(let y=.5;y<10;y++)for(let z of [1,1.8]){let c=[x,y,z],score=avg(profiles.map(({j,profile})=>{let b=dist(c,rx[j])/.7-.5,lo=Math.floor(b),f=b-lo;return (profile[lo]??0)*(1-f)+(profile[lo+1]??0)*f}));let k=region(c);rs[k]=Math.max(rs[k],score)}
  let max=Math.max(...rs),possible=Number.isFinite(max)&&max>0?rs.flatMap((s,k)=>s>=.85*max?[k]:[]):[];
  rows.push({potentialSDR:links.map(l=>l.j),radarReceivers:profiles.map(p=>p.j),probeRegion,truthRegions:[...new Set(p.map(t=>region(t.p)))],possible,mode,label,y:+moving,rad:radar.length>=3?avg(radar):null,all,guard,now,groups:alignedResult?.groups??[],deadline:alignedResult?.deadline??null,matched:alignedResult?.tiles??0});
 }return rows;
}

const frozen=[{"mu":[2.918853126691362],"sd":[0.39291065108814766],"w":[-0.8071199713417244,1.4306629195223297]},{"mu":[-2.278362237018848,-3.220475914409988],"sd":[2.389325371596183,1.9807461626599154],"w":[-0.7251582311328529,0.07217933280574045,0.44707331727379024]},{"mu":[2.918853126691362,-2.278362237018848,-3.220475914409988],"sd":[0.39291065108814766,2.389325371596183,1.9807461626599154],"w":[-0.8285070631180083,1.3906873018229478,0.01634973804857764,0.4067010239889761]},{"mu":[2.918853126691362,-2.2910307965709498,-3.989972432463848],"sd":[0.39291065108814766,2.3766805652098677,1.022352765502667],"w":[-0.915339487307494,1.2649891598540168,0.09629321532307464,1.0387497149422524]}];
const P=(k,x)=>x===null?null:sig(frozen[k].w[0]+x.reduce((s,v,i)=>s+frozen[k].w[i+1]*(v-frozen[k].mu[i])/frozen[k].sd[i],0));

// Frozen probability maps and thresholds; no fit on certification or test.
const threshold=-4.5,maxAbsent=.35,maxNewMiss=.15,nCert=80,nTest=8;
const conditions=["clean","weak_echo","multipath"];
const cases=["clean","weak_echo","weak_radar","two","common_burst","hidden_offset","multipath","dropout","expiry","revocation","hidden_move","radar_outage"];
const alpha=.05/(4*conditions.length*2);
function upper(k,n,a){if(n===0||k===n)return 1;if(k===0)return 1-Math.pow(a,1/n);
 function cdf(p){let t=Math.pow(1-p,n),s=t;for(let i=1;i<=k;i++){t*=((n-i+1)/i)*p/(1-p);s+=t}return s}
 let lo=0,hi=1;for(let i=0;i<55;i++){let p=(lo+hi)/2;if(cdf(p)>a)lo=p;else hi=p}return(lo+hi)/2}
check(Math.abs(upper(0,80,alpha)-(1-Math.pow(alpha,1/80)))<1e-12,"zero bound");
check(upper(1,80,alpha)>upper(0,80,alpha)&&upper(80,80,alpha)===1,"monotone bound");
function make(id,c,label,k){
 let mode=c==="weak_echo"?"clean":c,scale=c==="weak_echo"?.10:1;
 let [r]=session(id,mode,label,scale,k);r.condition=c;r.id=id;
 r.rp=P(0,r.rad===null?null:[r.rad]);r.sp=P(1,r.all);
 r.np=r.rad===null||!r.all?r.rp:P(2,[r.rad,...r.all]);
 r.jp=r.rad===null||!r.guard?r.rp:P(3,[r.rad,...r.guard]);
 r.absent=r.guard!==null&&r.guard[1]<threshold;
 return r;
}
const proposed=r=>r.rp===null||!r.absent||r.jp===null?r.rp:Math.min(r.rp,r.jp);
const cert=[];
for(let c=0;c<conditions.length;c++)for(let k=0;k<4;k++){
 let rows=Array.from({length:nCert},(_,i)=>make(100000+c*10000+k*1000+i,conditions[c],"motion",k));
 check(rows.every(r=>r.truthRegions.length===1&&r.truthRegions[0]===k),"surveyed probe region");
 let absent=rows.filter(r=>!r.guard||r.absent).length;
 let newMiss=rows.filter(r=>r.rp!==null&&r.rp>=.5&&proposed(r)<.5).length;
 let ua=upper(absent,nCert,alpha),um=upper(newMiss,nCert,alpha);
 cert.push({condition:conditions[c],region:k,n:nCert,absent,newMiss,upperAbsent:ua,upperNewMiss:um,pass:ua<=maxAbsent&&um<=maxNewMiss});
}
const nominal=Array.from({length:4},(_,k)=>cert.find(c=>c.region===k&&c.condition==="clean").pass);
const robust=Array.from({length:4},(_,k)=>cert.filter(c=>c.region===k).every(c=>c.pass));
const gate=(r,map,poss=r.possible)=>poss.length&&poss.every(k=>map[k])?proposed(r):r.rp;
const arms={radar:r=>r.rp,sdr:r=>r.sp,naive:r=>r.np,guarded:r=>r.jp,global_down:proposed,nominal_regional:r=>gate(r,nominal),robust_regional:r=>gate(r,robust),oracle_region_ablation:r=>gate(r,nominal,r.truthRegions)};
const test=[];
for(let c=0;c<cases.length;c++)for(let k=0;k<4;k++)for(let l=0;l<3;l++)for(let i=0;i<nTest;i++){
 let ci=cases[c]==="weak_echo"?0:c,id=500000+ci*10000+k*1000+l*100+i;
 test.push(make(id,cases[c],["empty","stationary","motion"][l],k));
}
const clean=new Map(test.filter(r=>r.condition==="clean").map(r=>[r.id,r]));
let pairChecks=0,coverageMiss=0,motionCovered=0;
for(let r of test){if(r.condition==="weak_echo"){let a=clean.get(r.id);check(a.rp===r.rp&&JSON.stringify(a.possible)===JSON.stringify(r.possible),"paired radar and support");pairChecks++}
 if(r.y&&r.rp!==null){motionCovered++;if(!r.truthRegions.every(k=>r.possible.includes(k)))coverageMiss++}
 for(const a of ["global_down","nominal_regional","robust_regional"]){let v=arms[a](r);check(r.rp===null?v===null:v<=r.rp,"no positive inflation");if(!r.guard||!r.absent){check(v===r.rp,"exact fallback");fall++}}
}
function metrics(rows,pred){let n=0,tp=0,fp=0,fn=0,tn=0,unknown=0,brier=0,changes=0,newMiss=0,bins=Array.from({length:5},()=>({n:0,p:0,y:0}));for(let r of rows){let p=pred(r);if(p===null){unknown++;continue}check(Number.isFinite(p)&&p>=0&&p<=1,"probability");n++;brier+=(p-r.y)**2;changes+=+(p!==r.rp);newMiss+=+(r.y&&r.rp!==null&&r.rp>=.5&&p<.5);let b=bins[Math.min(4,Math.floor(p*5))];b.n++;b.p+=p;b.y+=r.y;if(p>=.5){if(r.y)tp++;else fp++}else{if(r.y)fn++;else tn++}}return{n,unknown,tp,fp,fn,tn,brier:n?brier/n:null,ece:n?bins.reduce((s,b)=>s+Math.abs(b.p-b.y),0)/n:null,f1:2*tp+fp+fn?2*tp/(2*tp+fp+fn):null,changes,newMiss}}
const summary=rs=>Object.fromEntries(Object.entries(arms).map(([k,p])=>[k,metrics(rs,p)]));
const results={all:summary(test),by_condition:Object.fromEntries(cases.map(c=>[c,summary(test.filter(r=>r.condition===c))])),by_region:Object.fromEntries([0,1,2,3].map(k=>[k,summary(test.filter(r=>r.probeRegion===k))]))};
const contrastAudit=Object.fromEntries(cases.map(c=>[c,Object.fromEntries(["empty","stationary","motion"].map(l=>{let rows=test.filter(r=>r.condition===c&&r.label===l);return [l,{n:rows.length,high:rows.filter(r=>r.guard&&!r.absent).length,low:rows.filter(r=>r.absent).length,invalid:rows.filter(r=>!r.guard).length}]}))]));
const example=test.find(r=>arms.nominal_regional(r)!==r.rp);
return {seed,regionalScale,threshold,maxAbsent,maxNewMiss,alpha,nCert,nTest,conditions,cases,cert,nominal,robust,cert_sessions:cert.length*nCert,test_sessions:new Set(test.map(r=>r.id)).size,test_windows:test.length,tensors,iq,checks,fall,pairChecks,coverageMiss,motionCovered,mean_possible:avg(test.filter(r=>r.rp!==null).map(r=>r.possible.length)),results,contrastAudit,replay_contract:{synthetic:true,scope:"room_motion_only",geometry:"unknown",production_sdr_geometry:false,possible_regions_are_not_occupancy:true,example:example?{session:example.id,radar_probability:example.rp,diagnostic_probability:arms.nominal_regional(example),selected_sdr_receivers:example.groups,potential_sdr_receivers:example.potentialSDR,radar_receivers:example.radarReceivers,selected_sdr_deadline_ms:example.deadline,full_dependency_lease:null,reference_epoch:null,correlation_group:null,acquisition_interval_ms:null,generation:null,eligible_for_live_display:false}:null}};
}
console.log(JSON.stringify(experiment(),null,2));
