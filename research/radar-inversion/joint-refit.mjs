// Synthetic only. Derived from sparse-mismatch.mjs blob 9961929b7fc8545a0db57813bc4aa6a0b0f71475.
// Fixed prior stop=10; compare greedy with nonnegative coordinate refitting of selected atoms.
// S. Wright (2015), Coordinate descent algorithms, https://arxiv.org/abs/1502.04759.
// Reproduce: node research/radar-inversion/joint-refit.mjs
function refit(residual, active, sweeps=24){
 const energy=()=>residual.reduce((s,x)=>s+x*x,0);
 const start=energy();let prev=start,updates=0;
 for(let sweep=0;sweep<sweeps;sweep++){
  let change=0;
  for(const a of active){
   let c=0;for(let j=0;j<a.idx.length;j++)c+=a.val[j]*residual[a.idx[j]];
   const next=Math.max(0,a.amp+c/a.n2),delta=next-a.amp;
   for(let j=0;j<a.idx.length;j++)residual[a.idx[j]]-=delta*a.val[j];
   a.amp=next;change=Math.max(change,Math.abs(delta));updates++;
  }
  const now=energy();if(now>prev+1e-8)throw Error('coordinate descent increased energy');
  prev=now;if(change<1e-8)break;
 }
 let kkt=0;
 for(const a of active){
  let c=0;for(let j=0;j<a.idx.length;j++)c+=a.val[j]*residual[a.idx[j]];
  kkt=Math.max(kkt,Math.abs(a.amp>1e-8?c:Math.max(0,c)));
 }
 return {reduction:start-prev,kkt,updates};
}
function testRefit(){
 const r=Float64Array.of(2,1);
 const a=[{idx:[0,1],val:[1,1],n2:2,amp:0},{idx:[0],val:[1],n2:1,amp:0}];
 const out=refit(r,a,80);
 if(Math.abs(a[0].amp-1)>1e-7||Math.abs(a[1].amp-1)>1e-7||out.kkt>1e-7)throw Error('known positive fit');
 const r2=Float64Array.of(-1,2),b=[{idx:[0],val:[1],n2:1,amp:0},{idx:[1],val:[1],n2:1,amp:0}];
 refit(r2,b);if(b[0].amp!==0||b[1].amp!==2||r2[0]!==-1)throw Error('nonnegative boundary');
 return 2;
}
function runScene(seed,regime,mismatch){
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
// Separate simulator geometry from nominal inversion. Draw fixed per-unit perturbations
// before the scene, using the same random draws in both conditions.
const errors=sensors.map(s=>({p:s.map(x=>x+.24*(rand()-.5)),yaw:.14*(rand()-.5),gain:.7+.6*rand(),rshift:.35*(rand()-.5),dshift:.5*(rand()-.5)}));
function trueGeom(p,i){
 if(!mismatch)return {...geom(p,i),rshift:0,dshift:0};
 const e=errors[i],a=sub(p,e.p),r=norm(a),u=a.map(x=>x/r);
 const az=Math.atan2(a[1],a[0]),b=Math.atan2(dirs[i][1],dirs[i][0])+e.yaw;
 const da=Math.atan2(Math.sin(az-b),Math.cos(az-b)),de=Math.asin(u[2])-Math.asin(dirs[i][2]);
 const visible=r<=maxRange&&r>.15&&Math.abs(da)<=Math.PI/4&&Math.abs(de)<=Math.PI/4;
 return {r,u,visible,gain:visible?e.gain*Math.cos(da)**4*Math.cos(de)**2:0,rshift:e.rshift,dshift:e.dshift};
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
  const g=trueGeom(p,i);if(!g.visible)return;
  const r=g.r/dr-.5+g.rshift, speed=dot(g.u,v), d=speed/dv+(D-1)/2+g.dshift;
  const amplitude=strength*g.gain*(5/Math.max(2,g.r))**2;
  for(let j=Math.max(0,Math.floor(r)-2);j<=Math.min(R-1,Math.ceil(r)+2);j++)
   for(let k=Math.max(0,Math.floor(d)-2);k<=Math.min(D-1,Math.ceil(d)+2);k++)
    a[j*D+k]+=amplitude*Math.exp(-.5*((j-r)**2/(mismatch?.72:.55)**2+(k-d)**2/(mismatch?.95:.75)**2));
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
function reconstruct(maps,rd,background=null,notch=!background){
 // Scores use only observations and geometry. Suppress near-zero Doppler (static clutter).
 const normalized=maps.map((a,s)=>a&&Float64Array.from(a,(x,i)=>{
 const k=i%D;
 return (background?Math.max(0,x-background[s][i]-.04):Math.max(0,x-.13))*(notch&&Math.abs(k-(D-1)/2)<1?.2:1);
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
 // Greedy nonnegative matching pursuit on signed residual. Candidate locations/velocities
 // generated by the same background backprojection, no known target count.
 // Dictionary is deliberately a simplified point response, not the extended simulator body.
 function pursuit(maps,bg,scored,stop,joint=false){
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
  let prev=energy();const initialEnergy=prev,active=[];let refitReduction=0,maxKkt=0,updates=0;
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
   active.push({...best,amp});
   if(joint){
    const fit=refit(residual,active);
    refitReduction+=fit.reduction;maxKkt=Math.max(maxKkt,fit.kkt);updates+=fit.updates;
    prev=energy();
   }
   // Height centroid from nearby originally supported hypotheses, not a resolved height.
   const near=scored.filter(q=>q.p[0]===best.q.p[0]&&q.p[1]===best.q.p[1]&&q.score>=best.q.score-.07);
   const w=near.reduce((s,q)=>s+q.score,0);
   peaks.push({p:[best.q.p[0],best.q.p[1],w?near.reduce((s,q)=>s+q.score*q.p[2],0)/w:best.q.p[2]],score:Math.sqrt(gain)/.05});
  }
  // Keep the original NMS during selection; only reject weak fitted amplitudes at output.
  const out=joint?peaks.filter((p,i)=>active[i].amp>=.15):peaks;
  out.fit={initialEnergy,finalEnergy:energy(),refitReduction,maxKkt,updates,selected:active.length,emitted:out.length};
  // Rebuild residual independently from selected atoms (including non-emitted weak fits).
  const check=Float64Array.from({length:5*R*D},(_,i)=>maps[Math.floor(i/(R*D))]?maps[Math.floor(i/(R*D))][i%(R*D)]-bg[Math.floor(i/(R*D))][i%(R*D)]:0);
  for(const a of active)for(let j=0;j<a.idx.length;j++)check[a.idx[j]]-=a.amp*a.val[j];
  if(check.some((x,i)=>Math.abs(x-residual[i])>1e-8)||active.some(a=>a.amp<0)||out.fit.finalEnergy>initialEnergy+1e-8)throw Error('residual reconstruction invariant');
  return out;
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
 for(let frame=0;frame<3;frame++){
  const t=.2*frame,truth=initial.map(q=>({p:q.p.map((p,i)=>p+t*q.v[i]),v:q.v}));
  const maps=simulate(truth,regime==='dropout'?(seed+frame)%5:-1);
  const a=reconstruct(maps,true),b=reconstruct(maps,true,bg);
  for(const [method,peaks] of [['raw',a.peaks],['column_notch',columns(a.scored)],['background_no_notch',columns(b.scored)],['pursuit_10',pursuit(maps,bg,b.scored,10)],['joint_refit_10',pursuit(maps,bg,b.scored,10,true)]]){
   for(const radius of [.75,1.25])rows.push({seed,regime,mismatch,frame,method,radius,...evaluate(truth,peaks,radius),...(peaks.fit?{fit:peaks.fit}:{})});
  }
 }
 return rows;
}
function suite(){
 const rows=[],regimes=['empty','empty_drift','mixed','stationary','drift','dropout'];
 for(const mismatch of [false,true])for(let i=0;i<regimes.length;i++)for(let rep=0;rep<2;rep++)rows.push(...runScene(95173+137*i+rep*31,regimes[i],mismatch));
 const sums=new Map();
 for(const a of rows)for(const regime of [a.regime,'all']){
  const k=[a.mismatch,regime,a.method,a.radius].join('|');
  if(!sums.has(k))sums.set(k,{mismatch:a.mismatch,regime,method:a.method,radius:a.radius,frames:0,tp:0,fp:0,fn:0,stat_total:0,stat_tp:0,err:0,zerr:0});
  const v=sums.get(k);v.frames++;for(const x of ['tp','fp','fn','stat_total','stat_tp','err','zerr'])v[x]+=a[x];
 }
 const metrics=[...sums.values()].map(({err,zerr,...v})=>({...v,precision:v.tp+v.fp?v.tp/(v.tp+v.fp):null,recall:v.tp+v.fn?v.tp/(v.tp+v.fn):null,stationary_recall:v.stat_total?v.stat_tp/v.stat_total:null,f1:2*v.tp+v.fp+v.fn?2*v.tp/(2*v.tp+v.fp+v.fn):null,matched_mean_error_m:v.tp?err/v.tp:null,matched_mean_abs_z_error_m:v.tp?zerr/v.tp:null}));
 if(rows.length!==720)throw Error('row count '+rows.length);
 for(const v of metrics.filter(v=>v.regime==='all'))if(v.tp+v.fn!==72||v.stat_total!==36||v.frames!==36)throw Error('target count invariant '+JSON.stringify(v));
 const fitSummary=[];
 for(const mismatch of [false,true])for(const method of ['pursuit_10','joint_refit_10']){
  const a=rows.filter(r=>r.mismatch===mismatch&&r.method===method&&r.radius===1.25).map(r=>r.fit);
  fitSummary.push({mismatch,method,frames:a.length,initialEnergy:a.reduce((s,q)=>s+q.initialEnergy,0),finalEnergy:a.reduce((s,q)=>s+q.finalEnergy,0),refitReduction:a.reduce((s,q)=>s+q.refitReduction,0),maxKkt:Math.max(...a.map(q=>q.maxKkt)),updates:a.reduce((s,q)=>s+q.updates,0),selected:a.reduce((s,q)=>s+q.selected,0),emitted:a.reduce((s,q)=>s+q.emitted,0)});
 }
 return {source_blob:'9961929b7fc8545a0db57813bc4aa6a0b0f71475',seed_formula:'95173+137*regime_index+31*replicate',unit_tests:testRefit(),notes:'Synthetic only. Fresh layouts, same nominal/perturbed generator as prior study. Fixed stop=10, 24 cyclic nonnegative amplitude sweeps after each selected atom; weak amplitudes below .15 filtered at output only. No target count, measured calibration, SDR or hardware data. Fit diagnostics include selected but non-emitted weak atoms. Not globally optimal or calibrated.',fitSummary,metrics,rows};
}

console.log(JSON.stringify(suite(),null,2));
