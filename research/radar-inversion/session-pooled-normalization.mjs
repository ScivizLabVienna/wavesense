// Synthetic transductive session calibration, not hardware data.
// node research/radar-inversion/session-pooled-normalization.mjs
function experiment(){
 const seed=261211109,reps=1000,S=5,K=12,W=4;let state=seed,checks=0;
 const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
 const g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const ok=(v,m)=>{if(!v)throw Error(m);checks++};
 function draw(outShift=0,inSD=0,inShift=0,gain=1){
  let a=0,b=0;
  for(let i=0;i<S;i++){
   let x=0,y=0;
   for(let k=0;k<K;k++){
    const inside=k<2,offset=g()*(inside?1.2:.8);
    for(let f=0;f<W;f++){
     let z=offset+g()*(inside?1:.5);
     if(i===2)z+=inside?inShift+(inSD?inSD*g():0):outShift;
     if(inside)y+=z*z;else x+=z*z;
    }
   }
   a=Math.max(a,x/(W*10*(.8**2+.5**2)));
   b=Math.max(b,y/(W*2*(1.2**2+1)));
  }
  return [a*gain,b*gain];
 }
 const log=v=>Math.log(Math.max(v,1e-12));
 function fit(train){
  const stats=[0,1].map(k=>{
   const c=train.map(x=>log(x[k])).sort((a,b)=>a-b);
   return [c[Math.floor(c.length/2)],Math.max(1e-9,c[Math.floor(.75*c.length)]-c[Math.floor(.25*c.length)])];
  });
  return x=>Math.max(...x.map((v,k)=>(log(v)-stats[k][0])/stats[k][1]));
 }
 const rank=(ref,x)=>(1+ref.filter(v=>v>=x).length)/(ref.length+1);
 function split(train,ref,x){const f=fit(train);return rank(ref.map(f),f(x))}
 // Transductive score: identical pooled normalization for EVERY session, including test.
 // Permutation equivariance implies marginal valid rank under exchangeability.
 function pooled(ref,x){const f=fit([...ref,x]);return rank(ref.map(f),f(x))}
 const names=['outside_19','split_79_39','split_5_19','pooled_19','pooled_39'];
 const conditions=[['null',0,0,0,1],['outside_weak',.8,0,0,1],['outside_strong',1.5,0,0,1],['inside_variance_weak',0,1.5,0,1],['inside_variance_strong',0,3.5,0,1],['inside_mean_weak',0,0,1.5,1],['inside_mean_strong',0,0,3.5,1],['mixed',.8,1.5,1.5,1],['gain_shift',0,0,0,1.2]];
 const counts=Object.fromEntries(conditions.map(c=>[c[0],Object.fromEntries(names.map(m=>[m,0]))]));
 const paired=Object.fromEntries(conditions.map(c=>[c[0],{pooled_only:0,split_only:0,both:0,neither:0}]));
 ok(pooled(Array.from({length:19},()=>[1,2]),[1,2])===1,'conservative ties');
 ok(rank([1,2,3],3)===.5,'rank ties');
 ok(Number.isFinite(fit([[1,1],[1,1]])([1,1])),'degenerate fit');
 for(let n=0;n<reps;n++){
  const train=Array.from({length:79},()=>draw()),ref=Array.from({length:39},()=>draw()),small=ref.slice(0,19);
  // Exact finite-sample sanity check: designate each of 20 exchangeable observations as test.
  const all=[...small,train[0]];
  const ps=all.map((x,j)=>pooled(all.filter((_,k)=>k!==j),x));
  ok(ps.filter(p=>p<=.05).length<=1,'pooled rank symmetry');
  ok(pooled(small,train[0])===pooled([...small].reverse(),train[0]),'reference permutation');
  for(const [c,...args] of conditions){
   const x=draw(...args);
   const p=[rank(small.map(t=>t[0]),x[0]),split(train,ref,x),split(train.slice(0,5),small,x),pooled(small,x),pooled(ref,x)];
   ok(p.every(v=>v>0&&v<=1),'rank bound');
   names.forEach((m,k)=>counts[c][m]+=+(p[k]<=.05));
   const a=p[3]<=.05,b=p[1]<=.05;
   paired[c][a?(b?'both':'pooled_only'):(b?'split_only':'neither')]++;
  }
 }
 for(const [c] of conditions)ok(Object.values(paired[c]).reduce((a,b)=>a+b,0)===reps,'paired total');
 const wilson=(x,n)=>{const z=1.959963984540054,p=x/n,d=1+z*z/n,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d,c=(p+z*z/(2*n))/d;return [c-h,c+h]};
 return {synthetic:true,seed,replicates:reps,reference_sessions:{outside_19:19,split_79_39:118,split_5_19:24,pooled_19:19,pooled_39:39},frames_per_session:W,receivers:S,projected_coordinates:K,conditions,assertions:checks,counts,paired,intervals:Object.fromEntries(conditions.map(([c])=>[c,Object.fromEntries(names.map(m=>[m,wilson(counts[c][m],reps)]))]))};
}
console.log(JSON.stringify(experiment(),null,2));
