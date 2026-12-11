// Availability-aware coasting ablation on fresh synthetic scenes.
// Derived from background-pursuit-tracking.mjs blob e593aebc6a5dc6c43706bbbe85ce9c852f98cc65. Same detector, same nominal geometry, no new fitted thresholds.
// Synthetic classical tracking benchmark. Original forward model derived from main experiments/temporal-diagnostic.mjs blob 70ce60c08aca3ed67bb19e92c2e4ef7d6676b469. No external code copied.
function makeRoom(seed){
let rng=seed;
const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return(rng+.5)/4294967296};
const gauss=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
const R=16,D=20,dr=.7,dv=.2,step=.35, maxRange=10;
const sensors=[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]];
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
function simulate(truth,drop){
 const maps=sensors.map((_,i)=>{
 if(i===drop||drop===-2)return null;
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
function reconstruct(maps,rd,bg=null){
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
   const g=cell.g[i],r=g.r/dr-.5,j=Math.floor(r),f=r-j;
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

 function pursuit(maps,bg,scored,stop){
  const residual=Float64Array.from({length:5*R*D},(_,i)=>maps[Math.floor(i/(R*D))]?maps[Math.floor(i/(R*D))][i%(R*D)]-bg[Math.floor(i/(R*D))][i%(R*D)]:0);
  const shortlist=[]; const counts=new Map();
  for(const q of scored){
   if(q.score<.35||shortlist.length>=1200)break;
   const key=q.p[0]+','+q.p[1],n=counts.get(key)||0;if(n>=3)continue;
   counts.set(key,n+1);
   const idx=[],val=[];let n2=0,vis=0;
   for(let i=0;i<5;i++){
    const g=geom(q.p,i);if(!maps[i]||!g.visible)continue;vis++;
    const r=g.r/dr-.5,d=dot(g.u,q.v)/dv+(D-1)/2;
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
   peaks.push({p:[best.q.p[0],best.q.p[1],w?near.reduce((s,q)=>s+q.score*q.p[2],0)/w:best.q.p[2]],score:Math.sqrt(gain)/.05});
  }
  return peaks;
 }

const bg=sensors.map(()=>new Float64Array(R*D));
for(let f=0;f<12;f++){const a=simulate([],-1);for(let i=0;i<5;i++)for(let j=0;j<R*D;j++)bg[i][j]+=a[i][j]/12;}
function moveFurniture(){staticPts=staticPts.map((p,i)=>i<4?[Math.min(9.5,p[0]+1.4),Math.max(.5,p[1]-.65),p[2]]:p);}
// Necessary, not sufficient, condition for a detection opportunity: three available nominally visible sensors.
function coverage(p,maps){return maps.reduce((n,a,i)=>n+(a&&geom(p,i).visible?1:0),0);}
return {simulate,reconstruct,rand,bg,pursuit,moveFurniture,coverage};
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
 function step(detections,time,coverage=null){
  if(policy&&typeof coverage!=='function')throw Error('coverage metadata required');
  if(detections.length>8||!Number.isFinite(time)||last!==null&&time<=last)throw Error('invalid time or detector count');
  const dt=last===null?0:time-last;last=time;
  tracks=tracks.filter(t=>time-t.lastSeen<=.8);
  for(const t of tracks)t.a=t.a.map(a=>predict(a,dt));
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
   t.zstd=Math.max(.35,d.zstd);t.lastSeen=time;t.misses=0;t.negative=false;t.hits++;
   if(t.hits>=2)t.confirmed=true;
  }
  tracks=tracks.filter(t=>t.confirmed?t.misses<=3:t.misses===0);
  for(let j=0;j<detections.length;j++)if(!used.has(j)){
   const d=detections[j];tracks.push({id:nextId++,a:d.p.slice(0,2).map(x=>[x,0,R,0,1.5**2]),z:d.p[2],zstd:Math.max(.35,d.zstd),lastSeen:time,hits:1,misses:0,negative:false,confirmed:false});
  }
  // Keep internal association state, but withhold predicted output after an eligible negative observation until reacquired.
  return tracks.filter(t=>t.confirmed&&(!policy||!t.negative)).map(t=>({id:t.id,p:[t.a[0][0],t.a[1][0],t.z],v:t.a.map(a=>a[1]),varXY:t.a.map(a=>a[2]),zstd:t.zstd,coasted:t.misses>0}));
 }
 return {step};
}


function experiment(){
 const seeds=[801307,801331,801371,801403,801433,801469,801503,801541,801571,801607,801637,801671,801709,801743];
 const regimes=['empty','empty_drift','entry_exit','crossing','stop','dropout','partial'];
 const methods=['raw','column','column_track','background','background_track','pursuit','pursuit_track','pursuit_coverage'],radii=[.75,1.25],rows=[];
 function metric(){return {frames:0,truth:0,tp:0,fp:0,fn:0,stationary:0,stationary_tp:0,drop_truth:0,drop_tp:0,partial_truth:0,partial_tp:0,partial_fp:0,empty_frames:0,empty_fp:0,coasted:0,coast_fp:0,id_changes:0,err:0,vel_err:0,vel_n:0};}
 function score(a,truth,det,radius,ids,drop,partial){
  const cost=truth.map(t=>det.map(d=>{const e=Math.hypot(...t.p.map((x,k)=>x-d.p[k]));return e<=radius?e:Infinity;}));
  let best={n:-1,e:Infinity,pairs:[]};
  function rec(i,used,pairs,n,e){
   if(i===truth.length){if(n>best.n||n===best.n&&e<best.e)best={n,e,pairs:[...pairs]};return;}
   rec(i+1,used,[...pairs,-1],n,e);
   for(let j=0;j<det.length;j++)if(!used.has(j)&&Number.isFinite(cost[i][j])){used.add(j);rec(i+1,used,[...pairs,j],n+1,e+cost[i][j]);used.delete(j);}
  }
  rec(0,new Set(),[],0,0);
  a.frames++;a.truth+=truth.length;a.tp+=best.n;a.fp+=det.length-best.n;a.fn+=truth.length-best.n;a.err+=best.e;
  if(!truth.length){a.empty_frames++;a.empty_fp+=det.length;}
  if(drop){a.drop_truth+=truth.length;a.drop_tp+=best.n;}
  if(partial){a.partial_truth+=truth.length;a.partial_tp+=best.n;a.partial_fp+=det.length-best.n;}
  const used=new Set(best.pairs.filter(j=>j>=0));
  for(let j=0;j<det.length;j++)if(det[j].coasted){a.coasted++;if(!used.has(j))a.coast_fp++;}
  for(let i=0;i<truth.length;i++){
   const j=best.pairs[i],t=truth[i],d=det[j];
   if(Math.hypot(...t.v)<.01){a.stationary++;if(j>=0)a.stationary_tp++;}
   if(j>=0&&d.id!==undefined){
    if(ids.has(t.id)&&ids.get(t.id)!==d.id)a.id_changes++;
    ids.set(t.id,d.id);
    a.vel_err+=Math.hypot(t.v[0]-d.v[0],t.v[1]-d.v[1]);a.vel_n++;
   }
  }
 }
 for(let k=0;k<seeds.length;k++){
  const seed=seeds[k],regime=regimes[k%regimes.length],room=makeRoom(seed),u=room.rand;
  const trackers=Object.fromEntries(['column','background','pursuit'].map(m=>[m,makeTracker()]));
  const aware=makeTracker(true);
  const stats=Object.fromEntries(methods.flatMap(m=>radii.map(r=>[m+':'+r,metric()])));
  const ids=new Map(Object.keys(stats).map(x=>[x,new Map()]));
  const cx=4.5+u(),cy=3+u(),speed=.65+.35*u(),offset=.45+.3*u(),x3=2+5*u(),y3=7+.8*u(),heights=[.85+.45*u(),.85+.45*u(),.85+.45*u()];
  let time=0;
  for(let f=0;f<16;f++){
   if(f)time+=.15+.1*u();
   if(regime==='empty_drift'&&f===4)room.moveFurniture();
   const truth=[];
   if(!regime.startsWith('empty')){
    const moving=regime!=='stop'||time<1.2, move=regime==='stop'?Math.min(time,1.2):time;
    if(regime!=='entry_exit'||f>=3&&f<11)truth.push({id:0,p:[cx-1.6+speed*time,cy,heights[0]],v:[speed,0,0]});
    if(regime!=='entry_exit'||f>=6&&f<13)truth.push({id:1,p:[cx+1.6-speed*time,regime==='crossing'?cy+offset:cy+2.6,heights[1]],v:[-speed,0,0]});
    if(regime!=='entry_exit')truth.push({id:2,p:[x3,y3-.45*move,heights[2]],v:[0,moving?-.45:0,0]});
   }
   const drop=regime==='dropout'&&f>=7&&f<=9;
   const maps=room.simulate(truth,drop?-2:regime==='dropout'?f%5:-1);
   const partial=regime==='partial'&&f>=7&&f<=9;
   if(partial){maps[f%5]=null;maps[(f+1)%5]=null;}
   const a=room.reconstruct(maps,true),b=room.reconstruct(maps,true,room.bg);
   const col=columns(a.scored),bg=columns(b.scored);
   const sparse=room.pursuit(maps,room.bg,b.scored,10).map(d=>({...d,zstd:.8}));
   const detections={raw:a.peaks,column:col,background:bg,pursuit:sparse};
   for(const m of ['column','background','pursuit'])detections[m+'_track']=trackers[m].step(detections[m],time);
   detections.pursuit_coverage=aware.step(sparse,time,p=>room.coverage(p,maps));
   for(const m of methods)for(const radius of radii)score(stats[m+':'+radius],truth,detections[m],radius,ids.get(m+':'+radius),drop,partial);
  }
  for(const m of methods)for(const radius of radii)rows.push({seed,regime,method:m,radius,...stats[m+':'+radius]});
 }
 const metrics=[];
 const ratio=(n,d)=>d?n/d:null;
 for(const regime of ['all',...regimes])for(const method of methods)for(const radius of radii){
  const a=metric();for(const row of rows.filter(r=>r.method===method&&r.radius===radius&&(regime==='all'||r.regime===regime)))for(const k of Object.keys(a))a[k]+=row[k];
  if(a.truth!==a.tp+a.fn||a.coast_fp>a.coasted||a.empty_fp>a.fp)throw Error('count invariant');
  metrics.push({regime,method,radius,...a,recall:ratio(a.tp,a.truth),precision:ratio(a.tp,a.tp+a.fp),f1:ratio(2*a.tp,a.truth+a.tp+a.fp),stationary_recall:ratio(a.stationary_tp,a.stationary),dropout_recall:ratio(a.drop_tp,a.drop_truth),matched_mean_error_m:ratio(a.err,a.tp),matched_mean_xy_velocity_error_mps:ratio(a.vel_err,a.vel_n)});
 }
 for(const a of metrics.filter(x=>x.regime==='all'))if(a.frames!==224||a.truth!==414||a.empty_frames!==76)throw Error('suite invariant '+JSON.stringify(a));
 return {seeds,frames_per_scene:16,source_blobs:{tracker:'d89328c4b8d6006d50ca66850937109d791022db',pursuit:'9961929b7fc8545a0db57813bc4aa6a0b0f71475'},notes:'Synthetic only; fresh seeds, same nominal additive forward model, fixed sensors, no SDR or actual asynchronous node data. Partial regime masks two radars on three frames. The availability policy withholds coast output after an unmatched update with at least three available nominally visible radars, retains state under original expiry rules, and clears suppression only on reacquisition. Geometry and current frame mask only; no truth or count in inference. Coverage is a necessary heuristic condition, not calibrated detection probability. 12 empty calibration frames; abrupt synthetic entry/exit. Matched errors and nonstandard identity counts. All detector settings unchanged. Previous source blob e593aebc6a5dc6c43706bbbe85ce9c852f98cc65.',metrics,rows};
}
function selftest(){
 const a=assign([[1,2],[1,Infinity]],2,2,9.21);if(a.join(',')!=='1,0')throw Error('global assignment');
 const tr=makeTracker(),d={p:[2,2,1],zstd:.5};
 if(tr.step([d],0).length!==0||tr.step([d],.2).length!==1)throw Error('confirmation');
 const coast=tr.step([],.4);if(coast.length!==1||!coast[0].coasted||coast[0].varXY.some(x=>x<=0))throw Error('coast');
 if(tr.step([],1.1).length)throw Error('expiration');
 let rejected=false;try{tr.step([],1.0)}catch(e){rejected=true;}if(!rejected)throw Error('timestamp order');
 const aware=makeTracker(true),full=()=>5,poor=()=>2,none=()=>0;
 aware.step([d],0,full);if(aware.step([d],.2,full).length!==1)throw Error('aware confirm');
 if(aware.step([],.3,poor).length!==1)throw Error('partial coast');
 if(aware.step([],.4,full).length!==0)throw Error('negative suppression');
 if(aware.step([],.5,none).length!==0)throw Error('negative persists across loss');
 if(aware.step([d],.6,full)[0]?.id!==1)throw Error('reacquisition retains ID');
 if(aware.step([],.7,none).length!==1)throw Error('outage coast');
 let bad=false;try{aware.step([], .8)}catch(e){bad=true;}if(!bad)throw Error('metadata required');
 return '12 assertions passed';
}

const tests=selftest();const result=experiment();result.tests=tests;console.log(JSON.stringify(result,null,2));
