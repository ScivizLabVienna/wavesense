// Synthetic calibration-anchor observability diagnostic. No physical measurements.
function anchorHeightAudit(){
  const seed=2026121012, gate=.7, sigma=.12, plane=1.5, trials=40;
  let state=seed>>>0, checks=0;
  const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
  const normal=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
  const check=(v,msg)=>{checks++;if(!v)throw Error(msg)};
  const round=x=>+x.toFixed(6);
  // Standard normal CDF approximation; clamp in tail for finite log probabilities.
  function cdf(x){
    const t=1/(1+.2316419*Math.abs(x));
    const q=Math.exp(-x*x/2)/Math.sqrt(2*Math.PI)*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
    return x>=0?1-q:q;
  }
  const bin=x=>Math.max(0,Math.min(16,Math.floor(x/gate)));
  function prob(k,mu){
    return Math.max(1e-14,(k===16?1:cdf(((k+1)*gate-mu)/sigma))-(k===0?0:cdf((k*gate-mu)/sigma)));
  }
  const r=(xy,h,p)=>Math.hypot(xy[0]-p[0],xy[1]-p[1],h-p[2]);
  const heights=Array.from({length:18},(_,i)=>plane+(i<9?i-9:i-8)*.1);
  // Include the plane itself in the inference grid, but exclude it from the sign-test truth draws.
  const gridH=[...heights,plane].sort((a,b)=>a-b);
  const biases=Array.from({length:13},(_,i)=>(i-6)*.05);
  const grid=gridH.flatMap(h=>biases.map(b=>({h,b})));
  const layouts=[[[0,0],[10,0],[10,10],[0,10],[5,0]],[[0,2],[8,0],[10,7],[2,10],[10,3]]];
  for(const mu of [-1,0,.7,3.2,10.8,20])check(Math.abs(Array.from({length:17},(_,k)=>prob(k,mu)).reduce((a,b)=>a+b,0)-1)<1e-10,"normalized likelihood");
  const arms=["plane12","plane48","mixed12","mixed48"];
  const results=[];
  for(let l=0;l<layouts.length;l++){
    const stats=Object.fromEntries(arms.map(a=>[a,{n:0,herr:0,berr:0,nll:0,testN:0,confident:0,wrong:0,signBrier:0,sideMass:0}]));
    for(let trial=0;trial<trials;trial++){
      const anchorXY=Array.from({length:12},()=>[.5+9*rand(),.5+9*rand()]);
      const testPoints=Array.from({length:12},()=>[.5+9*rand(),.5+9*rand(),.3+2.4*rand()]);
      for(const xy of layouts[l]){
        const h=heights[Math.floor(rand()*heights.length)],b=biases[Math.floor(rand()*biases.length)];
        const noises=Array.from({length:48},normal);
        const testObs=testPoints.map(p=>bin(r(xy,h,p)+b+sigma*normal()));
        const planePoints=anchorXY.map(p=>[...p,plane]);
        const mixedPoints=anchorXY.map((p,i)=>[...p,i%2===0?.35:2.65]);
        for(const arm of arms){
          const n=arm.endsWith("48")?48:12, points=arm.startsWith("plane")?planePoints:mixedPoints;
          const obs=Array.from({length:n},(_,i)=>bin(r(xy,h,points[i%12])+b+sigma*noises[i]));
          const logw=grid.map(g=>obs.reduce((s,k,i)=>s+Math.log(prob(k,r(xy,g.h,points[i%12])+g.b)),0));
          const max=Math.max(...logw),w=logw.map(x=>Math.exp(x-max)),sum=w.reduce((a,b)=>a+b);
          const p=w.map(x=>x/sum);
          const eh=p.reduce((s,v,i)=>s+v*grid[i].h,0),eb=p.reduce((s,v,i)=>s+v*grid[i].b,0);
          // Allocate exactly-on-plane probability equally to both sides for sign ambiguity metric.
          const above=p.reduce((s,v,i)=>s+v*(grid[i].h>plane?1:grid[i].h===plane?.5:0),0);
          const trueAbove=h>plane?1:0, trueMass=trueAbove?above:1-above;
          check(Math.abs(p.reduce((a,b)=>a+b)-1)<1e-10,"posterior normalized");
          if(arm.startsWith("plane")){
            check(Math.abs(above-.5)<1e-9,"planar side ambiguity");
            check(Math.abs(eh-plane)<1e-9,"planar mean");
          }
          const q=stats[arm];q.n++;q.herr+=Math.abs(eh-h);q.berr+=Math.abs(eb-b);q.signBrier+=(above-trueAbove)**2;q.sideMass+=trueMass;
          if(above>.9||above<.1){q.confident++;if(trueMass<.1)q.wrong++}
          for(let i=0;i<testPoints.length;i++){
            const pr=p.reduce((s,v,j)=>s+v*prob(testObs[i],r(xy,grid[j].h,testPoints[i])+grid[j].b),0);
            check(pr>0&&pr<=1+1e-10,"predictive probability");
            q.nll-=Math.log(pr);q.testN++;
          }
        }
      }
    }
    for(const arm of arms){
      const q=stats[arm];
      results.push({layout:l+1,arm,receiver_calibrations:q.n,heldout_observations:q.testN,height_mae_m:round(q.herr/q.n),bias_mae_m:round(q.berr/q.n),heldout_nll:round(q.nll/q.testN),mean_true_side_mass:round(q.sideMass/q.n),sign_brier:round(q.signBrier/q.n),confident_side_decisions:q.confident,wrong_confident_side_decisions:q.wrong});
    }
  }
  return {seed,gate_m:gate,assumed_prequantization_noise_m:sigma,plane_m:plane,layouts,trials_per_layout:trials,receiver_calibrations:trials*layouts.length*5,grid_size:grid.length,assertions:checks,results,notes:"Synthetic scalar peak-bin observations with known receiver xy and known surveyed reflector positions, no angle, FoV, clutter, power tensor or SDR. Bin 16 is right-censored, bin 0 left-censored. All priors and noise chosen, on-grid height/bias truth, exact matched likelihood except CDF approximation and probability floor. 48 observations repeat the same 12 locations with independent noise. Arms share truth, first 12 standardized errors and heldout observations. Calibration observations are not runtime target labels. No physical or throughput claim."};
}
console.log(JSON.stringify(anchorHeightAudit(),null,2));
