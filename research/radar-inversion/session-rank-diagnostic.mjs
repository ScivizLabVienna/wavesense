// Empty-session exchangeability diagnostic, synthetic projected residual coordinates.
// Run: node research/radar-inversion/session-rank-diagnostic.mjs
function experiment(){
 const seed=26121183,N=19,W=4,S=5,K=12,reps=1000;
 let state=seed,checks=0;
 const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
 const g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const ok=(v,m)=>{if(!v)throw Error(m);checks++};
 // Orthogonal coordinates: first two in a frozen nuisance subspace, ten outside.
 // Same per-session offsets persist across windows, receiver-specific and independent.
 const offset=()=>Array.from({length:S},()=>Array.from({length:K},()=>g()));
 function window(o,kind='null'){
  return Array.from({length:W},()=>Array.from({length:S},(_,i)=>
    Array.from({length:K},(_,k)=>{
     const inside=k<2, bad=i===2;
     let x=(inside?1.2:.8)*o[i][k]+(inside?1.0:.5)*g();
     if(kind==='outside_shift'&&bad&&k>=2)x+=1.3;
     if(kind==='inside_variance'&&bad&&inside)x+=3*g();
     if(kind==='inside_mean'&&bad&&inside)x+=3;
     return x;
    })));
 }
 function scores(w){
  if(w.length!==W||w.some(f=>f.length!==S||f.some(x=>x.length!==K||x.some(v=>!Number.isFinite(v)))))throw Error('invalid empty window');
  let outside=0,inside=0;
  for(let i=0;i<S;i++){
   let a=0,b=0;
   for(const f of w)for(let k=0;k<K;k++)if(k<2)b+=f[i][k]**2;else a+=f[i][k]**2;
   outside=Math.max(outside,a/(W*(K-2)*(.8**2+.5**2)));
   inside=Math.max(inside,b/(W*2*(1.2**2+1)));
  }
  return {outside,inside,joint:Math.max(outside,inside)};
 }
 const rank=(ref,x)=>(1+ref.filter(v=>v>=x).length)/(ref.length+1);
 ok(rank([1,2,3],3)===.5,'ties conservative');
 ok(rank(Array(19).fill(1),2)===.05,'rank minimum');
 ok(rank(Array(19).fill(1),1)===1,'all ties');
 ok(scores(Array.from({length:W},()=>Array.from({length:S},()=>Array(K).fill(0)))).joint===0,'zero energy');
 const methods=['pooled_window_outside','independent_session_outside','independent_session_joint','pooled_window_joint'];
 const conditions=['null','outside_shift','inside_variance','inside_mean'];
 const counts=Object.fromEntries(conditions.map(c=>[c,Object.fromEntries(methods.map(m=>[m,0]))]));
 const paired=Object.fromEntries(conditions.map(c=>[c,{joint_only:0,outside_only:0,both:0,neither:0}]));
 for(let n=0;n<reps;n++){
   const shared=offset();
   const pooled=Array.from({length:N},()=>scores(window(shared)));
   const independent=Array.from({length:N},()=>scores(window(offset())));
   const testOffset=offset();
   for(const c of conditions){
    const t=scores(window(testOffset,c));
    const ps=[rank(pooled.map(v=>v.outside),t.outside),rank(independent.map(v=>v.outside),t.outside),rank(independent.map(v=>v.joint),t.joint),rank(pooled.map(v=>v.joint),t.joint)];
    ok(ps.every(p=>p>=.05&&p<=1),'rank bound');
    methods.forEach((m,i)=>counts[c][m]+=+(ps[i]<=.05));
    const a=ps[1]<=.05,b=ps[2]<=.05;
    paired[c][a?(b?'both':'outside_only'):(b?'joint_only':'neither')]++;
   }
 }
 const wilson=(x,n)=>{const z=1.959963984540054,p=x/n,d=1+z*z/n,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d,c=(p+z*z/(2*n))/d;return [c-h,c+h]};
 for(const c of conditions)ok(Object.values(paired[c]).reduce((a,b)=>a+b,0)===reps,'paired count');
 const intervals=Object.fromEntries(conditions.map(c=>[c,Object.fromEntries(methods.map(m=>[m,wilson(counts[c][m],reps)]))]));
 return {synthetic:true,seed,replicates:reps,reference_windows:N,frames_per_window:W,receivers:S,projected_coordinates:K,assertions:checks,counts,paired,intervals};
}
console.log(JSON.stringify(experiment(),null,2));
