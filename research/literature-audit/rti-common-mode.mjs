// Synthetic identifiability diagnostic; no hardware measurements.
function experiment(){
 const receivers=[[0,0],[10,0],[10,10],[0,10],[5,10]], sources=[[5,5],[5,0],[0,5]], width=.45, seed=521026;
 let rng=seed;const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return(rng+.5)/4294967296};const normal=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), norm=a=>Math.sqrt(dot(a,a));
 const project=a=>a.map((v,i)=>{const j=Math.floor(i/5)*5;return v-a.slice(j,j+5).reduce((s,x)=>s+x,0)/5});
 const feat=(p,n)=>sources.slice(0,n).flatMap(t=>receivers.map(r=>Math.exp(-.5*((dist(t,p)+dist(p,r)-dist(t,r))/width)**2)));
 const grid=[];for(let x=.25;x<10;x+=.5)for(let y=.25;y<10;y+=.5)grid.push([x,y]);
 const q=(a,p)=>{const v=[...a].sort((a,b)=>a-b);return v[Math.floor((v.length-1)*p)]};
 const out=[];
 for(const n of [1,3]){
  const dict=grid.map(p=>feat(p,n)),centered=dict.map(project);
  if(norm(project(Array.from({length:5*n},(_,i)=>Math.floor(i/5)+2)))>1e-12)throw Error("common mode invariant");
  let blind=0,ambiguous=0;
  for(let i=0;i<grid.length;i++){
   const a=centered[i],na=norm(a);if(na<.2)blind++;
   if(na<1e-10)continue;
   if(centered.some((b,j)=>dist(grid[i],grid[j])>=2&&norm(b)>1e-10&&dot(a,b)/(na*norm(b))>.995))ambiguous++;
  }
  const metrics={};
  for(const mode of ["ideal_reference","ignore_drift","project_common_mode","project_with_sign_mismatch"])metrics[mode]=[];
  for(let trial=0;trial<600;trial++){
   const truth=[.1+9.8*rand(),.1+9.8*rand()],amp=1+3*rand(), f=feat(truth,n), offsets=Array.from({length:n},()=>2*normal()), noise=f.map(()=>.2*normal()), signs=f.map(()=>rand()<.2?-1:1);
   const clean=f.map((v,i)=>amp*v+noise[i]),drift=clean.map((v,i)=>v+offsets[Math.floor(i/5)]),mismatch=f.map((v,i)=>amp*v*signs[i]+noise[i]+offsets[Math.floor(i/5)]);
   for(const [mode,y,table] of [["ideal_reference",clean,dict],["ignore_drift",drift,dict],["project_common_mode",project(drift),centered],["project_with_sign_mismatch",project(mismatch),centered]]){
    let best=-1,score=0;
    for(let i=0;i<table.length;i++){const a=table[i],nn=dot(a,a);if(nn<1e-8)continue;const d=dot(y,a);if(d<=0)continue;const g=d*d/nn;if(g>score){best=i;score=g;}}
    metrics[mode].push(best<0?null:dist(truth,grid[best]));
   }
  }
  out.push({sources:n,scalar_channels:n*5,rank_upper_after_projection:n*4,grid_points:grid.length,weak_signature_cells:blind,far_near_collinear_cells:ambiguous,metrics:Object.fromEntries(Object.entries(metrics).map(([m,a])=>{const valid=a.filter(x=>x!==null);return[m,{trials:a.length,no_candidate:a.length-valid.length,within_1m:a.filter(x=>x!==null&&x<=1).length/a.length,median_error_m:q(valid,.5),p90_error_m:q(valid,.9)}]}))});
 }
 return {seed,receivers,sources,width_m:width,grid_spacing_m:.5,trials_per_configuration:600,noise_sd_db:.2,source_offset_sd_db:2,sign_flip_probability:.2,notes:"Hypothetical known separated transmitter signals, additive dB perturbations and known positive attenuation sensitivity except mismatch test; independent receiver gain drift absent. Single target, no radar or real RF. Candidate existence not a detection test.",out};
}
console.log(JSON.stringify(experiment(),null,2));
