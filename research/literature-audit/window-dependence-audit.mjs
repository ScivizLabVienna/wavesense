// Synthetic scalar overlapping-window evidence audit; no hardware data.
function audit(){
 const seed=26121113, sessions=4000, channels=5, n=64, sigma=.4, z=1.959963984540054;
 let state=seed, assertions=0; const check=(v)=>{assertions++;if(!v)throw Error('assertion '+assertions)};
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)+.5)/4294967296;
 const normal=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
 const sum=a=>a.reduce((s,x)=>s+x,0), round=x=>Math.round(x*1e6)/1e6;
 const output=[];
 for(const w of [1,4,8]){
  const m=n-w+1, starts=Array.from({length:m},(_,i)=>i), non=starts.filter(i=>i%w===0);
  // GLS solution for a constant with covariance from rectangular windows:
  // nonoverlapping blocks partition all 64 samples, so their average is the raw mean,
  // the minimum-variance unbiased linear estimate for IID raw errors.
  const uniform=starts.map(()=>1/m), disjoint=starts.map(i=>i%w===0?1/non.length:0);
  function rawWeights(weights){const a=Array(n).fill(0);for(let i=0;i<m;i++)for(let j=0;j<w;j++)a[i+j]+=weights[i]/w;return a}
  const a=rawWeights(uniform), b=rawWeights(disjoint);
  check(Math.abs(sum(a)-1)<1e-12);check(b.every(x=>Math.abs(x-1/n)<1e-12));
  const trueWhite=sigma**2*sum(a.map(x=>x*x))/channels, rawVar=sigma**2/(channels*n);
  const naiveVar=sigma**2/(channels*m*w);
  check(trueWhite>=naiveVar-1e-12);check(rawVar<=trueWhite+1e-12);
  for(const biasSD of [0,.3]){
   const biasVar=biasSD**2/channels;
   const models={independent:{v:naiveVar,ss:0,c:0},render6x:{v:naiveVar/6,ss:0,c:0},overlapAware:{v:trueWhite,ss:0,c:0},disjoint:{v:rawVar,ss:0,c:0},oracleBiasAware:{v:rawVar+biasVar,ss:0,c:0}};
   for(let s=0;s<sessions;s++){
    let truth=2+rand()*6, mean=0, dis=0, raw=0;
    for(let i=0;i<channels;i++){
     const bias=biasSD*normal(), x=Array.from({length:n},()=>truth+bias+sigma*normal());
     const windows=starts.map(k=>sum(x.slice(k,k+w))/w);
     mean+=sum(windows)/m/channels;dis+=sum(non.map(k=>windows[k]))/non.length/channels;raw+=sum(x)/n/channels;
    }
    check(Math.abs(dis-raw)<1e-12);
    for(const [name,q] of Object.entries(models)){
      const e=(name==='disjoint'||name==='oracleBiasAware'?dis:mean)-truth;
      q.ss+=e*e;q.c+=Math.abs(e)<=z*Math.sqrt(q.v)?1:0;
    }
   }
   const metrics=Object.fromEntries(Object.entries(models).map(([name,q])=>[name,{rmse:round(Math.sqrt(q.ss/sessions)),reported_sd:round(Math.sqrt(q.v)),coverage95:round(q.c/sessions)}]));
   if(biasSD===0){check(Math.abs(metrics.overlapAware.coverage95-.95)<.025);check(Math.abs(metrics.disjoint.coverage95-.95)<.025)}
   check(Math.abs(metrics.oracleBiasAware.coverage95-.95)<.025);
   output.push({window:w,hop:1,windows_per_channel:m,nonoverlap_windows:non.length,biasSD,effective_independent_windows:round(sigma**2/(w*channels*trueWhite)),metrics});
  }
 }
 return {seed,sessions_per_condition:sessions,conditions:output.length,total_sessions:sessions*output.length,raw_scalar_observations:sessions*output.length*channels*n,channels,raw_samples_per_channel:n,raw_sigma:sigma,assertions,output};
}
console.log(JSON.stringify(audit(), null, 2));
