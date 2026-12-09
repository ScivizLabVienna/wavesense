// Synthetic study; not a hardware performance claim.
function experiment() {
  const N=160, seed=20261209, gate=0.7, rangeNoise=0.12, h=0.15;
  let state=seed>>>0;
  function uniform(){state=(Math.imul(1664525,state)+1013904223)>>>0;return (state+0.5)/4294967296;}
  function normal(){return Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform());}
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  const radars=[[0,0,1],[3,0,1],[3,3,1],[0,3,1],[1.5,0,1],[1.5,0,2.4]];
  const tx=[0,1.5,2.5], rx=[[3,0,0.5],[3,3,2.2],[0,3,0.5],[1.5,3,2.6],[3,1.5,1.2]];
  const path=(p,r)=>dist(p,tx)+dist(p,r)-dist(tx,r);
  const grid=[];
  for(let i=1;i<20;i++)for(let j=1;j<20;j++)for(let k=-6;k<=6;k++){
    const p=[i*h,j*h,1+k*h];
    grid.push({p,r:radars.map(s=>dist(p,s)),s:rx.map(s=>path(p,s))});
  }
  const cases=[
    {name:"four_coplanar",ids:[0,1,2,3]},
    {name:"five_coplanar",ids:[0,1,2,3,4]},
    {name:"five_elevated",ids:[0,1,2,3,5]},
    ...[0.5,1.5,3].map(sigma=>({name:"five_elevated_oracle_sdr_"+sigma,ids:[0,1,2,3,5],sigma}))
  ];
  const stats=cases.map(()=>[]);
  for(let t=0;t<N;t++){
    const p=[0.15+2.7*uniform(),0.15+2.7*uniform(),0.1+1.8*uniform()];
    const r=radars.map(s=>gate*(Math.floor(Math.max(0,dist(p,s)+rangeNoise*normal())/gate)+0.5));
    const s=rx.map(q=>path(p,q)), noise=rx.map(()=>normal());
    for(let c=0;c<cases.length;c++){
      const opt=cases[c], costs=new Float64Array(grid.length);
      let min=Infinity;
      for(let j=0;j<grid.length;j++){
        const g=grid[j];let cost=0;
        for(const i of opt.ids)cost+=(g.r[i]-r[i])**2/(rangeNoise**2+gate**2/12);
        if(opt.sigma)for(let i=0;i<rx.length;i++)cost+=((g.s[i]-s[i])/opt.sigma-noise[i])**2;
        costs[j]=cost;min=Math.min(min,cost);
      }
      let w=0,x=0,y=0,z=0;
      for(let j=0;j<grid.length;j++){
        const a=Math.exp(-0.5*(costs[j]-min)),p=grid[j].p;
        w+=a;x+=a*p[0];y+=a*p[1];z+=a*p[2];
      }
      const est=[x/w,y/w,z/w];stats[c].push([dist(est,p),Math.abs(est[2]-p[2])]);
    }
  }
  const round=x=>Math.round(x*1000)/1000;
  const results=cases.map((c,i)=>{
    const a=stats[i].map(x=>x[0]).sort((a,b)=>a-b);
    return {case:c.name,median_3d_m:round((a[N/2-1]+a[N/2])/2),p90_3d_m:round(a[Math.ceil(.9*N)-1]),rmse_3d_m:round(Math.sqrt(a.reduce((s,x)=>s+x*x,0)/N)),vertical_mae_m:round(stats[i].reduce((s,x)=>s+x[1],0)/N)};
  });
  const a=[1.2,1.3,0.45],b=[1.2,1.3,1.55];
  const mirror=Math.max(...radars.slice(0,5).map(r=>Math.abs(dist(a,r)-dist(b,r))));
  if(mirror>1e-12||results.some(r=>!Number.isFinite(r.rmse_3d_m)))throw Error("sanity check failed");
  return {seed,trials:N,grid_spacing_m:h,grid_points:grid.length,range_gate_m:gate,range_noise_std_m:rangeNoise,mirror_max_difference_m:mirror,notes:"Synthetic single isotropic target, correct association, no Doppler, beam pattern, clutter or multipath. Gaussian approximation to quantized ranges. SDR observations are hypothetical calibrated bistatic excess path lengths, not established ESP SDR capability. Same trials and standardized SDR noise for all cases.",results};
}
console.log(JSON.stringify(experiment(), null, 2));
