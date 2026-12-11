// Synthetic noncoherent link attenuation fusion; see README.md.
function experiment(){
  const seed=6121106, radars=[[0,0,1],[10,0,1],[10,10,1],[0,10,1],[5,0,2.7]], tx=[[0,5,1.3],[10,5,2.1]], rx=[[1,0,1],[9,0,1],[9,10,1],[1,10,1],[5,10,2.7]];
  const links=tx.flatMap((a,k)=>rx.map((b,j)=>({a,b,k,j})));
  let state=seed;const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296};const n=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
  const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));const q=x=>Math.round(x/.7)*.7;
  const feature=(p,l,width=.7,amp=3)=>amp*Math.exp(-Math.max(0,dist(p,l.a)+dist(p,l.b)-dist(l.a,l.b))/width);
  const grid=[];for(let x=.25;x<10;x+=.5)for(let y=.25;y<10;y+=.5)for(let z=.25;z<3;z+=.5){let p=[x,y,z];grid.push({p,r:radars.map(a=>dist(p,a)),f:links.map(l=>feature(p,l))});}
  const scenarios=["matched","dropout","common_mode","unflagged_mismatch","invalid_calibration","no_reference"];
  const methods=["radar","ungated","gated"];
  const stats=Object.fromEntries(scenarios.map(s=>[s,Object.fromEntries(methods.map(m=>[m,[]]))]));
  const counts=Object.fromEntries(scenarios.map(s=>[s,{accepted:0,total:0}]));
  const trials=240;
  let assertions=0;const check=(x,msg)=>{assertions++;if(!x)throw Error(msg)};
  function estimate(r,obs,mode){
    let best=Infinity, bp=null;
    for(const g of grid){
      let score=0;for(let i=0;i<r.length;i++) if(r[i]!==null)score+=((r[i]-g.r[i])/.29)**2/2;
      if(mode!=="radar"){
        for(let i=0;i<obs.length;i++){
          let o=obs[i];if(o.y===null||(mode==="gated"&&!o.valid))continue;
          const e=((o.y-g.f[i])/.45)**2/2;
          score+=mode==="gated"?Math.min(e,4)*.35:e;
        }
      }
      if(score<best){best=score;bp=g.p}
    }return bp;
  }
  for(let t=0;t<trials;t++){
    const p=[.3+9.4*u(),.3+9.4*u(),.3+2.4*u()];
    const r=radars.map(a=>q(dist(p,a)+.16*n()));if(t%4===0)r[t%5]=null;
    const base=estimate(r,[],"radar");
    const noise=links.map(()=>.45*n()), drops=links.map(()=>u()), bias=2.5*n();
    for(const s of scenarios){
      const obs=links.map((l,i)=>{
        const mismatched=s==="unflagged_mismatch"||s==="invalid_calibration";
        const shifted={...l,b:[l.b[0]+1.5,l.b[1]-.7,l.b[2]]};
        let y=feature(p,mismatched?shifted:l,mismatched?1.8:.7)+noise[i];
        if(s==="common_mode")y+=bias;
        if(s==="dropout"&&drops[i]<.5)y=null;
        const valid=y!==null&&s!=="invalid_calibration"&&s!=="no_reference"&&s!=="common_mode";
        // Known status is an explicit simulation input, not a detector trained or tested here.
        return {y,valid};
      });
      const a=obs.filter(o=>o.valid).length;counts[s].accepted+=a;counts[s].total+=obs.length;
      const outputs={radar:base,ungated:estimate(r,obs,"ungated"),gated:estimate(r,obs,"gated")};
      if(!a)check(outputs.gated===base,"invalid evidence must be exactly equivalent to radar");
      for(const m of methods){const e=dist(p,outputs[m]);check(Number.isFinite(e),"finite");stats[s][m].push(e)}
    }
  }
  const metrics={};
  for(const s of scenarios){metrics[s]={accepted_fraction:counts[s].accepted/counts[s].total};for(const m of methods){const e=stats[s][m], b=stats[s].radar; const sorted=[...e].sort((a,b)=>a-b);metrics[s][m]={rmse_m:Math.sqrt(e.reduce((a,x)=>a+x*x,0)/e.length),p90_m:sorted[Math.ceil(.9*e.length)-1],fraction_worse_than_radar:e.filter((x,i)=>x>b[i]+1e-9).length/e.length};}}
  return {seed,trials_per_scenario:trials,grid_cells:grid.length,assertions,metrics,notes:"Synthetic single target, known separable fixed transmitters, surveyed links, assumed attenuation map and quality metadata. No measured hardware, multipath, real I/Q extraction, actual detection, tracking or 3D resolution claim. Gated likelihood cap and weight are heuristic. Common-mode failure flagged by assumed independent metadata; no detector validated. Unflagged mismatch tests remaining failure. Radar-only uses simulated quantized range observations, not debug tensors."};
}
console.log(JSON.stringify(experiment(),null,2));
