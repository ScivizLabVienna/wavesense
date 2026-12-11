// Iteration 10: unresolved-association guard; synthetic only; parent blob b9371d4c502c4777b65dbd793650cbeeca45fe78
// Iteration 9: causal bounded permutation beam; inherited source blob 9956302df88646562182b8bb40bfef53461d6736; synthetic only.
// Iteration 8: candidate Doppler-grid velocity for association only; derived from e5ccdb59a083e2071912cdb7ebab7d0ff1e472b1. Synthetic only.
// Iteration 7: persistent shared and per-device clock uncertainty; derived from evidence-age-tracking.mjs blob b6012cb8b3cc0903bf596027e63c073957308daf. Synthetic only.
// Iteration 6: evidence-age-aware display expiry; inherited from buffered-event-tracking.mjs blob 330f73e4f836232a9d5e2be8034eccc04e06787e
// Iteration 5: disjoint buffered batches and prediction-only render ticks. Derived from async-tensor-tracking.mjs blob a995632147eedf0aa4580e64ded25b2bff89de28
// Async capture experiment; previous source blob 6444328c5827ff5e4d02990f52217c0d4bdb6461
// Availability-aware coasting ablation on fresh synthetic scenes.
// Derived from background-pursuit-tracking.mjs blob e593aebc6a5dc6c43706bbbe85ce9c852f98cc65. Same detector, same nominal geometry, no new fitted thresholds.
// Synthetic classical tracking benchmark. Original forward model derived from main experiments/temporal-diagnostic.mjs blob 70ce60c08aca3ed67bb19e92c2e4ef7d6676b469. No external code copied.
function makeRoom(seed){
let rng=seed;
const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return(rng+.5)/4294967296};
const gauss=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
const R=16,D=20,dr=.7,dv=.2,step=.35, maxRange=10;
const sensors=seed%2===0?[[.4,.3,1.0],[9.6,.4,1.3],[9.8,9.5,1.0],[.4,9.6,1.3],[9.7,5.1,2.5]]:[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]];
const aim=[5,5,1.1], norm=a=>Math.hypot(...a), sub=(a,b)=>a.map((x,i)=>x-b[i]), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), dist=(a,b)=>norm(sub(a,b));
const dirs=sensors.map(s=>{let a=sub(aim,s),n=norm(a);return a.map(x=>x/n)});
function geom(p,i){
 const a=sub(p,sensors[i]),r=norm(a),u=a.map(x=>x/r);
 const az=Math.atan2(a[1],a[0]), boresight=Math.atan2(dirs[i][1],dirs[i][0]);
 const da=Math.atan2(Math.sin(az-boresight),Math.cos(az-boresight));
 const de=Math.asin(u[2])-Math.asin(dirs[i][2]);
 const visible=r<=maxRange&&r>.15&&Math.abs(da)<=Math.PI/4&&Math.abs(de)<=Math.PI/4;
 return {r,u,visible,gain:visible?Math.cos(da)**2*Math.cos(de)**2:0};
}
const grid=[];
for(let x=step/2;x<10;x+=step)for(let y=step/2;y<10;y+=step)for(let z=step/2;z<2.8;z+=step){
 const p=[x,y,z];grid.push({p,g:sensors.map((_,i)=>geom(p,i))});
}
const velocities=[[0,0,0]];
for(const speed of [.55,1.1])for(let i=0;i<8;i++)velocities.push([speed*Math.cos(i*Math.PI/4),speed*Math.sin(i*Math.PI/4),0]);
const furniture=Array.from({length:5},()=>[1+8*rand(),1+8*rand(),.5+.8*rand()]);
let staticPts=furniture.flatMap(p=>[[-.5,0,0],[.5,0,0],[0,-.4,0],[0,.4,0]].map(o=>p.map((x,i)=>x+o[i])));
function simulate(truth,drop,only=null){
 const maps=sensors.map((_,i)=>{
 if(i===drop||drop===-2||(only!==null&&i!==only))return null;
 const a=Float64Array.from({length:R*D},()=>Math.max(0,.09+.045*gauss()));
 function add(p,v,strength){
  const g=geom(p,i);if(!g.visible)return;
  const r=g.r/dr-.5, speed=dot(g.u,v), d=speed/dv+(D-1)/2;
  const amplitude=strength*g.gain*(5/Math.max(2,g.r))**2;
  for(let j=Math.max(0,Math.floor(r)-2);j<=Math.min(R-1,Math.ceil(r)+2);j++)
   for(let k=Math.max(0,Math.floor(d)-2);k<=Math.min(D-1,Math.ceil(d)+2);k++)
    a[j*D+k]+=amplitude*Math.exp(-.5*((j-r)**2/.55**2+(k-d)**2/.75**2));
 }
 for(const p of staticPts)add(p,[0,0,0],.22);
 for(const t of truth){
  for(const [dx,dy,dz,w] of [[0,0,0,.5],[.18,0,.35,.17],[-.18,0,.35,.17],[0,.12,-.45,.16]]){
   add([t.p[0]+dx,t.p[1]+dy,t.p[2]+dz],t.v,w);
  }
  // Random delayed reflection surrogate: not ray tracing.
  if(rand()<.45)add([Math.min(9.8,t.p[0]+1.1),Math.max(.2,t.p[1]-.65),t.p[2]],t.v,.18);
 }
 return a;
 });return maps;
}
function sample(a,r,d){
 const j=Math.floor(r), k=Math.floor(d);
 if(j<0||j>=R-1||k<0||k>=D-1)return 0;
 const x=r-j,y=d-k;
 return (1-x)*((1-y)*a[j*D+k]+y*a[j*D+k+1])+x*((1-y)*a[(j+1)*D+k]+y*a[(j+1)*D+k+1]);
}
function reconstruct(maps,rd,bg=null,ages=null){
 // Scores use only observations and geometry. Suppress near-zero Doppler (static clutter).
 const normalized=maps.map((a,sensor)=>a&&Float64Array.from(a,(x,i)=>{
 const k=i%D;return bg?Math.max(0,x-bg[sensor][i]-.04):Math.max(0,x-.13)*(Math.abs(k-(D-1)/2)<1?.2:1);
 }));
 const ranges=normalized.map(a=>a&&Array.from({length:R},(_,j)=>Math.max(...a.slice(j*D,(j+1)*D))));
 const scored=[];
 for(const cell of grid){
 const vis=cell.g.map((g,i)=>g.visible&&normalized[i]?i:-1).filter(i=>i>=0);if(vis.length<3)continue;
 let best=0,bv=velocities[0];
 for(const v of rd?velocities:[velocities[0]]){
  let sum=0,support=0;
  for(const i of vis){
   const g=cell.g[i],r=(g.r-(ages?dot(g.u,v)*ages[i]:0))/dr-.5,j=Math.floor(r),f=r-j;
   if(j<0||j>=R-1)continue;
   const val=rd?sample(normalized[i],r,dot(g.u,v)/dv+(D-1)/2):(1-f)*ranges[i][j]+f*ranges[i][j+1];
   // Approximate distance compensation, cap single-sensor dominance.
   const w=Math.min(1,val*(Math.max(2,g.r)/5)**2/Math.max(.25,g.gain));
   sum+=Math.sqrt(w);if(w>.10)support++;
  }
  const score=support>=3?sum/vis.length:0;
  if(score>best){best=score;bv=v;}
 }
 if(best>.24)scored.push({p:cell.p,score:best,v:bv});
 }
 scored.sort((a,b)=>b.score-a.score);
 const peaks=[];
 for(const c of scored){if(c.score<.42||peaks.length>=8)break;if(peaks.every(p=>dist(p.p,c.p)>1.3))peaks.push(c);}
 return {peaks,scored};
}

 function pursuit(maps,bg,scored,stop,ages=null){
  const residual=Float64Array.from({length:5*R*D},(_,i)=>maps[Math.floor(i/(R*D))]?maps[Math.floor(i/(R*D))][i%(R*D)]-bg[Math.floor(i/(R*D))][i%(R*D)]:0);
  const shortlist=[]; const counts=new Map();
  for(const q of scored){
   if(q.score<.35||shortlist.length>=1200)break;
   const key=q.p[0]+','+q.p[1],n=counts.get(key)||0;if(n>=3)continue;
   counts.set(key,n+1);
   const idx=[],val=[];let n2=0,vis=0;
   for(let i=0;i<5;i++){
    const g=geom(q.p,i);if(!maps[i]||!g.visible)continue;vis++;
    const r=(g.r-(ages?dot(g.u,q.v)*ages[i]:0))/dr-.5,d=dot(g.u,q.v)/dv+(D-1)/2;
    const gain=g.gain*(5/Math.max(2,g.r))**2;
    for(let j=Math.max(0,Math.floor(r)-2);j<=Math.min(R-1,Math.ceil(r)+2);j++)
    for(let k=Math.max(0,Math.floor(d)-2);k<=Math.min(D-1,Math.ceil(d)+2);k++){
     const w=gain*Math.exp(-.5*((j-r)**2/.68**2+(k-d)**2/.85**2));
     if(w<.001)continue;idx.push(i*R*D+j*D+k);val.push(w);n2+=w*w;
    }
   }
   if(vis>=3&&n2>0)shortlist.push({q,idx:Int32Array.from(idx),val:Float64Array.from(val),n2});
  }
  const peaks=[], energy=()=>residual.reduce((s,x)=>s+x*x,0);
  let prev=energy();
  for(let iter=0;iter<8;iter++){
   let best=null, gain=0, amp=0;
   for(const a of shortlist){
    if(peaks.some(p=>Math.hypot(p.p[0]-a.q.p[0],p.p[1]-a.q.p[1])<=1.3))continue;
    let c=0;for(let j=0;j<a.idx.length;j++)c+=a.val[j]*residual[a.idx[j]];
    const alpha=c/a.n2, reduction=c*c/a.n2;
    if(alpha>=.15&&reduction>gain){best=a;gain=reduction;amp=alpha;}
   }
   // Nominal synthetic noise scale, not a calibrated false-alarm probability.
   if(!best||Math.sqrt(gain)/.05<stop)break;
   for(let j=0;j<best.idx.length;j++)residual[best.idx[j]]-=amp*best.val[j];
   const now=energy();if(now>prev+1e-8||Math.abs(prev-now-gain)>1e-6)throw Error('residual energy identity');
   prev=now;
   // Height centroid from nearby originally supported hypotheses, not a resolved height.
   const near=scored.filter(q=>q.p[0]===best.q.p[0]&&q.p[1]===best.q.p[1]&&q.score>=best.q.score-.07);
   const w=near.reduce((s,q)=>s+q.score,0);
   peaks.push({p:[best.q.p[0],best.q.p[1],w?near.reduce((s,q)=>s+q.score*q.p[2],0)/w:best.q.p[2]],score:Math.sqrt(gain)/.05,v:best.q.v});
  }
  return peaks;
 }

