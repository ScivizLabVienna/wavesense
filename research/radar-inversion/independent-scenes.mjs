// New synthetic scene layouts; fixed main backprojection and column baselines.
function runScene(seed,regime){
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
const furniture=Array.from({length:6},()=>[1+8*rand(),1+8*rand(),.5+.8*rand()]);
let staticPts=furniture.flatMap(p=>[[-.5,0,0],[.5,0,0],[0,-.4,0],[0,.4,0]].map(o=>p.map((x,i)=>x+o[i])));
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
function reconstruct(maps,rd,background=null){
 // Scores use only observations and geometry. Suppress near-zero Doppler (static clutter).
 const normalized=maps.map((a,s)=>a&&Float64Array.from(a,(x,i)=>{
 const k=i%D;
 return background?Math.max(0,x-background[s][i]-.04):Math.max(0,x-.13)*(Math.abs(k-(D-1)/2)<1?.2:1);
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
 // Fixed methods, thresholds carried over from main; background variant restores zero Doppler.
 function columns(scored,threshold=.68){
  const groups=new Map();
  for(const q of scored){const key=q.p[0]+','+q.p[1];if(!groups.has(key))groups.set(key,[]);groups.get(key).push(q);}
  const cols=[];
  for(const a of groups.values()){
   const high=a[0].score, keep=a.filter(q=>q.score>=high-.07), w=keep.reduce((s,q)=>s+q.score,0);
   cols.push({p:[a[0].p[0],a[0].p[1],keep.reduce((s,q)=>s+q.score*q.p[2],0)/w],score:high});
  }
  cols.sort((a,b)=>b.score-a.score);const peaks=[];
  for(const q of cols){if(q.score<threshold||peaks.length>=8)break;if(peaks.every(p=>Math.hypot(p.p[0]-q.p[0],p.p[1]-q.p[1])>1.3))peaks.push(q);}
  return peaks;
 }
 function evaluate(truth,peaks,radius){
  let best={pairs:[],err:Infinity};
  function rec(i,used,pairs,err){
   if(i===truth.length){if(pairs.length>best.pairs.length||(pairs.length===best.pairs.length&&err<best.err))best={pairs:[...pairs],err};return;}
   rec(i+1,used,pairs,err);
   for(let j=0;j<peaks.length;j++){if(used.has(j))continue;const d=dist(truth[i].p,peaks[j].p);if(d>radius)continue;used.add(j);pairs.push([i,j,d]);rec(i+1,used,pairs,err+d);pairs.pop();used.delete(j);}
  }
  rec(0,new Set(),[],0);
  return {tp:best.pairs.length,fp:peaks.length-best.pairs.length,fn:truth.length-best.pairs.length,
   stat_total:truth.filter(t=>norm(t.v)===0).length,
   stat_tp:best.pairs.filter(([i])=>norm(truth[i].v)===0).length,
   err:best.pairs.reduce((s,q)=>s+q[2],0),
   zerr:best.pairs.reduce((s,[i,j])=>s+Math.abs(truth[i].p[2]-peaks[j].p[2]),0)};
 }
 // Independent empty observations, averaged before target entry; no truth used by inference.
 const bg=sensors.map(()=>new Float64Array(R*D));
 for(let k=0;k<12;k++){const a=simulate([],-1);for(let i=0;i<5;i++)for(let j=0;j<R*D;j++)bg[i][j]+=a[i][j]/12;}
 if(regime==='drift'||regime==='empty_drift'){
  // Move one furniture item after calibration, preserving all other geometry.
  staticPts=staticPts.map((p,i)=>i<4?[Math.min(9.5,p[0]+1.4),Math.max(.5,p[1]-.65),p[2]]:p);
 }
 const initial=[];
 const count=regime.startsWith('empty')?0:3;
 for(let k=0;k<count;k++){
  let p=null;
  for(let tries=0;tries<100;tries++){const q=[2.1+5.8*rand(),2.1+5.8*rand(),.75+.6*rand()];if(initial.every(t=>Math.hypot(t.p[0]-q[0],t.p[1]-q[1])>1.5)){p=q;break;}}
  if(!p)throw Error('scene placement failed');
  const angle=rand()*2*Math.PI,speed=regime==='stationary'||k===2?0:.4+.9*rand();
  initial.push({p,v:[speed*Math.cos(angle),speed*Math.sin(angle),0]});
 }
 const rows=[];
 for(let frame=0;frame<5;frame++){
  const t=.2*frame,truth=initial.map(q=>({p:q.p.map((p,i)=>p+t*q.v[i]),v:q.v}));
  const maps=simulate(truth,regime==='dropout'?(seed+frame)%5:-1);
  const a=reconstruct(maps,true),b=reconstruct(maps,true,bg);
  for(const [method,peaks] of [['raw',a.peaks],['column',columns(a.scored)],['background_column',columns(b.scored)],['column_055',columns(a.scored,.55)],['background_column_055',columns(b.scored,.55)]]){
   for(const radius of [.75,1.25])rows.push({seed,regime,frame,method,radius,...evaluate(truth,peaks,radius)});
  }
 }
 return rows;
}
function suite(){
 const rows=[];
 const regimes=['empty','empty_drift','mixed','stationary','drift','dropout'];
 for(let i=0;i<regimes.length;i++)for(let rep=0;rep<2;rep++)rows.push(...runScene(4101+101*i+rep*23,regimes[i]));
 const sums=new Map();
 for(const a of rows)for(const regime of [a.regime,'all']){
  const k=[regime,a.method,a.radius].join('|');
  if(!sums.has(k))sums.set(k,{regime,method:a.method,radius:a.radius,frames:0,tp:0,fp:0,fn:0,stat_total:0,stat_tp:0,err:0,zerr:0});
  const v=sums.get(k);v.frames++;for(const x of ['tp','fp','fn','stat_total','stat_tp','err','zerr'])v[x]+=a[x];
 }
 const metrics=[...sums.values()].map(({err,zerr,...v})=>({...v,precision:v.tp+v.fp?v.tp/(v.tp+v.fp):null,recall:v.tp+v.fn?v.tp/(v.tp+v.fn):null,stationary_recall:v.stat_total?v.stat_tp/v.stat_total:null,f1:2*v.tp+v.fp+v.fn?2*v.tp/(2*v.tp+v.fp+v.fn):null,matched_mean_error_m:v.tp?err/v.tp:null,matched_mean_abs_z_error_m:v.tp?zerr/v.tp:null}));
 if(rows.length!==600)throw Error('expected 60 frames × 5 methods × 2 radii');
 for(const v of metrics.filter(v=>v.regime==='all'))if(v.tp+v.fn!==120||v.stat_total!==60||v.frames!==60)throw Error('target count invariant '+JSON.stringify(v));
 return {source_blob:'7fd93fe471db065112a39b025cec9319775d5464',notes:'Synthetic held-out scene layouts and continuous headings, not physical measurements. Same main forward model and ghost surrogate; inverse crime remains. Background captured before target entry; stationary targets already present in calibration cannot be recovered. Drift moves one object. No SDR. Thresholds .68 (existing column) and .55 (declared sensitivity comparison); no post-hoc tuning.',metrics,rows};
}

console.log(JSON.stringify(suite(),null,2));
