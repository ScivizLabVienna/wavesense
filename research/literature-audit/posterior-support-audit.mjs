// Original synthetic diagnostic; no physical radar accuracy claims.
function audit(){
 const seed=2026121011;let state=seed, checks=0;
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296};
 const assert=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
 const grid=[];for(let x=.5;x<10;x+=1)for(let y=.5;y<10;y+=1)for(let z=.5;z<=2.5;z+=.5)grid.push([x,y,z]);
 const n=grid.length, low=grid.map(x=>x[2]<=1);
 const layouts=[[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,1.1]],[[0,2,1.1],[8,0,1.1],[10,8,1.1],[2,10,1.1],[5,10,2.7]]];
 const bin=(p,s)=>{let r=Math.hypot(...p.map((v,i)=>v-s[i]));return r>10?16:Math.floor(r/.7)};
 const prob=(y,b)=>.02/17+.90*(y===b)+.04*(y===Math.max(0,b-1))+.04*(y===Math.min(16,b+1));
 const norm=a=>{let s=a.reduce((a,b)=>a+b,0);if(!(s>0))throw Error("zero mass");return a.map(v=>v/s)};
 const tv=(a,b)=>.5*a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0);
 const mass=(a)=>a.reduce((s,v,i)=>s+(low[i]?v:0),0);
 const sample=(a,u)=>{let s=0;for(let i=0;i<a.length;i++){s+=a[i];if(u<s)return i}return a.length-1};
 const posterior=(y,bs)=>norm(bs.map(b=>y.reduce((v,k,i)=>v*prob(k,b[i]),1)));
 function credible(a,t){const order=a.map((v,i)=>i).sort((i,j)=>a[j]-a[i]||i-j);let s=0;for(const i of order){s+=a[i];if(s>=.9-1e-12)return a[t]>=a[i]-1e-15&&a[t]>0}throw Error("credible mass")}
 for(let b=0;b<17;b++)assert(Math.abs(Array.from({length:17},(_,y)=>prob(y,b)).reduce((a,b)=>a+b,0)-1)<1e-12,"categorical normalization");
 function proposal(p,k){if(k==="exact")return p;if(k==="soft")return norm(p.map((v,i)=>v*(low[i]?.01:1)));const hard=norm(p.map((v,i)=>low[i]?0:v));return k==="hard"?hard:hard.map(v=>.9*v+.1/n)}
 function weighted(p,q,N){let w=Array(n).fill(0),sw=0,sw2=0;for(let j=0;j<N;j++){let i=sample(q,rand()),a=p[i]/q[i];w[i]+=a;sw+=a;sw2+=a*a}return {a:w.map(x=>x/sw),ess:sw*sw/sw2/N}}
 const out=[];
 for(const [layout,sensors] of layouts.entries()){
  const bs=grid.map(p=>sensors.map(s=>bin(p,s)));
  const rows={};for(const k of ["exact","soft","hard","defensive"])rows[k]={tv:0,lowMassError:0,coverage:0,lowCoverage:0,lowN:0,exactReweightTV:0,ess128:0,weightedLowMassError128:0,weightedNoLow128:0,ess2048:0,weightedLowMassError2048:0,weightedNoLow2048:0};
  for(let trial=0;trial<250;trial++){
   const t=Math.floor(rand()*n), y=bs[t].map(b=>sample(Array.from({length:17},(_,i)=>prob(i,b)),rand())),p=posterior(y,bs);
   for(const k of Object.keys(rows)){
    const q=proposal(p,k),r=rows[k],corrected=norm(p.map((v,i)=>q[i]>0?v:0)),m=mass(p);
    assert(Math.abs(q.reduce((a,b)=>a+b,0)-1)<1e-10,"proposal mass");
    if(k==="hard")assert(Math.abs(tv(p,corrected)-m)<1e-10,"support loss TV");
    else assert(tv(p,corrected)<1e-10,"full support exact correction");
    const hit=credible(q,t);r.tv+=tv(p,q);r.lowMassError+=Math.abs(mass(q)-m);r.coverage+=+hit;if(low[t]){r.lowN++;r.lowCoverage+=+hit}r.exactReweightTV+=tv(p,corrected);
    for(const N of [128,2048]){const e=weighted(p,q,N),ml=mass(e.a);assert(Number.isFinite(e.ess)&&e.ess>0&&e.ess<=1+1e-10,"ESS bounds");r["ess"+N]+=e.ess;r["weightedLowMassError"+N]+=Math.abs(ml-m);r["weightedNoLow"+N]+=+(ml===0&&m>.1)}
   }
  }
  for(const r of Object.values(rows)){for(const k of Object.keys(r))if(!["lowN","lowCoverage","weightedNoLow128","weightedNoLow2048"].includes(k))r[k]/=250;r.lowCoverage/=r.lowN}
  out.push({layout,sensors,trials:250,rows});
 }
 return {seed,gridPoints:n,checks,notes:"Synthetic range-bin categorical model; one known target; no learned flow, no real data. ESS fractions; no-low counts when reference low mass >0.1.",out};
}
console.log(JSON.stringify(audit(),null,2));