const bg=sensors.map(()=>new Float64Array(R*D));
for(let f=0;f<12;f++){const a=simulate([],-1);for(let i=0;i<5;i++)for(let j=0;j<R*D;j++)bg[i][j]+=a[i][j]/12;}
function moveFurniture(){staticPts=staticPts.map((p,i)=>i<4?[Math.min(9.5,p[0]+1.4),Math.max(.5,p[1]-.65),p[2]]:p);}
// Necessary, not sufficient, condition for a detection opportunity: three available nominally visible sensors.
function coverage(p,maps){return maps.reduce((n,a,i)=>n+(a&&geom(p,i).visible?1:0),0);}
return {simulate,reconstruct,rand,bg,pursuit,moveFurniture,coverage,geom};
}
function columns(scored) {
 const groups=new Map();
 for(const q of scored){const k=q.p[0]+','+q.p[1];if(!groups.has(k))groups.set(k,[]);groups.get(k).push(q);}
 const col=[];
 for(const a of groups.values()){
  const high=a[0].score, keep=a.filter(q=>q.score>=high-.07),w=keep.reduce((s,q)=>s+q.score,0);
  const z=keep.reduce((s,q)=>s+q.p[2]*q.score,0)/w;
  const zstd=Math.sqrt(keep.reduce((s,q)=>s+q.score*(q.p[2]-z)**2,0)/w);
  col.push({p:[a[0].p[0],a[0].p[1],z],v:a[0].v,score:high,zstd});
 }
 col.sort((a,b)=>b.score-a.score);const out=[];
 for(const q of col){if(q.score<.68||out.length>=8)break;if(out.every(p=>Math.hypot(p.p[0]-q.p[0],p.p[1]-q.p[1])>1.3))out.push(q);}
 return out;
}

function assign(cost,n,m,miss){
 // Exact partial assignment, bounded detector count <=8. DP over track index and used detections.
 const memo=new Map();
 function solve(i,mask){
  if(i===n)return {cost:0,pairs:[]};
  const key=i+':'+mask;if(memo.has(key))return memo.get(key);
  let t=solve(i+1,mask),best={cost:miss+t.cost,pairs:[-1,...t.pairs]};
  for(let j=0;j<m;j++)if(!(mask&(1<<j))&&Number.isFinite(cost[i][j])){
   t=solve(i+1,mask|(1<<j));const c=cost[i][j]+t.cost;
   if(c<best.cost)best={cost:c,pairs:[j,...t.pairs]};
  }
  memo.set(key,best);return best;
 }
 return solve(0,0).pairs;
}

function makeTracker(policy=false){
 const R=.55**2,accel=1.2,gate=9.21;
 let tracks=[],nextId=1,last=null;
 function predict(a,dt){
  const [x,v,p,c,w]=a,q=accel**2;
  return [x+v*dt,v,p+2*dt*c+dt*dt*w+q*dt**4/4,c+dt*w+q*dt**3/2,w+q*dt*dt];
 }
 function update(a,z){
  const [x,v,p,c,w]=a,s=p+R,k=p/s,l=c/s,e=z-x;
  return [x+k*e,v+l*e,p*(1-k),c*(1-k),w-c*c/s];
 }
 function step(detections,time,coverage=null,observe=true){
  if(policy&&typeof coverage!=='function')throw Error('coverage metadata required');
  if(detections.length>8||!Number.isFinite(time)||last!==null&&time<=last)throw Error('invalid time or detector count');
  const dt=last===null?0:time-last;last=time;
  tracks=tracks.filter(t=>time-t.lastSeen<=.8);
  for(const t of tracks)t.a=t.a.map(a=>predict(a,dt));
  function emit(){return tracks.filter(t=>t.confirmed&&(!policy||!t.negative)).map(t=>({id:t.id,p:[t.a[0][0],t.a[1][0],t.z],v:t.a.map(a=>a[1]),varXY:t.a.map(a=>a[2]),zstd:t.zstd,coasted:t.lastSeen<time,age:time-t.lastSeen,evidenceAge:time-t.lastSeen+t.sourceAge,baseVarXY:t.baseVarXY}));}
  // A render tick without a usable batch is not a detection opportunity.
  if(!observe){if(detections.length)throw Error('prediction-only tick has detections');return emit();}
  const cost=tracks.map(t=>detections.map(d=>{
    const d2=t.a.reduce((s,a,k)=>s+(d.p[k]-a[0])**2/(a[2]+R),0);
    const eu=Math.hypot(d.p[0]-t.a[0][0],d.p[1]-t.a[1][0]);
    return d2<=gate&&eu<=1.5?d2:Infinity;
  }));
  const pairs=assign(cost,tracks.length,detections.length,gate+.001),used=new Set();
  for(let i=0;i<tracks.length;i++){
   const t=tracks[i],j=pairs[i];
   if(j<0){t.misses++;if(!t.confirmed)t.hits=0;
    if(policy&&coverage([t.a[0][0],t.a[1][0],t.z])>=3)t.negative=true;
    continue;}
   used.add(j);const d=detections[j];
   t.a=t.a.map((a,k)=>update(a,d.p[k]));t.z=.5*t.z+.5*d.p[2];
   t.zstd=Math.max(.35,d.zstd);t.lastSeen=time;t.sourceAge=d.sourceAge??0;t.baseVarXY=t.a.map(a=>a[2]);t.misses=0;t.negative=false;t.hits++;
   if(t.hits>=2)t.confirmed=true;
  }
  tracks=tracks.filter(t=>t.confirmed?t.misses<=3:t.misses===0);
  for(let j=0;j<detections.length;j++)if(!used.has(j)){
   const d=detections[j];tracks.push({id:nextId++,a:d.p.slice(0,2).map(x=>[x,0,R,0,1.5**2]),z:d.p[2],zstd:Math.max(.35,d.zstd),lastSeen:time,sourceAge:d.sourceAge??0,baseVarXY:[R,R],hits:1,misses:0,negative:false,confirmed:false});
  }
  // Keep internal association state, but withhold predicted output after an eligible negative observation until reacquired.
  return emit();
 }
 return {step};
}



