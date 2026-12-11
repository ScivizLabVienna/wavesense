// Simultaneous target-region support calibration; generator adapted from regional-sensitivity.mjs at 46bc647f293b154cca4506ff7b09780ff6380457. Synthetic only.
function experiment(){
const seed=261213981,R=16,D=20,T=16,N=48,dt=.05,lambda=.125,rx=[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],tx=[[0,5,1.3],[10,5,2.1]];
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
     if(mode==="hidden_radar_gain")val*=j===1||j===3?1.8:.70;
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
  rows.push({potentialSDR:links.map(l=>l.j),radarReceivers:profiles.map(p=>p.j),scores:Number.isFinite(max)&&max>0?rs.map(s=>s/max):null,probeRegion,truthRegions:[...new Set(p.map(t=>region(t.p)))],possible,mode,label,y:+moving,rad:radar.length>=3?avg(radar):null,all,guard,now,groups:alignedResult?.groups??[],deadline:alignedResult?.deadline??null,matched:alignedResult?.tiles??0});
 }return rows;
}

const frozen=[{"mu":[2.918853126691362],"sd":[0.39291065108814766],"w":[-0.8071199713417244,1.4306629195223297]},{"mu":[-2.278362237018848,-3.220475914409988],"sd":[2.389325371596183,1.9807461626599154],"w":[-0.7251582311328529,0.07217933280574045,0.44707331727379024]},{"mu":[2.918853126691362,-2.278362237018848,-3.220475914409988],"sd":[0.39291065108814766,2.389325371596183,1.9807461626599154],"w":[-0.8285070631180083,1.3906873018229478,0.01634973804857764,0.4067010239889761]},{"mu":[2.918853126691362,-2.2910307965709498,-3.989972432463848],"sd":[0.39291065108814766,2.3766805652098677,1.022352765502667],"w":[-0.915339487307494,1.2649891598540168,0.09629321532307464,1.0387497149422524]}];
const P=(k,x)=>x===null?null:sig(frozen[k].w[0]+x.reduce((s,v,i)=>s+frozen[k].w[i+1]*(v-frozen[k].mu[i])/frozen[k].sd[i],0));


