// Synthetic acquisition-time geometry transfer diagnostic; no hardware data.
function experiment(){
 const seed=821203; let state=seed; const u=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)+.5)/4294967296, n=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const sensors=[[0,0],[10,0],[10,10],[0,10],[5,0]], dr=.7,dv=.2,R=16,D=20;
 const grid=[];for(let x=.25;x<10;x+=.5)for(let y=.25;y<10;y+=.5)grid.push([x,y]);
 const velocities=[[0,0]];for(const s of [.8,1.6])for(let i=0;i<8;i++)velocities.push([s*Math.cos(i*Math.PI/4),s*Math.sin(i*Math.PI/4)]);
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 function predict(p,v,age,s,a=[0,0]){
  const x=p[0]-age*v[0]+.5*age*age*a[0]-s[0],y=p[1]-age*v[1]+.5*age*age*a[1]-s[1],r=Math.hypot(x,y);
  return [r,r>1e-8?(x*(v[0]-age*a[0])+y*(v[1]-age*a[1]))/r:0];
 }
 function assert(x,msg){if(!x)throw Error(msg)}
 const a=predict([5,0],[1,0],.5,[0,0]);assert(a[0]===4.5&&a[1]===1,"acquisition-time sign");
 const b=predict([5,0],[1,0],.5,[10,0]);assert(b[0]===5.5&&b[1]===-1,"radial sign");
 const c=predict([5,0],[1,0],.5,[0,0],[2,0]);assert(c[0]===4.75&&c[1]===0,"acceleration fixture");
 function observe(truth,span){
  return sensors.map(s=>{
   const age=u()*span,stamp=Math.max(0,age+.02*n()),peaks=[];
   if(u()<.08)return {stamp,peaks:null};
   for(const t of truth){
    const [r,d]=predict(t.p,t.v,age,s,t.a);
    if(u()<.10||r>=R*dr||Math.abs(d)>=D*dv/2)continue;
    const ri=Math.floor((r+.10*n())/dr),di=Math.floor((d+.10*n())/dv+D/2);
    if(ri>=0&&ri<R&&di>=0&&di<D)peaks.push([dr*(ri+.5),dv*(di+.5-D/2)]);
   }
   if(u()<.35)peaks.push([dr*(Math.floor(u()*R)+.5),dv*(Math.floor(u()*D)+.5-D/2)]);
   for(let j=peaks.length-1;j>0;j--){const k=Math.floor(u()*(j+1));[peaks[j],peaks[k]]=[peaks[k],peaks[j]]}
   return {stamp,peaks};
  });
 }
 function infer(obs,mode){
  const remaining=obs.map(o=>o.peaks?.map(()=>true)??[]);
  const ages=obs.map(o=>mode==="simultaneous"?0:o.stamp+(mode==="biased_clock"?.35:0));
  const dict=[];
  for(const p of grid)for(const v of velocities){
   const links=obs.map((o,i)=>{
    if(!o.peaks)return [];
    const [r,d]=predict(p,v,ages[i],sensors[i]);
    if(r>R*dr)return [];
    return o.peaks.map(([rr,dd],j)=>({j,c:((rr-r)/.42)**2+((dd-d)/.28)**2})).filter(q=>q.c<4).sort((a,b)=>a.c-b.c);
   });
   if(links.filter(q=>q.length).length>=3)dict.push({p,v,links});
  }
  const found=[];
  for(let iter=0;iter<5;iter++){
   let best=null,score=2.1;
   for(const q of dict){
    if(found.some(f=>dist(q.p,f.p)<1))continue;
    let sum=0,support=0; const picked=[];
    for(let i=0;i<5;i++){
     const hit=q.links[i].find(h=>remaining[i][h.j]);
     if(hit){sum+=Math.exp(-.5*hit.c);support++;picked.push([i,hit.j])}
    }
    if(support>=3&&sum>score){best={p:q.p,v:q.v,picked};score=sum}
   }
   if(!best)break;
   found.push(best);
   for(const [i,j] of best.picked)remaining[i][j]=false;
  }
  return found;
 }
 assert(infer(sensors.map(()=>({stamp:0,peaks:[]})),"timestamped").length===0,"empty fixture");
 function match(truth,found,tol){let best={k:-1,e:Infinity};function rec(i,mask,k,e){if(i===truth.length){if(k>best.k||k===best.k&&e<best.e)best={k,e};return}rec(i+1,mask,k,e);for(let j=0;j<found.length;j++){let d=dist(truth[i].p,found[j].p);if(!(mask&(1<<j))&&d<=tol)rec(i+1,mask|(1<<j),k+1,e+d)}}rec(0,0,0,0);return best}
 const rows=[],modes=["simultaneous","timestamped","biased_clock"],scenes=64;
 for(const [regime,span,acc] of [["short_skew",.15,0],["long_skew",.65,0],["long_skew_acceleration",.65,2]]){
  const totals=Object.fromEntries(modes.map(m=>[m,{tp:0,tp075:0,fp:0,fn:0,sum_error:0,empty_fp:0}]));
  for(let k=0;k<scenes;k++){
   const truth=[];while(truth.length<k%4){
    const p=[1.8+6.4*u(),1.8+6.4*u()];if(truth.some(t=>dist(t.p,p)<1.4))continue;
    const angle=2*Math.PI*u(),speed=k%5===0?0:.4+1.2*u(),aa=2*Math.PI*u(),as=acc*u();
    truth.push({p,v:[speed*Math.cos(angle),speed*Math.sin(angle)],a:[as*Math.cos(aa),as*Math.sin(aa)]});
   }
   const obs=observe(truth,span);
   for(const mode of modes){
    const f=infer(obs,mode),m=match(truth,f,1.25),t=totals[mode];t.tp+=m.k;t.tp075+=match(truth,f,.75).k;t.fp+=f.length-m.k;t.fn+=truth.length-m.k;t.sum_error+=m.e;if(!truth.length)t.empty_fp+=f.length;
   }
  }
  for(const mode of modes){const t=totals[mode],den=2*t.tp+t.fp+t.fn;assert(t.tp+t.fn===96,"truth count");rows.push({regime,mode,...t,f1:2*t.tp/den,f1_075:2*t.tp075/den,matched_mean_error_m:t.sum_error/t.tp})}
 }
 return {seed,scenes_per_regime:scenes,truth_instances_per_regime:96,sensors,range_bins:R,range_gate_m:dr,doppler_bins:D,assumed_velocity_bin_mps:dv,grid_m:.5,velocity_bank:velocities,notes:"Synthetic unordered quantized peak lists, not actual RD tensors or a validated detector. Broad beam 2D, independent missing and false peaks, clock noise 20 ms, biased arm +350 ms age; no SDR, no tracking, no multipath or actual hardware. Paired within regime. Fixed heuristic score/gates; no target count at inference. Ages refer to the same output epoch. Matching is max-cardinality then min-error.",rows};
}
console.log(JSON.stringify(experiment(),null,2));