const N=5,MAX_AGE=.32,DT=.15,END=3.0;
function makeInbox(){
 const latest=Array(N).fill(null),used=Array(N).fill(-1);
 let rejected=0;
 function ingest(e,now){
  if(e.arrival>now)throw Error('future arrival');
  if(latest[e.i]&&e.seq<=latest[e.i].seq){rejected++;return;}
  latest[e.i]=e;
 }
 function snapshot(now,fresh){
  const maps=Array(N).fill(null),ages=Array(N).fill(0);
  let count=0,reused=0,stale=0,unknown=0;
  for(let i=0;i<N;i++){
   const e=latest[i];if(!e)continue;
   if(fresh){
    if(e.seq<=used[i]){reused++;continue;}
    used[i]=e.seq;
    if(!Number.isFinite(e.center)||!Number.isFinite(e.unc)||e.unc<0){unknown++;continue;}
    if(e.center-e.unc>now||now-e.center+e.unc>MAX_AGE){stale++;continue;}
   }
   maps[i]=e.map;ages[i]=fresh?Math.max(0,now-e.center):0;count++;
  }
  return {maps,ages,count,reused,stale,unknown};
 }
 return {ingest,snapshot,rejected:()=>rejected};
}

function makeBuffered(){
 const pending=Array(N).fill(null),highest=Array(N).fill(-1),consumed=Array(N).fill(-1);
 const stats={received:0,out_of_order:0,superseded:0,unknown:0,stale:0,used:0,batches:0,held_ticks:0,age_sum:0,max_age:0};
 function ingest(e,now){
  if(e.arrival>now)throw Error('future arrival');
  stats.received++;
  if(e.seq<=highest[e.i]){stats.out_of_order++;return;}
  highest[e.i]=e.seq;
  if(pending[e.i])stats.superseded++;
  pending[e.i]=e;
 }
 function snapshot(now){
  const maps=Array(N).fill(null),ages=Array(N).fill(0);
  let count=0;
  for(let i=0;i<N;i++){
   const e=pending[i];if(!e)continue;
   if(!Number.isFinite(e.center)||!Number.isFinite(e.unc)||e.unc<0){stats.unknown++;pending[i]=null;continue;}
   if(e.center-e.unc>now||now-e.center+e.unc>MAX_AGE){stats.stale++;pending[i]=null;continue;}
   count++;
  }
  if(count<3){if(count)stats.held_ticks++;return {maps,ages,count:0,available:count};}
  stats.batches++;let sourceAge=0;
  for(let i=0;i<N;i++){
   const e=pending[i];if(!e)continue;
   if(e.seq<=consumed[i])throw Error('duplicate consumption');
   consumed[i]=e.seq;pending[i]=null;maps[i]=e.map;ages[i]=Math.max(0,now-e.center);
   sourceAge=Math.max(sourceAge,now-e.center+e.unc);stats.used++;stats.age_sum+=ages[i];stats.max_age=Math.max(stats.max_age,ages[i]);
  }
  return {maps,ages,count,available:count,sourceAge};
 }
 function report(){
  const remaining=pending.filter(Boolean).length;
  if(stats.received!==stats.out_of_order+stats.superseded+stats.unknown+stats.stale+stats.used+remaining)throw Error('packet conservation');
  return {...stats,remaining};
 }
 return {ingest,snapshot,report};
}
function bufferTests(){
 let n=0;const ck=x=>{if(!x)throw Error('buffer test '+n);n++};
 const b=makeBuffered(),e=(i,seq,center,arrival)=>({i,seq,center,arrival,unc:.02,map:[i,seq]});
 b.ingest(e(0,1,.04,.05),.10);b.ingest(e(1,1,.05,.06),.10);
 ck(b.snapshot(.10).count===0);ck(b.snapshot(.15).available===2);
 b.ingest(e(2,1,.15,.17),.20);
 const s=b.snapshot(.20);ck(s.count===3);ck(Math.abs(s.ages[0]-.16)<1e-10);
 ck(b.snapshot(.21).count===0);ck(b.report().used===3);
 b.ingest(e(0,1,.20,.21),.22);ck(b.report().out_of_order===1);
 b.ingest(e(0,2,.22,.23),.24);b.ingest(e(0,3,.23,.24),.24);ck(b.report().superseded===1);
 b.ingest(e(1,2,null,.24),.25);ck(b.snapshot(.25).available===1);
 ck(b.report().unknown===1);ck(b.snapshot(.60).available===0);ck(b.report().stale===1);
 const t=makeTracker(true),d={p:[2,2,1],zstd:.8};
 t.step([d],0,()=>5);ck(t.step([], .10,()=>0,false).length===0);
 ck(t.step([d],.2,()=>5).length===1);
 const id=t.step([], .3,()=>0,false)[0];ck(id.coasted&&Math.abs(id.age-.1)<1e-9);
 for(const time of [.4,.5,.6,.7,.8,.9])ck(t.step([],time,()=>0,false)[0]?.id===id.id);
 ck(t.step([],1.01,()=>0,false).length===0);
 const t2=makeTracker(true);t2.step([d],0,()=>5);t2.step([d],.2,()=>5);
 ck(t2.step([],.3,()=>5,true).length===0);ck(t2.step([],.4,()=>0,false).length===0);
 return n;
}

