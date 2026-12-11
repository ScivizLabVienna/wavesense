// Paired radar tensor + synthetic SDR I/Q-power fusion. Parent blob 2df4a553beb339e117a22a86529a7e05ae15e93a.
// Reference nuisance projection ablation, derived from tensor-range-association.mjs blob 81af3640ab0dc1fa094d396c622bee080ab7aece
// Tensor-derived range-profile pursuit and association ablation. Synthetic only.
// Derived from joint-cost-ablation.mjs blob 9c4a1ba3f2125029c4658705b86421726ec24eb7 and background-pursuit-tracking.mjs blob e593aebc6a5dc6c43706bbbe85ce9c852f98cc65; planar range-profile variant, not the original 3D pursuit.
// Mixed-band power without an independent source monitor. Derived from paired-iq-tracking.mjs blob 82b5a602b24996edd141c5d5080934d9f27c67f3
// Factorial ablation: same radar transform, map, weight and detector for all policies.
// Inherited synthetic engine from mixed-iq-contrast-tracking.mjs blob c1397888048646171723f9a53d6fcfe7be07543f.
// No hardware data; no source decoding, no transmission. Run with Node 22.
function experiment(baseSeed,guard){
const gate=guard==="eligibleUncapped"||guard==="eligibleCapped";
const cap=guard==="allCapped"||guard==="eligibleCapped";
const R=16,D=20,dr=.7,dv=.2,dt=.25,F=48,reps=2,refs=[2,5,8],sensors=[[0,0],[10,0],[10,10],[0,10],[5,0]],modes=["stationary","crossing","parallel","dropout","emptyClutter","weakCrossing","noReference","gainStep","badGeometry","switching","lateClock","nodeGain","sourceShift","commonGainEmpty"],methods=[guard==="sdrOnly"?"position":"rangeOnly"];
let assertions=0,tensors=0,backgroundTensors=0,packets=0,alternativeClaims=0,mergedSelections=0,jointSelections=0;const ck=(b,m)=>{assertions++;if(!b)throw Error(m)};
const norm=a=>Math.hypot(...a),sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
function rng(seed){let s=seed;const u=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)+.5)/4294967296;return{u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}}
function add(a,r,d,amp){for(let j=Math.max(0,Math.floor(r)-3);j<=Math.min(R-1,Math.ceil(r)+3);j++)for(let k=Math.max(0,Math.floor(d)-3);k<=Math.min(D-1,Math.ceil(d)+3);k++)a[j*D+k]+=amp*Math.exp(-.5*((j-r)**2/.58**2+(k-d)**2/.78**2))}
function peak(a,lo,hi){
 let r=-1,d=-1,best=-Infinity;
 for(let j=Math.max(1,lo);j<=Math.min(R-2,hi);j++)for(let k=1;k<D-1;k++)if(a[j*D+k]>best){best=a[j*D+k];r=j;d=k}
 if(best<.19||r<0||d===1||d===D-2)return null;
 function interp(l,c,h){if(Math.min(l,c,h)<=0)return null;let x=Math.log(l),y=Math.log(c),z=Math.log(h),den=x-2*y+z;if(den>=-.15)return null;let off=.5*(x-z)/den;return Math.abs(off)<=.5?off:null}
 let ro=interp(a[(r-1)*D+d],best,a[(r+1)*D+d]),vo=interp(a[r*D+d-1],best,a[r*D+d+1]);
 return ro===null||vo===null?null:{r:(r+ro+.5)*dr,v:(d+vo-9.5)*dv,key:r*D+d};
}
// Strict 8-neighbor local maxima, with the same log-quadratic fit as peak().
function peaks(a){
 const out=[];
 for(let j=1;j<R-1;j++)for(let k=2;k<D-2;k++){
  const c=a[j*D+k];if(c<.19)continue;
  let strict=true;
  for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)if((u||v)&&a[(j+u)*D+k+v]>=c)strict=false;
  if(!strict)continue;
  function fit(l,c,h){if(Math.min(l,c,h)<=0)return null;let x=Math.log(l),y=Math.log(c),z=Math.log(h),den=x-2*y+z;if(den>=-.15)return null;let off=.5*(x-z)/den;return Math.abs(off)<=.5?off:null}
  const ro=fit(a[(j-1)*D+k],c,a[(j+1)*D+k]),vo=fit(a[j*D+k-1],c,a[j*D+k+1]);
  if(ro!==null&&vo!==null)out.push({r:(j+ro+.5)*dr,v:(k+vo-9.5)*dv,key:j*D+k});
 }
 return out;
}
// Exact per-receiver partition: unmatched, singleton or (optional) pair sharing one peak.
// Group edge uses mean cost + 0.5 ambiguity surcharge, never two independent claims.
function partition(rows,allowMerge){
 let best={c:Infinity,groups:0,used:0};
 function walk(mask,keys,c,groups,used){
  if(c>=best.c)return;
  let i=rows.findIndex((_,j)=>!(mask&(1<<j)));
  if(i<0){best={c,groups,used};return}
  walk(mask|1<<i,keys,c+2.5,groups,used);
  for(const z of rows[i].options)if(!keys.has(z.key)){
   keys.add(z.key);
   walk(mask|1<<i,keys,c+z.c,groups,used+1);
   if(allowMerge)for(let j=i+1;j<rows.length;j++)if(!(mask&(1<<j))){
    const q=rows[j].options.find(q=>q.key===z.key);
    if(q&&Math.abs(rows[i].r-rows[j].r)<=.7&&Math.abs(rows[i].v-rows[j].v)<=.2)
      walk(mask|1<<i|1<<j,keys,c+(z.c+q.c)/2+.5,groups+1,used+1);
   }
   keys.delete(z.key);
  }
 }
 walk(0,new Set(),0,0,0);return best;
}
const row=(r,v,options)=>({r,v,options});
const o=(key,c)=>({key,c});
ck(partition([row(4,0,[o(1,.1),o(2,.8)]),row(4,0,[o(1,.2)])],false).c===1,"alternate peak");
ck(partition([row(4,0,[o(1,.1)]),row(4.1,.1,[o(1,.1)])],true).groups===1,"merge allowed");
ck(partition([row(4,0,[o(1,.1)]),row(4.1,.4,[o(1,.1)])],true).groups===0,"merge velocity gate");
ck(partition([row(4,0,[])],true).c===2.5,"explicit miss");
function calibration(a,time){
 const obs=refs.map(j=>{const p=peak(a,j-1,j+1);return p&&{r:p.r-(j+.5)*dr,v:p.v}});
 const agrees=(p,q)=>p&&q&&Math.abs(p.r-q.r)<=.14&&Math.abs(p.v-q.v)<=.045;
 const pairs=[[0,1],[0,2],[1,2]].filter(([i,j])=>agrees(obs[i],obs[j]));
 const selected=pairs.length===3?obs:pairs.length===1?pairs[0].map(i=>obs[i]):null;
 if(!selected)return null;
 const mean=k=>selected.reduce((s,p)=>s+p[k],0)/selected.length;
 const v=mean("v"),r=mean("r"),spread=Math.max(...selected.map(p=>Math.abs(p.v-v)));
 return {v,r,spread,n:selected.length,time};
}
function geom(p,i){const a=sub(p,sensors[i]),r=Math.hypot(...a,0.2);return{r,u:a.map(x=>x/r)}}
function originalTruth(mode,t,rep){
 if(mode==="emptyClutter"||mode==="commonGainEmpty")return [];
 if(mode==="stationary")return [{id:1,p:[3.7+.13*(rep%4),5.5],v:[0,0]}];
 if(mode==="equalRange")return [{id:1,p:[3.8,3+.35*t],v:[0,.35]},{id:2,p:[6.2,7-.35*t],v:[0,-.35]}];
 if(mode==="parallel")return [{id:1,p:[2.1+.44*t,4.4],v:[.44,0]},{id:2,p:[2.1+.44*t,5.25],v:[.44,0]}];
 const y=4.8+.08*(rep%4);
 return [{id:1,p:[2.1+.48*t,y],v:[.48,0]},{id:2,p:[7.9-.48*t,y+.35+(rep%3)*.14],v:[-.48,0]}];
}
// Independently varied paths and surveyed sensor positions, still synthetic.
function truthAt(mode,t,rep){
 const a=originalTruth(mode,t*(.85+.05*rep),rep),theta=(rep-2.5)*.11,c=Math.cos(theta),s=Math.sin(theta),rate=.85+.05*rep;
 return a.map(q=>{const [x,y]=q.p.map(z=>z-5),[u,v]=q.v;
 return {id:q.id,p:[5+c*x-s*y,5+s*x+c*y],v:[rate*(c*u-s*v),rate*(s*u+c*v)]}});
}
function profiles(maps){return maps.map(a=>a&&Array.from({length:R},(_,j)=>a.slice(j*D,(j+1)*D).reduce((s,x)=>s+x,0)))}
// Fixed known reference gate nuisance subspace. Apply the same linear transform
// to residuals and target atoms; never infer reference contamination from truth.
// Width .58 is a simulator assumption, not a measured point spread function.
// Anonymous synthetic separable sources, geometry assumed calibrated.
const tx=[[0,5],[10,5]];
const feature=(p,i,k,shift=0)=>{const a=tx[k],b=sensors[i],c=[b[0]+shift,b[1]-shift*.5];return 3*Math.exp(-Math.max(0,norm(sub(p,a))+norm(sub(p,c))-norm(sub(a,c)))/.85)};
// One mixed observation per node, no per-source channels or simultaneous monitor.
// The calibration map assumes fixed anonymous mixture weights learned offline;
// the simulator supplies these nominal weights, not a measured capability.
const weight=i=>.35+.07*i;
const mixedFeature=(p,i)=>-10*Math.log10(weight(i)*10**(-feature(p,i,0)/10)+(1-weight(i))*10**(-feature(p,i,1)/10));
function mixedPower(rand,db0,db1){
 let p=0;const a=10**(db0/20),b=10**(db1/20);
 for(let n=0;n<128;n++){
  const u=2*Math.PI*rand.u(),v=2*Math.PI*rand.u();
  const I=a*Math.cos(u)+b*Math.cos(v)+.055*rand.n();
  const Q=a*Math.sin(u)+b*Math.sin(v)+.055*rand.n();
  p+=I*I+Q*Q;
 }
 return 10*Math.log10(Math.max(1e-12,p/128));
}
const quality={blocks:0,calibrationBlocks:0,available:0,eligible:0,fallback:0,epochs:0};
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const center=a=>a.length?a.map(v=>v-mean(a)):[];
function eligible(z,t){return z.end+z.clock<=t&&t-z.end+z.clock<=.27&&z.clock<=.04&&!z.gap&&z.calibrated&&z.epoch===0;}
function sdrFrame(mode,t,rep,rand,base){
 const all=[];quality.epochs++;
 for(let i=0;i<5;i++){
  const acq=t-.055-.12*rand.u(),affected=t>=4&&t<8;
  if(mode==="noReference"||rand.u()<.13)continue;
  const gain=(mode==="gainStep"||mode==="commonGainEmpty")&&affected?3.5:0;
  const nodeGain=mode==="nodeGain"&&affected&&i<2?3.5:0;
  const shift=mode==="badGeometry"?1.5:0,clock=mode==="lateClock"&&affected?.18:.015;
  const source0=mode==="sourceShift"&&affected?5:mode==="switching"&&affected?-18:.25*Math.sin(t*.7);
  const source1=.25*Math.sin(t*.4+.8);
  const att=k=>truthAt(mode,acq,rep).reduce((a,q)=>a+feature(q.p,i,k,shift),0);
  const y=base[i]-mixedPower(rand,10*Math.log10(weight(i))+source0+gain+nodeGain-att(0),10*Math.log10(1-weight(i))+source1+gain+nodeGain-att(1));
  quality.blocks++;quality.available++;
  // Declared switching invalidates the calibration epoch; hidden sourceShift and nodeGain do not.
  const z={i,k:0,y,end:acq,clock,gap:rand.u()<.04,calibrated:true,epoch:mode==="switching"&&affected?1:0};
  if(eligible(z,t))quality.eligible++;
  all.push(z);
 }
 let links=gate?all.filter(z=>eligible(z,t)):all;
 if(guard==="plain")links=[];
 // No common-mode contrast with fewer than three contemporaneous eligible nodes.
 if(links.length<3)links=[];
 if(guard!=="plain"&&!links.length)quality.fallback++;
 return links;
}
ck(center([1,2,3]).every((v,i)=>Math.abs(v-center([5,6,7])[i])<1e-12),"common shift invariance");
ck(Math.abs(center([1,2,3]).reduce((a,b)=>a+b,0))<1e-12,"zero mean");
ck(!eligible({end:1,clock:.1,gap:false,calibrated:true,epoch:0},1.05),"future support rejected");
ck(!eligible({end:0,clock:0,gap:false,calibrated:true,epoch:0},1),"expired rejected");
ck(!eligible({end:.9,clock:.01,gap:false,calibrated:true,epoch:1},1),"configuration mismatch rejected");
const basis=[];
for(const r of refs)for(const kind of [0,1]){
 let q=Array.from({length:R},(_,j)=>Math.exp(-.5*((j-r)/.58)**2)*(kind?(j-r):1));
 for(const b of basis){const c=dot(q,b);q=q.map((v,j)=>v-c*b[j]);}
 const n=norm(q);ck(n>1e-6,"reference basis independent");basis.push(q.map(x=>x/n));
}
function transform(a){
 return a.slice(); // Identical radar transform for every arm.

}
for(const b of basis)ck(guard!=="project"||norm(transform(b))<1e-10,"nuisance removed");
const probe=Array.from({length:R},(_,j)=>Math.sin(j));
ck(norm(transform(probe))<=norm(probe)+1e-10,"nonexpansive");
ck(norm(sub(transform(transform(probe)),transform(probe)))<1e-10,"idempotent");
function dictionary(){
 const atoms=[];
 for(let x=.25;x<10;x+=.5)for(let y=.25;y<10;y+=.5){
  const p=[x,y],w=sensors.map((_,i)=>{const g=geom(p,i),r=g.r/dr-.5,amp=(5/Math.max(3,g.r))**2;return Array.from({length:R},(_,j)=>g.r<=10&&g.r>.15?amp*Math.exp(-.5*((j-r)/.68)**2):0)});
  atoms.push({p,w:w.map(transform),sdr:sensors.map((_,i)=>[mixedFeature(p,i)])});
 }
 return atoms;
}
// Range-integrated signed residual after independent empty baseline, no truth positions,
// target count, velocity, labels, or future frames. Greedy positive scalar projections.
function detect(maps,bg,atoms,links=[]){
 const obs=profiles(maps),res=obs.map((a,i)=>a&&transform(a.map((v,j)=>v-bg[i][j])));
 if(guard!=="sdrOnly"&&res.filter(Boolean).length<3)return [];
 if(guard==="sdrOnly"&&links.length<3)return [];
 const transformSDR=v=>v;
 const sr=transformSDR(links.map(z=>z.y));
 const energy=()=>res.reduce((s,a)=>s+(a?a.reduce((z,v)=>z+v*v,0):0),0);
 const out=[];
 for(let it=0;it<4;it++){
  let best=null,red=0,alpha=0,bestScore=-Infinity;
  for(const a of atoms){
   if(out.some(d=>norm(sub(d.p,a.p))<.8))continue;
   let c=0,n2=0,support=0;
   for(let i=0;i<5;i++)if(res[i]){
    let ci=0,ni=0;
    for(let j=0;j<R;j++){ci+=a.w[i][j]*res[i][j];ni+=a.w[i][j]**2;}
    c+=ci;n2+=ni;
    if(ni>0&&ci/Math.sqrt(ni)>.15)support++;
   }
   if(guard!=="sdrOnly"&&(support<3||n2===0||c/n2<.18))continue;
   const reduction=n2?c*c/n2:0;
   if(guard!=="sdrOnly"&&Math.sqrt(reduction)<.65)continue;
   const w=transformSDR(links.map(z=>a.sdr[z.i][z.k]));
   const scores=w.map((v,j)=>2*sr[j]*v-v*v);
   const groups=tx.map((_,k)=>scores.filter((_,j)=>links[j].k===k)).filter(x=>x.length);
   const sg=groups.length?groups.reduce((u,g)=>u+g.reduce((a,b)=>a+b,0)/g.length,0)/groups.length:0;
   const score=reduction+(guard==="plain"?0:.8*(cap?Math.max(-2,Math.min(2,sg)):sg));
   if(score>bestScore){best=a;red=reduction;alpha=n2?c/n2:0;bestScore=score;}
  }
  if(!best||(guard==="sdrOnly"&&bestScore<.65))break;
  const before=energy();
  if(guard!=="sdrOnly"){
  for(let i=0;i<5;i++)if(res[i])for(let j=0;j<R;j++)res[i][j]-=alpha*best.w[i][j];
  ck(Math.abs(before-energy()-red)<1e-7*Math.max(1,before),"pursuit residual energy identity");
  }
  const sw=transformSDR(links.map(z=>best.sdr[z.i][z.k]));for(let j=0;j<links.length;j++)sr[j]-=sw[j];
  out.push({p:best.p.slice(),radials:[],alts:[]});
 }
 return out;
}
ck(detect(Array(5).fill(null),Array(5).fill(null),[]).length===0,"no observation no detections");
function assign(a,b,cost,gate){
 let best={n:-1,c:Infinity,pairs:[]};
 function walk(i,mask,n,c,pairs){
  if(i===a.length){if(n>best.n||n===best.n&&c<best.c)best={n,c,pairs:pairs.slice()};return}
  walk(i+1,mask,n,c,pairs);
  for(let j=0;j<b.length;j++)if(!(mask&(1<<j))){const z=cost(a[i],b[j]);if(z<=gate){pairs.push([i,j]);walk(i+1,mask|1<<j,n+1,c+z,pairs);pairs.pop()}}
 }
 walk(0,0,0,0,[]);return best.pairs;
}
// Both ablations retain identical range gate, peak extraction, reference validity,
// missed-peak cost and partition enumeration. Only the predicted-state cost changes.
function peakCost(mode,ve,vvar,re){return (mode==="rangeOnly"?0:Math.min(4,ve*ve/vvar))+(mode==="dopplerOnly"?0:re*re/.6**2)}
ck(peakCost("rangeOnly",100,1,0)===0,"range cost velocity invariant");
ck(peakCost("dopplerOnly",0,1,100)===0,"doppler cost range invariant after gate");
ck(Math.abs(peakCost("joint",1,2,.6)-1.5)<1e-12,"combined cost");
function makeTracker(mode){
 let tracks=[],next=1,last=null,usedRadials=0,staleUsed=0;
 function pred(a,h){return [a[0]+h*a[1],a[1],a[2]+2*h*a[3]+h*h*a[4]+.64*h**4/4,a[3]+h*a[4]+.64*h**3/2,a[4]+.64*h*h]}
 function upd(a,z){const e=z-a[0],s=a[2]+.32**2,k=a[2]/s,l=a[3]/s;return[a[0]+k*e,a[1]+l*e,(1-k)*a[2],(1-k)*a[3],a[4]-l*a[3]]}
 const pos=t=>t.a.map(a=>a[0]);
 function jointCost(pairs,ds,time){
  if(!pairs.length)return {c:0,groups:0,used:0};
  let c=0,n=0,groups=0,used=0;
  for(let i=0;i<5;i++){
   let active=false;
   const rows=pairs.map(([ti,di])=>{
    const t=tracks[ti],d=ds[di], packet=d.alts[i];
    if(!packet)return row(Infinity,Infinity,[]);
    const {time:acq,cal,peaks}=packet,age=acq-cal.time,lag=time-acq;
    if(age>.26||age<0)return row(Infinity,Infinity,[]);
    active=true;
    const vel=t.a.map(a=>a[1]),g=geom(t.a.map(a=>a[0]-lag*a[1]),i),gd=geom(d.p,i),v=dot(g.u,vel);
    const vvar=g.u.reduce((s,u,k)=>s+u*u*t.a[k][4],0);
    const extra=.16**2+cal.spread**2+(cal.n===2?.12**2:0)+(.4*age)**2+(.8*lag)**2+(.32*norm(vel)/Math.max(g.r,.5))**2;
    const options=peaks.filter(z=>Math.abs(z.r-cal.r-gd.r)<.7).map(z=>o(z.key,peakCost(mode,z.v-cal.v-v,.065**2+vvar+extra,z.r-cal.r-g.r)));
    return row(g.r,v,options);
   });
   if(!active)continue;
   const a=partition(rows,mode==="merged");c+=a.c;groups+=a.groups;used+=a.used;n++;
  }
  return {c:n?1.5*c/n:0,groups,used};
 }
 function jointAssign(ds,time){
  let best={n:-1,c:Infinity,pairs:[],groups:0,used:0};
  function walk(i,mask,pc,pairs){
   if(i===tracks.length){
    if(pairs.length<best.n)return;
    const z=jointCost(pairs,ds,time),c=pc+z.c;
    if(pairs.length>best.n||c<best.c)best={n:pairs.length,c,pairs:pairs.slice(),groups:z.groups,used:z.used};
    return;
   }
   walk(i+1,mask,pc,pairs);
   for(let j=0;j<ds.length;j++)if(!(mask&(1<<j))){
    const t=tracks[i],e=sub(ds[j].p,pos(t)),v=e.reduce((s,x,k)=>s+x*x/(t.a[k][2]+.32**2),0);
    if(norm(e)>1.5||v>9.21)continue;
    pairs.push([i,j]);walk(i+1,mask|1<<j,pc+v,pairs);pairs.pop();
   }
  }
  walk(0,0,0,[]);
  jointSelections+=best.used;mergedSelections+=best.groups;
  ck(mode==="merged"||best.groups===0,"no groups in joint");
  return best.pairs;
 }
 function pen(t,d,time){
  if(mode==="position")return 0;
  let sum=0,n=0;
  for(const z of d.radials.filter(z=>mode!=="exclusive"||z.exclusive).filter(z=>mode!=="abstain"||z.unique)){
   const age=z.time-z.cal.time,lag=time-z.time;
   if(mode!=="nominal"&&(age>.26||age<0))continue;
   const predicted=t.a.map(a=>a[0]-lag*a[1]),g=geom(predicted,z.i),v=t.a.map(a=>a[1]);
   const e=z.v-z.cal.v-dot(g.u,v);
   const vvar=g.u.reduce((s,u,k)=>s+u*u*t.a[k][4],0);
   // Heuristic conservative floor, not inferred probability. Within-receiver
   // reference agreement cannot exclude common contamination.
   const extra=mode!=="nominal"?.16**2+z.cal.spread**2+(z.cal.n===2?.12**2:0)+(.4*age)**2+(.8*lag)**2+(.32*norm(v)/Math.max(g.r,.5))**2:0;
   sum+=Math.min(4,e*e/(.065**2+vvar+extra));n++;
  }
  // Average instead of accumulating independent likelihoods across receivers.
  return n?1.5*sum/n:0;
 }
 return {step(ds,time,observe){
  ck(last===null||time>last,"monotonic");const h=last===null?0:time-last;last=time;
  tracks=tracks.filter(t=>time-t.seen<=.76);for(const t of tracks)t.a=t.a.map(a=>pred(a,h));
  if(observe){
   const pairs=(["joint","rangeOnly","dopplerOnly"].includes(mode))?jointAssign(ds,time):assign(tracks,ds,(t,d)=>{const e=sub(d.p,pos(t)),v=e.reduce((s,x,i)=>s+x*x/(t.a[i][2]+.32**2),0);return norm(e)>1.5||v>9.21?Infinity:v+pen(t,d,time)},20);
   const used=new Set();
   for(const [i,j] of pairs){const t=tracks[i],d=ds[j];used.add(j);t.a=t.a.map((a,k)=>upd(a,d.p[k]));t.seen=time;t.hits++;
    if(mode==="uncertainty")for(const z of d.radials.filter(z=>mode!=="exclusive"||z.exclusive).filter(z=>mode!=="abstain"||z.unique)){const age=z.time-z.cal.time;if(mode!=="nominal"&&(age>.26||age<0))continue;usedRadials++;staleUsed+=+(age>.26)}
   }
   for(let j=0;j<ds.length;j++)if(!used.has(j))tracks.push({id:next++,a:ds[j].p.map(x=>[x,0,.32**2,0,1.5**2]),seen:time,hits:1});
  }
  for(const t of tracks)for(const a of t.a)ck(a.every(Number.isFinite)&&a[2]>=0&&a[4]>=0,"valid covariance diagonal");
  return tracks.filter(t=>t.hits>=2).map(t=>({id:t.id,p:pos(t),v:t.a.map(a=>a[1]),coast:t.seen<time}));
 },stats:()=>({usedRadials,staleUsed})};
}
const metric=()=>({tp:0,fp:0,fn:0,truth:0,stationary:0,stationaryTP:0,dropoutTruth:0,dropoutTP:0,idChanges:0,fragmentations:0,velocitySE:0,ghostCoast:0,usedRadials:0,staleUsed:0});
const result={},seeds=[],claims={},sceneMetrics=[],detectorStats={tp:0,fp:0,fn:0,frames:0};
for(let mi=0;mi<modes.length;mi++){
 const mode=modes[mi];claims[mode]={total:0,sharedGroups:0,sharedClaims:0,exclusiveKept:0,abstainKept:0};result[mode]=Object.fromEntries(methods.map(m=>[m,metric()]));
 for(let rep=0;rep<reps;rep++){
 const seed=baseSeed+10007*mi+137*rep,rand=rng(seed),offsets=sensors.map(()=>.08*rand.n());seeds.push({mode,rep,seed});
 const nominal=[[0,0],[10,0],[10,10],[0,10],[5,0]];
 for(let i=0;i<5;i++)sensors[i]=nominal[i].map(x=>clamp(x+.5*(rand.u()-.5),0,10));
 const atoms=dictionary(),bg=Array.from({length:5},()=>Array(R).fill(0));
 // Baseline acquired independently before target entry, same nominal reference reflectors.
 // Background calibration is idealized; no live data.
 for(let k=0;k<12;k++)for(let i=0;i<5;i++){
  const a=Array.from({length:R*D},()=>Math.max(0,.05+.025*rand.n()));
  for(const j of refs)add(a,j,9.5+offsets[i]/dv,.8+.4*rand.u());
  const profile=profiles([a])[0];for(let j=0;j<R;j++)bg[i][j]+=profile[j]/12;
  backgroundTensors++;
 }
 const layout=sensors.map(x=>x.slice());
 const before=Object.fromEntries(methods.map(m=>[m,{...result[mode][m]}]));
 const srand=rng(seed^0x3249aa),sstates=Array.from({length:5},(_,i)=>mean(Array.from({length:8},()=>{quality.calibrationBlocks++;return mixedPower(srand,10*Math.log10(weight(i)),10*Math.log10(1-weight(i)));})));
 const trackers=Object.fromEntries(methods.map(m=>[m,makeTracker(m)])),history=Object.fromEntries(methods.map(m=>[m,new Map()])),prevMatch=Object.fromEntries(methods.map(m=>[m,new Set()])),cache=Array(5).fill(null);
 for(let f=0;f<F;f++){
  const t=f*dt,truth=truthAt(mode,t,rep),affected=f>=18&&f<30,outage=mode==="dropout"&&affected;
  const maps=Array(5).fill(null),available=Array(5).fill(null);
  for(let i=0;i<5;i++){
   const lag=.025+.16*rand.u(),acq=t-lag;
   if(outage||rand.u()<.12)continue;
   const a=Array.from({length:R*D},()=>Math.max(0,.05+.025*rand.n()));tensors++;
   const db=offsets[i]+.035*Math.sin(t*.4+i)+(mode==="staleStep"&&affected?.28:0),rb=.035*Math.sin(t*.6+i);
   const hide=mode==="staleStep"&&affected;
   if(!hide)for(let j=0;j<3;j++){
    add(a,refs[j]+rb/dr,9.5+db/dv,.8+.4*rand.u());
    if(affected&&(mode==="oneOverlap"&&j===0||mode==="twoOverlap"&&j<2))add(a,refs[j]+rb/dr+.2,9.5+(db+.30)/dv,2.5);
   }
   for(const q of truthAt(mode,acq,rep)){
    // Extended scattering surrogate, varying orientation and weak target.
    const strength=mode==="weakCrossing"&&q.id===2?.35:1,theta=.4*rep+q.id;
    for(const [delta,w] of [[0,.65],[.24,.175],[-.24,.175]]){
     const p=[q.p[0]+delta*Math.cos(theta),q.p[1]+delta*Math.sin(theta)],g=geom(p,i);
     if(g.r>10)continue;
     add(a,g.r/dr-.5+rb/dr,9.5+(dot(g.u,q.v)+db)/dv,.85*w*(5/Math.max(3,g.r))**2*strength);
    }
    // Crude random delayed reflection, not coherent multipath or ray tracing.
    if(rand.u()<.30){const g=geom([clamp(q.p[0]+.9,0,10),clamp(q.p[1]-.6,0,10)],i);if(g.r<=10)add(a,g.r/dr-.5+rb/dr,9.5+(dot(g.u,q.v)+db)/dv,.12*(5/Math.max(3,g.r))**2);}
   }
   if(mode==="emptyClutter"&&affected){const g=geom([4.6,6.2],i);add(a,g.r/dr-.5+rb/dr,9.5+db/dv,.85)}
   maps[i]=a;
   const c=calibration(a,acq);if(c)cache[i]=c;const cal=cache[i];
   if(!cal||acq-cal.time>1.01)continue;
   ck(cal.time<=acq&&acq<=t,"causal timestamps");packets++;
   available[i]={time:acq,cal,peaks:peaks(a)};
  }
  const links=sdrFrame(mode,t,rep,srand,sstates);
  const ds=detect(maps,bg,atoms,links);
  if(guard!=="plain"&&!links.length){const plain=detect(maps,bg,atoms,[]);ck(JSON.stringify(ds)===JSON.stringify(plain),"empty SDR deterministic fallback");}
  const detPairs=assign(truth,ds,(a,b)=>norm(sub(a.p,b.p)),.75);
  detectorStats.frames++;detectorStats.tp+=detPairs.length;detectorStats.fp+=ds.length-detPairs.length;detectorStats.fn+=truth.length-detPairs.length;
  for(const d of ds)for(let i=0;i<5;i++)if(guard!=="sdrOnly"&&available[i]){
   d.alts[i]=available[i];
   alternativeClaims+=available[i].peaks.filter(z=>Math.abs(z.r-available[i].cal.r-geom(d.p,i).r)<.7).length;
  }
  for(const m of methods){
   const q=result[mode][m],out=trackers[m].step(ds,t,maps.some(Boolean));
   const pairs=assign(truth,out,(a,b)=>norm(sub(a.p,b.p)),.75);
   q.truth+=truth.length;q.tp+=pairs.length;q.fn+=truth.length-pairs.length;q.fp+=out.length-pairs.length;
   if(mode==="stationary"){q.stationary+=truth.length;q.stationaryTP+=pairs.length}
   if(outage){q.dropoutTruth+=truth.length;q.dropoutTP+=pairs.length}
   const matched=new Set(),h=history[m],po=prevMatch[m],used=new Set();
   for(const [i,j] of pairs){let id=truth[i].id,tr=out[j];matched.add(id);used.add(j);
    if(h.has(id)&&h.get(id)!==tr.id)q.idChanges++;
    if(h.has(id)&&!po.has(id))q.fragmentations++;
    h.set(id,tr.id);q.velocitySE+=norm(sub(tr.v,truth[i].v))**2;
   }
   q.ghostCoast+=out.filter((x,j)=>x.coast&&!used.has(j)).length;prevMatch[m]=matched;
  }
 }
 for(const m of methods){const s=trackers[m].stats(),q=result[mode][m];q.usedRadials+=s.usedRadials;q.staleUsed+=s.staleUsed}
 const by=Object.fromEntries(methods.map(m=>[m,Object.fromEntries(Object.keys(before[m]).map(k=>[k,result[mode][m][k]-before[m][k]]))]));
 for(const q of Object.values(by))ck(q.tp+q.fn===q.truth,"scene accounting");
 sceneMetrics.push({mode,rep,seed,layout,by});
 }
}
for(const by of Object.values(result))for(const q of Object.values(by)){ck(q.tp+q.fn===q.truth,"truth accounting");q.precision=q.tp+q.fp?q.tp/(q.tp+q.fp):null;q.recall=q.truth?q.tp/q.truth:null;q.f1=2*q.tp+q.fp+q.fn?2*q.tp/(2*q.tp+q.fp+q.fn):null;q.velocityRMSE=q.tp?Math.sqrt(q.velocitySE/q.tp):null}
for(const by of Object.values(result))for(const m of methods)ck(by[m].staleUsed===0,"stale excluded");
for(const c of Object.values(claims)){ck(c.total===c.sharedClaims+c.abstainKept,"claim accounting");ck(c.exclusiveKept===c.sharedGroups+c.abstainKept,"exclusive accounting")}
return {scope:"synthetic tensor-derived planar tracking; no hardware",parameters:{R,D,dr,dv,dt,F,reps,refs,gridStep:.5,matchRadius:.75,seedRule:"baseSeed+10007*modeIndex+137*rep",baseSeed},scenes:seeds.length,tensors,backgroundTensors,detectorStats,quality,packets,assertions,alternativeClaims,jointSelections,mergedSelections,seeds,claims,result,sceneMetrics};
}

