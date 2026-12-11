// Original synthetic diagnostic; no dependencies, no physical measurements.
function audit(){
 const seed=2026121007, repeats=100, calN=100,testN=60,T=20,alpha=.1, v=[1.2,.6],anchor=[4,5], layouts=[[[0,0],[10,0],[10,10],[0,10],[5,0]],[[0,1],[9,0],[10,9],[1,10],[10,5]]];
 let state=seed>>>0,tests=0; const u=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)+.5)/4294967296;
 const n=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const check=(b,m)=>{if(!b)throw Error(m);tests++}, dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 function quantile(a){const k=Math.ceil((a.length+1)*(1-alpha));return k>a.length?Infinity:[...a].sort((a,b)=>a-b)[k-1]}
 check(quantile([1,2,3,4,5,6,7,8])===Infinity,"insufficient groups");check(quantile([9,8,7,6,5,4,3,2,1])===9,"finite sample rank");check(quantile([])===Infinity,"unknown group");
 const methods=["frame_pooled","frame_by_mask","session_max_pooled","session_max_by_mask"], regimes=["matched","mask_prevalence_shift","hidden_clock_shift"];
 const results=[];
 for(let L=0;L<layouts.length;L++){
  const h=layouts[L].map(s=>{const d=anchor.map((a,i)=>a-s[i]),r=Math.hypot(...d);return d.map(x=>x/r)});
  const models=[[0,1,2,3,4],[0,1,4]].map(ids=>{
   const H=ids.map(i=>h[i]),a=H.reduce((s,r)=>s+r[0]**2,0),b=H.reduce((s,r)=>s+r[0]*r[1],0),c=H.reduce((s,r)=>s+r[1]**2,0),det=a*c-b*b;
   const K=[H.map(r=>(c*r[0]-b*r[1])/det),H.map(r=>(a*r[1]-b*r[0])/det)];
   check(K.every((r,i)=>[0,1].every(j=>Math.abs(dot(r,H.map(x=>x[j]))-+(i===j))<1e-10)),"OLS unbiased algebra");return {H,K};
  });
  function session(p){
   const g=+(u()<p),{H,K}=models[g], b=(g?.35:.12)*n(),sigma=g?.30:Math.sqrt(.12**2+.7**2/12);
   const initial=[.4*(u()-.5),.4*(u()-.5)], offsets=H.map(()=>.08*n()), scores=[],shifted=[];
   for(let t=0;t<T;t++){
    const x=initial.map((a,i)=>a+v[i]*.02*(t-(T-1)/2));
    const y=H.map((r,j)=>dot(r,x)+dot(r,v)*b+offsets[j]+sigma*n());
    const pred=K.map(r=>dot(r,y));
    scores.push(Math.hypot(...pred.map((a,i)=>a-x[i])));
    // Exact observational equivalence: alternate truth x-v*.7 with common delay b+.7 leaves y unchanged.
    shifted.push(Math.hypot(...pred.map((a,i)=>a-x[i]+v[i]*.7)));
   }
   return {g,scores,shifted};
  }
  const stat=Object.fromEntries(regimes.map(r=>[r,Object.fromEntries(methods.map(m=>[m,[0,1,2].map(()=>({n:0,finite:0,all:0,frames:0,radius:0}))]))]));
  const calCounts=[0,0]; let infiniteMaskReplicates=0;
  for(let k=0;k<repeats;k++){
   const cal=Array.from({length:calN},()=>session(.2)),all=cal.flatMap(s=>s.scores),max=cal.map(s=>Math.max(...s.scores)),by=[0,1].map(g=>cal.filter(s=>s.g===g));by.forEach((s,g)=>calCounts[g]+=s.length);
   const q=[ [quantile(all),quantile(all)],by.map(s=>quantile(s.flatMap(x=>x.scores))),[quantile(max),quantile(max)],by.map(s=>quantile(s.map(x=>Math.max(...x.scores)))) ];
   infiniteMaskReplicates+=+(q[3].some(x=>!Number.isFinite(x)));
   function add(reg,s,scores){
    for(let i=0;i<methods.length;i++){const radius=q[i][s.g];for(const g of [s.g,2]){const a=stat[reg][methods[i]][g];a.n++;if(!Number.isFinite(radius))continue; a.finite++;a.radius+=radius; a.all+=+(Math.max(...scores)<=radius);a.frames+=scores.filter(x=>x<=radius).length;}}
   }
   for(let t=0;t<testN;t++){let s=session(.2);add("matched",s,s.scores);add("hidden_clock_shift",s,s.shifted);s=session(.8);add("mask_prevalence_shift",s,s.scores);}
  }
  const out=Object.fromEntries(regimes.map(r=>[r,Object.fromEntries(methods.map(m=>[m,stat[r][m].map((s,g)=>({mask:g===2?"all":g===0?"five":"three",sessions:s.n,finite_sessions:s.finite,all_frames_covered:s.all,covered_frames:s.frames,session_coverage_finite:s.finite?s.all/s.finite:null,frame_coverage_finite:s.finite?s.frames/(s.finite*T):null,session_success_including_abstention:s.all/s.n,mean_radius_m:s.finite?s.radius/s.finite:null}))]))]));
  check(regimes.every(r=>methods.every(m=>out[r][m][2].sessions===repeats*testN)),"test counts");
  check(methods.every(m=>out.matched[m].every((s,g)=>s.sessions===out.hidden_clock_shift[m][g].sessions&&s.mean_radius_m===out.hidden_clock_shift[m][g].mean_radius_m)),"paired hidden shift exact same radius and mask");
  results.push({layout:L+1,calCounts,infiniteMaskReplicates,results:out});
 }
 check(results.every(l=>regimes.every(r=>methods.every(m=>l.results[r][m].every(s=>s.all_frames_covered<=s.finite_sessions&&s.covered_frames<=T*s.finite_sessions)))),"coverage accounting");
 return {seed,repeats,calibration_sessions_per_repeat:calN,test_sessions_per_repeat_regime:testN,frames_per_session:T,alpha,layouts,nominal_velocity_m_s:v,notes:"Synthetic linearized 2D single-reflector residual model; all frames within each session share clock and per-receiver offsets; not physical RD tensors. Hidden shift paired with exactly same observations; unbounded rank treated as abstention, not success. No detector, association or SDR fusion.",tests,results};
}
console.log(JSON.stringify(audit(),null,2));
