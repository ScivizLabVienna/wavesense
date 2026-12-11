// Synthetic complex digital FIR uncertainty audit, derived from fractional-support-motion-audit.mjs blob cd104e0e8d282d3f5989dcd09b4cb9eb830e6ed7. Not an analog/RF filter calibration.
function experiment(){
const seed=2612111814,L=20,T=16,M=3,K=8,R=16,D=20;
const modes=["clean","weak_radar","common_burst","bounded_edge","hidden_gain","slow","hidden_shift","independent_burst","moving_source","weak_sdr","dropout","wide_unc","gap","radar_stale","expired","switch","two","fractional_filter","hidden_filter","unknown_filter"];
const train=modes.slice(0,6), labels=["empty","stationary","motion"], methods=["nominal","bounded"], rx=[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],tx=[[0,5,1.3],[10,5,2.1]];
const rng=s=>{let a=s>>>0;let u=()=>{a=(Math.imul(a,1664525)+1013904223)>>>0;return(a+.5)/4294967296};return{u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}};
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length, dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),g=x=>Math.exp(-.5*x*x),sig=x=>1/(1+Math.exp(-Math.max(-35,Math.min(35,x)))),log=x=>Math.log(Math.max(1e-8,x));
const H=[[.55,0],[.30,.20],[-.10,.10]], A=H.map(h=>Math.hypot(...h));
let phaseBlindMiss=0,phaseBlindTotal=0,blindContained=0,sharpWidth=0,blindWidth=0,nominalWidth=0,filterCases=0;const byMode={};
let checks=0,iq=0,tensors=0,calibration=0,contained=0,hiddenFailures=0,fallback=0,robustFallback=0,robustAccepted=0,positiveAccepted=0,contrastContainment=0;
function check(v,m){checks++;if(!v)throw Error(m)}
// A known downstream complex FIR on already-digitized samples, NOT the unknown
// analog/ADC filter. For each candidate integer timing shift, triangle inequality:
// ||(h+delta)*x||_2 lies within ||h*x||_2 +/- sum eps_k ||x shifted k||_2.
// Prefix sums provide exact discrete window energy. A phase-blind envelope uses
// reverse triangle inequality on individual tap norms, without cross terms.
function prefixEnergy(x,h){
 let p=[0];
 for(let i=0;i<x.length;i++){
  let re=0,im=0;
  if(i>=h.length-1)for(let k=0;k<h.length;k++){
   let [a,b]=x[i-k],[c,d]=h[k];re+=a*c-b*d;im+=a*d+b*c;
  }
  p.push(p[p.length-1]+re*re+im*im);
 }
 return p;
}
const count=L*K, energy=(p,a)=>Math.sqrt(Math.max(0,(p[a+count]-p[a])/count));
function firBounds(input,nom,start,u,eps){
 if(!Number.isInteger(u)||u<0||!Number.isFinite(eps)||eps<0||start-u<H.length-1||start+u+count>=input.length)return null;
 let lo=Infinity,hi=0,blo=Infinity,bhi=0,ilo=Infinity,ihi=0;
 for(let d=-u;d<=u;d++){
  let a=start+d, norms=A.map((_,k)=>energy(input,a-k)),n=energy(nom,a),err=eps*norms.reduce((x,y)=>x+y,0);
  lo=Math.min(lo,Math.max(0,n-err)**2);hi=Math.max(hi,(n+err)**2);
  let mx=norms.map((v,k)=>(A[k]+eps)*v),mn=norms.map((v,k)=>Math.max(0,A[k]-eps)*v),sum=mx.reduce((x,y)=>x+y,0);
  blo=Math.min(blo,Math.max(0,...mn.map((v,k)=>v-(sum-mx[k])))**2);bhi=Math.max(bhi,sum**2);
  // Incorrect incoherent approximation, deliberately omits cross terms.
  ilo=Math.min(ilo,norms.reduce((x,v,k)=>x+(Math.max(0,A[k]-eps)*v)**2,0));
  ihi=Math.max(ihi,norms.reduce((x,v,k)=>x+((A[k]+eps)*v)**2,0));
 }
 return {lo:log(lo),hi:log(hi),mid:log(energy(nom,start)**2),blo:log(blo),bhi:log(bhi),ilo:log(ilo),ihi:log(ihi)};
}
function combine(a,b,c,d){ // (a-b)-(c-d): adjacent-time, two-node log-power contrast
 return {lo:a.lo-b.hi-c.hi+d.lo,hi:a.hi-b.lo-c.lo+d.hi,mid:a.mid-b.mid-c.mid+d.mid};
}
function lower(q){return Math.max(0,q.lo,-q.hi)}
function features(nodes,decision,epoch){
 const ns=nodes.filter(n=>n.valid&&n.epoch===epoch&&n.expiry>decision&&n.end+n.unc<=decision&&Number.isFinite(n.unc)&&n.unc>=0&&Number.isFinite(n.filter)&&n.filter>=0&&n.unc+(H.length-1)/K<=M&&n.start===-M&&n.p.length===T*L+2*M);
 if(ns.length<3)return null;
 const rows=ns.map(n=>n.bounds);
 if(rows.some(a=>a.some(x=>x===null)))return null;
 let a=[],b=[],upper=[],width=[];
 for(let j=0;j<rows.length;j++)for(let k=j+1;k<rows.length;k++)for(let t=1;t<T;t++){
  let q=combine(rows[j][t],rows[k][t],rows[j][t-1],rows[k][t-1]),v=lower(q);
  check(v<=Math.abs(q.mid)+1e-9,"lower bound <= nominal");a.push(q.mid*q.mid);b.push(v*v);upper.push(Math.max(Math.abs(q.lo),Math.abs(q.hi))**2);width.push(q.hi-q.lo);
 }
 return {nominal:Math.log(1e-6+avg(a)),bounded:Math.log(1e-6+avg(b)),upper:Math.log(1e-6+avg(upper)),width:avg(width),nodes:ns.length};
}
function session(id,mode,label){
 const r=rng(seed+id*1109),moving=label==="motion",npeople=label==="empty"?0:mode==="two"?2:1;
 const people=Array.from({length:npeople},()=>{let a=r.u()*2*Math.PI,s=mode==="slow"?.09:.22+.55*r.u();return {p:[2+6*r.u(),2+6*r.u(),.8+.9*r.u()],v:moving?[s*Math.cos(a),s*Math.sin(a),0]:[0,0,0]}});
 const bg=rx.map(()=>Array.from({length:R*D},(_,i)=>.20+.09*r.u()+.25*g((Math.floor(i/R)-9.5)/1.4)));
 calibration+=5;const calib=bg.map(b=>b.map(x=>Math.max(0,x+.025*r.n())));
 const phase=rx.map(()=>tx.map(()=>2*Math.PI*r.u())), echo=rx.map(()=>tx.map(()=>people.map(()=>2*Math.PI*r.u()))),base=rx.map(()=>tx.map(()=>.14+.15*r.u()));
 const burstPhase=Math.floor(r.u()*5),rows=[];
 for(let e=0;e<2;e++){
  const decision=350,epoch=e,radar=[];
  for(let j=0;j<5;j++){
   if(mode==="dropout"&&(j+e)%3===0)continue;
   tensors++;let sum=0;
   for(let i=0;i<R*D;i++){
    let rr=i%R,dd=Math.floor(i/R),val=bg[j][i]+.10*r.n();
    for(const o of people){const p=o.p.map((x,k)=>x+o.v[k]*e*.4),d=dist(p,rx[j]),vr=p.reduce((s,x,k)=>s+(x-rx[j][k])*o.v[k],0)/d;
     val+=(mode==="weak_radar"?.16:.50)*g((rr+.5-d/.7)/.8)*g((dd-9.5-vr/.2)/.85)}
    if(Math.abs(dd-9.5)>1.5)sum+=Math.max(0,Math.max(0,val)-calib[j][i]-.09);
   }radar.push(sum);
  }
  const nodes=[];
  for(let j=0;j<5;j++){
   if(mode==="dropout"&&(j+e)%3===0)continue;
   const shift=["bounded_edge","fractional_filter","unknown_filter"].includes(mode)?(j%3-1)*.5:mode==="hidden_shift"?(j%3-1)*2.5:0;
   const unc=mode==="wide_unc"?8:["bounded_edge","fractional_filter","unknown_filter"].includes(mode)?.8:0;
   const filter=mode==="unknown_filter"?null:.025;
   const actualFilter=mode==="hidden_filter"?.35:.02;
   let p=[],raw=[],clip=0;
   for(let i=-M;i<T*L+M;i++){
    let power=0;
    for(let n=0;n<K;n++){
     let rel=i+shift+(n+.5)/K,time=e*.4+rel/1000;
     const common=["bounded_edge","hidden_shift","fractional_filter","hidden_filter","unknown_filter"].includes(mode)?((Math.floor(rel/L+burstPhase)%2+2)%2===0?.025:1.55):mode==="common_burst"?((Math.floor(rel/L+burstPhase)%5+5)%5<2?.25:1.35):1;
     const gain=mode==="hidden_gain"&&j%2===0&&i>=T*L/2?1.8:1;
     let re=.025*r.n(),im=.025*r.n();
     for(let k=0;k<2;k++){
      const ap=mode==="moving_source"&&k===0?[2+1.6*Math.sin(time*5),4,1.3]:tx[k];
      let ar=base[j][k]*Math.cos(phase[j][k]),ai=base[j][k]*Math.sin(phase[j][k]);
      for(let q=0;q<people.length;q++){let o=people[q],pos=o.p.map((x,h)=>x+o.v[h]*time),path=dist(pos,ap)+dist(pos,rx[j]),ref=dist(o.p,tx[k])+dist(o.p,rx[j]),ph=echo[j][k][q]-2*Math.PI*(path-ref)/.125,amp=(mode==="weak_sdr"?.003:.065)*Math.exp(-Math.max(0,path-dist(ap,rx[j]))/9);ar+=amp*Math.cos(ph);ai+=amp*Math.sin(ph)}
      if(mode==="moving_source"){let ph=phase[j][k]+2*Math.PI*(2+j*.2)*time;ar+=.065*Math.cos(ph);ai+=.065*Math.sin(ph)}
      const w=common*(mode==="independent_burst"&&k===j%2&&Math.floor(rel/L)%4<2?.13:1),z=Math.floor(r.u()*4);
      re+=w*(z===0?ar:z===1?-ai:z===2?-ar:ai);im+=w*(z===0?ai:z===1?ar:z===2?-ai:-ar);
     }
     const quant=x=>{let z=Math.round(x*gain*32767);clip+=+(z>32767||z< -32768);return Math.max(-32768,Math.min(32767,z))/32767};
     let a=quant(re),b=quant(im);power+=a*a+b*b;raw.push([a,b]);iq++;
    }p.push(power/K);
   }
   const input=prefixEnergy(raw,[[1,0]]),nom=prefixEnergy(raw,H);
   const trueH=H.map(([a,b],k)=>{let ph=.7*j+1.9*k+e;return [a+actualFilter*Math.cos(ph),b+actualFilter*Math.sin(ph)]});
   const truth=prefixEnergy(raw,trueH),bounds=[];
   const u=Math.ceil(unc*K),d=-Math.round(shift*K);
   const stat=byMode[mode]??(byMode[mode]={honest:0,hidden:0,hiddenFailures:0,incoherentMiss:0,incoherentTotal:0});
   for(let t=0;t<T;t++){
    let start=(M+t*L)*K,q=filter===null?null:firBounds(input,nom,start,u,filter);
    bounds.push(q);
    if(!q)continue;
    check(start+d>=H.length-1&&start+d+count< truth.length,"oracle window support");
    let v=log(energy(truth,start+d)**2),ok=v>=q.lo-1e-8&&v<=q.hi+1e-8;
    check(q.mid>=q.lo-1e-8&&q.mid<=q.hi+1e-8,"nominal containment");
    if(Math.abs(d)<=u&&actualFilter<=filter){
     check(ok,"honest complex FIR containment");contained++;stat.honest++;
     check(v>=q.blo-1e-8&&v<=q.bhi+1e-8,"phase-blind triangle containment");blindContained++;
     phaseBlindTotal++;stat.incoherentTotal++;
     if(v<q.ilo-1e-8||v>q.ihi+1e-8){phaseBlindMiss++;stat.incoherentMiss++}
     sharpWidth+=q.hi-q.lo;blindWidth+=q.bhi-q.blo;filterCases++;
    }else{stat.hidden++;if(!ok){hiddenFailures++;stat.hiddenFailures++}}
   }
   nodes.push({p,bounds,unc,filter,valid:clip===0&&mode!=="gap",epoch:mode==="switch"?epoch-1:epoch,expiry:mode==="expired"?300:1000,start:-M,end:T*L+M});
  }
  let f=features(nodes,decision,epoch),rad=radar.length>=3&&mode!=="radar_stale"?avg(radar):null;
  if(["wide_unc","gap","expired","switch","unknown_filter"].includes(mode))check(f===null,"required abstention");
  rows.push({id,mode,y:+moving,rad,f});
 }
 return rows;
}
const partitions=[[],[],[]],banks=[train,train,modes],reps=[3,3,5];
for(let s=0;s<3;s++)for(let m=0;m<banks[s].length;m++)for(let l=0;l<3;l++)for(let i=0;i<reps[s];i++)partitions[s].push(...session(s*100000+m*1000+l*100+i,banks[s][m],labels[l]));
function fit(rows,feat){
 let a=rows.flatMap(r=>{let x=feat(r);return x===null?[]:[{x,y:r.y}]});
 const mu=a[0].x.map((_,i)=>avg(a.map(v=>v.x[i]))),sd=mu.map((x,i)=>Math.max(1e-6,Math.sqrt(avg(a.map(v=>(v.x[i]-x)**2)))));
 const z=a.map(v=>({x:[1,...v.x.map((x,i)=>(x-mu[i])/sd[i])],y:v.y})),w=Array(mu.length+1).fill(0);
 for(let it=0;it<500;it++){let grad=w.map(()=>0);for(let v of z){let err=sig(v.x.reduce((s,x,i)=>s+x*w[i],0))-v.y;for(let i=0;i<w.length;i++)grad[i]+=err*v.x[i]}for(let i=0;i<w.length;i++)w[i]-=.12*(grad[i]/z.length+(i?.02*w[i]:0))}
 return {mu,sd,w,p:x=>x===null?null:sig(w[0]+x.reduce((s,v,i)=>s+w[i+1]*(v-mu[i])/sd[i],0))};
}
const rad=r=>r.rad===null?null:[r.rad],rm=fit(partitions[0],rad),radar=r=>rm.p(rad(r)),pred={radar},params={radar:{mu:rm.mu,sd:rm.sd,w:rm.w}},tuning={};
for(const m of methods){
 const feat=r=>r.rad===null||!r.f?null:[r.rad,r.f[m]],model=fit(partitions[0],feat);
 const blend=(r,a)=>{let p=radar(r),q=model.p(feat(r));return p===null?null:q===null||a===0?p:p+a*(q-p)};
 let choices=[0,.25,.5,.75,1].map(a=>({a,brier:avg(partitions[1].filter(r=>r.rad!==null).map(r=>(blend(r,a)-r.y)**2))})).sort((a,b)=>a.brier-b.brier||a.a-b.a);
 if(m==="nominal"){
  // Same fitted candidate, same full weight. Neither can decrease radar probability.
  // Robust evaluates the worst score over the admissible contrast interval.
  pred.positive_nominal=r=>{let p=radar(r),q=model.p(feat(r));return p===null||q===null?p:Math.max(p,q)};
  pred.positive_robust=r=>{let p=radar(r);if(p===null||!r.f)return p;
   const x=model.w[2]>=0?r.f.bounded:r.f.upper;
   const q=model.p([r.rad,x]);return Math.max(p,q)};
 }
 tuning[m]=choices;params[m]={mu:model.mu,sd:model.sd,w:model.w};
 pred[m]=r=>blend(r,choices[0].a);pred[m+"_full"]=r=>blend(r,1);
 for(const r of partitions[2])if(!r.f||r.rad===null){check(pred[m](r)===radar(r)&&pred[m+"_full"](r)===radar(r),"fallback");fallback++}
}
function metric(rows,p){
 let tp=0,fp=0,fn=0,tn=0,n=0,brier=0;
 for(let r of rows){let q=p(r);if(q===null)continue;check(Number.isFinite(q)&&q>=0&&q<=1,"probability");n++;brier+=(q-r.y)**2;if(q>=.5){if(r.y)tp++;else fp++}else if(r.y)fn++;else tn++}
 return {n,tp,fp,fn,tn,f1:2*tp+fp+fn?2*tp/(2*tp+fp+fn):null,brier:n?brier/n:null};
}
const test=partitions[2];
for(const r of test){
 const p=radar(r),a=pred.positive_nominal(r),b=pred.positive_robust(r);
 if(p===null||!r.f){check(a===p&&b===p,"positive fallback");robustFallback++}
 else{check(b>=p&&a>=p&&b<=a+1e-12,"positive worst score ordering");
  check(r.f.bounded<=r.f.nominal+1e-9&&r.f.nominal<=r.f.upper+1e-9,"contrast enclosure");contrastContainment++;
  robustAccepted+=+(b>p);positiveAccepted+=+(a>p);
 }
}
const groups={all:test,...Object.fromEntries(modes.map(m=>[m,test.filter(r=>r.mode===m)]))};
const results=Object.fromEntries(Object.entries(groups).map(([m,rows])=>[m,{coverage:rows.filter(r=>r.rad!==null&&r.f).length,metrics:Object.fromEntries(Object.entries(pred).map(([k,p])=>[k,metric(rows,p)]))}]));
const usable=test.filter(r=>r.rad!==null),ids=[...new Set(usable.map(r=>r.id))],cluster=ids.map(id=>usable.filter(r=>r.id===id)),bs=rng(seed+987654),ci={};
for(const m of [...methods,"positive_nominal","positive_robust"]){const d=cluster.map(a=>avg(a.map(r=>(pred[m](r)-r.y)**2-(radar(r)-r.y)**2)));let draws=[];for(let k=0;k<1000;k++){let sum=0;for(let i=0;i<d.length;i++)sum+=d[Math.floor(bs.u()*d.length)];draws.push(sum/d.length)}draws.sort((a,b)=>a-b);ci[m]={delta:avg(d),lo:draws[25],hi:draws[974],sessions:d.length}}
// Identical per-sample powers, different phases: two-tap average is 1 or 0.
const constant=Array.from({length:count+3},()=>[1,0]),alternating=constant.map((_,i)=>[i%2?-1:1,0]);
check(energy(prefixEnergy(constant,[[.5,0],[.5,0]]),2)===1,"constructive example");
check(energy(prefixEnergy(alternating,[[.5,0],[.5,0]]),2)===0,"destructive example");
const q=combine({lo:0,hi:2,mid:1},{lo:0,hi:2,mid:1},{lo:0,hi:2,mid:1},{lo:0,hi:2,mid:1});check(lower(q)===0,"overlap uncertainty");check(lower({lo:2,hi:3})===2&&lower({lo:-3,hi:-2})===2,"signed bound");
return {seed,L,T,M,K,H,phaseBlindMiss,phaseBlindTotal,blindContained,meanIQLogWidth:sharpWidth/filterCases,meanPowerOnlyLogWidth:blindWidth/filterCases,byMode,partitions:partitions.map(a=>a.length/2),banks,tensors,calibration,iq,checks,contained,hiddenFailures,fallback,robustFallback,robustAccepted,positiveAccepted,contrastContainment,tuning,params,ci,results};
}
console.log(JSON.stringify(experiment(),null,2));