// Calibrate on motion sessions only, separate from evaluation. All actual target
// regions must be covered at once (max nonconformity), not one target per sample.
const known=["clean","weak_radar","two","dropout","multipath"];
const testCases=[...known,"slow","weak_echo","hidden_radar_gain","common_burst","hidden_move","hidden_offset","expiry","revocation","radar_outage"];
const alpha=.10,nCal=96,nTest=24;
const make=(id,c,label,k)=>{let [r]=session(id,c==="weak_echo"?"clean":c,label,c==="weak_echo"?.1:1,k);r.id=id;r.condition=c;r.rp=P(0,r.rad===null?null:[r.rad]);r.sp=P(1,r.all);r.np=r.rad===null||!r.all?r.rp:P(2,[r.rad,...r.all]);r.jp=r.rad===null||!r.guard?r.rp:P(3,[r.rad,...r.guard]);return r};
const score=r=>r.scores&&r.truthRegions.length?Math.max(...r.truthRegions.map(k=>1-r.scores[k])):null;
const quantile=xs=>{let a=xs.filter(x=>x!==null).sort((a,b)=>a-b),k=Math.ceil((a.length+1)*(1-alpha));return {n:a.length,k,q:k>a.length?1:a[k-1]}};
const bank=known.flatMap((c,j)=>Array.from({length:nCal},(_,i)=>make(200000+j*1000+i,c,"motion",i%4)));
const qs=Object.fromEntries(known.map(c=>[c,quantile(bank.filter(r=>r.condition===c).map(score))]));
const nominal=qs.clean.q,robust=Math.max(...Object.values(qs).map(x=>x.q)),pooled=quantile(bank.map(score)).q;
const set=(r,q)=>r.scores?r.scores.flatMap((v,k)=>1-v<=q+1e-12?[k]:[]):null;
const supports={heuristic:r=>r.scores?r.possible:null,clean:r=>set(r,nominal),pooled:r=>set(r,pooled),worst_group:r=>set(r,robust),all:r=>r.scores?[0,1,2,3]:null};
// Existing nominal regional sensitivity map, not a physical certificate.
// Negative correction only; all plausible regions must have passed old clean gate.
const previousMap=[true,true,false,false];
const suppress=(r,S)=>r.rp!==null&&r.guard&&r.guard[1]<-4.5&&S&&S.length&&S.every(k=>previousMap[k])?Math.min(r.rp,r.jp):r.rp;
const arms={radar:r=>r.rp,sdr:r=>r.sp,naive:r=>r.np,guarded:r=>r.jp,old_regional:r=>suppress(r,supports.heuristic(r)),clean_support:r=>suppress(r,supports.clean(r)),pooled_support:r=>suppress(r,supports.pooled(r)),worst_group_support:r=>suppress(r,supports.worst_group(r)),production_fallback:r=>r.rp};
const rows=testCases.flatMap((c,j)=>["empty","stationary","motion"].flatMap((label,l)=>Array.from({length:nTest},(_,i)=>make(500000+(c==="weak_echo"?0:j)*1000+l*100+i,c,label,i%4))));
let pairChecks=0,unknownChecks=0;
const clean=new Map(rows.filter(r=>r.condition==="clean").map(r=>[r.id,r]));
for(const r of rows){
 if(r.condition==="weak_echo"){const a=clean.get(r.id);check(a.rp===r.rp&&JSON.stringify(a.scores)===JSON.stringify(r.scores),"identical radar on weak echo pair");pairChecks++}
 for(const [name,fn] of Object.entries(supports)){const s=fn(r);if(r.scores===null){check(s===null,"unknown radar support");unknownChecks++}else{check(s.length>=1&&s.every(k=>Number.isInteger(k)&&k>=0&&k<4),"valid region set");if(name==="worst_group")check(supports.clean(r).every(k=>s.includes(k))&&supports.pooled(r).every(k=>s.includes(k)),"union contains constituent sets")}}
 for(const name of ["old_regional","clean_support","pooled_support","worst_group_support"]){let v=arms[name](r);check(r.rp===null?v===null:v<=r.rp,"negative correction only");if(!r.guard||r.rp===null||["expiry","revocation"].includes(r.condition)){check(v===r.rp,"invalid fallback");fall++}}
}
function spatial(rs,fn){let n=0,unknown=0,miss=0,regions=0,full=0,empty=0;for(let r of rs){let s=fn(r);if(s===null){unknown++;continue}n++;regions+=s.length;full+=+(s.length===4);miss+=+!r.truthRegions.every(k=>s.includes(k));empty+=+(r.label==="empty")}return {n,unknown,miss,coverage:n?1-miss/n:null,mean_regions:n?regions/n:null,full,empty}}
function metrics(rs,fn){let n=0,unknown=0,fp=0,fnc=0,tp=0,tn=0,changed=0,newMiss=0,brier=0,bins=Array.from({length:5},()=>({n:0,p:0,y:0}));for(let r of rs){let p=fn(r);if(p===null){unknown++;continue}check(Number.isFinite(p)&&p>=0&&p<=1,"probability");n++;changed+=+(p!==r.rp);newMiss+=+(r.y&&r.rp!==null&&r.rp>=.5&&p<.5);brier+=(p-r.y)**2;let b=bins[Math.min(4,Math.floor(p*5))];b.n++;b.p+=p;b.y+=r.y;if(p>=.5){if(r.y)tp++;else fp++}else{if(r.y)fnc++;else tn++}}return{n,unknown,tp,fp,fn:fnc,tn,changed,newMiss,brier:n?brier/n:null,ece:n?bins.reduce((s,b)=>s+Math.abs(b.p-b.y),0)/n:null,f1:2*tp+fp+fnc?2*tp/(2*tp+fp+fnc):null}}
const allSpatial=rs=>Object.fromEntries(Object.entries(supports).map(([k,f])=>[k,spatial(rs,f)]));
const allMotion=rs=>Object.fromEntries(Object.entries(arms).map(([k,f])=>[k,metrics(rs,f)]));
const groups=Object.fromEntries(testCases.map(c=>{let rr=rows.filter(r=>r.condition===c);return[c,{motion_support:allSpatial(rr.filter(r=>r.y)),negative_support:allSpatial(rr.filter(r=>!r.y)),motion_metrics:allMotion(rr)}]}));
const example=rows.find(r=>r.y&&r.scores&&supports.heuristic(r).length<supports.worst_group(r).length);
return {seed,alpha,nCal,nTest,calibration:qs,thresholds:{nominal,pooled,robust},calibration_sessions:bank.length,test_sessions:new Set(rows.map(r=>r.id)).size,test_windows:rows.length,tensors,iq,checks,fall,pairChecks,unknownChecks,spatial_motion:allSpatial(rows.filter(r=>r.y)),spatial_negative:allSpatial(rows.filter(r=>!r.y)),motion_metrics:allMotion(rows),groups,replay_contract:{synthetic:true,scope:"possible_motion_regions_only",occupancy_probability:null,unknown_cells:"all cells; no occupancy inference",production_sdr_geometry:false,example:example?{session:example.id,radar_receivers:example.radarReceivers,radar_candidate_regions:supports.worst_group(example),radar_motion_probability:example.rp,calibration_id:"synthetic-frozen-261213981",acquisition_interval_ns:null,clock_uncertainty_ns:null,reference_epoch:null,eligible_for_live_display:false}:null}};
}
console.log(JSON.stringify(experiment(),null,2));