function selftest(){
 const a=makeInbox(),e={i:0,seq:1,arrival:.1,center:.04,unc:.03,map:[1]};
 let n=0;function ck(x){if(!x)throw Error('selftest '+n);n++;}
 let bad=false;try{a.ingest(e,.05)}catch{bad=true;}ck(bad);
 a.ingest(e,.15);ck(a.snapshot(.15,false).count===1);
 ck(a.snapshot(.15,true).count===1);ck(a.snapshot(.2,true).reused===1);
 a.ingest({...e,seq:0},.2);ck(a.rejected()===1);
 a.ingest({...e,seq:2},.4);ck(a.snapshot(.4,true).stale===1);
 a.ingest({...e,seq:3,center:null},.45);ck(a.snapshot(.45,true).unknown===1);
 a.ingest({...e,seq:4,center:.44},.5);ck(a.snapshot(.5,true).count===1);
 a.ingest({...e,seq:5,center:1},.6);ck(a.snapshot(.6,true).stale===1);
 a.ingest({...e,seq:6,center:.31,unc:.04},.6);ck(a.snapshot(.6,true).stale===1);
 const r=5,vr=1,age=.2;ck(Math.abs((r-vr*age)-4.8)<1e-12);
 const tr=makeTracker(true),d={p:[2,2,1],zstd:.8};
 tr.step([d],0,()=>5);ck(tr.step([d],.25,()=>5).length===1);
 ck(tr.step([],.5,()=>0)[0]?.coasted===true);
 ck(tr.step([],.75,()=>5).length===0);
 return n;
}
// Output-only policies; internal association, updates and expiry remain unchanged.
function reportable(d,policy){
 if(!d.coasted)return true;
 if(policy==='legacy')return true;
 if(policy==='fusion_600')return d.age<=.6+1e-10;
 if(policy==='evidence_800')return Number.isFinite(d.evidenceAge)&&d.evidenceAge<=.8+1e-10;
 if(policy==='evidence_600')return Number.isFinite(d.evidenceAge)&&d.evidenceAge<=.6+1e-10;
 if(policy==='evidence_800_spread')return Number.isFinite(d.evidenceAge)&&d.evidenceAge<=.8+1e-10&&
  Math.sqrt(Math.max(0,d.varXY.reduce((a,v,i)=>a+v-d.baseVarXY[i],0)))<=.75;
 throw Error('unknown policy');
}
function expiryTests(){
 let n=0;const ck=x=>{if(!x)throw Error('expiry test '+n);n++};
 const d={coasted:true,age:.5,evidenceAge:.72,varXY:[.5,.5],baseVarXY:[.2,.2]};
 ck(reportable(d,'legacy'));ck(reportable(d,'fusion_600'));ck(reportable(d,'evidence_800'));
 ck(!reportable(d,'evidence_600'));ck(!reportable(d,'evidence_800_spread'));
 ck(reportable({...d,varXY:[.4,.4]},'evidence_800_spread'));
 ck(!reportable({...d,evidenceAge:.801},'evidence_800'));
 ck(!reportable({...d,evidenceAge:NaN},'evidence_800'));
 ck(reportable({...d,coasted:false,evidenceAge:.9},'evidence_600'));
 const b=makeBuffered();for(let i=0;i<3;i++)b.ingest({i,seq:1,arrival:.2,center:.12+.02*i,unc:.03,map:[i]},.2);
 ck(Math.abs(b.snapshot(.25).sourceAge-.16)<1e-10);
 const t=makeTracker(true),z={p:[2,2,1],zstd:.8,sourceAge:.16};
 t.step([z],0,()=>5);const fresh=t.step([z],.2,()=>5)[0];
 ck(!fresh.coasted&&Math.abs(fresh.evidenceAge-.16)<1e-10);
 const coast=t.step([],.5,()=>0,false)[0];ck(Math.abs(coast.evidenceAge-.46)<1e-10);
 ck(coast.id===fresh.id);ck(coast.varXY.every((v,i)=>v>=coast.baseVarXY[i]));
 return n;
}
function metric(){return {observed_tp:0,predicted_tp:0,observed_fp:0,predicted_fp:0,frames:0,truth:0,tp:0,fp:0,fn:0,stationary:0,stationary_tp:0,drop_truth:0,drop_tp:0,empty_fp:0,coasted:0,coast_fp:0,id_changes:0,err:0,xy_ellipse_n:0,xy_ellipse_95:0,ellipse_area_sum:0,velocity_err_sum:0,candidate_velocity_n:0,candidate_velocity_error_sum:0,candidate_velocity_opposite:0,idtp:0,idfp:0,idfn:0,fragmentations:0,unresolved_outputs:0};}
function score(a,truth,det,radius,ids,drop){
 const cost=truth.map(t=>det.map(d=>Math.hypot(...t.p.map((x,k)=>x-d.p[k]))));
 let best={n:-1,e:Infinity,pairs:[]};
 function rec(i,mask,pairs,n,e){
  if(i===truth.length){if(n>best.n||n===best.n&&e<best.e)best={n,e,pairs};return;}
  rec(i+1,mask,[...pairs,-1],n,e);
  for(let j=0;j<det.length;j++)if(!(mask&(1<<j))&&cost[i][j]<=radius)
   rec(i+1,mask|(1<<j),[...pairs,j],n+1,e+cost[i][j]);
 }
 rec(0,0,[],0,0);
 a.frames++;a.truth+=truth.length;a.tp+=best.n;a.fp+=det.length-best.n;a.fn+=truth.length-best.n;a.err+=best.e;
 for(let j=0;j<det.length;j++){
  const matched=best.pairs.includes(j);
  a[(det[j].coasted?'predicted':'observed')+(matched?'_tp':'_fp')]++;
 }
 if(!truth.length)a.empty_fp+=det.length;
 a.unresolved_outputs+=det.filter(d=>d.unresolved).length;
 if(drop){a.drop_truth+=truth.length;a.drop_tp+=best.n;}
 const matches=new Set(best.pairs.filter(j=>j>=0));
 for(let j=0;j<det.length;j++)if(det[j].coasted){a.coasted++;if(!matches.has(j))a.coast_fp++;}
 for(let i=0;i<truth.length;i++){
  const t=truth[i],d=det[best.pairs[i]];
  if(Math.hypot(...t.v)<.01){a.stationary++;if(d)a.stationary_tp++;}
  if(d&&!d.Pxy&&d.v){a.candidate_velocity_n++;a.candidate_velocity_error_sum+=Math.hypot(t.v[0]-d.v[0],t.v[1]-d.v[1]);a.candidate_velocity_opposite+=+(t.v[0]*d.v[0]+t.v[1]*d.v[1]<-1e-8);}
  if(d&&d.Pxy){const e=t.p.slice(0,2).map((x,k)=>x-d.p[k]),m=dot2(e,matVec(inv2(d.Pxy),e));a.xy_ellipse_n++;a.xy_ellipse_95+=+(m<=5.991464547);a.ellipse_area_sum+=Math.PI*5.991464547*Math.sqrt(det2(d.Pxy));a.velocity_err_sum+=Math.hypot(t.v[0]-d.v[0],t.v[1]-d.v[1]);}
  if(d&&d.id!==undefined){if(ids.has(t.id)&&ids.get(t.id)!==d.id)a.id_changes++;ids.set(t.id,d.id);}
 }
 return best.pairs;
}

 // Linearized candidate-level timestamp sensitivity. The candidate's own grid
 // velocity (not truth or future data) is used. This is a local range-only
 // approximation to the full discrete RD pursuit; not its exact Jacobian.
