// Fixed-camera sparse projection cache, synthetic fixture only.
// Clipper adapted from scanline-frustum-audit.mjs (41ccaa1e42f8df2e4dff1525aa7110a911e4d536).
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
function cacheAudit(frame,now=()=>Date.now()){
 let work={calls:0,distances:0,intersections:0};
 const eps=1e-10,h=.35,room=[10,10,2.8];let checks=0;
 const ck=(ok,msg)=>{checks++;if(!ok)throw Error(msg)};
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a)),sum=a=>a.reduce((s,x)=>s+x,0),near=(a,b,t=1e-9)=>Math.abs(a-b)<=t;
 const unique=ps=>{const out=[];for(const p of ps)if(!out.some(q=>Math.hypot(...sub(p,q))<=eps))out.push(p);return out};
 function box(lo,hi){const p=Array.from({length:8},(_,j)=>lo.map((x,i)=>j&(1<<i)?hi[i]:x));return [[0,2,6,4],[1,5,7,3],[0,4,5,1],[2,3,7,6],[0,1,3,2],[4,6,7,5]].map(f=>f.map(i=>p[i]))}
 // Convex polyhedron clipping. Retain q.p >= b. Faces need not have consistent winding.
 function clip(faces,q,b=0){
  work.calls++;
  if(!faces.length)return [];
  const d=p=>{work.distances++;const v=dot(q,p)-b;return Math.abs(v)<=eps?0:v};
  const all=faces.flat().map(d);if(all.every(x=>x>=0))return faces;if(all.every(x=>x<=0))return [];
  const out=[],cap=[];
  for(const face of faces){const poly=[];for(let i=0;i<face.length;i++){
    const a=face[i],c=face[(i+1)%face.length],da=d(a),dc=d(c);
    if(da>=0){poly.push(a);if(da===0)cap.push(a)}
    if((da<0&&dc>0)||(da>0&&dc<0)){work.intersections++;const p=add(a,mul(sub(c,a),da/(da-dc)));poly.push(p);cap.push(p)}
   }const u=unique(poly);if(u.length>=3)out.push(u)}
  const pts=unique(cap);if(pts.length>=3){const c=mul(pts.reduce(add,[0,0,0]),1/pts.length),n=unit(q),axis=Math.abs(n[0])<.8?[1,0,0]:[0,1,0],u=unit(cross(n,axis)),v=cross(n,u);
   pts.sort((a,b)=>Math.atan2(dot(sub(a,c),v),dot(sub(a,c),u))-Math.atan2(dot(sub(b,c),v),dot(sub(b,c),u)));out.push(pts)}
  return out;
 }
 function volume(faces){if(!faces.length)return 0;const p=faces.flat(),c=mul(p.reduce(add,[0,0,0]),1/p.length);let s=0;for(const f of faces)for(let j=1;j+1<f.length;j++)s+=Math.abs(dot(sub(f[0],c),cross(sub(f[j],c),sub(f[j+1],c))))/6;return s}


 ck(frame.source==="synthetic_radar_inference"&&frame.value==="heuristic_evidence_milli"&&frame.unknown==="unlisted_cells_unknown"&&frame.grid_m===h&&JSON.stringify(frame.dims)==="[29,29,8]","fixture semantics");
 const cells=[],seen=new Set();
 for(const [x,y,mask,...scores] of frame.columns){
  ck([x,y,mask].every(Number.isInteger)&&x>=0&&x<29&&y>=0&&y<29&&mask>0&&mask<=255&&!seen.has(x+","+y),"column");seen.add(x+","+y);
  let j=0;for(let z=0;z<8;z++)if(mask&(1<<z)){const w=scores[j++]/1000;ck(w>0&&w<=1,"score");cells.push({id:(x*29+y)*8+z,w})}ck(j===scores.length,"mask");
 }
 ck(cells.length===500&&seen.size===87,"fixture size");
 const cameras=[
 {name:"overhead",eye:[5,5,12],aim:[5,5,1.4],up:[0,1,0],extent:1,near:.1,N:96},
 {name:"cropped",eye:[5,-2,4.5],aim:[5,5,1.4],up:[0,0,1],extent:.24,near:.1,N:96},
 {name:"inside",eye:[5,4,1.2],aim:[5,6,1.2],up:[0,0,1],extent:.8,near:.2,N:96}
 ];
 const key=c=>JSON.stringify([c.eye,c.aim,c.up,c.extent,c.near,c.N,h,room,"uniform-clipped-cell-v1"]);
 const l1=(a,b)=>a.reduce((s,x,i)=>s+Math.abs(x-b[i]),0);
 function operator(cam){
  const n=unit(sub(cam.aim,cam.eye)),u=unit(cross(n,cam.up)),v=cross(u,n),e=cam.extent,N=cam.N,dx=2*e/N;
  const cut=(f,ps)=>ps.reduce((a,q)=>clip(a,q),f);
  const planes=(axis,k)=>[sub(axis,mul(n,-e+k*dx)),sub(mul(n,-e+(k+1)*dx),axis)];
  function coeff(id,stripReuse){
   const z=id%8,y=Math.floor(id/8)%29,x=Math.floor(id/232),lo=[x,y,z].map(i=>i*h),hi=lo.map((a,i)=>Math.min(a+h,room[i])),vol=hi.reduce((s,a,i)=>s*(a-lo[i]),1);
   const f=cut(clip(box(sub(lo,cam.eye),sub(hi,cam.eye)),n,cam.near),[sub(u,mul(n,-e)),sub(mul(n,e),u),sub(v,mul(n,-e)),sub(mul(n,e),v)]);
   const visible=volume(f)/vol,idx=[],weight=[];
   if(visible>0){
    const pr=f.flat().map(p=>[dot(p,u)/dot(p,n),dot(p,v)/dot(p,n)]);
    const low=[0,1].map(i=>Math.max(0,Math.floor((Math.min(...pr.map(q=>q[i]))+e)/dx)-1)),high=[0,1].map(i=>Math.min(N-1,Math.floor((Math.max(...pr.map(q=>q[i]))+e)/dx)+1));
    for(let y=low[1];y<=high[1];y++){
     const strip=stripReuse?cut(f,planes(v,y)):null;
     for(let x=low[0];x<=high[0];x++){
      const a=volume(stripReuse?cut(strip,planes(u,x)):cut(f,[...planes(u,x),...planes(v,y)]))/vol;
      if(a>0){idx.push(y*N+x);weight.push(a)}
     }
    }
   }
   ck(visible>=0&&visible<=1+1e-8&&near(sum(weight),visible,2e-8),"coefficient partition");
   return {idx:Uint32Array.from(idx),weight:Float64Array.from(weight),visible};
  }
  return coeff;
 }
 function makeCache(cam){
  const snapshot=JSON.parse(JSON.stringify(cam)),cameraKey=key(snapshot),build=operator(snapshot),rows=new Map();
  function render(input,requested,allowBuild=true){
   if(key(requested)!==cameraKey)throw Error("camera mismatch");
   const ids=new Set();
   for(const c of input){if(!Number.isInteger(c.id)||c.id<0||c.id>=29*29*8||!Number.isFinite(c.w)||c.w<0||c.w>1||ids.has(c.id))throw Error("invalid cell");ids.add(c.id)}
   if(!allowBuild&&input.some(c=>!rows.has(c.id)))throw Error("cache miss");
   const image=new Float64Array(snapshot.N*snapshot.N);let visible=0,total=0,misses=0;
   for(const c of input){
    if(!rows.has(c.id)){rows.set(c.id,build(c.id,true));misses++}
    const row=rows.get(c.id);total+=c.w;visible+=c.w*row.visible;
    for(let j=0;j<row.idx.length;j++)image[row.idx[j]]+=c.w*row.weight[j];
   }
   return {image,visible,total,misses};
  }
  return {render,rows};
 }
 const rngSeed=529173;let rng=rngSeed;
 const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 const subset=cells.filter((_,i)=>i%2===0);
 const variants=[{name:"half",cells:subset},{name:"full",cells},{name:"removed",cells:cells.filter((_,i)=>i%3!==0)},{name:"rescored",cells:cells.map(c=>({id:c.id,w:Math.round(rand()*1000)/1000}))},{name:"reordered",cells:[...cells].reverse()},{name:"empty",cells:[]},{name:"restored",cells}];
 const throws=f=>{try{f();return false}catch{return true}};
 const metrics=[],timings=[];
 for(const cam of cameras){
  const direct=operator(cam),cache=makeCache(cam),N=cam.N;
  const mutable=JSON.parse(JSON.stringify(cam)), isolated=makeCache(mutable);mutable.N*=2;mutable.eye[0]+=1;
  ck(isolated.render([],cam).image.length===N*N&&throws(()=>isolated.render([],mutable)),"camera snapshot isolation");
  let t=now();const ref=new Map(cells.map(c=>[c.id,direct(c.id,false)]));const directBuildMs=now()-t;
  function reference(input){const image=new Float64Array(N*N);let visible=0,total=0;for(const c of input){const row=ref.get(c.id);total+=c.w;visible+=c.w*row.visible;for(let j=0;j<row.idx.length;j++)image[row.idx[j]]+=c.w*row.weight[j]}return {image,visible,total}}
  ck(throws(()=>cache.render(cells,cam,false))&&cache.rows.size===0,"cold miss rejects");
  ck(throws(()=>cache.render([{id:0,w:.5},{id:0,w:.5}],cam))&&cache.rows.size===0,"duplicate rejects before cache mutation");
  ck(throws(()=>cache.render([{id:6728,w:.5}],cam)),"bounds");
  ck(throws(()=>cache.render([{id:0,w:NaN}],cam)),"nonfinite");
  let maxL1=0,maxMass=0,buildMs=0,positiveMismatch=0;
  const misses=[];
  for(const v of variants){
   t=now();const a=cache.render(v.cells,cam);const elapsed=now()-t;if(a.misses)buildMs+=elapsed;misses.push(a.misses);
   const b=reference(v.cells);const err=l1(a.image,b.image);maxL1=Math.max(maxL1,err);maxMass=Math.max(maxMass,Math.abs(sum(a.image)-a.visible));
   ck(err<1e-7&&near(a.visible,b.visible,1e-7)&&near(a.total,b.total,1e-9)&&near(sum(a.image),a.visible,1e-7),"frame equality");
   for(let j=0;j<a.image.length;j++){ck(Number.isFinite(a.image[j])&&a.image[j]>=0,"finite pixel");if((a.image[j]>1e-12)!==(b.image[j]>1e-12))positiveMismatch++}
   if(v.name==="empty")ck(a.image.every(x=>x===0)&&a.visible===0&&a.total===0,"no stale pixel");
  }
  ck(JSON.stringify(misses)==="[250,250,0,0,0,0,0]"&&cache.rows.size===500,"lazy cache");
  ck(positiveMismatch===0,"support agreement");
  for(const [field,val] of [["near",cam.near+.01],["extent",cam.extent+.01],["N",N*2],["eye",add(cam.eye,[.01,0,0])],["aim",add(cam.aim,[.01,0,0])],["up",add(cam.up,[.01,0,0])]])ck(throws(()=>cache.render(cells,{...cam,[field]:val})),"changed camera must reject "+field);
  let entries=0,bytes=0,maxFractionError=0;
  for(const [id,row] of cache.rows){entries+=row.idx.length;bytes+=row.idx.byteLength+row.weight.byteLength;const other=ref.get(id),map=new Map(Array.from(other.idx,(x,i)=>[x,other.weight[i]]));for(let j=0;j<row.idx.length;j++){const err=Math.abs(row.weight[j]-(map.get(row.idx[j])||0));maxFractionError=Math.max(maxFractionError,err);ck(err<1e-9,"coefficient agreement");map.delete(row.idx[j])}for(const a of map.values())ck(a<1e-9,"missing fraction")}
  ck(cache.rows.size<=6728,"bounded keys");
  const loops=300;
  for(let i=0;i<20;i++)cache.render(cells,cam,false);
  let checksum=0; t=now();for(let i=0;i<loops;i++){const a=cache.render(cells,cam,false);checksum+=a.visible+sum(a.image)}const warmMs=now()-t;
  const image=cache.render(cells,cam,false).image,packet={source:frame.source,value:frame.value,camera:key(cam),pixels:Array.from(image)};
  let chars=0;t=now();for(let i=0;i<loops;i++)chars+=JSON.stringify(packet).length;const serializeMs=now()-t;
  ck(checksum>0&&chars>0,"benchmark checksum");
  metrics.push({camera:cam.name,resolution:N,source_cells:cells.length,variants:variants.map(v=>v.name),cache_misses:misses,coefficients:entries,typed_array_bytes:bytes,dense_float64_bytes:cells.length*N*N*8,max_frame_pixel_l1:maxL1,max_frame_partition_abs:maxMass,max_coefficient_abs_error:maxFractionError,positive_pixel_disagreements:positiveMismatch,camera_changes_rejected:6,output_json_ascii_bytes:chars/loops});
  timings.push({camera:cam.name,direct_coefficient_build_ms:directBuildMs,cold_lazy_render_ms:buildMs,iterations:loops,warm_render_and_checksum_total_ms:warmMs,json_serialization_total_ms:serializeMs,clock:"caller clock; includes validation/allocation/checksum for warm render; serialization excludes array conversion"});
 }
 return {deterministic:{scope:"synthetic heuristic weights, fixed-camera lazy coefficient cache; no measured geometry",fixture_blob:"7616ec27b85c8f5e34aa94b3acbbf8057332ead0",helper_blob:"41ccaa1e42f8df2e4dff1525aa7110a911e4d536",inherited_seed:93261,score_stress_seed:rngSeed,checks,metrics},timings};
}

const raw=readFileSync(new URL('./frame.ndjson',import.meta.url));
if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!=='7616ec27b85c8f5e34aa94b3acbbf8057332ead0')throw Error('fixture blob');
console.log(JSON.stringify(cacheAudit(JSON.parse(raw),()=>performance.now()),null,2));
