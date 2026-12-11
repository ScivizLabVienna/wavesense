// Synthetic independent-session normalization; no physical radar observations.
// node research/radar-inversion/session-tail-normalization.mjs
function experiment(){
 const seed=26121197,reps=1000,T=79,N=39,S=5,K=12,W=4;
 let state=seed,checks=0;
 const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
 const g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const ok=(v,m)=>{if(!v)throw Error(m);checks++};
 // Independent session offsets shared across four frames. Frozen two-coordinate basis.
 function draw(outShift=0,inSD=0,inShift=0){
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
  return [a,b];
 }
 const rank=(ref,x)=>(1+ref.filter(v=>v>=x).length)/(ref.length+1);
 // Smooth robust tail score: log-energy centered and scaled using TRAINING only.
 // Empirical tail rank saturates at training maximum; preserve conservative ties.
 function fit(train){
  const cols=[0,1].map(k=>train.map(x=>Math.log(Math.max(x[k],1e-12))).sort((a,b)=>a-b));
  const stats=cols.map(c=>[c[Math.floor(c.length/2)],Math.max(1e-9,c[Math.floor(.75*c.length)]-c[Math.floor(.25*c.length)])]);
  return x=>{
   const z=x.map((v,k)=>(Math.log(Math.max(v,1e-12))-stats[k][0])/stats[k][1]);
   const q=x.map((v,k)=>rank(train.map(t=>t[k]),v));
   return [x[0],x[1],Math.max(...x),Math.max(...z),-Math.min(...q)];
  };
 }
 const names=['outside','inside','naive_max','robust_log_max','empirical_tail_max'];
 const conditions=[['null',0,0,0],['outside_weak',.8,0,0],['outside_strong',1.5,0,0],['inside_variance_weak',0,1.5,0],['inside_variance_strong',0,3.5,0],['inside_mean_weak',0,0,1.5],['inside_mean_strong',0,0,3.5],['mixed',.8,1.5,1.5]];
 const counts=Object.fromEntries(conditions.map(c=>[c[0],Object.fromEntries(names.map(m=>[m,0]))]));
 const paired=Object.fromEntries(conditions.map(c=>[c[0],{robust_only:0,naive_only:0,both:0,neither:0}]));
 ok(rank([1,2,3],3)===.5,'ties');
 ok(rank(Array(N).fill(1),2)===1/(N+1),'min rank');
 ok(fit(Array.from({length:T},()=>[1,2]))([1,2]).every(Number.isFinite),'degenerate training');
 for(let n=0;n<reps;n++){
  const train=Array.from({length:T},()=>draw()), transform=fit(train);
  const cal=Array.from({length:N},()=>transform(draw()));
  const refs=names.map((_,k)=>cal.map(x=>x[k]));
  for(const [c,...args] of conditions){
   const scores=transform(draw(...args)),ps=refs.map((r,k)=>rank(r,scores[k]));
   ok(ps.every(p=>p>=1/(N+1)&&p<=1),'rank bound');
   names.forEach((m,k)=>counts[c][m]+=+(ps[k]<=.05));
   const a=ps[3]<=.05,b=ps[2]<=.05;
   paired[c][a?(b?'both':'robust_only'):(b?'naive_only':'neither')]++;
  }
 }
 for(const [c] of conditions)ok(Object.values(paired[c]).reduce((a,b)=>a+b,0)===reps,'paired total');
 const wilson=(x,n)=>{const z=1.959963984540054,p=x/n,d=1+z*z/n,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d,c=(p+z*z/(2*n))/d;return [c-h,c+h]};
 return {synthetic:true,seed,replicates:reps,training_sessions:T,calibration_sessions:N,frames_per_session:W,receivers:S,projected_coordinates:K,conditions,assertions:checks,counts,paired,intervals:Object.fromEntries(conditions.map(([c])=>[c,Object.fromEntries(names.map(m=>[m,wilson(counts[c][m],reps)]))]))};
}
console.log(JSON.stringify(experiment(),null,2));