const COMMON=.06,LOCAL=.04,R0=.55**2,ACCEL=1.2;
const cv=[COMMON**2/3,...Array(5).fill(LOCAL**2/3)];
const zeros=(n,m=n)=>Array.from({length:n},()=>Array(m).fill(0));
const eye=n=>zeros(n).map((r,i)=>r.map((_,j)=>+(i===j)));
const T=a=>a[0].map((_,i)=>a.map(r=>r[i]));
const dot2=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const MM=(a,b)=>{const bt=T(b);return a.map(r=>bt.map(c=>dot2(r,c)))};
const matVec=(a,x)=>a.map(r=>dot2(r,x));
const plus=(a,b)=>a.map((r,i)=>r.map((x,j)=>x+b[i][j]));
const minus=(a,b)=>a.map((r,i)=>r.map((x,j)=>x-b[i][j]));
const det2=a=>a[0][0]*a[1][1]-a[0][1]*a[1][0];
function inv2(a){const d=det2(a);if(!(d>1e-14))throw Error('singular two by two');return [[a[1][1]/d,-a[0][1]/d],[-a[1][0]/d,a[0][0]/d]]}
const C=zeros(6).map((r,i)=>r.map((_,j)=>i===j?cv[i]:0));
const noise=()=>[[R0,0],[0,R0]];
const clockCov=B=>MM(MM(B,C),T(B));
function sensitivity(d,room,maps){
 const U=[],L=[];
 for(let i=0;i<5;i++){
  const g=room.geom(d.p,i);
  if(!maps[i]||!g.visible)continue;
  const u=g.u.slice(0,2),row=Array(6).fill(0);
  row[0]=row[i+1]=-dot2(u,d.v.slice(0,2));
  U.push(u);L.push(row);
 }
 const gram=MM(T(U),U);
 if(det2(gram)<.03)throw Error('poor horizontal sensitivity geometry in fixture');
 return MM(MM(inv2(gram),T(U)),L);
}
function obs(mode,d){
 const n=mode==='persistent'?10:4,H=zeros(2,n);
 H[0][0]=H[1][1]=1;
 if(mode==='persistent')for(let i=0;i<2;i++)for(let j=0;j<6;j++)H[i][j+4]=d.B[i][j];
 const R=mode==='independent'?plus(noise(),clockCov(d.B)):noise();
 return {H,R};
}
function initP(mode,B){
 const n=mode==='persistent'?10:4,P=zeros(n),E=mode==='fixed'?noise():plus(noise(),clockCov(B));
 for(let i=0;i<2;i++)for(let j=0;j<2;j++)P[i][j]=E[i][j];
 P[2][2]=P[3][3]=1.5**2;
 // x_hat=z => true-minus-estimate position error is -B*b-noise.
 if(mode==='persistent'){
  for(let i=0;i<6;i++)P[i+4][i+4]=cv[i];
  for(let i=0;i<2;i++)for(let j=0;j<6;j++)P[i][4+j]=P[4+j][i]=-B[i][j]*cv[j];
 }
 return P;
}
function predictFull(t,dt){
 const n=t.x.length,F=eye(n),Q=zeros(n);F[0][2]=F[1][3]=dt;
 for(let i=0;i<2;i++){Q[i][i]=ACCEL**2*dt**4/4;Q[i][i+2]=Q[i+2][i]=ACCEL**2*dt**3/2;Q[i+2][i+2]=ACCEL**2*dt**2;}
 t.x=matVec(F,t.x);t.P=plus(MM(MM(F,t.P),T(F)),Q);
}
function innovation(t,d,mode){
 const {H,R}=obs(mode,d),S=plus(MM(MM(H,t.P),T(H)),R);
 const e=d.p.slice(0,2).map((x,i)=>x-t.x[i]);
 return {H,R,S,e,Si:inv2(S)};
}
function updateFull(t,d,mode){
 const {H,R,Si,e}=innovation(t,d,mode),n=t.x.length;
 const K=MM(MM(t.P,T(H)),Si);
 // Schmidt/consider update: keep clock mean fixed and preserve its covariance.
 if(mode==='persistent')for(let i=4;i<n;i++)K[i].fill(0);
 const correction=matVec(K,e);t.x=t.x.map((x,i)=>x+correction[i]);
 const A=minus(eye(n),MM(K,H));
 const P=plus(MM(MM(A,t.P),T(A)),MM(MM(K,R),T(K)));
 t.P=P.map((r,i)=>r.map((x,j)=>(x+P[j][i])/2));
 if(t.P.some((r,i)=>!Number.isFinite(r[i])||r[i]<-1e-10))throw Error('invalid covariance');
}
function newTrack(d,time,id,mode){
 return {id,x:[...d.p.slice(0,2),0,0,...(mode==='persistent'?Array(6).fill(0):[])],P:initP(mode,d.B),z:d.p[2],zstd:Math.max(.35,d.zstd),lastSeen:time,sourceAge:d.sourceAge,hits:1,misses:0,negative:false,confirmed:false};
}
// Bounded heuristic association penalty; the candidate's grid velocity and
// position are jointly inferred from the same tensors, not independent observations.
// No velocity update or change to the positional gate.
function associationPenalty(t,d,weight){
 if(!weight||!d.v||d.v.length<2||!d.v.slice(0,2).every(Number.isFinite))return 0;
 const e=d.v.slice(0,2).map((x,i)=>x-t.x[i+2]);
 const V=t.P.slice(2,4).map(r=>r.slice(2,4));
 V[0][0]+=.75**2;V[1][1]+=.75**2;
 return weight*Math.min(4,Math.max(0,dot2(e,matVec(inv2(V),e))));
}
// Isolated two-track/one-candidate gate component, not a proven physical merge.
function unresolvedPairs(tracks,ds,cost,coverage){
 const ts=new Set(),zs=new Set();
 for(let j=0;j<ds.length;j++){
  const ii=tracks.map((_,i)=>i).filter(i=>Number.isFinite(cost[i][j]));
  if(ii.length!==2)continue;
  const [a,b]=ii.map(i=>tracks[i]);
  if(!a.confirmed||!b.confirmed||a.negative||b.negative)continue;
  if(ii.some(i=>cost[i].filter(Number.isFinite).length!==1))continue;
  if(Math.hypot(a.x[0]-b.x[0],a.x[1]-b.x[1])>1.5)continue;
  if([a,b].some(t=>coverage([t.x[0],t.x[1],t.z])<3))continue;
  ii.forEach(i=>ts.add(i));zs.add(j);
 }
 return {ts,zs};
}
function trackerFull(mode,weight=0,mergePolicy='baseline'){
 let tracks=[],nextId=1,last=null,mergeTicks=0,mergeTracks=0;const gate=9.21;
 return {step(detections,time,coverage,observe=true){
  if(last!==null&&time<=last||detections.length>8)throw Error('time/count');
  const dt=last===null?0:time-last;last=time;
  tracks=tracks.filter(t=>time-t.lastSeen<=.8);
  for(const t of tracks)predictFull(t,dt);
  if(observe){
   const cost=tracks.map(t=>detections.map(d=>{
    const {e,Si}=innovation(t,d,mode),d2=dot2(e,matVec(Si,e));
    return d2<=gate&&Math.hypot(...e)<=1.5?d2+associationPenalty(t,d,weight):Infinity;
   }));
   const guard=mergePolicy==='baseline'?{ts:new Set(),zs:new Set()}:unresolvedPairs(tracks,detections,cost,coverage);
   if(guard.ts.size){mergeTicks++;mergeTracks+=guard.ts.size;}
   for(let i=0;i<cost.length;i++)for(let j=0;j<detections.length;j++)if(guard.ts.has(i)||guard.zs.has(j))cost[i][j]=Infinity;
   const pairs=assign(cost,tracks.length,detections.length,gate+.001),used=new Set(guard.zs);
   for(let i=0;i<tracks.length;i++){
    const t=tracks[i],j=pairs[i];
    if(guard.ts.has(i)){t.unresolved=true;continue;}
    if(j<0){t.misses++;if(!t.confirmed)t.hits=0;if(coverage([t.x[0],t.x[1],t.z])>=3)t.negative=true;continue;}
    used.add(j);const d=detections[j];t.unresolved=false;updateFull(t,d,mode);t.z=.5*t.z+.5*d.p[2];t.zstd=Math.max(.35,d.zstd);t.lastSeen=time;t.sourceAge=d.sourceAge;t.misses=0;t.negative=false;t.hits++;if(t.hits>=2)t.confirmed=true;
   }
   tracks=tracks.filter(t=>t.confirmed?t.misses<=3:t.misses===0);
   for(let j=0;j<detections.length;j++)if(!used.has(j))tracks.push(newTrack(detections[j],time,nextId++,mode));
  }else if(detections.length)throw Error('prediction-only tick has detections');
  return tracks.filter(t=>t.confirmed&&!t.negative&&!(mergePolicy==='abstain'&&t.unresolved)).map(t=>({id:t.id,p:[t.x[0],t.x[1],t.z],v:t.x.slice(2,4),Pxy:t.P.slice(0,2).map(r=>r.slice(0,2)),coasted:t.lastSeen<time,age:time-t.lastSeen,evidenceAge:time-t.lastSeen+t.sourceAge,...(mergePolicy==='baseline'?{}:{unresolved:!!t.unresolved})}));
 },report(){return {mergeTicks,mergeTracks}}};
}
function clockTests(){
 let n=0;const ck=x=>{if(!x)throw Error('clock test '+n);n++};
 const room={geom:(p,i)=>({visible:true,u:[[1,0,0],[0,1,0],[-1,0,0],[0,-1,0],[Math.SQRT1_2,Math.SQRT1_2,0]][i]})};
 const d={p:[3,3,1],v:[.8,-.4,0],zstd:.8,sourceAge:.1};
 d.B=sensitivity(d,room,[1,1,1,1,1]);ck(Math.abs(d.B[0][0]+.8)<1e-12&&Math.abs(d.B[1][0]-.4)<1e-12);
 ck(sensitivity({...d,v:[0,0,0]},room,[1,1,1,1,1]).flat().every(x=>x===0));
 const cov=clockCov(d.B);ck(det2(cov)>=0);ck(Math.abs(cov[0][1]-cov[1][0])<1e-12);
 const prior=initP('persistent',d.B);ck(prior[0][4]===-d.B[0][0]*cv[0]);ck(prior[4][4]===cv[0]);
 const l=makeTracker(true),f=trackerFull('fixed');
 for(let i=0;i<8;i++){
  const z={...d,p:[3+.1*i,3-.05*i,1]},a=l.step([z],i*.15,()=>5),b=f.step([z],i*.15,()=>5);
  ck(a.length===b.length);if(a.length){ck(a[0].p.every((x,j)=>Math.abs(x-b[0].p[j])<1e-10));ck(a[0].varXY.every((x,j)=>Math.abs(x-b[0].Pxy[j][j])<1e-10));}
 }
 // Analytic repeated-observation stress: same fixed timestamp error, stationary
 // filter epoch (no dynamics); independent treatment falsely averages it away.
 const B=zeros(2,6);B[0][0]=-1;const z={...d,B};
 const a=newTrack(z,0,1,'independent'),b=newTrack(z,0,1,'persistent');
 for(let i=0;i<2000;i++){updateFull(a,z,'independent');updateFull(b,z,'persistent');}
 ck(a.P[0][0]<cv[0]);ck(b.P[0][0]>=cv[0]-1e-10);
 ck(Math.abs(b.P[4][4]-cv[0])<1e-12);ck(Math.abs(b.P[0][4]-cv[0])<1e-10);
 return {assertions:n,repeated_updates:2001,independent_variance_m2:a.P[0][0],persistent_variance_m2:b.P[0][0],common_variance_floor_m2:cv[0]};
}
function associationTests(){
 let n=0;const ck=x=>{if(!x)throw Error('association test '+n);n++};
 const t={x:[5,5,1,0],P:eye(4)},opp={v:[-1,0,0]},same={v:[1,0,0]};
 ck(associationPenalty(t,opp,0)===0);
 ck(associationPenalty(t,same,1.5)===0);
 ck(associationPenalty(t,opp,1.5)>associationPenalty(t,opp,.5));
 ck(associationPenalty(t,{v:[100,100,0]},1.5)===6);
 ck(associationPenalty(t,{},1.5)===0);
 ck(associationPenalty(t,{v:[NaN,0,0]},1.5)===0);
 const b={x:[5,5,-1,0],P:eye(4)};
 const ds=[opp,same],ts=[t,b];
 ck(assign(ts.map(q=>ds.map(d=>1+associationPenalty(q,d,1.5))),2,2,9.211).join(',')==='1,0');
 ck(assign(ts.map(q=>ds.map(d=>1+associationPenalty(q,d,0))),2,2,9.211).join(',')==='0,1');
 const broad={...t,P:eye(4).map(r=>r.map(x=>10*x))};
 ck(associationPenalty(broad,opp,.5)<associationPenalty(t,opp,.5));
 const legacy=trackerFull('fixed'),zero=trackerFull('fixed',0);
 for(let i=0;i<8;i++){const d={p:[3+.1*i,3,1],v:[.8,0,0],zstd:.8,sourceAge:.1};ck(JSON.stringify(legacy.step([d],i*.15,()=>5))===JSON.stringify(zero.step([d],i*.15,()=>5)));}
 return n;
}

