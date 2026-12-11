// Synthetic research baseline. No hardware accuracy claims.
// Derived from main a8e4e36167fbf5792d7036e3b147382967b850b4 / experiments/room10m.mjs, blob 7fd93fe471db065112a39b025cec9319775d5464.
// Paired policies share the exact same synthetic maps; no physical measurements.
function assert(x,m){if(!x)throw Error(m);}
function roomExperiment(){
const seed=93261;let rng=seed;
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
function boundedSample(a,r,d){
 const j=Math.min(R-2,Math.floor(r)),k=Math.min(D-2,Math.floor(d)),x=r-j,y=d-k;
 return (1-x)*((1-y)*a[j*D+k]+y*a[j*D+k+1])+x*((1-y)*a[(j+1)*D+k]+y*a[(j+1)*D+k+1]);
}
function reconstruct(maps,rd,bounded=false){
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
   const g=cell.g[i],r0=g.r/dr-.5,d0=dot(g.u,v)/dv+(D-1)/2;
   // Assumed half-cell support, not calibrated; no extrapolation outside it.
   if(bounded&&(r0<-.5||r0>=R-.5||(rd&&(d0<-.5||d0>=D-.5))))throw Error("unexpected outside support in unchanged baseline");
   const r=bounded?Math.max(0,Math.min(R-1,r0)):r0;
   const d=bounded?Math.max(0,Math.min(D-1,d0)):d0;
   const j=bounded?Math.min(R-2,Math.floor(r)):Math.floor(r),f=r-j;
   if(j<0||j>=R-1)continue;
   const val=rd?(bounded?boundedSample(normalized[i],r,d):sample(normalized[i],r,d)):(1-f)*ranges[i][j]+f*ranges[i][j+1];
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
const totals={},round=x=>Math.round(x*1000)/1000;let example;
const differences={range_only:{frames:0,peak_frames_changed:0,field_frames_changed:0,changed_scored_cells:0,max_abs_score_delta:0},range_doppler:{frames:0,peak_frames_changed:0,field_frames_changed:0,changed_scored_cells:0,max_abs_score_delta:0}};
let visiblePairs=0,nearRangePairs=0,farRangePairs=0,dopplerEndpointQueries=0,affectedCells=0,eligibleAffectedCells=0;
for(const c of grid){
 let affected=false,vis=0;
 for(const g of c.g){if(!g.visible)continue;vis++;visiblePairs++;
 const r=g.r/dr-.5;if(r<0){nearRangePairs++;affected=true;}if(r>=R-1){farRangePairs++;affected=true;}
 for(const v of velocities){const d=dot(g.u,v)/dv+(D-1)/2;if(d<0||d>=D-1){dopplerEndpointQueries++;affected=true;}}
 }
 if(affected){affectedCells++;if(vis>=3)eligibleAffectedCells++;}
}
function compare(a,b,z){
 z.frames++;
 if(JSON.stringify(a.peaks)!==JSON.stringify(b.peaks))z.peak_frames_changed++;
 const am=new Map(a.scored.map(q=>[q.p.join(","),q])),bm=new Map(b.scored.map(q=>[q.p.join(","),q]));
 let n=0;
 for(const key of new Set([...am.keys(),...bm.keys()])){
 const x=am.get(key),y=bm.get(key);
 if(JSON.stringify(x)!==JSON.stringify(y)){n++;z.max_abs_score_delta=Math.max(z.max_abs_score_delta,Math.abs((x?.score??0)-(y?.score??0)));}
 }
 z.changed_scored_cells+=n;if(n)z.field_frames_changed++;
}
for(const scenario of ["separated","crossing","dropout","one_stationary"]){
 for(const rd of [false,true])for(const policy of ["legacy","bounded"])totals[scenario+":"+rd+":"+policy]={n:0,fp:0,miss:0,e:[]};
 for(let f=0;f<10;f++){
 const t=f*.2, crossing=scenario==="crossing";
 const truth=[{p:[crossing?4.1+t:2.5+t,4,1.05],v:[1,0,0]},{p:[crossing?5.9-t:7.8-t,crossing?4.65:6.8,1.1],v:[-1,0,0]},{p:[5,scenario==="one_stationary"?8:7.5-.55*t,1],v:[0,scenario==="one_stationary"?0:-.55,0]}];
 const maps=simulate(truth,scenario==="dropout"?f%5:-1);
 for(const rd of [false,true]){
 const out=reconstruct(maps,rd),fixed=reconstruct(maps,rd,true);
 compare(out,fixed,differences[rd?"range_doppler":"range_only"]);
 for(const [policy,o] of [["legacy",out],["bounded",fixed]]){
 const m=match(truth,o.peaks),z=totals[scenario+":"+rd+":"+policy];
 z.n+=m.matched;z.fp+=m.fp;z.miss+=m.miss;z.e.push(...m.errors);
 }
 if(scenario==="separated"&&f===5&&rd)example={truth,sensors,furniture,grid_spacing_m:step,points:out.scored.slice(0,500).map(q=>({x:round(q.p[0]),y:round(q.p[1]),z:round(q.p[2]),score:round(q.score)})),peaks:out.peaks.map(q=>({p:q.p.map(round),score:round(q.score)}))};
 }
 }
}
const results=Object.entries(totals).map(([k,z])=>({scenario:k.split(":")[0],method:k.split(":")[1]==="true"?"range_doppler":"range_only",policy:k.split(":")[2],matched:z.n,missed:z.miss,false_peaks:z.fp,matched_mean_error_m:z.n?round(z.e.reduce((a,b)=>a+b,0)/z.n):null}));
assert(results.every(r=>r.matched+r.missed===30),"matching invariant");
return {summary:{geometry:{visiblePairs,nearRangePairs,farRangePairs,dopplerEndpointQueries,affectedCells,eligibleAffectedCells},differences,seed,room_m:[10,10,2.8],frames_per_scenario:10,grid_points:grid.length,grid_spacing_m:step,range_bin_m:dr,assumed_velocity_bin_mps:dv,threshold:.42,matching_radius_m:1.25,notes:"Synthetic extended scatterers, approximate beams, additive noise and simple ghost surrogate; not measured hardware. Static suppression intentionally weakens stationary targets; no temporal tracking, no SDR contribution, no calibrated Doppler mapping. Scores are heuristic, not probabilities. Matched error excludes misses.",results},example};
}
const result=roomExperiment().summary;
const expected=[{"scenario":"separated","method":"range_only","matched":23,"missed":7,"false_peaks":57,"matched_mean_error_m":0.716},{"scenario":"separated","method":"range_doppler","matched":30,"missed":0,"false_peaks":50,"matched_mean_error_m":0.613},{"scenario":"crossing","method":"range_only","matched":23,"missed":7,"false_peaks":57,"matched_mean_error_m":0.558},{"scenario":"crossing","method":"range_doppler","matched":29,"missed":1,"false_peaks":51,"matched_mean_error_m":0.581},{"scenario":"dropout","method":"range_only","matched":24,"missed":6,"false_peaks":56,"matched_mean_error_m":0.698},{"scenario":"dropout","method":"range_doppler","matched":30,"missed":0,"false_peaks":50,"matched_mean_error_m":0.64},{"scenario":"one_stationary","method":"range_only","matched":19,"missed":11,"false_peaks":61,"matched_mean_error_m":0.593},{"scenario":"one_stationary","method":"range_doppler","matched":21,"missed":9,"false_peaks":59,"matched_mean_error_m":0.684}];
assert(JSON.stringify(result.results.filter(x=>x.policy==="legacy").map(({policy,...x})=>x))===JSON.stringify(expected),"legacy baseline does not reproduce pinned published result");
console.log(JSON.stringify(result,null,2));
