// Synthetic paired radar + mixed-IQ spectral identifiability audit; no hardware data.
function run(){
 const seed=2026121126,N=16,B=32,T=160, nodes=[[0,0,1],[10,0,1],[10,10,1],[0,10,1],[5,0,2.7]],src=[[0,5,1.3],[10,5,2.1]],v=[.55,.25,0], bins=[1,2,3,4,9,10,11,12];
 const regimes=[["separated",.1,.1],["near_singular",.45,.45],["identical_masks",.5,.5],["hidden_swap",.9,.1],["declared_swap",.9,.9]];
 const methods=["radar","bands_as_sources","mixed_forward","guarded"];
 let state=seed, assertions=0, iqSamples=0,tensors=0;
 const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296};
 const n=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const check=(a,m)=>{assertions++;if(!a)throw Error(m)};
 const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 const pred=(p,s)=>{let r=dist(p,s);return [r/.7-.5,9.5+v.reduce((a,x,i)=>a+x*(p[i]-s[i]),0)/r/.2]};
 const powers=p=>nodes.map(b=>src.map(a=>10**(-.6*Math.exp(-Math.max(0,dist(p,a)+dist(p,b)-dist(a,b))/.8))));
 const mix=([a,b],p)=>[(1-p)*a+p*b,p*a+(1-p)*b];
 const trig=bins.map(k=>Array.from({length:N},(_,t)=>[Math.cos(2*Math.PI*k*t/N),Math.sin(2*Math.PI*k*t/N)]));
 function observe(P,p){
  let y=[0,0],m=mix(P,p);
  for(let block=0;block<B;block++){
   // Independent circular Gaussian sources in each Fourier bin, plus white in-band noise.
   // Their sum is exactly Gaussian with variance equal to the sum of variances.
   const coeff=bins.map((_,k)=>{let sd=Math.sqrt((m[k<4?0:1]+.02)/8);return [n()*sd,n()*sd]});
   let I=new Float64Array(N),Q=new Float64Array(N);
   for(let k=0;k<8;k++)for(let t=0;t<N;t++){let [c,s]=trig[k][t],[a,b]=coeff[k];I[t]+=a*c-b*s;Q[t]+=a*s+b*c}
   iqSamples+=N;
   for(let k=0;k<8;k++){let a=0,b=0;for(let t=0;t<N;t++){let [c,s]=trig[k][t];a+=I[t]*c+Q[t]*s;b+=Q[t]*c-I[t]*s}a/=N;b/=N;y[k<4?0:1]+=(a*a+b*b)/B;check(Math.abs(a-coeff[k][0])+Math.abs(b-coeff[k][1])<1e-10,"DFT round trip")}
  }
  return y.map(x=>x-.02);
 }
 const grid=[];for(let x=.5;x<10;x+=.5)for(let y=.5;y<10;y+=.5){let p=[x,y,1.2];grid.push({p,r:nodes.map(s=>pred(p,s)),f:powers(p)})}
 function locate(rd,y,p,weight){let best=Infinity,idx=-1;for(let i=0;i<grid.length;i++){let g=grid[i],score=0;for(let j=0;j<5;j++){if(rd[j]){let [r,d]=rd[j],[a,b]=g.r[j];score+=.5*((r-a)**2/.95**2+(d-b)**2/1.6**2)}if(weight){let f=mix(g.f[j],p);for(let k=0;k<2;k++)score+=weight*Math.min(9,.5*((y[j][k]-f[k])/.12)**2)}}if(score<best){best=score;idx=i}}return idx}
 const results={};
 for(const [name,actual,cal] of regimes){
  state=seed;let stats=Object.fromEntries(methods.map(m=>[m,{sq:0,within:0,over2:0}])),fallbacks=0, changed=0,bandSq=0;
  let cond=1/Math.abs(1-2*cal); // 2-norm condition number for symmetric mixing matrix
  for(let t=0;t<T;t++){
   let p=[.75+8.5*u(),.75+8.5*u(),1.2],P=powers(p);
   let rd=nodes.map((s,j)=>{let [r,d]=pred(p,s);r+=.8*n();d+=1.3*n();let ten=new Float64Array(320),best=-1,idx=0;for(let k=0;k<320;k++){ten[k]=.13*u()+Math.exp(-.5*((k%16-r)**2/.75**2+(Math.floor(k/16)-d)**2/.9**2));if(ten[k]>best){best=ten[k];idx=k}}tensors++;return j===t%5||j===(t+2)%5?null:[idx%16,Math.floor(idx/16)]});
   let y=P.map(z=>observe(z,actual));for(let j=0;j<5;j++)for(let k=0;k<2;k++)bandSq+=(y[j][k]-mix(P[j],actual)[k])**2;
   let a=locate(rd,y,0,0),b=locate(rd,y,0,1),c=locate(rd,y,cal,1),d=cond<=3?c:a;
   if(cond>3){fallbacks++;check(d===a,"fallback")}
   changed+=a!==d;
   for(const [m,i] of methods.map((m,i)=>[m,[a,b,c,d][i]])){let e=dist(p,grid[i].p),z=stats[m];z.sq+=e*e;z.within+=e<=1;z.over2+=e>2;}
  }
  results[name]={actual,cal,condition:Number.isFinite(cond)?cond:null,fallbacks,changed,bandPowerRMSE:Math.sqrt(bandSq/(T*10)),methods:Object.fromEntries(methods.map(m=>{let z=stats[m];return [m,{rmse:Math.sqrt(z.sq/T),within1m:z.within/T,over2m:z.over2/T}]}))};
 }
 // Identical spectra: swapping source powers leaves full Gaussian mixture law unchanged,
 // not just band power. Couple RNG to obtain identical simulated IQ and feature arrays.
 for(let k=0;k<32;k++){
  const a=u(),b=u(),s=state;let A=observe([a,b],.5);state=s;let C=observe([b,a],.5);
  check(A.every((x,j)=>x===C[j]),"exact indistinguishability");
 }
 return {seed,trialsPerRegime:T,regimes:regimes.length,gridCells:grid.length,radarTensors:tensors,complexSamples:iqSamples,assertions,results};
}
console.log(JSON.stringify(run(),null,2));