// Bounded causal permutation beam. This is not a calibrated MHT likelihood.
// Only permutations of the greedy matched track/detection subset branch;
// unmatched-track and birth decisions are fixed locally for each parent.
function permutationOptions(cost,pairs,width,margin=2){
 const ti=pairs.map((j,i)=>j>=0?i:-1).filter(i=>i>=0),dj=ti.map(i=>pairs[i]);
 const base=ti.reduce((v,i)=>v+cost[i][pairs[i]],0);
 const out=[{pairs:pairs.slice(),cost:base}];
 if(width===1||ti.length<2)return out;
 function rec(k,mask,p,v){
  if(v>base+margin+1e-10)return;
  if(k===ti.length){
   if(p.every((j,i)=>j===pairs[i]))return;
   out.push({pairs:p.slice(),cost:v});return;
  }
  for(let j=0;j<dj.length;j++)if(!(mask&(1<<j))&&Number.isFinite(cost[ti[k]][dj[j]])){
   p[ti[k]]=dj[j];rec(k+1,mask|(1<<j),p,v+cost[ti[k]][dj[j]]);
  }
 }
 rec(0,0,pairs.slice(),0);
 return out.sort((a,b)=>a.cost-b.cost).slice(0,width);
}
function beamTracker(weight=0,width=4){
 let beam=[{tracks:[],score:0}],last=null,tick=-1,branchTicks=0,expanded=0,peak=1;
 const gate=9.21,miss=gate+.001;
 function emit(ts,time){return ts.filter(t=>t.confirmed&&!t.negative).map(t=>({id:t.id,p:[t.x[0],t.x[1],t.z],v:t.x.slice(2,4),Pxy:t.P.slice(0,2).map(r=>r.slice(0,2)),coasted:t.lastSeen<time,age:time-t.lastSeen,evidenceAge:time-t.lastSeen+t.sourceAge}));}
 return {step(detections,time,coverage,observe=true){
  if(last!==null&&time<=last||detections.length>8||!Number.isFinite(time))throw Error('beam time/count');
  const dt=last===null?0:time-last;last=time;tick++;
  const children=[];let branched=false;
  for(const parent of beam){
   const ts=parent.tracks.filter(t=>time-t.lastSeen<=.8);
   for(const t of ts)predictFull(t,dt);
   if(!observe){if(detections.length)throw Error('prediction-only detections');children.push({tracks:ts,score:parent.score});continue;}
   const cost=ts.map(t=>detections.map(d=>{
    const {e,Si}=innovation(t,d,'fixed'),d2=dot2(e,matVec(Si,e));
    return d2<=gate&&Math.hypot(...e)<=1.5?d2+associationPenalty(t,d,weight):Infinity;
   }));
   const pairs=assign(cost,ts.length,detections.length,miss);
   const options=permutationOptions(cost,pairs,width);if(options.length>1)branched=true;
   for(const opt of options){
    const tr=JSON.parse(JSON.stringify(ts)),used=new Set();
    for(let i=0;i<tr.length;i++){
     const t=tr[i],j=opt.pairs[i];
     if(j<0){t.misses++;if(!t.confirmed)t.hits=0;if(coverage([t.x[0],t.x[1],t.z])>=3)t.negative=true;continue;}
     used.add(j);const d=detections[j];updateFull(t,d,'fixed');t.z=.5*t.z+.5*d.p[2];t.zstd=Math.max(.35,d.zstd);t.lastSeen=time;t.sourceAge=d.sourceAge;t.misses=0;t.negative=false;t.hits++;if(t.hits>=2)t.confirmed=true;
    }
    const kept=tr.filter(t=>t.confirmed?t.misses<=3:t.misses===0);
    // Birth token globally tied to current tick/detection, not branch counter.
    for(let j=0;j<detections.length;j++)if(!used.has(j))kept.push(newTrack(detections[j],time,8*tick+j+1,'fixed'));
    const score=parent.score+opt.cost+miss*(tr.length-used.size+detections.length-used.size);
    children.push({tracks:kept,score});
   }
  }
  if(branched)branchTicks++;
  expanded+=children.length;beam=children.sort((a,b)=>a.score-b.score).slice(0,width);
  peak=Math.max(peak,beam.length);const origin=beam[0].score;for(const h of beam)h.score-=origin;
  // No delayed smoothing, no past output revisions.
  return emit(beam[0].tracks,time);
 },report(){return {branch_ticks:branchTicks,expanded,peak_beam:peak,remaining:beam.length};}};
}
function beamTests(){
 let n=0;const ck=x=>{if(!x)throw Error('beam test '+n);n++};
 const c=[[1,1.3,Infinity],[1.2,1,2],[Infinity,Infinity,1]];
 const p=assign(c,3,3,9.211),a=permutationOptions(c,p,4);
 ck(a.length===2);ck(a[0].pairs.join(',')==='0,1,2');ck(a[1].pairs.join(',')==='1,0,2');
 ck(permutationOptions(c,p,1).length===1);ck(permutationOptions(c,p,4,.1).length===1);
 ck(permutationOptions([[1,1],[1,1]],[0,1],4).length===2);
 ck(permutationOptions([[1,1],[1,1]],[0,-1],4).length===1);
 ck(permutationOptions([[Infinity,1],[1,Infinity]],[1,0],4).length===1);
 const b=beamTracker(.5,1),g=trackerFull('fixed',.5),ids=new Map();
 for(let i=0;i<12;i++){
  const ds=i===5?[]:[{p:[3+.12*i,3,1],v:[.8,0,0],zstd:.8,sourceAge:.1},{p:[5-.12*i,3.3,1],v:[-.8,0,0],zstd:.8,sourceAge:.1}];
  const aa=b.step(ds,i*.15,()=>5,i!==5),bb=g.step(ds,i*.15,()=>5,i!==5);
  ck(aa.length===bb.length);
  for(let j=0;j<aa.length;j++){const {id,...x}=aa[j],{id:gid,...y}=bb[j];ck(JSON.stringify(x)===JSON.stringify(y));if(ids.has(gid))ck(ids.get(gid)===id);else ids.set(gid,id);}
 }
 const h=beamTracker(0,4),d=p=>({p,v:[0,0,0],zstd:.8,sourceAge:.1});
 h.step([d([3,3,1]),d([3.2,3,1])],0,()=>5);
 const out=h.step([d([3.1,3,1]),d([3.1,3,1])],.15,()=>5);
 ck(out.length===2);ck(new Set(out.map(t=>t.id)).size===2);ck(h.report().peak_beam===2);
 h.step([],.3,()=>0,false);ck(h.report().branch_ticks===1);
 return n;
}

