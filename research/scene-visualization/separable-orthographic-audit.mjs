// Full-grid separable axis-aligned projection audit. No hardware data.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
function audit(frame,now=()=>Date.now()){
 const dims=[29,29,8], room=[10000,10000,2800], h=350, K=29*29*8;
 let checks=0; const ck=(ok,msg)=>{checks++;if(!ok)throw Error(msg)};
 const sum=a=>a.reduce((s,x)=>s+x,0), f=Math.fround;
 const decode=id=>[Math.floor(id/232),Math.floor(id/8)%29,id%8];
 ck(frame.source==='synthetic_radar_inference'&&frame.value==='heuristic_evidence_milli'&&frame.unknown==='unlisted_cells_unknown'&&frame.grid_m===.35&&JSON.stringify(frame.dims)===JSON.stringify(dims),'fixture semantics');
 const cells=[], seen=new Set();
 for(const [x,y,mask,...scores] of frame.columns){
  ck(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<29&&y>=0&&y<29&&Number.isInteger(mask)&&mask>0&&mask<=255,'column');
  let j=0;for(let z=0;z<8;z++)if(mask&(1<<z)){
   const id=(x*29+y)*8+z,w=scores[j++];ck(!seen.has(id)&&Number.isInteger(w)&&w>=0&&w<=1000,'candidate');seen.add(id);cells.push({id,w});
  }ck(j===scores.length,'mask');
 }
 ck(cells.length===500,'fixture count');
 const seed=521913;let rng=seed;
 const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 const views=[
  {name:'top_full',a:0,b:1,start:[0,0],end:[10000,10000],size:[96,96]},
  {name:'front_full',a:0,b:2,start:[0,0],end:[10000,2800],size:[96,64]},
  {name:'side_padded',a:1,b:2,start:[-300,-200],end:[10300,3000],size:[97,61]},
  {name:'top_crop',a:0,b:1,start:[2017,1733],end:[7431,8119],size:[127,89]},
  {name:'edge_zoom',a:0,b:2,start:[9750,2450],end:[10050,2800],size:[101,73]}
 ];
 // Exact rational interval overlap: numerator is in mm * pixel_count.
 // Only divide after comparing integer endpoints, so touching boundaries are zero.
 function axisTable(axis,start,end,N){
  const span=end-start;const offsets=new Uint32Array(dims[axis]+1),idx=[],frac=[];
  for(let i=0;i<dims[axis];i++){
   const lo=i*h,hi=Math.min(lo+h,room[axis]),den=(hi-lo)*N;
   for(let p=0;p<N;p++){
    const num=Math.min(hi*N,start*N+(p+1)*span)-Math.max(lo*N,start*N+p*span);
    if(num>0){idx.push(p);frac.push(num/den)}
   }
   offsets[i+1]=idx.length;
  }
  return {offsets,idx:Uint16Array.from(idx),frac:Float64Array.from(frac)};
 }
 function build(v){return [axisTable(v.a,v.start[0],v.end[0],v.size[0]),axisTable(v.b,v.start[1],v.end[1],v.size[1])]}
 // Integer milliscoring allows exact aggregation along omitted axis before any floating-point work.
 // A second image counts projected *candidate intersections*, not occupancy or confidence.
 function project(input,v,tables){
  const A=dims[v.a],B=dims[v.b],W=v.size[0],H=v.size[1],mass=new Uint32Array(A*B),count=new Uint16Array(A*B),active=new Uint8Array(K);
  for(const {id,w} of input){
   if(!Number.isInteger(id)||id<0||id>=K||active[id]||!Number.isInteger(w)||w<0||w>1000)throw Error('invalid candidate');
   active[id]=1;const xyz=decode(id),k=xyz[v.b]*A+xyz[v.a];mass[k]+=w;count[k]++;
  }
  const image=new Float64Array(W*H),support=new Uint16Array(W*H);
  const [u,t]=tables;
  for(let b=0;b<B;b++)for(let a=0;a<A;a++){
   const k=b*A+a;if(!count[k])continue;
   for(let j=t.offsets[b];j<t.offsets[b+1];j++)for(let i=u.offsets[a];i<u.offsets[a+1];i++){
    const p=t.idx[j]*W+u.idx[i];image[p]+=mass[k]/1000*u.frac[i]*t.frac[j];support[p]+=count[k];
   }
  }
  return {image,support,active};
 }
 // Slow independent pixel-centric direct candidate reference: no table, no depth grouping.
 // Pixel boundaries are rational in integer mm coordinates; direct intersection weights.
 function ref(input,v){
  const [W,H]=v.size, image=new Float64Array(W*H),support=new Uint16Array(W*H);
  const sx=v.end[0]-v.start[0],sy=v.end[1]-v.start[1];let expected=0;
  for(const {id,w} of input){
   const q=decode(id),x=q[v.a]*h,y=q[v.b]*h,X=Math.min(x+h,room[v.a]),Y=Math.min(y+h,room[v.b]);
   const cx=Math.max(0,Math.min(X,v.end[0])-Math.max(x,v.start[0]))/(X-x),cy=Math.max(0,Math.min(Y,v.end[1])-Math.max(y,v.start[1]))/(Y-y);
   expected+=w/1000*cx*cy;
   for(let j=0;j<H;j++){
    const ny=Math.min(Y*H,v.start[1]*H+(j+1)*sy)-Math.max(y*H,v.start[1]*H+j*sy);if(ny<=0)continue;
    for(let i=0;i<W;i++){
     const nx=Math.min(X*W,v.start[0]*W+(i+1)*sx)-Math.max(x*W,v.start[0]*W+i*sx);if(nx<=0)continue;
     const p=j*W+i;image[p]+=w/1000*(nx/((X-x)*W))*(ny/((Y-y)*H));support[p]++;
    }
   }
  }return {image,support,expected};
 }
 const variants=[{name:'fixture',input:cells},{name:'reverse',input:[...cells].reverse()},{name:'absent',input:[]},{name:'known_zero',input:cells.map(c=>({...c,w:0}))},
  {name:'unseen_boundary_cells_stress_only',input:[{id:K-1,w:1000},{id:K-8,w:1},{id:0,w:0}]},
  {name:'all_grid_stress_only',input:Array.from({length:K},(_,id)=>({id,w:id%1001}))}];
 for(let k=0;k<8;k++)variants.push({name:'subset_rescore',input:cells.filter(()=>rand()<.4).map(c=>({...c,w:Math.floor(rand()*1001)}))});
 const metrics=[],timings=[];
 for(const v of views){
  let t=now();const tables=build(v),firstBuild=now()-t;
  let maxL1=0,maxMass=0,missing=0,extra=0,positiveZeroSupport=0,fixtureVisible=null,fixtureSupported=null,original=null;
  for(const variant of variants){
   const a=project(variant.input,v,tables),b=ref(variant.input,v),total=sum(b.image);
   let l1=0;for(let p=0;p<a.image.length;p++){
    ck(a.support[p]===b.support[p],'support intersection count');
    ck(Number.isFinite(a.image[p])&&a.image[p]>=0,'finite positive');
    l1+=Math.abs(a.image[p]-b.image[p]);if(b.image[p]>0&&a.image[p]===0)missing++;if(b.image[p]===0&&a.image[p]>0)extra++;
    if(a.image[p]>0&&!a.support[p])positiveZeroSupport++;
   }
   ck(sum(a.active)===variant.input.length,'active source identity count');
   ck(Math.abs(total-b.expected)<1e-8,'reference crop mass');
   ck(l1<=1e-12*Math.max(total,1),'L1');
   maxL1=Math.max(maxL1,total?l1/total:0);maxMass=Math.max(maxMass,Math.abs(sum(a.image)-b.expected));
   if(variant.name==='fixture'){original=a;fixtureVisible=sum(a.image);fixtureSupported=a.support.reduce((s,x)=>s+(x>0),0)}
   if(variant.name==='reverse')ck(a.image.every((x,p)=>x===original.image[p]),'order-independent integer aggregation');
   if(variant.name==='known_zero')ck(a.image.every(x=>x===0)&&a.support.some(x=>x>0)||fixtureSupported===0,'known zero distinct');
   if(variant.name==='absent')ck(a.support.every(x=>x===0),'unknown not support');
  }
  ck(missing===0&&extra===0&&positiveZeroSupport===0,'no false or missing positive support');
  // Isolated CPU timings. Build includes fresh arrays; projection includes validation/allocations.
  const loops=500;for(let i=0;i<20;i++)project(cells,v,tables);
  let checksum=0;t=now();for(let i=0;i<loops;i++){const a=project(cells,v,tables);checksum+=sum(a.image)}const projectMs=now()-t;
  t=now();for(let i=0;i<loops;i++){const a=build(v);checksum+=a[0].idx.length+a[1].idx.length}const buildMs=now()-t;
  // Explicit little-endian float32 image plus uint16 support counts; separate serialization.
  let byteChecksum=0;t=now();for(let i=0;i<loops;i++){
   const buf=new ArrayBuffer(original.image.length*6),d=new DataView(buf);
   for(let p=0;p<original.image.length;p++){d.setFloat32(6*p,original.image[p],true);d.setUint16(6*p+4,original.support[p],true)}
   byteChecksum+=d.getUint16(6*Math.max(0,original.support.findIndex(x=>x>0))+4,true);
  }const serializeMs=now()-t;
  ck(checksum>0,'benchmark checksum');
  let lostF32=0;for(const x of original.image)if(x>0&&f(x)===0)lostF32++;
  metrics.push({view:v.name,dimensions:v.size,grid_cells:K,variants:variants.length,table_bytes:tables.reduce((s,a)=>s+a.offsets.byteLength+a.idx.byteLength+a.frac.byteLength,0),fixture_visible_weight:fixtureVisible,fixture_supported_pixels:fixtureSupported,fixture_total:cells.reduce((s,c)=>s+c.w,0)/1000,max_relative_l1:maxL1,max_abs_mass_error:maxMass,missing,extra,positive_without_support:positiveZeroSupport,fixture_float32_positive_losses:lostF32,wire_image_bytes:original.image.length*6});
  timings.push({view:v.name,first_build_ms:firstBuild,loops,build_total_ms:buildMs,project_total_ms:projectMs,serialize_total_ms:serializeMs,checksums:[checksum,byteChecksum]});
 }
 const v=views[0],t=build(v);for(const input of [[cells[0],cells[0]],[{id:-1,w:1}],[{id:K,w:1}],[{id:0,w:1001}],[{id:0,w:NaN}],[{id:0,w:.5}]]){
  let threw=false;try{project(input,v,t)}catch{threw=true}ck(threw,'invalid input rejection');
 }
 return {deterministic:{scope:'synthetic candidate projection, exact axis-aligned orthographic only; not occupancy or resolution',fixture_blob:'7616ec27b85c8f5e34aa94b3acbbf8057332ead0',inherited_seed:93261,stress_seed:seed,checks,metrics},timings};
}
const raw=readFileSync(new URL('./frame.ndjson',import.meta.url));
if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!=='7616ec27b85c8f5e34aa94b3acbbf8057332ead0')throw Error('fixture blob');
console.log(JSON.stringify(audit(JSON.parse(raw),()=>performance.now()),null,2));