// Fresh paired simulation bank; no tuning on these outcomes.
function run(){
 const variants=["plain","allUncapped","allCapped","eligibleUncapped","eligibleCapped"],banks=Object.fromEntries(variants.map(g=>[g,experiment(61211691,g)]));
 const keys=["tp","fp","fn","idChanges","fragmentations","ghostCoast","velocitySE","stationary","stationaryTP","dropoutTruth","dropoutTP"];
 function total(scenes){const q=Object.fromEntries(keys.map(k=>[k,0]));for(const s of scenes)for(const k of keys)q[k]+=(s.by.rangeOnly??s.by.position)[k];return {...q,precision:q.tp/(q.tp+q.fp),recall:q.tp/(q.tp+q.fn),f1:2*q.tp/(2*q.tp+q.fp+q.fn),velocityRMSE:Math.sqrt(q.velocitySE/q.tp)}}
 const aggregate=Object.fromEntries(variants.map(g=>[g,total(banks[g].sceneMetrics)]));
 const a=banks.plain;
 for(const g of variants){const b=banks[g];if(JSON.stringify(a.seeds)!==JSON.stringify(b.seeds)||a.tensors!==b.tensors||a.backgroundTensors!==b.backgroundTensors||a.quality.blocks!==b.quality.blocks||a.quality.calibrationBlocks!==b.quality.calibrationBlocks)throw Error("paired bank mismatch");}
 const groups=Object.values(Object.groupBy(a.sceneMetrics.map((s,i)=>({mode:s.mode,i})),s=>s.mode));
 let state=743201;const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)+.5)/4294967296;
 const draws=Object.fromEntries(variants.slice(1).map(g=>[g,[]]));
 for(let k=0;k<2000;k++){
  const ix=groups.flatMap(g=>g.map(()=>g[Math.floor(rand()*g.length)].i)),base=total(ix.map(i=>a.sceneMetrics[i])).f1;
  for(const g of variants.slice(1))draws[g].push(total(ix.map(i=>banks[g].sceneMetrics[i])).f1-base);
 }
 const intervals=Object.fromEntries(Object.entries(draws).map(([g,d])=>{d.sort((a,b)=>a-b);return [g,[d[50],d[1949]]]}));
 const effects={capAll:aggregate.allCapped.f1-aggregate.allUncapped.f1,capEligible:aggregate.eligibleCapped.f1-aggregate.eligibleUncapped.f1,gateUncapped:aggregate.eligibleUncapped.f1-aggregate.allUncapped.f1,gateCapped:aggregate.eligibleCapped.f1-aggregate.allCapped.f1};
 const regime=Object.fromEntries(groups.map(g=>[g[0].mode,Object.fromEntries(variants.map(v=>[v,total(g.map(x=>banks[v].sceneMetrics[x.i]))]))]));
 const noRef=regime.noReference;for(const v of variants)if(JSON.stringify(noRef[v])!==JSON.stringify(noRef.plain))throw Error("no-reference output parity");
 return {scope:"synthetic paired radar tensor and mixed single-channel IQ power; no independent source monitor; factorial cap and eligibility",aggregate,effects,intervals,bootstrapSeed:743201,bootstrapDraws:2000,regime,banks:Object.fromEntries(variants.map(v=>{const b=banks[v];return[v,{parameters:b.parameters,scenes:b.scenes,tensors:b.tensors,backgroundTensors:b.backgroundTensors,quality:b.quality,assertions:b.assertions,seeds:b.seeds,sceneMetrics:b.sceneMetrics}]}))};
}
console.log(JSON.stringify(run(),null,2));
