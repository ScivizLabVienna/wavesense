// Synthetic signed-power observational equivalence; no physical radar data.
function experiment(){
 const seed=2026121102, sessions=100, pairs=20, K=8, sigma=.30;
 let state=seed, checks=0;
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296};
 const norm=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
 const chk=(p,m)=>{if(!p)throw Error(m);checks++};
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const b=[.7,.9,1.1,1.2,.8];
 const a=b.map(v=>.5*v);
 // Target amplitude b/2 at phi=pi produces exactly the same residual
 // as halving background amplitude with no target. At cos(phi)=-1/4
 // it yields zero residual, equivalent to unchanged empty baseline.
 const neg=b.map((v,i)=>a[i]**2-2*a[i]*v), zero=b.map(()=>0);
 for(let i=0;i<5;i++){
  chk(Math.abs(neg[i]+.75*b[i]**2)<1e-12,'removal equivalence');
  chk(Math.abs(a[i]**2+2*a[i]*b[i]*Math.cos(Math.acos(-a[i]/(2*b[i]))))<1e-12,'null equivalence');
 }
 const window=mu=>mu.map(v=>Array.from({length:K},()=>v+sigma*norm()));
 const score=x=>mean(x.map(y=>Math.abs(mean(y))));
 const cal=Array.from({length:1000},()=>score(window(zero))).sort((a,b)=>a-b);
 const threshold=cal[949], probability=x=>1/(1+Math.exp(-(score(x)-threshold)/.065));
 function generate(n,scale=1){
  const out=[];
  for(let i=0;i<n;i++){
   const ps=Array.from({length:pairs},()=>[window(neg.map(v=>v*scale)),window(zero)]);
   out.push(ps);
  }
  return out;
 }
 const validation=generate(sessions);
 const test=generate(sessions);
 const shifted=generate(sessions,.20);
 const flatten=s=>s.flatMap(p=>p.map(probability));
 const ref=validation.flatMap(flatten).sort((a,b)=>a-b);
 function unlabeled(p){
  const sorted=[...p].sort((a,b)=>a-b),half=p.length/2;
  const frac=mean(p.map(x=>+(x>=.5)));
  return {average_confidence_error:mean(p.map(x=>Math.min(x,1-x))), balanced_binary_W1_cost:mean(sorted.map((x,i)=>i<half?x:1-x)),positive_fraction:frac,minimum_error_given_prevalence:Math.abs(frac-.5),maximum_error_given_prevalence:1-Math.abs(frac+.5-1)};
 }
 function evaluate(data,swap){
  const pp=[],yy=[];
  let audited=0, auditWrong=0;
  for(let i=0;i<data.length;i++){
   const s=data[i], p=flatten(s);
   const y=s.flatMap((_,j)=>j<swap?[0,1]:[1,0]);
   // Independent random single window sampled per session for a diagnostic label audit.
   // Fixed pseudorandom audit index per session, not based on detector output.
   const k=((Math.imul(i+1,2654435761)>>>0)%p.length);
   audited++;auditWrong+=+((p[k]>=.5)!==Boolean(y[k]));
   pp.push(...p);yy.push(...y);
  }
  chk(mean(yy)===.5,'balanced labels');
  const u=unlabeled(pp),s=[...pp].sort((a,b)=>a-b);
  const trueError=mean(pp.map((p,i)=>+((p>=.5)!==Boolean(yy[i]))));
  chk(trueError>=u.minimum_error_given_prevalence-1e-12&&trueError<=u.maximum_error_given_prevalence+1e-12,'marginal bounds');
  return {...u,score_W1_vs_validation:mean(s.map((v,i)=>Math.abs(v-ref[i]))),true_error:trueError,brier:mean(pp.map((p,i)=>(p-yy[i])**2)),audited_windows:audited,audit_errors:auditWrong};
 }
 const regimes={};
 for(const n of [0,5,10,15,20])regimes['swap_'+n]=evaluate(test,n);
 regimes.positive_control_weaker_change=evaluate(shifted,0);
 for(const key of ['average_confidence_error','balanced_binary_W1_cost','positive_fraction','score_W1_vs_validation','minimum_error_given_prevalence','maximum_error_given_prevalence']){
  for(const n of [5,10,15,20])chk(regimes.swap_0[key]===regimes['swap_'+n][key],'observable equality '+key);
 }
 chk(Math.abs(regimes.swap_0.true_error+regimes.swap_20.true_error-1)<1e-12,'complement errors');
 chk(regimes.positive_control_weaker_change.score_W1_vs_validation>regimes.swap_0.score_W1_vs_validation,'positive control');
 return {seed,checks,calibration_windows:1000,validation_windows:sessions*pairs*2,distinct_test_windows:2*sessions*pairs*2,paired_regimes:5,receivers:5,frames_per_window:K,sessions_per_regime:sessions,threshold,regimes};
}
console.log(JSON.stringify(experiment(),null,2));
