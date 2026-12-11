// Synthetic pair-probe calibration; no hardware data. Pinned parent sources.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function modify(source){
 let s=source.slice(source.indexOf("function experiment("),source.indexOf("\nconst p=readFileSync"));
 const rep=(a,b)=>{if(s.split(a).length!==2)throw Error("marker "+a);s=s.replace(a,b)};
 rep('["nominal","source_shift","node_shift","cochannel","frequency_offset","invalid"]','["nominal","phase_drift","flagged_drift","invalid"]');
 s=s.replaceAll('261251837','261261901');
 rep('let blocks=0,samples=0,checks=0;','let blocks=0,samples=0,checks=0,negative=0,acceptedLinks=0,fitLinks=0,validationSquared=0,validationCount=0;');
 rep('  let clipped=false;',`  let clipped=false;
  // Per-link stationary reflected component. No coherent combination across receivers.
  const paths=src.map(()=>sensors.map(()=>({rho:.45+1.05*cal(),phi:2*Math.PI*cal(),w:.45+.5*cal()})));
  const kernel=(points,a,b,w)=>points.reduce((sum,q)=>sum+Math.exp(-Math.max(0,dist(q.p,a)+dist(q.p,b)-dist(a,b))/w),0);
  const channel=(points,j,i,isLive)=>{
   const {rho,phi,w}=paths[j][i],phase=phi+(isLive&&["phase_drift","flagged_drift"].includes(condition)&&i%2===0?1.1:0);
   const d=10**(-1.8*kernel(points,src[j],sensors[i],w)/20);
   return -10*Math.log10(Math.max(.0001,d*d+rho*rho+2*d*rho*Math.cos(phase)));
  };`);
 rep('const amp=shifts.map((v,j)=>.22*10**','const amp=shifts.map((v,j)=>.13*10**');
 rep('   const a=pred(points,sensors,.65);','   const a=src.map((_,j)=>sensors.map((_,i)=>channel(points,j,i,isLive)));');
 rep('  const empty=observe(cal,[],8,false),obs=observe(live,truth,2,true);',`  const empty=observe(cal,[],8,false),obs=observe(live,truth,2,true);
  // Positions independent of occupied test truth: jittered near-link points and random points.
  const probeRng=rng(s^0x9b711);
  const probe=(k)=>{const a=src[k%2],b=sensors[Math.floor(k/2)%5],t=.15+.7*probeRng();return [{p:a.map((x,i)=>x+t*(b[i]-x)+(i===2?.5:1.6)*(probeRng()-.5))}]};
  const get=(k)=>{const q=probe(k),z=observe(cal,q,2,false);return {q,y:src.map((_,j)=>sensors.map((_,i)=>empty[i][j+1]-z[i][j+1]))}};
  const train=Array.from({length:20},(_,k)=>get(k)),val=Array.from({length:20},(_,k)=>get(k+20));
  const models=src.map((a,j)=>sensors.map((b,i)=>{
   let best=null;
   for(const w of [.45,.65,.95]){
    const x=train.map(t=>kernel(t.q,a,b,w)),y=train.map(t=>t.y[j][i]);
    const slope=x.reduce((s,v,k)=>s+v*y[k],0)/(1e-8+x.reduce((s,v)=>s+v*v,0));
    const err=mean(x.map((v,k)=>(slope*v-y[k])**2));
    if(!best||err<best.err)best={w,slope,err};
   }
   const rms=Math.sqrt(mean(val.map(t=>(best.slope*kernel(t.q,a,b,best.w)-t.y[j][i])**2)));
   const enabled=Math.abs(best.slope)>=.45&&rms<=.65;
   fitLinks++;negative+=Number(best.slope<0);acceptedLinks+=Number(enabled);validationSquared+=rms*rms;validationCount++;
   return {...best,rms,enabled};
  }));
  const enough=models.every(row=>row.filter(m=>m.enabled).length>=3);
`);
 rep('return {values,valid:condition!=="invalid"&&!clipped};','return {values,models,enough,valid:!["invalid","flagged_drift"].includes(condition)&&!clipped};');
 rep('  const p=pred(peaks,sensors,.65);',`  if(s.mode==="fade"){
   const vals=src.map((a,j)=>sensors.map((b,i)=>s.models[j][i].slope*att(peaks,a,b,s.models[j][i].w)/1.8));
   return mean(vals.map((v,j)=>{const ids=v.map((_,i)=>i).filter(i=>s.models[j][i].enabled);return ids.length>=3?loss(ids.map(i=>v[i]),ids.map(i=>s.values[j+1][i])):0}));
  }
  const p=pred(peaks,sensors,.65);`);
 rep('const guard=accept(base,band,s,sensors)?band:base;',`const guard=s.valid&&s.enough?pursuit(maps,bg,b.scored,10,[1,1,1,1,1],{...s,mode:"fade"},1).filter(q=>q.support>=3):base;`);
 rep('radar:base,mixed,band,guard','radar:base,mixed,band,fade:guard');
 rep('for(let k=0;k<2;k++)','for(let k=0;k<1;k++)');
 rep('rows.length===3456','rows.length===1152');
 rep('blocks,samples,checks,metrics,rows','blocks,samples,checks,negative,acceptedLinks,fitLinks,validationRms:Math.sqrt(validationSquared/validationCount),metrics,rows');
 return s;
}
function extend(s){
 const rep=(a,b)=>{if(s.split(a).length!==2)throw Error("marker "+a);s=s.replace(a,b)};
 s=s.replaceAll('261261901','261271993').replaceAll('261251837','261271993');
 rep('validationCount=0;','validationCount=0;const calibration={links:0,enabled:0,pairLinearSq:0,pairQuadSq:0,tripleLinearSq:0,tripleQuadSq:0,pairCount:0,tripleCount:0,nonaddSq:0,nonaddCount:0};');
 rep('  const enough=models.every(row=>row.filter(m=>m.enabled).length>=3);',`  const enough=models.every(row=>row.filter(m=>m.enabled).length>=3);
  const combo=(k,n)=>Array.from({length:n},(_,j)=>probe(k+(k%2?10:3)*j)[0]);
  const measure=q=>{const z=observe(cal,q,2,false);return {q,y:src.map((_,j)=>sensors.map((_,i)=>empty[i][j+1]-z[i][j+1]))}};
  const pairTrain=Array.from({length:20},(_,k)=>measure(combo(k,2)));
  const pairVal=Array.from({length:20},(_,k)=>measure(combo(k+20,2)));
  const tripleVal=Array.from({length:20},(_,k)=>measure(combo(k+40,3)));
  const both=[...train,...pairTrain];
  const pairModels=src.map((a,j)=>sensors.map((b,i)=>{
   let lin=null,quad=null;
   for(const w of [.45,.65,.95]){
    const x=both.map(t=>kernel(t.q,a,b,w)),y=both.map(t=>t.y[j][i]);
    const sum=(f)=>x.reduce((s,v,k)=>s+f(v,y[k]),0);
    const aa=sum(v=>v*v)+1e-6,ab=sum(v=>v**3),bb=sum(v=>v**4)+.01,ay=sum((v,z)=>v*z),by=sum((v,z)=>v*v*z);
    const det=aa*bb-ab*ab;
    if(!(det>0))throw Error("positive ridge determinant");
    const l={w,c1:ay/aa,c2:0},q={w,c1:(ay*bb-by*ab)/det,c2:(by*aa-ay*ab)/det};
    for(const m of [l,q])m.err=mean(x.map((v,k)=>(m.c1*v+m.c2*v*v-y[k])**2));
    if(!lin||l.err<lin.err)lin=l;
    if(!quad||q.err<quad.err)quad=q;
   }
   const mse=(m,data)=>mean(data.map(t=>{const x=kernel(t.q,a,b,m.w);return (m.c1*x+m.c2*x*x-t.y[j][i])**2}));
   const pl=mse(lin,pairVal),pq=mse(quad,pairVal),tl=mse(lin,tripleVal),tq=mse(quad,tripleVal);
   const enabled=Math.max(pl,pq)<=.65**2&&Math.max(Math.abs(lin.c1),Math.abs(quad.c1)+Math.abs(quad.c2))>=.45;
   calibration.links++;calibration.enabled+=Number(enabled);
   calibration.pairLinearSq+=pl*pairVal.length;calibration.pairQuadSq+=pq*pairVal.length;calibration.pairCount+=pairVal.length;
   calibration.tripleLinearSq+=tl*tripleVal.length;calibration.tripleQuadSq+=tq*tripleVal.length;calibration.tripleCount+=tripleVal.length;
   for(const t of pairVal){const delta=channel(t.q,j,i,false)-t.q.reduce((sum,z)=>sum+channel([z],j,i,false),0)+channel([],j,i,false);calibration.nonaddSq+=delta*delta;calibration.nonaddCount++;}
   return {lin,quad,enabled};
  }));
  const pairEnough=pairModels.every(row=>row.filter(m=>m.enabled).length>=3);`);
 rep('return {values,models,enough,valid:', 'return {values,models,enough,pairModels,pairEnough,valid:');
 rep('  if(s.mode==="fade"){',`  if(s.mode==="pairlin"||s.mode==="pairquad"){
   return mean(src.map((a,j)=>{
    const ids=sensors.map((_,i)=>i).filter(i=>s.pairModels[j][i].enabled);
    const vals=ids.map(i=>{const m=s.pairModels[j][i][s.mode==="pairlin"?"lin":"quad"],x=att(peaks,a,sensors[i],m.w)/1.8;return m.c1*x+m.c2*x*x});
    return ids.length>=3?loss(vals,ids.map(i=>s.values[j+1][i])):0;
   }));
  }
  if(s.mode==="fade"){`);
 rep('const mixed=s.valid?pursuit(maps,bg,b.scored,10,[1,1,1,1,1],{...s,mode:"mixed"},1).filter(q=>q.support>=3):base;', 'const mixed=s.valid&&s.pairEnough?pursuit(maps,bg,b.scored,10,[1,1,1,1,1],{...s,mode:"pairlin"},1).filter(q=>q.support>=3):base;');
 rep('const band=s.valid?pursuit(maps,bg,b.scored,10,[1,1,1,1,1],{...s,mode:"band"},1).filter(q=>q.support>=3):base;', 'const band=s.valid&&s.pairEnough?pursuit(maps,bg,b.scored,10,[1,1,1,1,1],{...s,mode:"pairquad"},1).filter(q=>q.support>=3):base;');
 rep('radar:base,mixed,band,fade:guard','radar:base,pairlinear:mixed,pairquadratic:band,fade:guard');
 rep('blocks,samples,checks,negative,','blocks,samples,checks,calibration:{...calibration,pairLinearRms:Math.sqrt(calibration.pairLinearSq/calibration.pairCount),pairQuadRms:Math.sqrt(calibration.pairQuadSq/calibration.pairCount),tripleLinearRms:Math.sqrt(calibration.tripleLinearSq/calibration.tripleCount),tripleQuadRms:Math.sqrt(calibration.tripleQuadSq/calibration.tripleCount),nonaddRms:Math.sqrt(calibration.nonaddSq/calibration.nonaddCount)},negative,');
 return s;
}
const load=(name,sha)=>{const p=readFileSync(new URL(name,import.meta.url),'utf8');if(createHash('sha1').update('blob '+Buffer.byteLength(p)+'\0').update(p).digest('hex')!==sha)throw Error('parent blob mismatch: '+name);return p};
const f=load('./frequency-resolved-fusion.mjs','e5d32614377fdba5c99b7a053a0769935a7c1643'),p=load('./heldout-receiver.mjs','9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6');
console.log(JSON.stringify(Function(extend(modify(f))+'\nreturn experiment;')()(p)));
