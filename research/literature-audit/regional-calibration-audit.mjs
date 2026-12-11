// Synthetic regional calibration support audit; no physical data.
function run(){
 const seed=2026121130,C=300,T=320,N=256,nodes=[[0,0,1],[10,0,1],[10,10,1],[0,10,1],[5,0,2.7]],src=[[0,5,1.3],[10,5,2.1]],v=[.55,.25,0];
 let state=seed,checks=0,iqSamples=0,tensors=0;
 const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296}, n=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const check=(b,m)=>{checks++;if(!b)throw Error(m)};
 const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])), region=p=>(p[0]>=5?1:0)+(p[1]>=5?2:0);
 const probes=Array.from({length:4},(_,r)=>{let x=(r%2)*5,y=Math.floor(r/2)*5;return [[x+2,y+2,1.2],[x+3,y+3,1.2]]});
 function power(p,j,regime){
  const b=nodes[j];let q=p;
  if(p&&regime==="local_warp")q=[p[0],Math.max(.5,Math.min(9.5,p[1]+2.7*Math.max(0,Math.min(1,(p[0]-5)/1.5)))),p[2]];
  if(p&&regime==="probe_blind")q=[p[0],Math.max(.5,Math.min(9.5,p[1]+2.7*Math.sin(Math.PI*p[1])**2)),p[2]];
  return (.025+src.reduce((s,a)=>s+(q?10**(-.8*Math.exp(-Math.max(0,dist(q,a)+dist(q,b)-dist(a,b))/1.1)):1),0)/2)*(regime==="gain_shift"&&j<3?1.5:1);
 }
 const db=x=>10*Math.log10(x), exp=p=>nodes.map((_,j)=>db(power(p,j,"nominal")));
 function obs(p,j,regime){let z=0,m=power(p,j,regime);for(let k=0;k<N;k++){let I=n()*Math.sqrt(m/2),Q=n()*Math.sqrt(m/2);z+=I*I+Q*Q}iqSamples+=N;return db(z/N)}
 const baseline=probes.map(a=>a.map(exp)), empty=exp(null);
 function session(regime){
  let e=Math.max(...nodes.map((_,j)=>Math.abs(obs(null,j,regime)-empty[j])));
  let scores=probes.map((a,r)=>a.map((p,k)=>Math.max(...nodes.map((_,j)=>Math.abs(obs(p,j,regime)-baseline[r][k][j])))));
  return {e,scores}
 }
 // Matched nominal calibration sessions, simultaneous max threshold over all probes/nodes.
 state=seed+1;let nulls=Array.from({length:C},()=>session("nominal"));
 const quant=a=>a.sort((a,b)=>a-b)[Math.ceil((C+1)*.95)-1];
 const cut=quant(nulls.map(s=>Math.max(s.e,...s.scores.flat())));
 const cutSparse=quant(nulls.map(s=>Math.max(s.e,...s.scores.map(a=>a[0]))));
 const pred=(p,s)=>{let r=dist(p,s);return[r/.7-.5,9.5+v.reduce((a,x,i)=>a+x*(p[i]-s[i]),0)/r/.2]};
 let grid=[];for(let x=.5;x<10;x+=.5)for(let y=.5;y<10;y+=.5){let p=[x,y,1.2];grid.push({p,r:region(p),rd:nodes.map(s=>pred(p,s)),f:exp(p)})}
 function radar(p,t){return nodes.map((s,j)=>{let [r,d]=pred(p,s);r+=.8*n();d+=1.3*n();let a=new Float64Array(320),best=-1,idx=0;
  for(let k=0;k<320;k++){a[k]=.13*u()+Math.exp(-.5*((k%16-r)**2/.75**2+(Math.floor(k/16)-d)**2/.9**2));if(a[k]>best){best=a[k];idx=k}}tensors++;return j===t%5||j===(t+2)%5?null:[idx%16,Math.floor(idx/16)]})}
 function infer(rd,y){
  let rs=grid.map(g=>rd.reduce((s,a,j)=>a?s+.5*((a[0]-g.rd[j][0])**2/.95**2+(a[1]-g.rd[j][1])**2/1.6**2):s,0));
  let r=rs.indexOf(Math.min(...rs)), support=rs.map((s,i)=>s<=rs[r]+4?i:-1).filter(i=>i>=0);
  let cost=grid.map((g,i)=>rs[i]+.5*g.f.reduce((s,f,j)=>s+((y[j]-f)/.35)**2,0));
  let f=support.reduce((a,b)=>cost[b]<cost[a]?b:a,r), regions=[...new Set(support.map(i=>grid[i].r))];
  return {r,f,regions};
 }
 const regimes=["nominal","local_warp","probe_blind","gain_shift"], methods=["radar","always","global","regional","regional_sparse","map_region_only","missing"];
 const result={};
 for(const regime of regimes){
  state=seed;let sums=Object.fromEntries(methods.map(m=>[m,{sq:0,worse:0,over2:0,accepted:0,byRegion:[0,0,0,0],counts:[0,0,0,0]}])), regionPass=[0,0,0,0], mixed=0, exactFallbacks=0;
  for(let t=0;t<T;t++){
   let p=[.75+8.5*u(),.75+8.5*u(),1.2],rd=radar(p,t),s=session(regime),y=nodes.map((_,j)=>obs(p,j,regime));
   let {r,f,regions}=infer(rd,y), dense=s.scores.map(a=>s.e<=cut&&Math.max(...a)<=cut), sparse=s.scores.map(a=>s.e<=cutSparse&&a[0]<=cutSparse);
   for(let k=0;k<4;k++)regionPass[k]+=dense[k];
   mixed+=regions.length>1;
   let gates=[false,true,dense.every(Boolean),regions.every(k=>dense[k]),regions.every(k=>sparse[k]),dense[grid[r].r],false];
   let e0=dist(p,grid[r].p);
   for(let k=0;k<methods.length;k++){let i=gates[k]?f:r,z=sums[methods[k]],e=dist(p,grid[i].p),q=region(p);
    if(!gates[k]){check(i===r,"fallback");exactFallbacks++}
    check(Number.isFinite(e),"finite");z.sq+=e*e;z.worse+=e>e0+1e-9;z.over2+=e>2;z.accepted+=gates[k];z.byRegion[q]+=e*e;z.counts[q]++;
   }
  }
  result[regime]={regionPass:regionPass.map(x=>x/T),mixedSupport:mixed/T,exactFallbacks,methods:Object.fromEntries(methods.map(m=>{let z=sums[m];return[m,{rmse:Math.sqrt(z.sq/T),worse:z.worse/T,over2:z.over2/T,accepted:z.accepted/T,regionRmse:z.byRegion.map((x,i)=>Math.sqrt(x/z.counts[i])),regionCounts:z.counts}]}))};
 }
 for(let r=0;r<4;r++)for(let p of probes[r])for(let j=0;j<5;j++)check(Math.abs(power(p,j,"nominal")-power(p,j,"probe_blind"))<1e-12,"blind probe");
 check(JSON.stringify(result.nominal.regionPass)===JSON.stringify(result.probe_blind.regionPass),"blind shift gate");
 for(let s of regimes)check(result[s].methods.radar.rmse===result.nominal.methods.radar.rmse,"paired radar");
 return {seed,calibrationSeed:seed+1,calibrationSessions:C,trialsPerRegime:T,iqSamples,tensors,checks,gridCells:grid.length,thresholdDb:cut,thresholdSparseDb:cutSparse,result};
}
console.log(JSON.stringify(run(),null,2));
