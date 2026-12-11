// Float32 CSR gather precision audit. Geometry helpers from cached-projection-audit.mjs, blob 2124b0077315a2e76a3bd798e072d0861f2a7935.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
function gatherAudit(frame,now=()=>Date.now()){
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

 const seed=751904; let rng=seed;
 const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 const K=29*29*8, f=Math.fround, metrics=[],timings=[];
 const validIds=new Set(cells.map(c=>c.id));
 const throws=fn=>{try{fn();return false}catch{return true}};
 for(const cam of cameras){
  const N=cam.N,P=N*N,camKey=key(cam),build=operator(cam);
  const t0=now();
  const rows=new Map(cells.map(c=>[c.id,build(c.id,true)]));
  const counts=new Uint32Array(P);
  for(const row of rows.values())for(const p of row.idx)counts[p]++;
  const offsets=new Uint32Array(P+1);
  for(let p=0;p<P;p++)offsets[p+1]=offsets[p]+counts[p];
  const next=offsets.slice(0,P), n=offsets[P];
  const ids=new Uint16Array(n), fractions=new Float32Array(n), quantized=new Uint16Array(n);
  let roundedToZero=0,quantizedToZero=0;
  // Canonical cell order for deterministic arithmetic, not input arrival order.
  for(const id of [...rows.keys()].sort((a,b)=>a-b)){
   const row=rows.get(id);
   for(let j=0;j<row.idx.length;j++){
    const p=row.idx[j],k=next[p]++,a=row.weight[j];
    ids[k]=id;fractions[k]=a;quantized[k]=Math.round(a*65535);
    if(fractions[k]===0)roundedToZero++;
    if(quantized[k]===0)quantizedToZero++;
   }
  }
  for(let p=0;p<P;p++){
   ck(next[p]===offsets[p+1],"CSR fill");
   for(let j=offsets[p]+1;j<offsets[p+1];j++)ck(ids[j]>ids[j-1],"CSR unique sorted");
  }
  const buildMs=now()-t0;
  function prepare(input,requested){
   if(key(requested)!==camKey)throw Error("camera mismatch");
   const values=new Float32Array(K), active=new Uint8Array(K);
   for(const c of input){
    if(!validIds.has(c.id)||active[c.id]||!Number.isFinite(c.w)||c.w<0||c.w>1)throw Error("invalid or unbuilt cell");
    active[c.id]=1;values[c.id]=c.w;
   }
   return {values,active};
  }
  // Float32 multiply/add explicitly rounded; GPU may use fused operations or flush subnormals.
  function gather(prepared,useQuantized=false){
   const image=new Float32Array(P);
   const v=prepared.values;
   for(let p=0;p<P;p++){
    let a=0;
    for(let k=offsets[p];k<offsets[p+1];k++){
     const w=useQuantized?f(quantized[k]/65535):fractions[k];
     a=f(a+f(w*v[ids[k]]));
    }
    image[p]=a;
   }
   return image;
  }
  function reference(input){
   const image=new Float64Array(P);let visible=0;
   for(const c of input){
    const row=rows.get(c.id);visible+=c.w*row.visible;
    for(let j=0;j<row.idx.length;j++)image[row.idx[j]]+=c.w*row.weight[j];
   }
   return {image,visible};
  }
  const smallest=[...rows.entries()].filter(([id,row])=>row.weight.length).map(([id,row])=>({id,min:row.weight.reduce((a,b)=>Math.min(a,b),Infinity)})).sort((a,b)=>a.min-b.min).slice(0,12);
  const variants=[
   {name:"original",input:cells},
   {name:"reverse",input:[...cells].reverse()},
   {name:"empty",input:[]},
   {name:"known_zero",input:cells.map(c=>({id:c.id,w:0}))},
   {name:"minimum_milli",input:cells.map(c=>({id:c.id,w:.001}))},
   {name:"maximum",input:cells.map(c=>({id:c.id,w:1}))},
   ...smallest.map(c=>({name:"single_small_fraction",input:[{id:c.id,w:.001}]}))
  ];
  for(let i=0;i<32;i++)variants.push({name:"random_subset_rescore",input:cells.filter(()=>rand()<.4).map(c=>({id:c.id,w:Math.round(rand()*1000)/1000}))});
  let maxL1=0,maxRelative=0,maxMass=0,maxPixel=0,missing=0,extra=0,quantMissing=0,quantExtra=0,quantRelative=0,quantMass=0,quantWorstPixel=0,maxVisibleReferenceError=0,quantMissingExact=0,missingExact=0;
  let original;
  for(const v of variants){
   const prepared=prepare(v.input,cam),a=gather(prepared),q=gather(prepared,true),b=reference(v.input),total=sum(b.image);
   let l=0,lq=0;
   for(let p=0;p<P;p++){
    const x=b.image[p],y=a[p],z=q[p];
    ck(Number.isFinite(y)&&y>=0&&Number.isFinite(z)&&z>=0,"finite nonnegative pixel");
    l+=Math.abs(x-y);lq+=Math.abs(x-z);maxPixel=Math.max(maxPixel,Math.abs(x-y));quantWorstPixel=Math.max(quantWorstPixel,Math.abs(x-z));
    if(x>1e-12&&y<=1e-12)missing++;
    if(x<=1e-12&&y>1e-12)extra++;
    if(x>1e-12&&z<=1e-12)quantMissing++;
    if(x<=1e-12&&z>1e-12)quantExtra++;
    if(x>0&&z===0)quantMissingExact++;
    if(x>0&&y===0)missingExact++;
    ck(x!==0||y===0&&z===0,"unsupported exact zero");
   }
   maxL1=Math.max(maxL1,l);
   maxRelative=Math.max(maxRelative,total?l/total:0);
   quantRelative=Math.max(quantRelative,total?lq/total:0);
   maxMass=Math.max(maxMass,Math.abs(sum(a)-total));
   quantMass=Math.max(quantMass,Math.abs(sum(q)-total));
   maxVisibleReferenceError=Math.max(maxVisibleReferenceError,Math.abs(total-b.visible));
   ck(l<=1e-6*Math.max(total,1e-12),"float32 relative L1 tolerance");
   if(v.name==="original")original=a;
   if(v.name==="reverse")ck(a.every((x,p)=>x===original[p]),"canonical order");
   if(v.name==="empty"||v.name==="known_zero"){
    ck(a.every(x=>x===0),"clear");
    ck(sum(prepared.active)===(v.name==="empty"?0:500),"absent vs known zero");
   }
  }
  ck(throws(()=>prepare([{id:cells[0].id,w:NaN}],cam)),"nan");
  ck(throws(()=>prepare([cells[0],cells[0]],cam)),"duplicate");
  ck(throws(()=>prepare([{id:Array.from({length:K},(_,i)=>i).find(i=>!validIds.has(i)),w:1}],cam)),"new cell fail closed");
  ck(throws(()=>prepare(cells,{...cam,near:cam.near+.01})),"camera mismatch");
  ck(roundedToZero===0&&missing===0&&extra===0&&missingExact===0,"float32 support");
  const loops=1000;
  const prepared=prepare(cells,cam);
  for(let i=0;i<30;i++)gather(prepared);
  let checksum=0,t=now();for(let i=0;i<loops;i++){const a=gather(prepare(cells,cam));checksum+=sum(a)}const gatherMs=now()-t;
  // Binary materialization only: little-endian float32 pixel buffer. No transport.
  const pix=gather(prepared);let byteChecksum=0;t=now();
  for(let i=0;i<loops;i++){const buf=new ArrayBuffer(P*4),d=new DataView(buf);for(let p=0;p<P;p++)d.setFloat32(p*4,pix[p],true);byteChecksum+=d.getUint32(4*pix.findIndex(x=>x>0),true)}
  const serializeMs=now()-t;
  ck(checksum>0&&byteChecksum>0,"timing checksum");
  metrics.push({camera:cam.name,resolution:N,variants:variants.length,coefficients:n,float32_csr_bytes:offsets.byteLength+ids.byteLength+fractions.byteLength,quantized_csr_bytes:offsets.byteLength+ids.byteLength+quantized.byteLength,prepared_input_bytes:K*5,float32_max_relative_l1:maxRelative,float32_max_l1:maxL1,float32_max_pixel_abs:maxPixel,float32_max_mass_abs:maxMass,float32_coefficient_zeros:roundedToZero,float32_missing_above_1e_12:missing,float32_extra_above_1e_12:extra,float32_exact_positive_losses:missingExact,quantized_coefficient_zeros:quantizedToZero,quantized_max_relative_l1:quantRelative,quantized_max_pixel_abs:quantWorstPixel,quantized_max_mass_abs:quantMass,quantized_missing_above_1e_12:quantMissing,quantized_extra_above_1e_12:quantExtra,quantized_exact_positive_losses:quantMissingExact,max_reference_partition_abs:maxVisibleReferenceError,binary_image_bytes:P*4});
  timings.push({camera:cam.name,build_ms:buildMs,iterations:loops,prepare_gather_checksum_total_ms:gatherMs,binary_materialize_checksum_total_ms:serializeMs,clock:"caller clock"});
 }
 return {deterministic:{scope:"synthetic heuristic weights, shared clipper; CPU emulation of float32 gather, not GPU",fixture_blob:"7616ec27b85c8f5e34aa94b3acbbf8057332ead0",helper_blob:"2124b0077315a2e76a3bd798e072d0861f2a7935",inherited_seed:93261,stress_seed:seed,checks,metrics},timings};
}

const raw=readFileSync(new URL('./frame.ndjson',import.meta.url));
if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!=='7616ec27b85c8f5e34aa94b3acbbf8057332ead0')throw Error('fixture blob');
console.log(JSON.stringify(gatherAudit(JSON.parse(raw),()=>performance.now()),null,2));
