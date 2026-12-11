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
const staticPts=furniture.flatMap(p=>[[-.5,0,0],[.5,0,0],[0,-.4,0],[0,.4,0]].map(o=>p.map((x,i)=>x+o[i])));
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
function reconstruct(maps,rd){
 // Scores use only observations and geometry. Suppress near-zero Doppler (static clutter).
 const normalized=maps.map(a=>a&&Float64Array.from(a,(x,i)=>{
 const k=i%D;return Math.max(0,x-.13)*(Math.abs(k-(D-1)/2)<1?.2:1);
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

return {simulate,reconstruct,rand};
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

function makeTracker(){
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
 function step(detections,time){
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
   if(j<0){t.misses++;if(!t.confirmed)t.hits=0;continue;}
   used.add(j);const d=detections[j];
   t.a=t.a.map((a,k)=>update(a,d.p[k]));t.z=.5*t.z+.5*d.p[2];
   t.zstd=Math.max(.35,d.zstd);t.lastSeen=time;t.misses=0;t.hits++;
   if(t.hits>=2)t.confirmed=true;
  }
  tracks=tracks.filter(t=>t.confirmed?t.misses<=3:t.misses===0);
  for(let j=0;j<detections.length;j++)if(!used.has(j)){
   const d=detections[j];tracks.push({id:nextId++,a:d.p.slice(0,2).map(x=>[x,0,R,0,1.5**2]),z:d.p[2],zstd:Math.max(.35,d.zstd),lastSeen:time,hits:1,misses:0,confirmed:false});
  }
  return tracks.filter(t=>t.confirmed).map(t=>({id:t.id,p:[t.a[0][0],t.a[1][0],t.z],v:t.a.map(a=>a[1]),varXY:t.a.map(a=>a[2]),zstd:t.zstd,coasted:t.misses>0}));
 }
 return {step};
}

function experiment(){
 const seeds=[42871,53712,64109,75331,86471,95773,108551,119347,121711,133337,145191,157889];
 const scenarios=['crossing','stop','dropout','separated'],methods=['raw','column','tracker'],radii=[.75,1.25],rows=[];
 function metric(){return {truth:0,tp:0,fp:0,miss:0,err:0,stationary:0,stationary_tp:0,dropout_truth:0,dropout_tp:0,coasted:0,id_changes:0,xy_95_inside:0,xy_95_total:0};}
 function score(a,truth,det,radius,ids,dropout){
  // Evaluation only. Optimal one-to-one matching (max cardinality, then min sum distance).
  const cost=truth.map(t=>det.map(d=>{const e=Math.hypot(...t.p.map((x,k)=>x-d.p[k]));return e<=radius?e:Infinity;}));
  // Tracker can have more than 8 coasting tracks; use recursive truth matching, no bitmask limit.
  let best={n:-1,e:Infinity,pairs:[]};
  function rec(i,used,pairs,n,e){
   if(i===truth.length){if(n>best.n||n===best.n&&e<best.e)best={n,e,pairs:[...pairs]};return;}
   rec(i+1,used,[...pairs,-1],n,e);
   for(let j=0;j<det.length;j++)if(!used.has(j)&&Number.isFinite(cost[i][j])){used.add(j);rec(i+1,used,[...pairs,j],n+1,e+cost[i][j]);used.delete(j);}
  }
  rec(0,new Set(),[],0,0);
  a.truth+=truth.length;a.tp+=best.n;a.fp+=det.length-best.n;a.miss+=truth.length-best.n;a.err+=best.e;
  if(dropout){a.dropout_truth+=truth.length;a.dropout_tp+=best.n;}
  for(let i=0;i<truth.length;i++){
   const j=best.pairs[i],t=truth[i],d=det[j];
   if(Math.hypot(...t.v)<.01){a.stationary++;if(j>=0)a.stationary_tp++;}
   if(j>=0&&d.id!==undefined){
    if(ids.has(t.id)&&ids.get(t.id)!==d.id)a.id_changes++;
    ids.set(t.id,d.id);
    a.xy_95_total++;const d2=(t.p[0]-d.p[0])**2/d.varXY[0]+(t.p[1]-d.p[1])**2/d.varXY[1];
    if(d2<=5.991)a.xy_95_inside++;
   }
  }
  a.coasted+=det.filter(d=>d.coasted).length;
 }
 // Freeze the settings above; new trajectories and furniture per seed, no tuning on this bank.
 for(let k=0;k<seeds.length;k++){
  const seed=seeds[k],scenario=scenarios[k%4],room=makeRoom(seed),tracker=makeTracker(),u=room.rand;
  const cy=3+3*u(),cx=4.5+u(),speed=.65+.35*u(), offset=.35+.45*u();
  const y3=6.9+.9*u(),x3=2+5*u(),height=()=>.85+.45*u();
  const heights=[height(),height(),height()];
  const stats=Object.fromEntries(methods.flatMap(m=>radii.map(r=>[m+':'+r,metric()])));
  const ids=new Map(radii.map(r=>[r,new Map()]));
  let time=0;
  for(let f=0;f<22;f++){
   if(f)time+=.15+.1*u();
   const crossing=scenario==='crossing',moving=scenario!=='stop'||time<1.6;
   const move3=scenario==='stop'?Math.min(time,1.6):time;
   const truth=[
    {id:0,p:[cx-1.6+speed*time,cy,heights[0]],v:[speed,0,0]},
    {id:1,p:[cx+1.6-speed*time,crossing?cy+offset:cy+2.6,heights[1]],v:[-speed,0,0]},
    {id:2,p:[x3,y3-.45*move3,heights[2]],v:[0,moving?-.45:0,0]}
   ];
   const fullDrop=scenario==='dropout'&&f>=9&&f<=11;
   const maps=room.simulate(truth,fullDrop?-2:scenario==='dropout'?f%5:-1);
   const {scored,peaks}=room.reconstruct(maps,true),col=columns(scored);
   const tr=tracker.step(col.map(d=>({...d})),time);
   for(const [m,d] of [['raw',peaks],['column',col],['tracker',tr]])for(const radius of radii)score(stats[m+':'+radius],truth,d,radius, m==='tracker'?ids.get(radius):new Map(),fullDrop);
  }
  for(const m of methods)for(const radius of radii)rows.push({seed,scenario,method:m,radius,...stats[m+':'+radius]});
 }
 const aggregate=[];
 for(const scenario of ['all',...scenarios])for(const method of methods)for(const radius of radii){
  const a=metric();
  for(const row of rows.filter(r=>r.method===method&&r.radius===radius&&(scenario==='all'||r.scenario===scenario)))for(const k of Object.keys(a))a[k]+=row[k];
  if(a.truth!==a.tp+a.miss)throw Error('count invariant');
  aggregate.push({scenario,method,radius,...a,recall:a.tp/a.truth,precision:a.tp/(a.tp+a.fp),f1:2*a.tp/(a.truth+a.tp+a.fp),mean_error_m:a.tp?a.err/a.tp:null,stationary_recall:a.stationary?a.stationary_tp/a.stationary:null,dropout_recall:a.dropout_truth?a.dropout_tp/a.dropout_truth:null,xy_95_coverage:a.xy_95_total?a.xy_95_inside/a.xy_95_total:null});
 }
 return {seeds,frames_per_scene:22,aggregate,rows,notes:'New synthetic trajectory and furniture bank; no real captures. 45 degree horizontal cutoff assumption; no SDR. State covariance heuristic, conditional matched coverage only. No fixed known target count in inference. Raw peaks and columns use same simulated observations as tracker. No tuning on this bank; future experiments need fresh scenes. ID changes count changes between successive matched observations including across gaps, not official MOT IDSW.'};
}

function selftest(){
 const a=assign([[1,2],[1,Infinity]],2,2,9.21);if(a.join(',')!=='1,0')throw Error('global assignment');
 const tr=makeTracker(),d={p:[2,2,1],zstd:.5};
 if(tr.step([d],0).length!==0||tr.step([d],.2).length!==1)throw Error('confirmation');
 const coast=tr.step([],.4);if(coast.length!==1||!coast[0].coasted||coast[0].varXY.some(x=>x<=0))throw Error('coast');
 if(tr.step([],1.1).length)throw Error('expiration');
 let rejected=false;try{tr.step([],1.0)}catch(e){rejected=true;}if(!rejected)throw Error('timestamp order');
 return '5 assertions passed';
}
const tests=selftest();const result=experiment();result.tests=tests;console.log(JSON.stringify(result,null,2));