// Evaluation-only global one-to-one identity assignment using all radius-eligible co-occurrences.
function identityEval(radius){
 const counts=new Map(),history=new Map();let totalTruth=0,totalDet=0,fragments=0;
 return {add(truth,det,pairs){
  totalTruth+=truth.length;totalDet+=det.length;
  for(let i=0;i<truth.length;i++){
   const t=truth[i],d=det[pairs[i]],prev=history.get(t.id)||0;
   if(d){if(prev===2)fragments++;history.set(t.id,1);}else if(prev===1)history.set(t.id,2);
   if(!counts.has(t.id))counts.set(t.id,new Map());
   for(const q of det)if(Math.hypot(...t.p.map((x,k)=>x-q.p[k]))<=radius){
    const row=counts.get(t.id);row.set(q.id,(row.get(q.id)||0)+1);
   }
  }
 },finish(){
  const rows=[...counts.values()];let best=0;
  function walk(i,used,n){
   if(i===rows.length){best=Math.max(best,n);return;}
   walk(i+1,used,n);
   for(const [id,count] of rows[i])if(!used.has(id)){used.add(id);walk(i+1,used,n+count);used.delete(id);}
  }
  walk(0,new Set(),0);
  return {idtp:best,idfp:totalDet-best,idfn:totalTruth-best,fragmentations:fragments};
 }};
}
function mergeTests(){
 let n=0;const ck=x=>{if(!x)throw Error('merge test '+n);n++};
 const d=x=>({p:[x,4,1],v:[0,0,0],zstd:.8,sourceAge:.1});
 const a=trackerFull('fixed',0,'coast'),b=trackerFull('fixed',0,'abstain'),g=trackerFull('fixed');
 for(const t of [a,b,g]){
  t.step([d(4.5),d(5.5)],0,()=>5);ck(t.step([d(4.5),d(5.5)],.15,()=>5).length===2);
 }
 const ca=a.step([d(5)],.3,()=>5),ab=b.step([d(5)],.3,()=>5),base=g.step([d(5)],.3,()=>5);
 ck(ca.length===2&&ca.every(t=>t.unresolved&&t.coasted));ck(ab.length===0);ck(base.length===1);
 ck(ca.every(t=>Math.abs(t.evidenceAge-.25)<1e-10));
 ck(a.report().mergeTicks===1&&a.report().mergeTracks===2);
 ck(a.step([d(5)],.45,()=>5).every(t=>t.coasted&&t.evidenceAge>.39));
 ck(b.step([d(5)],.45,()=>5).length===0);
 ck(a.step([d(4.5),d(5.5)],.6,()=>5).every(t=>!t.unresolved&&!t.coasted));
 ck(b.step([d(4.5),d(5.5)],.6,()=>5).length===2);
 const ts=[newTrack(d(4.5),0,1,'fixed'),newTrack(d(5.5),0,2,'fixed')];ts.forEach(t=>t.confirmed=true);
 ck(unresolvedPairs(ts,[d(5)],[[1],[1]],()=>2).ts.size===0);
 ck(unresolvedPairs(ts,[d(5),d(5.5)],[[1,Infinity],[1,1]],()=>5).ts.size===0);
 ck(unresolvedPairs(ts,[d(5)],[[1],[1]],()=>5).ts.size===2);
 const e=identityEval(.5),truth=[{id:0,p:[4,4,1]}],out=id=>[{id,p:[4,4,1]}];
 e.add(truth,out(1),[0]);e.add(truth,[],[-1]);e.add(truth,out(2),[0]);
 ck(JSON.stringify(e.finish())===JSON.stringify({idtp:1,idfp:1,idfn:2,fragmentations:1}));
 return n;
}
function experiment(){
 const seeds=[985101,985114,985127,985132,985145,985158,985169,985174,985187,985190,985203,985216,985229,985240];
 const regimes=['empty_drift','entry_exit','crossing','stop','dropout','partial','dropout_exit'];
 const methods=['position','merge_coast','merge_abstain'];const weights={position:0,merge_coast:0,merge_abstain:0};
 const radii=[.75,1.25],rows=[],timing=[];
 for(let k=0;k<seeds.length;k++){
  const seed=seeds[k],regime=regimes[k%regimes.length],room=makeRoom(seed),u=room.rand;
  const cx=4.5+u(),cy=3+u(),speed=.65+.35*u(),offset=(k>=14?.08:.45)+.3*u(),x3=2+5*u(),y3=7+.8*u(),heights=[.85+.45*u(),.85+.45*u(),.85+.45*u()];
  function truthAt(t){
   if(regime.startsWith('empty')||regime==='dropout_exit'&&t>=1.35)return [];
   const moving=regime!=='stop'||t<1.05,move=regime==='stop'?Math.min(t,1.05):t,truth=[]; const accel=regime==='partial'?.35:0;
   if(regime!=='entry_exit'||t>=.5&&t<2.1)truth.push({id:0,p:[cx-1.6+speed*move+.5*accel*move*move,cy,heights[0]],v:[moving?speed+accel*move:0,0,0]});
   if(regime!=='entry_exit'||t>=1&&t<2.4)truth.push({id:1,p:[cx+1.6-speed*move,regime==='crossing'?cy+offset:cy+2.6,heights[1]],v:[moving?-speed:0,0,0]});
   if(regime!=='entry_exit')truth.push({id:2,p:[x3,y3-.45*move,heights[2]],v:[0,moving?-.45:0,0]});
   return truth;
  }
  let trng=(seed^0x6da27)>>>0;
  const rand=()=>{trng=(Math.imul(trng,1664525)+1013904223)>>>0;return(trng+.5)/4294967296;};
  const capture=[]; const bank=seed%2===0?'inset_layout':'corner_layout';const common=(rand()-.5)*2*COMMON;
  for(let i=0;i<N;i++){
   const period=.15+.20*rand(),bias=common+(rand()-.5)*2*LOCAL;
   for(let t=.02+.10*rand(),seq=0;t<=END;t+=period*(.9+.2*rand()),seq++){
    const outage=t>=.95&&t<2.10;
    if(outage&&(regime==='dropout'||regime==='dropout_exit'||regime==='partial'&&i<2))continue;
    const delayed=rand()<.13,lag=delayed?.30+.18*rand():.015+.065*rand();
    capture.push({i,seq,t,arrival:t+lag,center:rand()<.04?null:t+bias,unc:COMMON+LOCAL});
   }
  }
  capture.sort((a,b)=>a.t-b.t);
  let moved=false;
  for(const e of capture){
   if(regime==='empty_drift'&&e.t>=1&&!moved){room.moveFurniture();moved=true;}
   e.map=room.simulate(truthAt(e.t),-1,e.i)[e.i];
   // Ground-truth acquisition time never enters the inbox.
   delete e.t;
  }
  capture.sort((a,b)=>a.arrival-b.arrival);
  const inbox=makeInbox(),buffer=makeBuffered(),tracks=Object.fromEntries(methods.map(m=>[m,trackerFull('fixed',0,m==='position'?'baseline':m==='merge_coast'?'coast':'abstain')]));
  const stats=Object.fromEntries(methods.flatMap(m=>radii.map(r=>[m+':'+r,metric()])));
  const ids=new Map(Object.keys(stats).map(x=>[x,new Map()]));
  const idstats=Object.fromEntries(methods.flatMap(m=>radii.map(r=>[m+':'+r,identityEval(r)])));
  let next=0;const timings={seed,regime,bank,packets:capture.length,buffer_batches:0,clock_trace_sum:0,candidates:0,candidate_velocity_n:0,candidate_velocity_error_sum:0,candidate_velocity_opposite:0};
  for(let frame=1;frame<=Math.round(END/DT);frame++){
   const time=frame*DT,truth=truthAt(time),drop=(regime==='dropout'||regime==='dropout_exit')&&time>=.95&&time<2.10;
   while(next<capture.length&&capture[next].arrival<=time){inbox.ingest(capture[next],time);buffer.ingest(capture[next++],time);}
   const held=buffer.snapshot(time);
   timings.buffer_batches+=+(held.count>=3);
   const h=held.count<3?[]:room.pursuit(held.maps,room.bg,room.reconstruct(held.maps,true,room.bg,held.ages).scored,10,held.ages).map(d=>({...d,zstd:.8,sourceAge:held.sourceAge,B:sensitivity(d,room,held.maps)}));
   for(const d of h){const q=clockCov(d.B);timings.clock_trace_sum+=q[0][0]+q[1][1];timings.candidates++;}
   // Evaluation only: one-to-one matching of current candidates to current truth.
   const cm=metric();score(cm,truth,h,.75,new Map(),drop);
   timings.candidate_velocity_n+=cm.candidate_velocity_n;timings.candidate_velocity_error_sum+=cm.candidate_velocity_error_sum;timings.candidate_velocity_opposite+=cm.candidate_velocity_opposite;
   const det=Object.fromEntries(methods.map(m=>[m,tracks[m].step(h,time,p=>room.coverage(p,held.maps),held.count>=3).filter(d=>reportable(d,'evidence_800'))]));
   for(const m of methods)for(const radius of radii){const key=m+':'+radius;const pairs=score(stats[key],truth,det[m],radius,ids.get(key),drop);idstats[key].add(truth,det[m],pairs);}
  }
  timings.out_of_order=inbox.rejected();timings.arrived=next;timings.buffer=buffer.report();timings.guards=Object.fromEntries(methods.map(m=>[m,tracks[m].report()]));timing.push(timings);
  for(const m of methods)for(const radius of radii)rows.push({seed,regime,bank,method:m,radius,...stats[m+':'+radius],...idstats[m+':'+radius].finish()});
 }
 const metrics=[],ratio=(a,b)=>b?a/b:null;
 for(const bank of ['all','corner_layout','inset_layout'])for(const regime of ['all',...regimes])for(const method of methods)for(const radius of radii){
  const a=metric();
  for(const row of rows.filter(r=>r.method===method&&r.radius===radius&&(regime==='all'||r.regime===regime)&&(bank==='all'||r.bank===bank)))for(const k of Object.keys(a))a[k]+=row[k];
  if(a.truth!==a.tp+a.fn||a.coast_fp>a.coasted||a.empty_fp>a.fp||a.tp!==a.observed_tp+a.predicted_tp||a.fp!==a.observed_fp+a.predicted_fp)throw Error('metric invariant');
  metrics.push({bank,regime,method,radius,...a,recall:ratio(a.tp,a.truth),precision:ratio(a.tp,a.tp+a.fp),f1:ratio(2*a.tp,a.truth+a.tp+a.fp),idf1:ratio(2*a.idtp,2*a.idtp+a.idfp+a.idfn),matched_mean_error_m:ratio(a.err,a.tp),matched_xy_ellipse_95_coverage:ratio(a.xy_ellipse_95,a.xy_ellipse_n),matched_mean_ellipse_area_m2:ratio(a.ellipse_area_sum,a.xy_ellipse_n),matched_mean_velocity_error_mps:ratio(a.velocity_err_sum,a.xy_ellipse_n)});
 }
 return {seeds,dt:DT,max_age:MAX_AGE,frames_per_scene:END/DT,tests:{inherited:selftest(),buffer_and_prediction:bufferTests(),expiry:expiryTests(),clock:clockTests(),velocity_association:associationTests(),beam:beamTests(),merge:mergeTests()},weights,timing,metrics,rows};
}
console.log(JSON.stringify(experiment(),null,2));
