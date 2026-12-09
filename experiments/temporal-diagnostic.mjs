// Causal column aggregation diagnostic. Same synthetic trajectories, different noise seeds; no independent scene holdout.
function roomExperiment(seed=93261, mode='raw'){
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
 const visible=r<=maxRange&&r>.15&&Math.abs(da)<=Math.PI/3&&Math.abs(de)<=Math.PI/4;
 return {r,u,visible,gain:visible?Math.cos(da)**2*Math.cos(de)**2:0};
}
const grid=[];
for(let x=step/2;x<10;x+=step)for(let y=step/2;y<10;y+=step)for(let z=step/2;z<2.8;z+=step){
 const p=[x,y,z];grid.push({p,g:sensors.map((_,i)=>geom(p,i))});
}
const velocities=[[0,0,0]];
for(const speed of [.55,1.1])for(let i=0;i<8;i++)velocities.push([speed*Math.cos(i*Math.PI/4),speed*Math.sin(i*Math.PI/4),0]);
const furniture=[[5,5,.75],[2,8,.8],[8,2,.8],[8,8,1.2]];
const staticPts=furniture.flatMap(p=>[[-.5,0,0],[.5,0,0],[0,-.4,0],[0,.4,0]].map(o=>p.map((x,i)=>x+o[i])));
function simulate(truth,drop){
 const maps=sensors.map((_,i)=>{
 if(i===drop)return null;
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
function match(truth,peaks){
 let best={n:-1,sum:Infinity,errors:[]};
 function walk(i,used,errors){
 if(i===truth.length){const sum=errors.reduce((a,b)=>a+b,0);if(errors.length>best.n||errors.length===best.n&&sum<best.sum)best={n:errors.length,sum,errors:[...errors]};return;}
 walk(i+1,used,errors);
 for(let j=0;j<peaks.length;j++){if(used.has(j))continue;const d=dist(truth[i].p,peaks[j].p);if(d>1.25)continue;used.add(j);errors.push(d);walk(i+1,used,errors);errors.pop();used.delete(j);}
 }
 walk(0,new Set(),[]);return {matched:best.n,errors:best.errors,fp:peaks.length-best.n,miss:truth.length-best.n};
}
// Causal memory in x/y, with explicit height uncertainty. No known target count.
let history=new Map();
function refine(scored, raw){
 if(mode==='raw')return raw;
 const columns=new Map();
 for(const q of scored){
  const k=q.p[0]+','+q.p[1];
  if(!columns.has(k))columns.set(k,[]);
  columns.get(k).push(q);
 }
 const col=[];
 for(const a of columns.values()){
  const high=a[0].score, keep=a.filter(q=>q.score>=high-.07);
  const w=keep.reduce((s,q)=>s+q.score,0);
  const z=keep.reduce((s,q)=>s+q.p[2]*q.score,0)/w;
  const zstd=Math.sqrt(keep.reduce((s,q)=>s+q.score*(q.p[2]-z)**2,0)/w);
  col.push({p:[a[0].p[0],a[0].p[1],z],v:a[0].v,score:high,zstd});
 }
 const next=new Map();
 for(const q of col){
  const key=q.p[0]+','+q.p[1];
  const old=history.get(key)||0;
  let predicted=0;
  // Search previous nearby columns, a conservative motion gate (<~0.5 m per update).
  for(const a of [-1,0,1])for(const b of [-1,0,1]){
   const k=(Math.round(q.p[0]/step-.5)+a)+','+(Math.round(q.p[1]/step-.5)+b);
   predicted=Math.max(predicted,history.get(k)||0);
  }
  const state=.55*q.score+.45*predicted;
  next.set(Math.round(q.p[0]/step-.5)+','+Math.round(q.p[1]/step-.5),state);
  q.rank=mode==='temporal'?state:q.score;
 }
 history=next;col.sort((a,b)=>b.rank-a.rank);
 const peaks=[];
 for(const q of col){
  if(q.rank<(mode==='temporal'?.68:.68)||peaks.length>=8)break;
  if(peaks.every(p=>Math.hypot(p.p[0]-q.p[0],p.p[1]-q.p[1])>1.3))peaks.push(q);
 }
 return peaks;
}
const totals={},round=x=>Math.round(x*1000)/1000;let example;
for(const scenario of ["separated","crossing","dropout","one_stationary"]){
 history=new Map();
 for(const rd of [true])totals[scenario+":"+rd]={n:0,fp:0,miss:0,e:[]};
 for(let f=0;f<10;f++){
 const t=f*.2, crossing=scenario==="crossing";
 const truth=[{p:[crossing?4.1+t:2.5+t,4,1.05],v:[1,0,0]},{p:[crossing?5.9-t:7.8-t,crossing?4.65:6.8,1.1],v:[-1,0,0]},{p:[5,scenario==="one_stationary"?8:7.5-.55*t,1],v:[0,scenario==="one_stationary"?0:-.55,0]}];
 const maps=simulate(truth,scenario==="dropout"?f%5:-1);
 for(const rd of [true]){
 const out=reconstruct(maps,rd);out.peaks=refine(out.scored,out.peaks);const m=match(truth,out.peaks),z=totals[scenario+":"+rd];
 z.n+=m.matched;z.fp+=m.fp;z.miss+=m.miss;z.e.push(...m.errors);
 if(scenario==="separated"&&f===5&&rd)example={truth,sensors,furniture,grid_spacing_m:step,points:out.scored.slice(0,500).map(q=>({x:round(q.p[0]),y:round(q.p[1]),z:round(q.p[2]),score:round(q.score)})),peaks:out.peaks.map(q=>({p:q.p.map(round),score:round(q.score)}))};
 }
 }
}
const results=Object.entries(totals).map(([k,z])=>({scenario:k.split(":")[0],method:k.endsWith("true")?"range_doppler":"range_only",matched:z.n,missed:z.miss,false_peaks:z.fp,matched_mean_error_m:z.n?round(z.e.reduce((a,b)=>a+b,0)/z.n):null}));
if(results.some(r=>r.matched+r.missed!==30))throw Error("matching invariant");
return {summary:{seed,room_m:[10,10,2.8],frames_per_scenario:10,grid_points:grid.length,grid_spacing_m:step,range_bin_m:dr,assumed_velocity_bin_mps:dv,threshold:.42,matching_radius_m:1.25,notes:"Synthetic extended scatterers, approximate beams, additive noise and simple ghost surrogate; not measured hardware. Static suppression intentionally weakens stationary targets; no temporal tracking, no SDR contribution, no calibrated Doppler mapping. Scores are heuristic, not probabilities. Matched error excludes misses.",results},example};
}
const results=[];
for(const seed of [93261,20261209,172903])for(const mode of ['raw','column','temporal']){const r=roomExperiment(seed,mode).summary.results;const matched=r.reduce((a,x)=>a+x.matched,0),fp=r.reduce((a,x)=>a+x.false_peaks,0);results.push({seed,mode,matched,fp,recall:matched/120,precision:matched/(matched+fp),f1:2*matched/(120+matched+fp),scenarios:r});}
console.log(JSON.stringify(results,null,2));
