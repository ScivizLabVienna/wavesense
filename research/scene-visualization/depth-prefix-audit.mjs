// Exact integer depth-prefix audit. Synthetic reconstruction only.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
function audit(frame,now=()=>Date.now()){
 const dims=[29,29,8],room=[10000,10000,2800],K=6728,L=1400;
 let checks=0; const ck=(ok,msg)=>{checks++;if(!ok)throw Error(msg)};
 const ov=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c)), end=(a,i)=>Math.min(room[a],350*(i+1)), width=(a,i)=>end(a,i)-350*i;
 const decode=id=>[Math.floor(id/232),Math.floor(id/8)%29,id%8],sum=a=>a.reduce((s,x)=>s+x,0);
 ck(frame.source==='synthetic_radar_inference'&&frame.value==='heuristic_evidence_milli'&&frame.unknown==='unlisted_cells_unknown'&&frame.grid_m===.35&&JSON.stringify(frame.dims)===JSON.stringify(dims),'metadata');
 const cells=[],seen=new Set();
 for(const [x,y,mask,...scores] of frame.columns){
  ck(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<29&&y>=0&&y<29&&Number.isInteger(mask)&&mask>0&&mask<=255,'column');
  let j=0;for(let z=0;z<8;z++)if(mask&(1<<z)){const id=(x*29+y)*8+z,w=scores[j++];ck(!seen.has(id)&&Number.isInteger(w)&&w>=0&&w<=1000,'candidate');seen.add(id);cells.push({id,w})}ck(j===scores.length,'mask');
 }
 ck(cells.length===500,'fixture count');
 const views=[
  {name:'top',a:0,b:1,c:2,start:[0,0],end:[10000,10000],size:[60,60]},
  {name:'front_padded',a:0,b:2,c:1,start:[-337,-123],end:[10431,2987],size:[61,37]},
  {name:'side_crop',a:1,b:2,c:0,start:[1703,223],end:[9027,2651],size:[53,41]}];
 function prepare(v){
  const A=dims[v.a],B=dims[v.b],C=dims[v.c],P=A*B,[W,H]=v.size;
  const lists=[v.a,v.b].map((a,k)=>Array.from({length:dims[a]},(_,i)=>Array.from({length:v.size[k]},(_,j)=>{
   const n=v.size[k],s=v.start[k],span=v.end[k]-s;
   return [j,ov(i*350*n,end(a,i)*n,s*n+j*span,s*n+(j+1)*span)/n];
  }).filter(x=>x[1]>0)));
  const area=new Float64Array(P),domainArea=new Float64Array(W*H);
  for(let b=0;b<B;b++)for(let a=0;a<A;a++)area[b*A+a]=width(v.a,a)*width(v.b,b);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   const x0=v.start[0]+i*(v.end[0]-v.start[0])/W,x1=v.start[0]+(i+1)*(v.end[0]-v.start[0])/W;
   const y0=v.start[1]+j*(v.end[1]-v.start[1])/H,y1=v.start[1]+(j+1)*(v.end[1]-v.start[1])/H;
   domainArea[j*W+i]=ov(0,room[v.a],x0,x1)*ov(0,room[v.b],y0,y1);
  }
  return {v,A,B,C,P,W,H,lists,area,domainArea};
 }
 function mapInput(input,t){
  const active=new Uint8Array(K),out=[];
  for(const {id,w} of input){
   if(!Number.isInteger(id)||id<0||id>=K||active[id]||!Number.isInteger(w)||w<0||w>1000)throw Error('invalid candidate');
   active[id]=1;const q=decode(id);out.push({p:q[t.v.b]*t.A+q[t.v.a],k:q[t.v.c],w});
  }return out;
 }
 // Prefixes of integer quantities: score_milli * L, depth in mm, zero-score depth in mm.
 // L=lcm(350,200), so every partial-mm depth contributes an exact integer.
 function build(mapped,t){
  const stride=t.C+1,m=new Uint32Array(t.P*stride),d=new Uint16Array(t.P*stride),z=new Uint16Array(t.P*stride);
  const used=new Uint8Array(t.P),active=[];
  for(const {p,k,w} of mapped){
   if(!used[p]){used[p]=1;active.push(p)}
   const j=p*stride+k+1,dx=width(t.v.c,k);m[j]=w*L;d[j]=dx;if(w===0)z[j]=dx;
  }
  for(const p of active)for(let k=1;k<=t.C;k++){const j=p*stride+k;m[j]+=m[j-1];d[j]+=d[j-1];z[j]+=z[j-1]}
  return {m,d,z,active,stride};
 }
 function interval(t,a,b){
  if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a>=b)throw Error('invalid depth interval');
  return [Math.max(0,Math.min(room[t.v.c],a)),Math.max(0,Math.min(room[t.v.c],b))];
 }
 function query(cache,t,a,b){
  [a,b]=interval(t,a,b);
  const m=new Uint32Array(t.P),d=new Uint16Array(t.P),z=new Uint16Array(t.P);
  const endpoint=x=>{const k=Math.min(t.C,Math.floor(x/350));return [k,k===t.C?0:x-k*350,k===t.C?1:width(t.v.c,k)]};
  const [ka,da,wa]=endpoint(a),[kb,db,wb]=endpoint(b);
  function at(arr,base,k,part,w,score){
   const j=base+k;if(!part)return arr[j];
   return arr[j]+(arr[j+1]-arr[j])*part/w;
  }
  for(const p of cache.active){
   const base=p*cache.stride;
   m[p]=at(cache.m,base,kb,db,wb)-at(cache.m,base,ka,da,wa);
   d[p]=at(cache.d,base,kb,db,wb)-at(cache.d,base,ka,da,wa);
   z[p]=at(cache.z,base,kb,db,wb)-at(cache.z,base,ka,da,wa);
  }return {m,d,z,depth:b-a};
 }
 function direct(mapped,t,a,b){
  [a,b]=interval(t,a,b);
  const m=new Uint32Array(t.P),d=new Uint16Array(t.P),z=new Uint16Array(t.P);
  for(const {p,k,w} of mapped){
   const dx=ov(350*k,end(t.v.c,k),a,b);
   m[p]+=w*dx*(L/width(t.v.c,k));d[p]+=dx;if(w===0)z[p]+=dx;
  }return {m,d,z,depth:b-a};
 }
 function image(q,t){
  const n=t.W*t.H,mass=new Float64Array(n),volume=new Float64Array(n),zero=new Float64Array(n),domain=new Float64Array(n);
  for(let p=0;p<t.P;p++){
   if(!q.d[p])continue;const a=p%t.A,b=Math.floor(p/t.A);
   for(const [i,dx] of t.lists[0][a])for(const [j,dy] of t.lists[1][b]){
    const k=j*t.W+i,area=dx*dy;
    mass[k]+=q.m[p]/(L*1000)*area/t.area[p];volume[k]+=q.d[p]*area/1e9;zero[k]+=q.z[p]*area/1e9;
   }
  }
  for(let i=0;i<n;i++)domain[i]=q.depth*t.domainArea[i]/1e9;
  return {mass,volume,zero,domain};
 }
 // Independent direct clipped-cell total, no depth prefix or pixel overlap tables.
 function total(input,t,a,b){
  let m=0,d=0,z=0;
  for(const {id,w} of input){
   const q=decode(id),v=t.v,dx=ov(350*q[v.a],end(v.a,q[v.a]),v.start[0],v.end[0]),dy=ov(350*q[v.b],end(v.b,q[v.b]),v.start[1],v.end[1]),dz=ov(350*q[v.c],end(v.c,q[v.c]),a,b),vol=dx*dy*dz;
   m+=w/1000*vol/(width(v.a,q[v.a])*width(v.b,q[v.b])*width(v.c,q[v.c]));d+=vol/1e9;if(!w)z+=vol/1e9;
  }return [m,d,z];
 }
 const seed=940271;let state=seed;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const variants=[['fixture',cells],['absent',[]],['zero',cells.map(c=>({...c,w:0}))],['full_grid',Array.from({length:K},(_,id)=>({id,w:id%1001}))],['weak_sparse',cells.filter(()=>rand()<.5).map(c=>({...c,w:rand()<.5?0:1}))]];
 let cases=0,maxMassErr=0,maxVolErr=0,maxZeroErr=0;const metrics=[],timings=[];
 for(const v of views){
  const t=prepare(v),R=room[v.c];
  const ranges=[[-300,R+300],[0,R],[R-1,R],[349,350],[350,351],[R,R+1],[-1,0],[0,1],[R-201,R-199]];
  for(let j=0;j<40;j++){let a=Math.floor(rand()*(R+800))-400,b=Math.floor(rand()*(R+800))-400;if(a===b)b++;ranges.push([Math.min(a,b),Math.max(a,b)])}
  for(const [name,input] of variants){
   const mapped=mapInput(input,t),cache=build(mapped,t);
   for(const [a,b] of ranges){
    cases++;const q=query(cache,t,a,b),r=direct(mapped,t,a,b);
    for(let i=0;i<t.P;i++){
     ck(q.m[i]===r.m[i]&&q.d[i]===r.d[i]&&q.z[i]===r.z[i],'exact column mismatch');
     ck(q.z[i]<=q.d[i]&&q.d[i]<=q.depth,'column bounds');
    }
    const o=image(q,t),expected=total(input,t,a,b),actual=[sum(o.mass),sum(o.volume),sum(o.zero)];
    const errors=actual.map((x,i)=>Math.abs(x-expected[i]));maxMassErr=Math.max(maxMassErr,errors[0]);maxVolErr=Math.max(maxVolErr,errors[1]);maxZeroErr=Math.max(maxZeroErr,errors[2]);
    ck(errors.every(x=>x<1e-8),'analytic totals');
    for(let i=0;i<o.mass.length;i++){
     ck(o.zero[i]<=o.volume[i]+1e-12&&o.volume[i]<=o.domain[i]+1e-12,'pixel bounds');
     if(name==='full_grid')ck(Math.abs(o.volume[i]-o.domain[i])<1e-12,'full grid');
     if(name==='absent')ck(o.mass[i]===0&&o.volume[i]===0,'absent');
     if(name==='zero')ck(o.mass[i]===0&&o.volume[i]===o.zero[i],'explicit zero');
    }
    if(name==='fixture'&&a===0&&b===R)metrics.push({view:v.name,mass:actual[0],support_m3:actual[1],domain_m3:sum(o.domain),positive_pixels:o.mass.filter(x=>x>0).length});
   }
   if(!['fixture','full_grid'].includes(name))continue;
   const loops=1000,rs=ranges.slice(0,32);let checksum=0;
   for(let j=0;j<100;j++){query(cache,t,...rs[j%rs.length]);direct(mapped,t,...rs[j%rs.length])}
   let start=now();for(let j=0;j<loops;j++){const c=build(mapInput(input,t),t);checksum+=c.active.length}const buildMs=now()-start;
   start=now();for(let j=0;j<loops;j++){const q=direct(mapped,t,...rs[j%rs.length]);checksum+=q.d[0]}const directMs=now()-start;
   start=now();for(let j=0;j<loops;j++){const q=query(cache,t,...rs[j%rs.length]);checksum+=q.d[0]}const prefixMs=now()-start;
   start=now();for(let j=0;j<loops;j++){const o=image(query(cache,t,...rs[j%rs.length]),t);checksum+=o.mass[0]+sum(o.volume)}const imageMs=now()-start;
   const o=image(query(cache,t,0,R),t);
   start=now();for(let j=0;j<loops;j++){const out=new Float32Array(o.mass.length*4);for(let i=0;i<o.mass.length;i++){out[i*4]=o.mass[i];out[i*4+1]=o.volume[i];out[i*4+2]=o.zero[i];out[i*4+3]=o.domain[i]}checksum+=out.length}const packMs=now()-start;
   ck(checksum>0,'benchmark');
   timings.push({view:v.name,variant:name,loops,active_columns:cache.active.length,prefix_array_bytes:cache.m.byteLength+cache.d.byteLength+cache.z.byteLength,build_ms:buildMs,scan_ms:directMs,prefix_ms:prefixMs,image_ms:imageMs,pack_ms:packMs,checksum});
  }
  for(const args of [[0,0],[1,0],[0,1.5],[0,Infinity]]){let failed=false;try{query(build([],t),t,...args)}catch{failed=true}ck(failed,'invalid interval')}
  for(const bad of [[cells[0],cells[0]],[{id:-1,w:1}],[{id:K,w:1}],[{id:0,w:1001}]]){let failed=false;try{mapInput(bad,t)}catch{failed=true}ck(failed,'invalid candidate')}
 }
 return {deterministic:{scope:'synthetic only; exact millimetre column integrals',fixture_blob:'7616ec27b85c8f5e34aa94b3acbbf8057332ead0',inherited_seed:93261,stress_seed:seed,cases,checks,maxMassErr,maxVolErr,maxZeroErr,metrics},timings};
}
const raw=readFileSync(new URL('./frame.ndjson',import.meta.url));
if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!=='7616ec27b85c8f5e34aa94b3acbbf8057332ead0')throw Error('fixture blob');
console.log(JSON.stringify(audit(JSON.parse(raw),()=>performance.now()),null,2));
