// Synthetic artifact-model transfer diagnostic; see report. Node.js, no dependencies.
function experiment(){
 const seeds={cal:72831,test:81029}, sensors=[[0,0],[10,0],[10,10],[0,10],[5,0]], R=16, dr=.7, sig=.42, noise=.09, gain=[.65,.85,1.05,.75,.9];
 function rng(seed){let s=seed;const u=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)+.5)/4294967296;return {u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}}
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),dot=(a,b,n=a.length)=>{let v=0;for(let i=0;i<n;i++)v+=a[i]*b[i];return v};
 const kernel=r=>Array.from({length:R},(_,j)=>Math.exp(-.5*((dr*(j+.5)-r)/sig)**2));
 const add=(a,b,c)=>{for(let j=0;j<a.length;j++)a[j]+=c*b[j];return a};
 const base=(p,i)=>kernel(distance(p,sensors[i]));
 const echo=(p,i,m=2)=>kernel(m*distance(p,sensors[i]));
 const cal=rng(seeds.cal), fitted=[];
 for(let i=0;i<5;i++){
  let num=0,den=0;
  for(let j=0;j<20;j++){
   const r=2+2.5*cal.u(), d=kernel(r), e=kernel(2*r), a=1+cal.u();
   const y=d.map((v,k)=>a*(v+gain[i]*e[k])+noise*cal.n());
   // Remove unknown direct-return amplitude by projecting onto its complement.
   const ep=add([...e],d,-dot(e,d)/dot(d,d));
   const b=dot(y,ep)/dot(ep,ep), aa=dot(add([...y],e,-b),d)/dot(d,d);
   num+=aa*b;den+=aa*aa;
  }
  fitted.push(Math.max(0,num/den));
 }
 if(fitted.some((v,i)=>Math.abs(v-gain[i])>.15))throw Error("calibration fixture failed");
 const grid=[];for(let x=.25;x<10;x+=.5)for(let y=.25;y<10;y+=.5)grid.push([x,y]);
 const templates={direct:grid.map(p=>sensors.flatMap((_,i)=>base(p,i))),repeat:grid.map(p=>sensors.flatMap((_,i)=>add(base(p,i),echo(p,i),fitted[i])))};
 function reconstruct(y,method,n){
  const dict=templates[method], residual=[...y], found=[], N=n*R;
  for(let iter=0;iter<5;iter++){
   let best=-1,improvement=.75,amplitude=0;
   for(let j=0;j<grid.length;j++){
    if(found.some(k=>distance(grid[j],grid[k.j])<1.0))continue;
    const a=dict[j], d=dot(a,residual,N), norm=dot(a,a,N);
    if(d<=0||norm<1e-10)continue;const score=d*d/norm;
    if(score>improvement){best=j;improvement=score;amplitude=d/norm}
   }
   if(best<0)break;
   found.push({j:best,amplitude});add(residual,dict[best],-amplitude);
  }
  return {points:found.map(k=>grid[k.j]),residual};
 }
 function match(t,p,tol){let best=0;function rec(i,mask,n){if(i===t.length){best=Math.max(best,n);return}rec(i+1,mask,n);for(let j=0;j<p.length;j++)if(!(mask&(1<<j))&&distance(t[i].p,p[j])<=tol)rec(i+1,mask|(1<<j),n+1)}rec(0,0,0);return best}
 const test=rng(seeds.test), rows=[];
 for(const regime of ["matched_repeat","no_repeat","shifted_echo"]){
  const totals={};for(const method of ["direct","repeat"])totals[method]={tp:0,tp075:0,fp:0,fn:0,empty_fp:0,sse:0};
  for(let k=0;k<120;k++){
   const truth=[];const count=k%4;
   while(truth.length<count){const p=[.5+9*test.u(),.5+9*test.u()];if(truth.every(q=>distance(q.p,p)>1.5))truth.push({p,a:1+test.u()})}
   const y=sensors.flatMap((_,i)=>{
    const a=Array.from({length:R},()=>noise*test.n());
    for(const t of truth){
     add(a,base(t.p,i),t.a);
     if(regime!=="no_repeat")add(a,echo(t.p,i,regime==="matched_repeat"?2:1.35+.4*test.u()),t.a*gain[i]);
    }return a;
   });
   for(const method of ["direct","repeat"]){
    const f=reconstruct(y,method,5), h=reconstruct(y,method,4), m=match(truth,f.points,1.25), t=totals[method];
    t.tp+=m;t.tp075+=match(truth,f.points,.75);t.fp+=f.points.length-m;t.fn+=truth.length-m;
    if(!truth.length)t.empty_fp+=f.points.length;
    t.sse+=dot(h.residual.slice(4*R),h.residual.slice(4*R));
   }
  }
  for(const [method,t] of Object.entries(totals))rows.push({regime,method,...t,f1:2*t.tp/(2*t.tp+t.fp+t.fn),f1_075:2*t.tp075/(t.tp+t.fp+t.tp+t.fn),heldout_sensor_rmse:Math.sqrt(t.sse/(120*R))});
 }
 return {seeds,sensors,range_bins:R,gate_m:dr,kernel_sigma_m:sig,noise_sd:noise,grid_m:.5,calibration_snapshots_per_sensor:20,true_echo_gain:gain,fitted_echo_gain:fitted,scenes_per_regime:120,truth_instances_per_regime:180,threshold_improvement:.75,notes:"Synthetic range-only 2D ideal broad-beam additive powers with equal direct gain across sensors, strong deliberately injected repeat artifact and known family. No actual radar artifact confirmed. Separate synthetic calibration and test RNG. Fifth sensor excluded only in heldout measurement prediction; all five used for localization. No oracle target count; 5 candidate cap. Shifted echo factors independently vary per target/sensor. Signed noise is background-subtracted residual surrogate. F1 uses maximum cardinality matching.",rows};
}
console.log(JSON.stringify(experiment(),null,2));
