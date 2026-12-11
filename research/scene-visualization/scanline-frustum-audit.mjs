// Standalone reproduction. Convex clipping helpers and camera setup adapted from
// exact-frustum-audit.mjs, blob 8a658678d15781a8c9449b7032c505141f275e4c.
// Counts geometric workload, not wall-clock throughput. No physical input.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function scanlineAudit(frame){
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

 ck(frame.source==="synthetic_radar_inference"&&frame.value==="heuristic_evidence_milli"&&frame.unknown==="unlisted_cells_unknown"&&frame.grid_m===h,"fixture semantics");
 const cells=[],seen=new Set();for(const [x,y,mask,...scores] of frame.columns){ck([x,y,mask].every(Number.isInteger)&&x>=0&&x<29&&y>=0&&y<29&&mask>0&&mask<=255&&!seen.has(x+","+y),"column");seen.add(x+","+y);let j=0;for(let z=0;z<8;z++)if(mask&(1<<z)){const w=scores[j++]/1000,lo=[x,y,z].map(i=>i*h),hi=lo.map((a,i)=>Math.min(a+h,room[i])),vol=hi.reduce((s,a,i)=>s*(a-lo[i]),1);ck(w>0&&w<=1&&vol>0,"cell");cells.push({lo,hi,w,d:w/vol})}ck(j===scores.length,"mask")}
 ck(cells.length===500&&seen.size===87,"fixture size");const total=sum(cells.map(c=>c.w));
 const cams=[
 {name:"overhead",eye:[5,5,12],aim:[5,5,1.4],up:[0,1,0],extent:1,near:.1},
 {name:"oblique-near",eye:[5,-2,4.5],aim:[5,5,1.4],up:[0,0,1],extent:1.6,near:.1},
 {name:"oblique-far",eye:[5,-16,10.7],aim:[5,5,1.4],up:[0,0,1],extent:1.6,near:.1},
 {name:"cropped",eye:[5,-2,4.5],aim:[5,5,1.4],up:[0,0,1],extent:.24,near:.1},
 {name:"inside-near-plane",eye:[5,4,1.2],aim:[5,6,1.2],up:[0,0,1],extent:.8,near:.2}
 ];

 const l1=(a,b)=>sum(a.map((x,i)=>Math.abs(x-b[i])));
 const reset=()=>{work={calls:0,distances:0,intersections:0}};
 function run(cam,N){
  const n=unit(sub(cam.aim,cam.eye)),u=unit(cross(n,cam.up)),v=cross(u,n),e=cam.extent,dx=2*e/N;
  const planes=(axis,k)=>[sub(axis,mul(n,-e+k*dx)),sub(mul(n,-e+(k+1)*dx),axis)];
  const cut=(f,ps)=>ps.reduce((a,q)=>clip(a,q),f);
  const a=new Float64Array(N*N),b=new Float64Array(N*N),visible=[];
  let direct={calls:0,distances:0,intersections:0},reuse={calls:0,distances:0,intersections:0},pairs=0,cellL1=0,maxCell=0,miss=0,extra=0,boxes=0,transposed=0;
  const collect=(dst)=>{for(const k of Object.keys(work))dst[k]+=work[k]};
  for(const c of cells){
   const f=cut(clip(box(sub(c.lo,cam.eye),sub(c.hi,cam.eye)),n,cam.near),[sub(u,mul(n,-e)),sub(mul(n,e),u),sub(v,mul(n,-e)),sub(mul(n,e),v)]);
   const w=volume(f)*c.d;visible.push(w);
   if(w<1e-13)continue;
   const pr=f.flat().map(p=>[dot(p,u)/dot(p,n),dot(p,v)/dot(p,n)]);
   const low=[0,1].map(i=>Math.max(0,Math.floor((Math.min(...pr.map(q=>q[i]))+e)/dx)-1)),high=[0,1].map(i=>Math.min(N-1,Math.floor((Math.max(...pr.map(q=>q[i]))+e)/dx)+1));
   const width=high[0]-low[0]+1,height=high[1]-low[1]+1;
   const local=new Float64Array(width*height);let dsum=0,rsum=0,err=0;
   boxes+=width*height;reset();
   for(let y=low[1];y<=high[1];y++)for(let x=low[0];x<=high[0];x++){
    const z=volume(cut(f,[...planes(u,x),...planes(v,y)]))*c.d;
    local[(y-low[1])*width+x-low[0]]=z;a[y*N+x]+=z;dsum+=z;
   }
   collect(direct);reset();
   // Clip each strip once, choosing the shorter outer-loop dimension.
   const transpose=height>width; if(transpose)transposed++;
   const outer=transpose?0:1,inner=1-outer,axes=[u,v];
   for(let j=low[outer];j<=high[outer];j++){
    const strip=cut(f,planes(axes[outer],j));
    for(let i=low[inner];i<=high[inner];i++){
     const x=transpose?j:i,y=transpose?i:j;
     const z=strip.length?volume(cut(strip,planes(axes[inner],i)))*c.d:0;
     const ref=local[(y-low[1])*width+x-low[0]];
     ck(Number.isFinite(z)&&z>=0&&Math.abs(z-ref)<1e-9,"per-cell pixel agreement");
     if(ref>1e-12){pairs++;if(z<=1e-12)miss++}else if(z>1e-12)extra++;
     b[y*N+x]+=z;rsum+=z;err+=Math.abs(z-ref);
    }
   }
   collect(reuse);
   ck(near(dsum,w,2e-8)&&near(rsum,w,2e-8),"partition");
   cellL1+=err;maxCell=Math.max(maxCell,err);
  }
  const vis=sum(visible),pixelL1=l1(a,b);
  ck(near(sum(a),vis,1e-7)&&near(sum(b),vis,1e-7),"total");
  ck(pixelL1<1e-7&&cellL1<1e-7,"L1");
  ck(miss===0&&extra===0,"support at 1e-12");
  return {camera:cam.name,resolution:N,visible_weight:vis,excluded_weight:total-vis,candidate_pixel_pairs:boxes,positive_pairs:pairs,transposed_cells:transposed,direct,reuse,clip_call_reduction:1-reuse.calls/direct.calls,distance_evaluation_reduction:1-reuse.distances/direct.distances,intersection_reduction:1-reuse.intersections/direct.intersections,per_cell_pixel_l1_relative:cellL1/vis,aggregate_pixel_l1_relative:pixelL1/vis,max_cell_pixel_l1:maxCell,missing_positive_pairs:miss,extra_positive_pairs:extra};
 }
 const metrics=[];for(const cam of cams)metrics.push(run(cam,96));
 for(const cam of cams.filter(c=>["oblique-far","cropped","inside-near-plane"].includes(c.name)))metrics.push(run(cam,192));
 return {scope:"synthetic heuristic weights, shared convex clipper; workload counters not runtime",fixture_blob:"7616ec27b85c8f5e34aa94b3acbbf8057332ead0",clipper_source_blob:"8a658678d15781a8c9449b7032c505141f275e4c",inherited_seed:93261,cells:cells.length,checks,metrics};
}
const raw=readFileSync(new URL('./frame.ndjson',import.meta.url));
if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!=='7616ec27b85c8f5e34aa94b3acbbf8057332ead0')throw Error('fixture blob');
console.log(JSON.stringify(scanlineAudit(JSON.parse(raw)),null,2));
