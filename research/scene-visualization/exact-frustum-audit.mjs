import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function exactAudit(frame){
 const eps=1e-10,N=96,h=.35,room=[10,10,2.8];let checks=0;
 const ck=(ok,msg)=>{checks++;if(!ok)throw Error(msg)};
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a)),sum=a=>a.reduce((s,x)=>s+x,0),near=(a,b,t=1e-9)=>Math.abs(a-b)<=t;
 const unique=ps=>{const out=[];for(const p of ps)if(!out.some(q=>Math.hypot(...sub(p,q))<=eps))out.push(p);return out};
 function box(lo,hi){const p=Array.from({length:8},(_,j)=>lo.map((x,i)=>j&(1<<i)?hi[i]:x));return [[0,2,6,4],[1,5,7,3],[0,4,5,1],[2,3,7,6],[0,1,3,2],[4,6,7,5]].map(f=>f.map(i=>p[i]))}
 // Convex polyhedron clipping. Retain q.p >= b. Faces need not have consistent winding.
 function clip(faces,q,b=0){
  if(!faces.length)return [];
  const d=p=>{const v=dot(q,p)-b;return Math.abs(v)<=eps?0:v};
  const all=faces.flat().map(d);if(all.every(x=>x>=0))return faces;if(all.every(x=>x<=0))return [];
  const out=[],cap=[];
  for(const face of faces){const poly=[];for(let i=0;i<face.length;i++){
    const a=face[i],c=face[(i+1)%face.length],da=d(a),dc=d(c);
    if(da>=0){poly.push(a);if(da===0)cap.push(a)}
    if((da<0&&dc>0)||(da>0&&dc<0)){const p=add(a,mul(sub(c,a),da/(da-dc)));poly.push(p);cap.push(p)}
   }const u=unique(poly);if(u.length>=3)out.push(u)}
  const pts=unique(cap);if(pts.length>=3){const c=mul(pts.reduce(add,[0,0,0]),1/pts.length),n=unit(q),axis=Math.abs(n[0])<.8?[1,0,0]:[0,1,0],u=unit(cross(n,axis)),v=cross(n,u);
   pts.sort((a,b)=>Math.atan2(dot(sub(a,c),v),dot(sub(a,c),u))-Math.atan2(dot(sub(b,c),v),dot(sub(b,c),u)));out.push(pts)}
  return out;
 }
 function volume(faces){if(!faces.length)return 0;const p=faces.flat(),c=mul(p.reduce(add,[0,0,0]),1/p.length);let s=0;for(const f of faces)for(let j=1;j+1<f.length;j++)s+=Math.abs(dot(sub(f[0],c),cross(sub(f[j],c),sub(f[j+1],c))))/6;return s}
 const cube=box([0,0,0],[1,1,1]);
 for(const [q,b,w] of [[[1,0,0],0,1],[[1,0,0],.5,.5],[[1,0,0],1,0],[[1,0,0],2,0],[[1,1,0],1,.5],[[1,1,1],2,1/6],[[1,1,1],2.9,.1**3/6],[[1,0,0],.999999,1e-6]])ck(near(volume(clip(cube,q,b)),w,1e-11),"analytic clipped cube");
 const frustum=box([-2,-2,1],[2,2,2]);let ff=frustum;for(const q of [[1,0,.5],[-1,0,.5],[0,1,.5],[0,-1,.5]])ff=clip(ff,q);ck(near(volume(ff),7/3),"analytic frustum");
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
 function raySlab(r,lo,hi,nearPlane){let a=nearPlane,b=Infinity;for(let i=0;i<3;i++){if(Math.abs(r[i])<1e-14){if(0<lo[i]||0>=hi[i])return 0;continue}const p=lo[i]/r[i],q=hi[i]/r[i];a=Math.max(a,Math.min(p,q));b=Math.min(b,Math.max(p,q));if(a>=b)return 0}return (b-a)*(a*a+a*b+b*b)/3}
 function run(cam){
  const n=unit(sub(cam.aim,cam.eye)),u=unit(cross(n,cam.up)),v=cross(u,n),e=cam.extent,dx=2*e/N,S=16;
  const pixels=new Float64Array(N*N),mid=new Float64Array(N*N),byCell=[],midCell=[],visible=[];let support=0,partial=0,empty=0,nearStraddles=0,pixelCellPairs=0;
  const planes=(l,r,b,t)=>[sub(u,mul(n,l)),sub(mul(n,r),u),sub(v,mul(n,b)),sub(mul(n,t),v)];
  const cut=(f,ps)=>ps.reduce((a,q)=>clip(a,q),f);
  for(const c of cells){
   const lo=sub(c.lo,cam.eye),hi=sub(c.hi,cam.eye),base=box(lo,hi),depths=base.flat().map(p=>dot(p,n));
   if(Math.min(...depths)<cam.near&&Math.max(...depths)>cam.near)nearStraddles++;
   const nearBox=clip(base,n,cam.near),f=cut(nearBox,planes(-e,e,-e,e)),w=volume(f)*c.d;visible.push(w);
   ck(w>=0&&w<=c.w+1e-9,"visible bounds");
   if(w<1e-13){empty++;byCell.push(0);midCell.push(0);continue}
   support++;if(w<c.w-1e-9)partial++;
   const pr=f.flat().map(p=>[dot(p,u)/dot(p,n),dot(p,v)/dot(p,n)]);
   const low=[0,1].map(i=>Math.max(0,Math.floor((Math.min(...pr.map(q=>q[i]))+e)/dx)-1)),high=[0,1].map(i=>Math.min(N-1,Math.floor((Math.max(...pr.map(q=>q[i]))+e)/dx)+1));
   let a=0,m=0;
   for(let y=low[1];y<=high[1];y++)for(let x=low[0];x<=high[0];x++){
    const l=-e+x*dx,b=-e+y*dx;
    const z=volume(cut(f,planes(l,l+dx,b,b+dx)))*c.d;ck(z>=0&&z<=w+1e-9,"pixel contribution");
    if(z>1e-13)pixelCellPairs++;
    // Independent midpoint ray/slab integration (same depth Jacobian).
    let q=0;for(let j=0;j<S;j++)for(let i=0;i<S;i++){
      const sx=l+(i+.5)*dx/S,sy=b+(j+.5)*dx/S;
      q+=raySlab(add(n,add(mul(u,sx),mul(v,sy))),lo,hi,cam.near);
    }q*=c.d*dx*dx/(S*S);
    pixels[y*N+x]+=z;mid[y*N+x]+=q;a+=z;m+=q;
   }ck(near(a,w,2e-8),"pixel partition per cell");byCell.push(a);midCell.push(m);
  }
  const vis=sum(visible),m=sum(mid),p=sum(pixels),l1=(a,b)=>sum(a.map((x,i)=>Math.abs(x-b[i])));
  ck(near(p,vis,1e-7),"pixel partition total");ck(near(sum(byCell),p,1e-7),"cell total");
  return {pixels,mid,stats:{name:cam.name,source_weight:total,visible_weight:vis,excluded_weight:total-vis,visible_cells:support,partial_cells:partial,excluded_cells:empty,near_plane_straddling_cells:nearStraddles,pixel_cell_pairs:pixelCellPairs,partition_max_cell_abs:Math.max(...byCell.map((x,i)=>Math.abs(x-visible[i]))),partition_total_abs:Math.abs(p-vis),midpoint16_signed_relative_mass_error:(m-vis)/vis,midpoint16_pixel_l1_relative:l1(mid,pixels)/vis,midpoint16_cell_l1_relative:l1(midCell,visible)/vis,positive_exact_pixels:pixels.filter(x=>x>1e-12).length,missed_positive_pixels:pixels.filter((x,i)=>x>1e-12&&mid[i]===0).length}};
 }
 const results=cams.map(run);
 for(const r of results.slice(0,3))ck(near(r.stats.visible_weight,total,1e-8),"unclipped reference");
 for(const r of results.slice(3))ck(r.stats.visible_weight<total&&r.stats.partial_cells>0,"cropped visible mass");
 ck(results[4].stats.near_plane_straddling_cells>0,"inside near plane exercise");
 const views=[results[2],results[4]];let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="580" viewBox="0 0 1000 580"><rect width="1000" height="580" fill="#141c24"/><g fill="#e1e9ef" font-family="sans-serif"><text x="20" y="25" font-size="20">Wavesense | clipped perspective evidence</text><text x="20" y="45" font-size="12">Actual synthetic reconstruction candidates; no hardware data or calibrated occupancy.</text>';
 for(let k=0;k<views.length;k++){const r=views[k],arrays=[r.pixels,r.mid,r.mid.map((x,i)=>x-r.pixels[i])],mx=Math.max(...arrays[0],...arrays[1]),err=Math.max(...arrays[2].map(Math.abs));for(let j=0;j<3;j++){const ox=20+j*326,oy=80+k*245,scale=2.2;
 svg+=`<text x="${ox}" y="${oy-9}" font-size="12">${r.stats.name}: ${["clipped volume","16 x 16 rays","signed difference"][j]}</text><rect x="${ox}" y="${oy}" width="${N*scale}" height="${N*scale}" fill="#263441"/>`;
 const paths=Array.from({length:41},()=> "");for(let y=0;y<N;y++)for(let x=0;x<N;x++){const z=arrays[j][y*N+x];if(Math.abs(z)<1e-12)continue;const q=Math.min(20,Math.max(1,Math.ceil(20*Math.abs(z)/(j===2?err:mx))))*(z<0?-1:1)+20;paths[q]+=`M${(ox+x*scale).toFixed(1)} ${ (oy+(N-1-y)*scale).toFixed(1)}h2.2v2.2h-2.2z`;}for(let q=0;q<41;q++)if(paths[q])svg+=`<path d="${paths[q]}" fill="hsl(${j===2?(q<20?28:215):190},75%,${20+Math.abs(q-20)*2.5}%)"/>`;
 }}svg+='<text x="20" y="568" font-size="11">Each row shares an evidence scale in the first two panels; signed error has its own scale. Grey is not free space.</text></g></svg>';
 return {stats:{scope:"synthetic heuristic weight only; uniform density within room-clipped candidate cells",fixture_blob:"7616ec27b85c8f5e34aa94b3acbbf8057332ead0",inherited_seed:93261,cells:cells.length,columns:seen.size,pixels:N*N,midpoint_samples_per_axis:16,cameras:cams,checks,metrics:results.map(r=>r.stats)},svg};
}
const raw=readFileSync(new URL('./frame.ndjson',import.meta.url));
if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!=='7616ec27b85c8f5e34aa94b3acbbf8057332ead0')throw Error('fixture blob');
const r=exactAudit(JSON.parse(raw));
console.log(JSON.stringify(r.stats,null,2));
if(process.argv.includes('--export'))writeFileSync(new URL('./exact-frustum-audit.svg',import.meta.url),r.svg);
