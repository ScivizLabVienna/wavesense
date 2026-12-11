// Synthetic paired-node calibration probe audit, no hardware data.
function run(){
 const seed=2026121128,T=200,C=400,N=512,nodes=[[0,0,1],[10,0,1],[10,10,1],[0,10,1],[5,0,2.7]],src=[[0,5,1.3],[10,5,2.1]],anchors=[null,[2.5,5,1.2],[7.5,5,1.2]],v=[.55,.25,0];
 let state=seed,checks=0,iqSamples=0,tensors=0;
 const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296};
 const norm=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const check=(x,m)=>{checks++;if(!x)throw Error(m)};
 const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 const warp=p=>[Math.max(.5,Math.min(9.5,p[0]+3*Math.sin(Math.PI*(p[1]-5)/10))),p[1],p[2]];
 function power(p,j,regime){
  const b=nodes[j],tx=regime==="relocated"?[[5,10,1.3],src[1]]:src;
  const q=p&&regime==="anchor_blind_warp"?warp(p):p;
  let m=tx.reduce((s,a)=>s+(q?10**(-.8*Math.exp(-Math.max(0,dist(q,a)+dist(q,b)-dist(a,b))/1.1)):1),0)/2;
  return (m+.025)*(regime==="gain_shift"&&j<3?1.5:1);
 }
 const db=x=>10*Math.log10(x);
 function obs(p,j,regime){
  // Mixed circular Gaussian baseband, variance equal to aggregate in-band power.
  // Generate actual synthetic I and Q, no separate source channels.
  let s=0,m=power(p,j,regime);
  for(let k=0;k<N;k++){let I=norm()*Math.sqrt(m/2),Q=norm()*Math.sqrt(m/2);s+=I*I+Q*Q;}
  iqSamples+=N;return db(s/N);
 }
 const expected=p=>nodes.map((_,j)=>db(power(p,j,"nominal")));
 const base=anchors.map(expected);
 function probe(regime){
  let a=anchors.map((p,i)=>nodes.map((_,j)=>Math.abs(obs(p,j,regime)-base[i][j])));
  return [Math.max(...a[0]),Math.max(...a.flat())];
 }
 // Independent null calibration; rank threshold fixed before held-out trials.
 state=seed+1;
 let cal=Array.from({length:C},()=>probe("nominal"));
 const cut=[0,1].map(j=>cal.map(x=>x[j]).sort((a,b)=>a-b)[Math.ceil((C+1)*.95)-1]);
 const pred=(p,s)=>{let r=dist(p,s);return [r/.7-.5,9.5+v.reduce((a,x,i)=>a+x*(p[i]-s[i]),0)/r/.2]};
 let grid=[];
 for(let x=.5;x<10;x+=.5)for(let y=.5;y<10;y+=.5){let p=[x,y,1.2];grid.push({p,r:nodes.map(s=>pred(p,s)),f:expected(p)})}
 function radar(p,t){
  return nodes.map((s,j)=>{let [r,d]=pred(p,s);r+=.8*norm();d+=1.3*norm();let ten=new Float64Array(320),best=-1,idx=0;
   for(let k=0;k<320;k++){ten[k]=.13*u()+Math.exp(-.5*((k%16-r)**2/.75**2+(Math.floor(k/16)-d)**2/.9**2));if(ten[k]>best){best=ten[k];idx=k}}
   tensors++;return j===t%5||j===(t+2)%5?null:[idx%16,Math.floor(idx/16)]});
 }
 function infer(rd,y){
  let idx=[-1,-1],best=[Infinity,Infinity];
  for(let i=0;i<grid.length;i++){let g=grid[i],r=0,f=0;
   for(let j=0;j<5;j++){if(rd[j]){let [a,b]=rd[j],[c,d]=g.r[j];r+=.5*((a-c)**2/.95**2+(b-d)**2/1.6**2)}f+=.5*((y[j]-g.f[j])/.35)**2;}
   for(let k=0;k<2;k++){let z=r+(k?f:0);if(z<best[k]){best[k]=z;idx[k]=i}}
  }
  return idx;
 }
 for(let j=0;j<5;j++)for(const a of anchors){
  check(power(a,j,"nominal")===power(a,j,"anchor_blind_warp"),"exact probe blind spot");
  if(a===null)check(power(a,j,"nominal")===power(a,j,"relocated"),"empty source relocation blind spot");
 }
 const methods=["radar","always","empty_gate","anchor_gate","missing_probe"];
 let results={};
 for(const regime of ["nominal","gain_shift","relocated","anchor_blind_warp"]){
  state=seed;let accept=[0,0],stats=Object.fromEntries(methods.map(m=>[m,{sq:0,worse:0,over2:0}]));let fallbacks=0;
  for(let t=0;t<T;t++){
   let p=[.75+8.5*u(),.75+8.5*u(),1.2],rd=radar(p,t);
   // Probe data independent of target IQ and known target location never used by gate.
   let score=probe(regime),ok=score.map((x,j)=>x<=cut[j]);
   let y=nodes.map((_,j)=>obs(p,j,regime)),[r,f]=infer(rd,y);
   let ids=[r,f,ok[0]?f:r,ok[1]?f:r,r];
   for(let k=0;k<2;k++){accept[k]+=ok[k];if(!ok[k]){check(ids[k+2]===r,"exact rejected fallback");fallbacks++;}}
   check(ids[4]===r,"missing independent probe fallback");
   let e0=dist(p,grid[r].p);
   for(let k=0;k<methods.length;k++){let e=dist(p,grid[ids[k]].p),z=stats[methods[k]];check(Number.isFinite(e),"finite");z.sq+=e*e;z.worse+=e>e0+1e-9;z.over2+=e>2;}
  }
  results[regime]={acceptEmpty:accept[0]/T,acceptAnchor:accept[1]/T,fallbacks,methods:Object.fromEntries(methods.map(m=>{let z=stats[m];return [m,{rmse:Math.sqrt(z.sq/T),worseThanRadar:z.worse/T,over2m:z.over2/T}]}))};
 }
 check(results.nominal.methods.radar.rmse===results.relocated.methods.radar.rmse,"paired radar");
 check(results.nominal.acceptEmpty===results.relocated.acceptEmpty,"empty probe cannot detect equal empty power");
 check(results.nominal.acceptAnchor===results.anchor_blind_warp.acceptAnchor,"anchor probe cannot detect exact anchor-blind map");
 return {seed,calibrationSeed:seed+1,calibrationSessions:C,trialsPerRegime:T,iqSamples,radarTensors:tensors,gridCells:grid.length,thresholdDb:cut,checks,results};
}
console.log(JSON.stringify(run(),null,2));
