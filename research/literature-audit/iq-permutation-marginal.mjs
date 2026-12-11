// Synthetic paired radar + IQ source permutation audit; no hardware data.
function run(){
 const seed=2026121127,N=16,B=32,T=160, nodes=[[0,0,1],[10,0,1],[10,10,1],[0,10,1],[5,0,2.7]],src=[[0,5,1.3],[10,5,2.1]],v=[.55,.25,0], bins=[1,2,3,4,9,10,11,12];
 const regimes=[["nominal",[.1,.1,.1,.1,.1]],["global_swap",[.9,.9,.9,.9,.9]],["one_local_swap",[.9,.1,.1,.1,.1]],["mixed_swaps",[.9,.1,.9,.1,.9]],["identical_masks",[.5,.5,.5,.5,.5]]];
 const methods=["radar","fixed","global_marginal","local_marginal","aggregate","oracle"];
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

 // Negative log likelihood ratio to saturated Gamma model, 4B independent complex bins per band.
 // Only valid under the synthetic circular Gaussian model, fixed noise .02 and independent bins.
 function cost(y,f,shape=4*B){
  let z=0;for(let k=0;k<y.length;k++){let a=y[k],b=f[k],q=a/b;z+=shape*(q-1-Math.log(q))}return z;
 }
 function marg(a,b){let m=Math.min(a,b);return m-Math.log((Math.exp(m-a)+Math.exp(m-b))/2)}
 function scoreGrid(rd,y,actual){
  let best=methods.map(()=>Infinity),idx=methods.map(()=>-1);
  let globalPosterior=[];
  for(let i=0;i<grid.length;i++){
   let g=grid[i],r=0,fixed=0,swapped=0,local=0,agg=0,oracle=0;
   for(let j=0;j<5;j++){
    if(rd[j]){let [a,b]=rd[j],[c,d]=g.r[j];r+=.5*((a-c)**2/.95**2+(b-d)**2/1.6**2)}
    let obs=y[j].map(z=>z+.02),p=g.f[j];
    let A=cost(obs,mix(p,.1).map(z=>z+.02)),C=cost(obs,mix(p,.9).map(z=>z+.02));
    fixed+=A;swapped+=C;local+=marg(A,C);
    // Exact aggregate mean, but Gamma equal-scale approximation (exact only if band variances equal).
    agg+=cost([obs[0]+obs[1]],[p[0]+p[1]+.04],8*B);
    oracle+=cost(obs,mix(p,actual[j]).map(z=>z+.02));
   }
   let vals=[r,r+fixed,r+marg(fixed,swapped),r+local,r+agg,r+oracle];
   for(let k=0;k<vals.length;k++)if(vals[k]<best[k]){best[k]=vals[k];idx[k]=i}
   globalPosterior.push(1/(1+Math.exp(fixed-swapped)));
  }
  return {idx,nominalProbabilityAtGlobalMAP:globalPosterior[idx[2]]};
 }
 const results={};
 for(const [name,actual] of regimes){
  state=seed;let stats=Object.fromEntries(methods.map(m=>[m,{sq:0,over2:0,within:0}])),invariance=0,confident=0,confidentWrong=0;
  for(let t=0;t<T;t++){
   let p=[.75+8.5*u(),.75+8.5*u(),1.2],P=powers(p);
   let rd=nodes.map((s,j)=>{let [r,d]=pred(p,s);r+=.8*n();d+=1.3*n();let ten=new Float64Array(320),best=-1,idx=0;for(let k=0;k<320;k++){ten[k]=.13*u()+Math.exp(-.5*((k%16-r)**2/.75**2+(Math.floor(k/16)-d)**2/.9**2));if(ten[k]>best){best=ten[k];idx=k}}tensors++;return j===t%5||j===(t+2)%5?null:[idx%16,Math.floor(idx/16)]});
   let y=P.map((z,j)=>observe(z,actual[j]));
   let a=scoreGrid(rd,y,actual),rev=scoreGrid(rd,y.map(z=>[z[1],z[0]]),actual.map(z=>1-z));
   for(let k of [0,2,3,4,5])check(a.idx[k]===rev.idx[k],"global relabeling invariance "+name+" "+k);
   let mixed=scoreGrid(rd,y.map((z,j)=>j===0?[z[1],z[0]]:z),actual.map((z,j)=>j===0?1-z:z));
   for(let k of [0,3,4,5])check(a.idx[k]===mixed.idx[k],"local relabeling invariance "+name+" "+k);
   invariance++;
   let prob=a.nominalProbabilityAtGlobalMAP;
   if(prob>.95||prob<.05){confident++;if((name==="nominal"&&prob<.05)||(name==="global_swap"&&prob>.95))confidentWrong++;}
   for(let k=0;k<methods.length;k++){let e=dist(p,grid[a.idx[k]].p),z=stats[methods[k]];z.sq+=e*e;z.over2+=e>2;z.within+=e<=1;}
  }
  results[name]={actual,globalMAPAssignmentConfidenceOver95:confident/T,wrongConfidentGlobalAssignment:["nominal","global_swap"].includes(name)?confidentWrong/T:null,invarianceWindows:invariance,methods:Object.fromEntries(methods.map(m=>{let z=stats[m];return [m,{rmse:Math.sqrt(z.sq/T),over2m:z.over2/T,within1m:z.within/T}]}))};
 }
 check(marg(1,2)===marg(2,1),"symmetry");
 return {seed,trialsPerRegime:T,gridCells:grid.length,radarTensors:tensors,complexSamples:iqSamples,assertions,results};
}
console.log(JSON.stringify(run(),null,2));
