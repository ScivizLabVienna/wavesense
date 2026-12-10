// Synthetic diagnostic only. No hardware data. Node.js, no dependencies.
function audit(){
 const seed=2026121006,N=12000,sigma=Math.sqrt(.12**2+.7**2/12),tau=.25,v=[1.2,.6],anchor=[4,5], layouts=[[[0,0],[10,0],[10,10],[0,10],[5,0]],[[0,1],[9,0],[10,9],[1,10],[10,5]]];
 let state=seed>>>0;
 const u=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)+.5)/4294967296;
 const n=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),mul=(a,b)=>a.map(r=>b[0].map((_,j)=>r.reduce((s,x,k)=>s+x*b[k][j],0))),T=a=>a[0].map((_,i)=>a.map(r=>r[i]));
 function inv(a){const m=a.map((r,i)=>[...r,...a.map((_,j)=>+(i===j))]);for(let i=0;i<a.length;i++){let p=i;for(let j=i+1;j<a.length;j++)if(Math.abs(m[j][i])>Math.abs(m[p][i]))p=j;[m[p],m[i]]=[m[i],m[p]];let z=m[i][i];if(Math.abs(z)<1e-12)throw Error("singular");m[i]=m[i].map(x=>x/z);for(let j=0;j<a.length;j++)if(j!==i){z=m[j][i];m[j]=m[j].map((x,k)=>x-z*m[i][k]);}}return m.map(r=>r.slice(a.length))}
 const mv=(a,x)=>a.map(r=>dot(r,x)), check=(x,msg)=>{if(!x)throw Error(msg);tests++};let tests=0;
 const results=[];
 for(let l=0;l<layouts.length;l++){
  const H=layouts[l].map(s=>{let d=anchor.map((a,i)=>a-s[i]),r=Math.hypot(...d);return d.map(x=>x/r)}),g=mv(H,v),C=H.map((_,i)=>H.map((_,j)=>(i===j?sigma*sigma:0)+tau*tau*g[i]*g[j]));
  const methods=[["ignore_clock",H.map((_,i)=>H.map((_,j)=>i===j?sigma*sigma:0))],["independent_clock",C.map((r,i)=>r.map((x,j)=>i===j?x:0))],["common_clock",C]].map(([name,R])=>{let W=inv(R),P=inv(mul(mul(T(H),W),H)),K=mul(mul(P,T(H)),W);return {name,P,K,Pi:inv(P)}});
  let naive=methods[0],full=methods[2];
  check(full.P.every((r,i)=>r.every((x,j)=>Math.abs(x-naive.P[i][j]-tau*tau*v[i]*v[j])<1e-9)),"analytic shared variance");
  check(full.K.every((r,i)=>r.every((x,j)=>Math.abs(x-naive.K[i][j])<1e-9)),"shared bias in column space leaves GLS estimate unchanged");
  check(methods.every(m=>mul(m.K,H).every((r,i)=>r.every((x,j)=>Math.abs(x-+(i===j))<1e-9))),"unbiased linear estimator");
  for(const scenario of ["independent_noise_only","shared_zero_mean_clock","unmodeled_fixed_clock"]){
   let stats=methods.map(m=>({method:m.name,ss:0,nees:0,covered:0,area:Math.PI*5.991464547*Math.sqrt(m.P[0][0]*m.P[1][1]-m.P[0][1]**2)}));
   for(let i=0;i<N;i++){const x=[.8*(u()-.5),.8*(u()-.5)],b=scenario==="independent_noise_only"?0:scenario==="shared_zero_mean_clock"?tau*n():.7;const y=mv(H,x).map((a,j)=>a+g[j]*b+sigma*n());for(let k=0;k<methods.length;k++){let m=methods[k],e=mv(m.K,y).map((a,j)=>a-x[j]),q=dot(e,mv(m.Pi,e));stats[k].ss+=dot(e,e);stats[k].nees+=q;stats[k].covered+=+(q<=5.991464547)}}
   results.push({layout:l+1,scenario,trials:N,methods:stats.map(s=>({method:s.method,rmse_m:Math.sqrt(s.ss/N),mean_nees:s.nees/N,coverage:s.covered/N,ellipse_area_m2:s.area}))})
  }
 }
 check(results.every(r=>r.methods.every(m=>Number.isFinite(m.rmse_m)&&m.coverage>=0&&m.coverage<=1)),"finite outputs");
 return {seed,trials_per_layout_scenario:N,tests,model:"Linearized 2D single-target scalar pseudo-range residuals, additive Gaussian approximation to range gate midpoint error, known nominal velocity (controlled calibration target), no association, no raw RD tensor, no physical measurements.",sigma_m:sigma,assumed_common_clock_std_s:tau,hidden_fixed_clock_s:.7,nominal_velocity_m_s:v,anchor_m:anchor,layouts,results};
}
console.log(JSON.stringify(audit(),null,2));
