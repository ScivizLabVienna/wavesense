// Synthetic background uncertainty diagnostic. Parent source: psf-uncertainty.mjs at 3e7d35252285f99c6c11f4ec107396d0924fc739.
// Run: node research/radar-inversion/background-uncertainty.mjs > /tmp/background-uncertainty.json
// No live held-out data enters mean or covariance construction.
// Joint Gaussian NLL using determinant lemma and Woodbury identity; covariance = s^2 I + U U^T.
// U columns are one independent zero-mean amplitude perturbation per selected atom/view.
function gaussianScore(residual,columns,sigma,cv,diagonal=false,meanColumns=columns){
 const n=residual.length,k=columns.length,s2=sigma*sigma;
 const vari=Array.from(residual,(_,i)=>s2+cv*cv*columns.reduce((v,a)=>v+a[i]*a[i],0));
 const z=Array.from(residual,x=>x/sigma);
 let q=z.reduce((s,x)=>s+x*x,0),ld=n*Math.log(s2);
 if(diagonal){
  q=residual.reduce((s,x,i)=>s+x*x/vari[i],0);
  ld=vari.reduce((s,x)=>s+Math.log(x),0);
 }else if(cv!==0&&k){
  const u=columns.map(a=>Array.from(a,x=>x*cv/sigma));
  const inner=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const L=Array.from({length:k},()=>Array(k).fill(0));
  const t=u.map(a=>inner(a,z));
  for(let i=0;i<k;i++)for(let j=0;j<=i;j++){
   let x=inner(u[i],u[j])+(i===j?1:0);
   for(let h=0;h<j;h++)x-=L[i][h]*L[j][h];
   if(i===j){if(!(x>0))throw Error('nonpositive Gram');L[i][j]=Math.sqrt(x);ld+=2*Math.log(L[i][j]);}
   else L[i][j]=x/L[j][j];
  }
  const w=[];
  for(let i=0;i<k;i++){let x=t[i];for(let j=0;j<i;j++)x-=L[i][j]*w[j];w.push(x/L[i][i]);}
  q-=w.reduce((s,x)=>s+x*x,0);
 }
 if(q< -1e-7||!Number.isFinite(q+ld))throw Error('invalid score');
 const out={nll:.5*(n*Math.log(2*Math.PI)+ld+Math.max(0,q)),n,covered:0,width:0,active:0,activeCovered:0,activeWidth:0};
 for(let i=0;i<n;i++){
  const half=1.959963984540054*Math.sqrt(vari[i]),ok=Math.abs(residual[i])<=half;
  out.covered+=+ok;out.width+=2*half;
  if(meanColumns.reduce((s,a)=>s+a[i],0)>=.05){out.active++;out.activeCovered+=+ok;out.activeWidth+=2*half;}
 }
 return out;
}
// Independent per-bin contaminated-normal background, retaining PSF variance.
// Centered signed residuals, not raw powers. Fixed diagnostic scales, not fitted.
function normalCentral(z){
 // Abramowitz-Stegun 26.2.17 normal CDF approximation; absolute error < 8e-8.
 const t=1/(1+.2316419*z);
 const tail=Math.exp(-.5*z*z)/Math.sqrt(2*Math.PI)*t*(.319381530+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
 return Math.max(0,Math.min(1,1-2*tail));
}
function mixtureScore(residual,columns,sigma,scale,p,mult,meanColumns){
 if(!(sigma>0&&scale>0&&p>=0&&p<1&&mult>=1))throw Error('invalid mixture parameters');
 const out={nll:0,n:residual.length,covered:0,width:0,active:0,activeCovered:0,activeWidth:0};
 for(let i=0;i<residual.length;i++){
  const sv=columns.reduce((v,c)=>v+c[i]*c[i],0),v0=sv+(sigma*scale)**2,v1=sv+(sigma*scale*mult)**2,x=residual[i];
  const a=-.5*(Math.log(2*Math.PI*v0)+x*x/v0)+Math.log1p(-p);
  const b=p===0?-Infinity:-.5*(Math.log(2*Math.PI*v1)+x*x/v1)+Math.log(p);
  const m=Math.max(a,b);
  out.nll-=m+Math.log(Math.exp(a-m)+Math.exp(b-m));
  let lo=0,hi=8*Math.sqrt(v1);
  for(let k=0;k<32;k++){
   const h=(lo+hi)/2,coverage=(1-p)*normalCentral(h/Math.sqrt(v0))+p*normalCentral(h/Math.sqrt(v1));
   if(coverage<.95)lo=h;else hi=h;
  }
  const half=(lo+hi)/2,ok=Math.abs(x)<=half;
  out.covered+=+ok;out.width+=2*half;
  if(meanColumns.reduce((z,c)=>z+c[i],0)>=.05){out.active++;out.activeCovered+=+ok;out.activeWidth+=2*half;}
 }
 if(!Number.isFinite(out.nll))throw Error('invalid mixture score');
 return out;
}

 // Shared contamination state per disjoint tile; conditionally independent zero-mean
 // residuals. Same one-bin marginals as mixtureScore; dependence is in magnitudes,
 // not signed covariance. Fixed tile boundaries are a diagnostic assumption.
function blockNll(residual,columns,sigma,p,mult,R,D,br,bd){
 if(residual.length!==R*D||!(br>=1&&bd>=1))throw Error('shape');
 let nll=0;
 for(let r=0;r<R;r+=br)for(let d=0;d<D;d+=bd){
  let a=Math.log1p(-p),b=p===0?-Infinity:Math.log(p);
  for(let i=r;i<Math.min(R,r+br);i++)for(let j=d;j<Math.min(D,d+bd);j++){
   const k=i*D+j,x=residual[k],sv=columns.reduce((v,c)=>v+c[k]**2,0),v0=sv+sigma**2,v1=sv+(sigma*mult)**2;
   a-=.5*(Math.log(2*Math.PI*v0)+x*x/v0);
   b-=.5*(Math.log(2*Math.PI*v1)+x*x/v1);
  }
  const m=Math.max(a,b);nll-=m+Math.log(Math.exp(a-m)+Math.exp(b-m));
 }
 if(!Number.isFinite(nll))throw Error('nonfinite block score');
 return nll;
}
function testBlocks(){
 const r=[1,0,2,-1,3,4],c=[[.1,.2,0,.2,0,.1]],p=.15,s=.5;
 const near=(a,b)=>Math.abs(a-b)<1e-10;
 const iid=mixtureScore(r,c,s,1,p,4,c);
 if(!near(iid.nll,blockNll(r,c,s,p,4,2,3,1,1)))throw Error('singleton');
 const block=blockNll(r,c,s,p,4,2,3,2,2);
 if(!near(blockNll(r,c,s,0,4,2,3,2,2),mixtureScore(r,c,s,1,0,4,c).nll))throw Error('Gaussian limit');
 if(!near(blockNll(r,c,s,p,1,2,3,2,2),mixtureScore(r,c,s,1,p,1,c).nll))throw Error('equal components');
 if(!near(block,blockNll(r.map(x=>-x),c,s,p,4,2,3,2,2)))throw Error('sign');
 if(!Number.isFinite(blockNll([1000,-1000],[],s,p,4,1,2,1,2)))throw Error('extreme');
 const clustered=[4,4,0,0],dispersed=[4,0,4,0];
 if(!(blockNll(clustered,[],1,p,4,1,4,1,2)<blockNll(dispersed,[],1,p,4,1,4,1,2)))throw Error('cluster fixture');
 if(!near(blockNll(clustered,[],1,p,4,1,4,1,1),blockNll(dispersed,[],1,p,4,1,4,1,1)))throw Error('permutation iid');
 return 7;
}
function blockFixture(){
 let state=905173;
 const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
 const normal=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const R=8,D=8,p=.15,mult=4,n=500,out={};
 for(const regime of ['iid','aligned_2x2','offset_2x2','aligned_4x4','frame']){
  const scores={iid:0,block2:0,block4:0,frame:0};
  for(let f=0;f<n;f++){
   const states=new Map();
   const y=Float64Array.from({length:R*D},(_,k)=>{
    const r=Math.floor(k/D),d=k%D,b=regime==='aligned_4x4'?4:2,offset=regime==='offset_2x2'?1:0;
    const key=regime==='iid'?k:regime==='frame'?0:Math.floor((r+offset)/b)+','+Math.floor((d+offset)/b);
    if(!states.has(key))states.set(key,u()<p?mult:1);
    return normal()*states.get(key);
   });
   for(const [name,br,bd] of [['iid',1,1],['block2',2,2],['block4',4,4],['frame',R,D]])scores[name]+=blockNll(y,[],1,p,mult,R,D,br,bd);
  }
  out[regime]=Object.fromEntries(Object.entries(scores).map(([k,v])=>[k,v/(n*R*D)]));
 }
 return {seed:905173,frames_per_regime:n,bins_per_frame:R*D,score:out};
}

function testMixture(){
 const r=[0,1,-2],cols=[[.5,0,.2]],a=gaussianScore(r,cols,.3,1,true,cols);
 const g=mixtureScore(r,cols,.3,1,0,4,cols);
 if(Math.abs(g.nll-a.nll)>1e-10||Math.abs(g.width-a.width)>1e-5||g.covered!==a.covered)throw Error('Gaussian limit');
 const mix=mixtureScore(r,cols,.3,1,.05,4,cols);
 const flip=mixtureScore(r.map(x=>-x),cols,.3,1,.05,4,cols);
 if(mix.nll!==flip.nll||mix.width!==flip.width)throw Error('symmetry');
 if(!(mix.width>g.width&&mix.nll<g.nll))throw Error('tail fixture');
 const equal=mixtureScore(r,cols,.3,1,.2,1,cols);
 if(Math.abs(equal.nll-g.nll)>1e-10||Math.abs(equal.width-g.width)>1e-7)throw Error('identical mixture components');
 const z=mixtureScore([0],[],.3,1,.05,4,[]);
 if(z.active!==0||z.covered!==1)throw Error('empty support');
 const h=mixtureScore([1000],[],.3,1,.05,4,[]);
 if(!Number.isFinite(h.nll)||h.covered!==0)throw Error('log-domain stability');
 return 6;
}
function testGaussian(){
 const near=(a,b)=>Math.abs(a-b)<1e-9;
 const a=gaussianScore([1,2],[[1,1]],1,1);
 // covariance [[2,1],[1,2]], determinant 3, quadratic 2
 if(!near(a.nll,.5*(2*Math.log(2*Math.PI)+Math.log(3)+2)))throw Error('dense reference');
 const d=gaussianScore([1,2],[[1,1]],1,1,true);
 if(!near(d.nll,.5*(2*Math.log(2*Math.PI)+Math.log(4)+2.5)))throw Error('diagonal reference');
 if(a.covered!==d.covered||a.width!==d.width)throw Error('equal marginal covariance');
 const z=gaussianScore([1,2],[[1,1]],1,0),e=gaussianScore([1,2],[],1,1);
 if(!near(z.nll,e.nll))throw Error('zero columns');
 if(!near(z.nll,.5*(2*Math.log(2*Math.PI)+5)))throw Error('iid reference');
 const dup=gaussianScore([1,2],[[1,1],[1,1]],1,1),single=gaussianScore([1,2],[[Math.SQRT2,Math.SQRT2]],1,1);
 if(!near(dup.nll,single.nll))throw Error('overlapping columns');
 return 6;
}
// Linearized displacement of a Gaussian response with frozen nominal support.
function derivatives(col,r,d,D,sr=.68,sd=.85){
 return [col.map((x,j)=>x*(Math.floor(j/D)-r)/(sr*sr)),col.map((x,j)=>x*(j%D-d)/(sd*sd))];
}
function scaled(a,s){return a.map(x=>s*x)}
function sumColumns(cols,n){return Float64Array.from({length:n},(_,i)=>cols.reduce((v,c)=>v+c[i],0))}
function testPSF(){
 const r=.8,d=1.3,D=4,sr=.68,sd=.85,h=1e-5;
 const kernel=(r,d)=>Float64Array.from({length:12},(_,i)=>Math.exp(-.5*((Math.floor(i/D)-r)**2/sr**2+(i%D-d)**2/sd**2)));
 const a=kernel(r,d),[jr,jd]=derivatives(a,r,d,D);
 for(const [j,plus,minus] of [[jr,kernel(r+h,d),kernel(r-h,d)],[jd,kernel(r,d+h),kernel(r,d-h)]]){
  if(j.some((v,i)=>Math.abs(v-(plus[i]-minus[i])/(2*h))>1e-8))throw Error('finite difference');
 }
 if(derivatives(new Float64Array(12),r,d,D).some(a=>a.some(x=>x!==0)))throw Error('empty support');
 const shared=sumColumns([jr,jr],12);
 if(shared.some((x,i)=>x!==2*jr[i]))throw Error('shared effect');
 const z=new Float64Array(12),diag=gaussianScore(z,[jr,jd],.1,1,true,[a]),joint=gaussianScore(z,[jr,jd],.1,1,false,[a]);
 if(diag.active!==joint.active||diag.width!==joint.width||diag.activeWidth!==joint.activeWidth)throw Error('same marginals');
 if(gaussianScore(z,[jr,jd],.1,1,false,[]).active!==0)throw Error('active mask leakage');
 return 6;
}
function weightsFromCalibration(sum,sq,n){
 if(n<2)throw Error('need repeated calibration');
 return sum.map((a,i)=>{
  let variance=0;
  for(let j=0;j<a.length;j++)variance+=Math.max(0,(sq[i][j]-a[j]*a[j]/n)/(n-1));
  variance/=a.length;
  return Math.min(1,.05/Math.sqrt(Math.max(1e-12,variance*(1+1/n))));
 });
}
function testWeights(){
 const w=weightsFromCalibration([[0,0],[0,0]],[[.001,.001],[.04,.04]],2);
 if(w[0]!==1||Math.abs(w[1]-.05/Math.sqrt(.06))>1e-12)throw Error('weight calculation');
 const a=[1,2],y=[3,4],f=[1,.25];
 const dot=a.reduce((s,x,i)=>s+x*y[i]*f[i]**2,0),norm=a.reduce((s,x,i)=>s+x*x*f[i]**2,0),alpha=dot/norm;
 const reduction=y.reduce((s,x,i)=>s+f[i]**2*(x*x-(x-alpha*a[i])**2),0);
 if(Math.abs(reduction-dot*dot/norm)>1e-12)throw Error('weighted reduction identity');
 return 2;
}
// Compute the reduction in a held-out receiver's residual using only an amplitude
// fitted on the other receivers. Candidate selection itself uses all receivers:
// this is a consistency diagnostic, NOT independent validation or a p-value.
function consistency(c,n){
 const C=c.reduce((a,b)=>a+b,0),N=n.reduce((a,b)=>a+b,0);
 return n.map((ns,i)=>{
  if(ns<=1e-12||N-ns<=1e-12)return null;
  const alpha=Math.max(0,(C-c[i])/(N-ns));
  return (2*alpha*c[i]-alpha*alpha*ns)/(.05*.05);
 });
}
function testConsistency(){
 const near=(a,b)=>Math.abs(a-b)<1e-9;
 const a=consistency([1,1,1,1,1],[1,1,1,1,1]);
 if(!a.every(x=>near(x,400)))throw Error('matched receiver');
 const b=consistency([1,1,1,1,-1],[1,1,1,1,1]);
 if(!(b[4]<0&&b.slice(0,4).every(x=>x>0)))throw Error('contradictory receiver');
 const d=consistency([1,1,1,0,0],[1,1,1,0,0]);
 if(d[3]!==null||d[4]!==null||!d.slice(0,3).every(x=>near(x,400)))throw Error('missing receiver');
 if(consistency([1,0,0,0,0],[1,0,0,0,0]).some(x=>x!==null))throw Error('single receiver');
 return 4;
}
function runScene(seed,regime,condition,layout){
const mismatch=condition!=='nominal';
const factors=[1,1,1,3,4];
const calNoise=Array.from({length:5},(_,i)=>mismatch?factors[(i+seed)%5]:1);
const liveNoise=condition!=='nominal'?calNoise.map((_,i)=>calNoise[(i+2)%5]):calNoise;
let calibrated=false;
let rng=seed;
const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return(rng+.5)/4294967296};
const gauss=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
const R=16,D=20,dr=.7,dv=.2,step=.35, maxRange=10;
const sensors=layout===0?[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]]:[[0,1,1.0],[9,0,1.3],[10,9,1.05],[1,10,1.35],[10,5,2.5]];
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
 const a=Float64Array.from({length:R*D},()=>Math.max(0,.09+.045*(calibrated?liveNoise[i]:calNoise[i])*gauss()));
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
   const heading=(seed%997)*.017+t.p[0]*.05;
   const aspect=condition==='aspect_shift'?.2+1.6*Math.cos(Math.atan2(t.p[1]-sensors[i][1],t.p[0]-sensors[i][0])-heading)**2:1;
   add([t.p[0]+dx,t.p[1]+dy,t.p[2]+dz],t.v,w*aspect);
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
 function pursuit(maps,bg,scored,stop,weights){
  const residual=Float64Array.from({length:5*R*D},(_,i)=>maps[Math.floor(i/(R*D))]?(maps[Math.floor(i/(R*D))][i%(R*D)]-bg[Math.floor(i/(R*D))][i%(R*D)])*weights[Math.floor(i/(R*D))]:0);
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
     if(w<.001)continue;idx.push(i*R*D+j*D+k);const aw=w*weights[i];val.push(aw);n2+=aw*aw;
    }
   }
   if(vis>=3&&n2>0)shortlist.push({q,idx:Int32Array.from(idx),val:Float64Array.from(val),n2});
  }
  const peaks=[], energy=()=>residual.reduce((s,x)=>s+x*x,0);
  let prev=energy();const initialEnergy=prev,active=[];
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
   const c=Array(5).fill(0),n=Array(5).fill(0);
   for(let j=0;j<best.idx.length;j++){const i=Math.floor(best.idx[j]/(R*D));c[i]+=best.val[j]*residual[best.idx[j]];n[i]+=best.val[j]**2;}
   const predictive=consistency(c,n);
   for(let j=0;j<best.idx.length;j++)residual[best.idx[j]]-=amp*best.val[j];
   const now=energy();if(now>prev+1e-8||Math.abs(prev-now-gain)>1e-6)throw Error('residual energy identity');
   prev=now;
   active.push({...best,amp});
   // Height centroid from nearby originally supported hypotheses, not a resolved height.
   const near=scored.filter(q=>q.p[0]===best.q.p[0]&&q.p[1]===best.q.p[1]&&q.score>=best.q.score-.07);
   const w=near.reduce((s,q)=>s+q.score,0);
   peaks.push({p:[best.q.p[0],best.q.p[1],w?near.reduce((s,q)=>s+q.score*q.p[2],0)/w:best.q.p[2]],score:Math.sqrt(gain)/.05,predictive,support:predictive.filter(x=>x!==null&&x>=4).length});
  }
  // Keep original NMS and stopping rule.
  const out=peaks;
  out.fit={initialEnergy,finalEnergy:energy(),selected:active.length,emitted:out.length};
  out.atoms=active.map(a=>({q:a.q,amp:a.amp}));
  // Rebuild residual independently from selected atoms (including non-emitted weak fits).
  const check=Float64Array.from({length:5*R*D},(_,i)=>maps[Math.floor(i/(R*D))]?(maps[Math.floor(i/(R*D))][i%(R*D)]-bg[Math.floor(i/(R*D))][i%(R*D)])*weights[Math.floor(i/(R*D))]:0);
  for(const a of active)for(let j=0;j<a.idx.length;j++)check[a.idx[j]]-=a.amp*a.val[j];
  if(check.some((x,i)=>Math.abs(x-residual[i])>1e-8)||active.some(a=>a.amp<0)||out.fit.finalEnergy>initialEnergy+1e-8)throw Error('residual reconstruction invariant');
  return out;
 }
 // A calibration point response. Actual geometry is used ONLY to generate synthetic
 // calibration observations, never to fit or predict them. No live target data.
 function pointKernel(p,v,i,actual=false){
  const g=actual?trueGeom(p,i):geom(p,i),a=new Float64Array(R*D);
  if(!g.visible)return a;
  const r=g.r/dr-.5+(actual?g.rshift:0),d=dot(g.u,v)/dv+(D-1)/2+(actual?g.dshift:0);
  const gain=g.gain*(5/Math.max(2,g.r))**2;
  const sr=actual?(mismatch?.72:.55):.68,sd=actual?(mismatch?.95:.75):.85;
  for(let j=Math.max(0,Math.floor(r)-2);j<=Math.min(R-1,Math.ceil(r)+2);j++)
   for(let k=Math.max(0,Math.floor(d)-2);k<=Math.min(D-1,Math.ceil(d)+2);k++){
    const w=gain*Math.exp(-.5*((j-r)**2/sr**2+(k-d)**2/sd**2));
    if(actual||w>=.001)a[j*D+k]=w;
   }
  return a;
 }
 function angleBin(p,i){
  const a=sub(p,sensors[i]),da=Math.atan2(a[1],a[0])-Math.atan2(dirs[i][1],dirs[i][0]);
  return Math.min(2,Math.floor(Math.abs(Math.atan2(Math.sin(da),Math.cos(da)))/(Math.PI/9)));
 }
 // Independent synthetic calibration RNG; signed background-subtracted fixture with
 // idealized isolated unit-strength reflector; actual clutter not simulated here.
 function calibrate(){
  let state=(seed^0x52384f91)>>>0;
  const uniform=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
  const normal=()=>Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform());
  const gains=[];
  for(let i=0;i<5;i++){
   const bins=Array.from({length:3},()=>({c:0,n:0,count:0}));
   const bearing=Math.atan2(dirs[i][1],dirs[i][0]);
   for(const r of [3,5,7,9])for(const offset of [-55,-45,-35,-25,-15,-5,5,15,25,35,45,55]){
    const a=bearing+offset*Math.PI/180,p=[sensors[i][0]+r*Math.cos(a),sensors[i][1]+r*Math.sin(a),1.1];
    if(p[0]<.2||p[0]>9.8||p[1]<.2||p[1]>9.8)continue;
    const nominal=pointKernel(p,[0,0,0],i),observed=pointKernel(p,[0,0,0],i,true);
    const n=dot(nominal,nominal);
    if(n<.02)continue;
    // Mean of four independent signed residual observations, noise scale illustrative.
    const y=observed.map(x=>x+.045*calNoise[i]/2*normal()),b=bins[angleBin(p,i)];
    b.c+=dot(nominal,y);b.n+=n;b.count++;
   }
   const n=bins.reduce((s,b)=>s+b.n,0),c=bins.reduce((s,b)=>s+b.c,0);
   const clip=x=>Math.max(.1,Math.min(3,x));
   const scalar=n>0?clip(c/n):1;
   gains.push({scalar,angular:bins.map(b=>b.count>=4&&b.n>=.02?clip(b.c/b.n):scalar),counts:bins.map(b=>b.count)});
  }
  return gains;
 }
 const calibration=calibrate();
 function gainAt(p,i,mode){
  return mode==='nominal'?1:mode==='scalar'?calibration[i].scalar:calibration[i].angular[angleBin(p,i)];
 }
 // The old fit estimates a common amplitude with uncorrected templates. Normalize the
 // held-out gain by the training-template-energy-weighted mean gain. This is exact only
 // for an isolated correctly located point with the assumed multiplicative response.
 function transferRatio(p,v,i,train,mode){
  if(mode==='nominal')return 1;
  let c=0,n=0;
  for(let j=0;j<5;j++)if(j!==i&&train[j]){
   const a=pointKernel(p,v,j),w=dot(a,a);
   c+=w*gainAt(p,j,mode);n+=w;
  }
  return n>0&&c>0?gainAt(p,i,mode)*n/c:1;
 }
 // Predict held-out tensor solely from atoms selected on other receivers.
 // Return per-atom signed reduction on held-out residual (ordering fixed by train fit).
 function predictFold(atoms,live,background,i,train,mode='nominal'){
  const residual=Float64Array.from(live,(x,k)=>x-background[k]);
  const energy=()=>residual.reduce((s,x)=>s+x*x,0);
  const initial=energy(), reductions=[];
  for(const a of atoms){
   const g=geom(a.q.p,i),prev=energy(),ratio=transferRatio(a.q.p,a.q.v,i,train,mode);
   if(!g.visible){reductions.push(null);continue;}
   const r=g.r/dr-.5,d=dot(g.u,a.q.v)/dv+(D-1)/2;
   const gain=g.gain*(5/Math.max(2,g.r))**2;
   for(let j=Math.max(0,Math.floor(r)-2);j<=Math.min(R-1,Math.ceil(r)+2);j++)
    for(let k=Math.max(0,Math.floor(d)-2);k<=Math.min(D-1,Math.ceil(d)+2);k++){
     const w=gain*Math.exp(-.5*((j-r)**2/.68**2+(k-d)**2/.85**2));
     if(w>=.001)residual[j*D+k]-=a.amp*w*ratio;
    }
   reductions.push((prev-energy())/.05**2);
  }
  const final=energy();
  if(Math.abs(initial-final-.05**2*reductions.reduce((s,x)=>s+(x??0),0))>1e-8)throw Error('heldout energy telescoping');
  return {initial,final,reductions};
 }
 function foldFit(maps,bg,i){
  const train=maps.map((a,j)=>j===i?null:a);
  const shortlist=reconstruct(train,true,bg);
  return pursuit(train,bg,shortlist.scored,10,[1,1,1,1,1]);
 }
 function validateFolds(maps,bg,full,check,calSigma){
  const folds=[];
  for(let i=0;i<5;i++){
   if(!maps[i]||maps.filter(Boolean).length<4)continue;
   const fit=foldFit(maps,bg,i);
   if(check){
    const changed=maps.map((a,j)=>j===i?Float64Array.from(a,x=>x+100):a);
    const alt=foldFit(changed,bg,i);
    if(JSON.stringify(fit.atoms)!==JSON.stringify(alt.atoms)||JSON.stringify([...fit])!==JSON.stringify([...alt]))throw Error('heldout leakage');
   }
   const pred=predictFold(fit.atoms,maps[i],bg[i],i,maps);
   const scalar=predictFold(fit.atoms,maps[i],bg[i],i,maps,'scalar');
   const angular=predictFold(fit.atoms,maps[i],bg[i],i,maps,'angular');
   if(pred.initial!==scalar.initial||pred.initial!==angular.initial)throw Error('paired prediction energy');
   const cols=fit.atoms.map(a=>pointKernel(a.q.p,a.q.v,i).map(x=>x*a.amp));
   const residual=Float64Array.from(maps[i],(x,j)=>x-bg[i][j]-cols.reduce((s,c)=>s+c[j],0));
   if(Math.abs(dot(residual,residual)-pred.final)>1e-8)throw Error('prediction mean mismatch');
   const variants=[['iid_fixed',.05,0,false],['iid_cal',calSigma[i],0,false],['diag_cv50',calSigma[i],.5,true],['joint_cv50',calSigma[i],.5,false],['joint_cv100',calSigma[i],1,false]];
   const uncertainty=Object.fromEntries(variants.map(([name,sigma,cv,diagonal])=>[name,gaussianScore(residual,cols,sigma,cv,diagonal)]));
   // Frozen nominal mean; candidate-level independent shifts versus receiver-level shared shifts.
   // Fixed SD in bins; not fitted on the current scene or hardware.
   const jac=fit.atoms.map((a,j)=>{const g=geom(a.q.p,i);return derivatives(cols[j],g.r/dr-.5,dot(g.u,a.q.v)/dv+(D-1)/2,D)});
   const amp=cols.map(c=>scaled(c,.5));
   const shifts=jac.flatMap(([r,d])=>[scaled(r,.5),scaled(d,.5)]);
   const shared=[0,1].map(k=>scaled(sumColumns(jac.map(j=>j[k]),R*D),.5));
   for(const [name,c,diagonal] of [['diag_amp_shift',[...amp,...shifts],true],['joint_amp_shift',[...amp,...shifts],false],['joint_amp_shared_shift',[...amp,...shared],false],['joint_shift_only',shifts,false]]){
    uncertainty[name]=gaussianScore(residual,c,calSigma[i],1,diagonal,cols);
   }
   for(const [name,scale,p,mult] of [['noise_150',1.5,0,4],['noise_200',2,0,4],['mix_05',1,.05,4],['mix_15',1,.15,4],['noise150_mix05',1.5,.05,4]]){
    uncertainty[name]=mixtureScore(residual,[...amp,...shifts],calSigma[i],scale,p,mult,cols);
   }
   for(const p of [.05,.15])for(const [tag,br,bd] of [['tile2',2,2],['tile4',4,4],['frame',R,D]]){
    const name=tag+'_p'+Math.round(p*100),ref=uncertainty[p===.05?'mix_05':'mix_15'];
    uncertainty[name]={...ref,nll:blockNll(residual,[...amp,...shifts],calSigma[i],p,4,R,D,br,bd)};
   }
   if(uncertainty.diag_amp_shift.covered!==uncertainty.joint_amp_shift.covered||uncertainty.diag_amp_shift.activeCovered!==uncertainty.joint_amp_shift.activeCovered||uncertainty.diag_amp_shift.width!==uncertainty.joint_amp_shift.width)throw Error('shift marginal mismatch');
   if(uncertainty.diag_cv50.covered!==uncertainty.joint_cv50.covered||uncertainty.diag_cv50.activeCovered!==uncertainty.joint_cv50.activeCovered)throw Error('marginal disagreement');
   folds.push({receiver:i,peaks:[...fit],...pred,scalar,angular,calSigma:calSigma[i],uncertainty});
  }
  const annotated=full.map(q=>{
   let eligible=0,agree=0,predictive=0,scalar=0,angular=0;
   for(const f of folds){
    if(!geom(q.p,f.receiver).visible||maps.filter((a,j)=>a&&j!==f.receiver&&geom(q.p,j).visible).length<3)continue;
    eligible++;
    // Associate the full-input candidate to the closest independently fit candidate.
    // Association itself is conditional on the full-input candidate; not an independent detection.
    let j=-1,best=.75;
    for(let k=0;k<f.peaks.length;k++){const d=dist(q.p,f.peaks[k].p);if(d<=best){best=d;j=k;}}
    if(j>=0){agree++;if(f.reductions[j]!==null&&f.reductions[j]>=4)predictive++;if(f.scalar.reductions[j]!==null&&f.scalar.reductions[j]>=4)scalar++;if(f.angular.reductions[j]!==null&&f.angular.reductions[j]>=4)angular++;}
   }
   if(Math.max(predictive,scalar,angular)>agree||agree>eligible)throw Error('coverage invariant');
   return {...q,eligible,agree,fold_support:predictive,scalar_support:scalar,angular_support:angular};
  });
  return {annotated,folds:folds.map(({peaks,...f})=>({...f,n:peaks.length}))};
 }
 // Independent empty observations, averaged before target entry; no truth used by inference.
 const sum=sensors.map(()=>new Float64Array(R*D)),sq=sensors.map(()=>new Float64Array(R*D));
 for(let k=0;k<12;k++){const a=simulate([],-1);for(let i=0;i<5;i++)for(let j=0;j<R*D;j++){sum[i][j]+=a[i][j];sq[i][j]+=a[i][j]**2;}}
 const bg=sum.map(a=>a.map(x=>x/12)),weights=weightsFromCalibration(sum,sq,12);
 const calSigma=sum.map((a,i)=>Math.max(.02,Math.sqrt(a.reduce((s,x,j)=>s+Math.max(0,(sq[i][j]-x*x/12)/11),0)/(R*D)*(1+1/12))));
 calibrated=true;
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
 for(let frame=0;frame<1;frame++){
  const t=.2*frame,truth=initial.map(q=>({p:q.p.map((p,i)=>p+t*q.v[i]),v:q.v}));
  const maps=simulate(truth,regime==='dropout'?(seed+frame)%5:-1);
  const a=reconstruct(maps,true),b=reconstruct(maps,true,bg);
  const p=pursuit(maps,bg,b.scored,10,[1,1,1,1,1]);
  const cv=validateFolds(maps,bg,p,frame===0&&regime==='mixed'&&condition==='nominal'&&layout===0,calSigma);
  const gate=q=>q.eligible>=2&&q.fold_support>=Math.ceil(.6*q.eligible);
  for(const [method,peaks] of [['raw',a.peaks],['column_notch',columns(a.scored)],['background_no_notch',columns(b.scored)],['pursuit_10',p],['consistency_3',p.filter(q=>q.support>=3)],['loo_gate',cv.annotated.filter(gate)],['scalar_gate',cv.annotated.filter(q=>q.eligible>=2&&q.scalar_support>=Math.ceil(.6*q.eligible))],['angular_gate',cv.annotated.filter(q=>q.eligible>=2&&q.angular_support>=Math.ceil(.6*q.eligible))]]){
   if(peaks.some(q=>q.support!==undefined&&(!Number.isInteger(q.support)||q.support<0||q.support>5)))throw Error('support invariant');
   for(const radius of [.75,1.25])rows.push({seed,layout,regime,condition,frame,method,radius,weights,...evaluate(truth,peaks,radius),...(peaks.fit?{fit:peaks.fit}:{}),...(method==='pursuit_10'?{candidate_support:peaks.map(q=>q.support),candidate_predictive:peaks.map(q=>q.predictive),calibration:radius===1.25?calibration:undefined,folds:radius===1.25?cv.folds:undefined,candidates:radius===1.25?cv.annotated:undefined}:{})});
  }
 }
 return rows;
}
function suite(){
 const rows=[],regimes=['empty','empty_drift','mixed','stationary','drift','dropout'];
 for(const condition of ['nominal','noise_shift','aspect_shift'])for(let i=0;i<regimes.length;i++)for(let rep=0;rep<2;rep++)rows.push(...runScene(714823+191*i+53*rep,regimes[i],condition,rep));
 const sums=new Map();
 for(const a of rows)for(const regime of [a.regime,'all']){
  const k=[a.condition,regime,a.method,a.radius].join('|');
  if(!sums.has(k))sums.set(k,{condition:a.condition,regime,method:a.method,radius:a.radius,frames:0,tp:0,fp:0,fn:0,stat_total:0,stat_tp:0,err:0,zerr:0});
  const v=sums.get(k);v.frames++;for(const x of ['tp','fp','fn','stat_total','stat_tp','err','zerr'])v[x]+=a[x];
 }
 const metrics=[...sums.values()].map(({err,zerr,...v})=>({...v,precision:v.tp+v.fp?v.tp/(v.tp+v.fp):null,recall:v.tp+v.fn?v.tp/(v.tp+v.fn):null,stationary_recall:v.stat_total?v.stat_tp/v.stat_total:null,f1:2*v.tp+v.fp+v.fn?2*v.tp/(2*v.tp+v.fp+v.fn):null,matched_mean_error_m:v.tp?err/v.tp:null,matched_mean_abs_z_error_m:v.tp?zerr/v.tp:null}));
 if(rows.length!==576)throw Error('row count '+rows.length);
 for(const v of metrics.filter(v=>v.regime==='all'))if(v.tp+v.fn!==24||v.stat_total!==12||v.frames!==12)throw Error('count invariant');
 for(const r of rows)if(r.weights.some(x=>!(x>0&&x<=1)))throw Error('invalid weights');
 const fold_summary={};
 for(const r of rows.filter(x=>x.method==="pursuit_10"&&x.radius===1.25)){
  const s=fold_summary[r.condition]??={n:0,improve:0,initial:0,final:0,no_atoms:0,candidates:0,unknown:0,scalar_final:0,angular_final:0,scalar_improve:0,angular_improve:0,scalar_better_nominal:0,angular_better_nominal:0};
  for(const f of r.folds){s.n++;s.improve+=f.final<f.initial-1e-9?1:0;s.initial+=f.initial;s.final+=f.final;s.no_atoms+=f.n===0?1:0;s.scalar_final+=f.scalar.final;s.angular_final+=f.angular.final;s.scalar_improve+=f.scalar.final<f.initial-1e-9?1:0;s.angular_improve+=f.angular.final<f.initial-1e-9?1:0;s.scalar_better_nominal+=f.scalar.final<f.final-1e-9?1:0;s.angular_better_nominal+=f.angular.final<f.final-1e-9?1:0;}
  s.candidates+=r.candidates.length;s.unknown+=r.candidates.filter(q=>q.eligible<2).length;
 }
 const predictive={},foldRows=[];
 for(const r of rows.filter(x=>x.method==='pursuit_10'&&x.radius===1.25))for(const f of r.folds){
  foldRows.push({condition:r.condition,regime:r.regime,seed:r.seed,layout:r.layout,receiver:f.receiver,atoms:f.n,calSigma:f.calSigma,initial:f.initial,final:f.final,uncertainty:f.uncertainty});
  for(const [name,v] of Object.entries(f.uncertainty))for(const regime of ['all',r.regime]){
   const key=[r.condition,regime,name].join('|');
   const z=predictive[key]??={condition:r.condition,regime,method:name,folds:0,n:0,nll:0,covered:0,width:0,active:0,activeCovered:0,activeWidth:0};
   z.folds++;for(const k of ['n','nll','covered','width','active','activeCovered','activeWidth'])z[k]+=v[k];
  }
 }
 const scores=Object.values(predictive).map(v=>({...v,nllPerBin:v.nll/v.n,coverage:v.covered/v.n,meanWidth:v.width/v.n,activeCoverage:v.active?v.activeCovered/v.active:null,activeMeanWidth:v.active?v.activeWidth/v.active:null}));
 if(foldRows.length!==174||scores.some(s=>!Number.isFinite(s.nllPerBin)||s.coverage<0||s.coverage>1))throw Error('score invariant');
 return {parent_commit:'3e7d35252285f99c6c11f4ec107396d0924fc739',seed_formula:'714823+191*regime_index+53*replicate',unit_tests:testWeights()+testConsistency()+testGaussian()+testPSF()+testMixture()+testBlocks(),block_fixture:blockFixture(),notes:'Synthetic only. Same nominal mean across uncertainty models. Independent empty calibration estimates pooled residual noise. Fixed CV diagnostic 0.5 or 1 and linearized PSF center shifts SD 0.5 bins, not learned. Derivatives use frozen truncated support. Shared shifts are per receiver, independent shifts per candidate; neither changes the mean. Gaussian random effects on signed background residual, not nonnegative power. Full joint log score, plus marginal 95% coverage for all bins and bins with predicted mean >=0.05. New seeds; no SDR or hardware. Independent diagonal background contamination mixture: fixed scale 1, 1.5, 2, contamination weight .05 or .15 and broad noise SD multiplier 4; same mean and signal variance, no test-data fit. Marginal equal-tail intervals from CDF inversion. Product baseline assumes bin independence. Added disjoint tiles with shared contamination state and conditional diagonal covariance; same marginal intervals. Controlled fixture includes shifted tile boundaries.',metrics,fold_summary,scores,foldRows};
}
console.log(JSON.stringify(suite(),null,2));
