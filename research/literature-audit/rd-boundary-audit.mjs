// Synthetic regression for main experiments/room10m.mjs (main 0e0b8c44c825c907d722a314da9c2ce59f094e4b).
// No hardware data. Internal range-major indexing, not vendor wire order.
function run(){
 const R=16,D=20,seed=26121114; let state=seed,checks=0;
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296};
 const norm=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
 const assert=(b,s)=>{checks++;if(!b)throw Error(s)};
 // Exact original sampler from main (R,D closed over).
 function legacy(a,r,d){
  const j=Math.floor(r), k=Math.floor(d);
  if(j<0||j>=R-1||k<0||k>=D-1)return 0;
  const x=r-j,y=d-k;
  return (1-x)*((1-y)*a[j*D+k]+y*a[j*D+k+1])+x*((1-y)*a[(j+1)*D+k]+y*a[(j+1)*D+k+1]);
 }
 const inDomain=(r,d)=>Number.isFinite(r)&&Number.isFinite(d)&&r>=-.5&&r<R-.5&&d>=-.5&&d<D-.5;
 // Hypothetical finite half-cell extent, no wrap. Null means outside model support, NOT zero power.
 function bounded(a,r,d){
  if(!inDomain(r,d))return null;
  r=Math.max(0,Math.min(R-1,r));d=Math.max(0,Math.min(D-1,d));
  const j=Math.min(R-2,Math.floor(r)),k=Math.min(D-2,Math.floor(d)),x=r-j,y=d-k;
  return (1-x)*((1-y)*a[j*D+k]+y*a[j*D+k+1])+x*((1-y)*a[(j+1)*D+k]+y*a[(j+1)*D+k+1]);
 }
 const kernel=(j,k,r,d,sr,sd)=>Math.exp(-.5*((j-r)**2/sr**2+(k-d)**2/sd**2));
 // Fit a known synthetic kernel's amplitude using ONLY observed in-grid cells; no padded/wrapped power.
 function fit(a,r,d){
  if(!inDomain(r,d))return null;
  let xy=0,xx=0;
  for(let j=0;j<R;j++)for(let k=0;k<D;k++){
   const h=kernel(j,k,r,d,.55,.75);xy+=h*a[j*D+k];xx+=h*h;
  }
  return xy/xx;
 }
 const ones=new Float64Array(R*D).fill(1),ramp=Float64Array.from({length:R*D},(_,i)=>Math.floor(i/D)*D+i%D+1);
 let centerLost=0,quarterLost=0;
 for(let j=0;j<R;j++)for(let k=0;k<D;k++){
  if(legacy(ones,j,k)===0)centerLost++;
  assert(bounded(ramp,j,k)===ramp[j*D+k],"every exact center");
 }
 for(let j=0;j<4*R;j++)for(let k=0;k<4*D;k++){
  const r=-.375+j*.25,d=-.375+k*.25;
  if(legacy(ones,r,d)===0)quarterLost++;
  assert(Math.abs(bounded(ones,r,d)-1)<1e-12,"constant preservation");
  if(r>=0&&r<R-1&&d>=0&&d<D-1)assert(bounded(ramp,r,d)===legacy(ramp,r,d),"interior unchanged");
 }
 for(const [r,d] of [[-.501,0],[15.5,0],[0,-.501],[0,19.5],[NaN,0],[0,Infinity]]){
  assert(bounded(ones,r,d)===null&&fit(ones,r,d)===null,"outside support");
 }
 const methods={legacy,bounded,fit}, out={seed,checks:0,centerLost,centerTotal:R*D,quarterLost,quarterTotal:R*D*16,results:{}};
 for(const zone of ["interior","range-edge","doppler-edge","corner"]){
  for(const mode of ["matched","narrow","broad","absent"]){
   const metrics=Object.fromEntries(Object.keys(methods).map(m=>[m,{sum:0,sq:0,hit:0}]));
   const N=1000,edge=n=>rand()<.5?-.5+rand()*.5:n-1+rand()*.5;
   for(let i=0;i<N;i++){
    const r=zone==="range-edge"||zone==="corner"?edge(R):rand()*(R-1);
    const d=zone==="doppler-edge"||zone==="corner"?edge(D):rand()*(D-1);
    const sr=mode==="narrow"?.35:mode==="broad"?.9:.55,sd=mode==="narrow"?.45:mode==="broad"?1.2:.75;
    const A=mode==="absent"?0:1;
    const a=Float64Array.from({length:R*D},(_,p)=>A*kernel(Math.floor(p/D),p%D,r,d,sr,sd)+.05*norm());
    for(const [m,f] of Object.entries(methods)){
     const v=f(a,r,d);assert(Number.isFinite(v),"finite in-domain");const z=metrics[m];z.sum+=v;z.sq+=(v-A)**2;z.hit+=v>=.6;
    }
   }
   out.results[zone+"/"+mode]=Object.fromEntries(Object.entries(metrics).map(([m,z])=>[m,{mean:+(z.sum/N).toFixed(6),rmse:+Math.sqrt(z.sq/N).toFixed(6),aboveThreshold:z.hit,n:N}]));
  }
 }
 assert(centerLost===35&&quarterLost===560,"expected missing support");
 out.checks=checks;return out;
}
console.log(JSON.stringify(run(),null,2));
