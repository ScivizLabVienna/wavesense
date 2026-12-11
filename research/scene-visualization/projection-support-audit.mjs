import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function experiment(frame){
 let checks=0; const ck=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
 ck(frame.version===1&&frame.source==="synthetic_radar_inference"&&frame.value==="heuristic_evidence_milli"&&frame.acquisition_ns===null&&frame.unknown==="unlisted_cells_unknown"&&frame.modalities.join(",")==="radar24_sim","provenance");
 ck(frame.grid_m===.35&&frame.dims.join(",")==="29,29,8","grid");
 const h=.35, room=[10,10,2.8], center=[5,5,1.4], N=80, step=.2, edge=-8, cells=[], seen=new Set();
 const sum=a=>a.reduce((s,v)=>s+v,0),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),norm=a=>a.map(v=>v/Math.hypot(...a)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 for(const [x,y,mask,...scores] of frame.columns){
  ck(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<29&&y>=0&&y<29&&Number.isInteger(mask)&&mask>0&&mask<=255&&!seen.has(x+","+y),"column");seen.add(x+","+y);
  let j=0;
  for(let z=0;z<8;z++)if(mask&(1<<z)){
   const score=scores[j++];ck(Number.isInteger(score)&&score>0&&score<=1000,"score");
   const lo=[x,y,z].map(v=>v*h),hi=lo.map((v,i)=>Math.min(room[i],v+h)), volume=hi.reduce((s,v,i)=>s*(v-lo[i]),1);
   ck(volume>0,"clipped cell volume");
   cells.push({lo,hi,w:score/1000,density:score/1000/volume});
  }ck(j===scores.length,"score count");
 }
 ck(cells.length===500&&seen.size===87,"fixture counts");
 const total=sum(cells.map(c=>c.w));
 // Infinite orthographic rays with physical metres along unit direction.
 function slab(o,n,c){let a=-Infinity,b=Infinity;
  for(let k=0;k<3;k++){
   if(Math.abs(n[k])<1e-12){if(o[k]<c.lo[k]||o[k]>=c.hi[k])return 0;continue}
   let p=(c.lo[k]-o[k])/n[k],q=(c.hi[k]-o[k])/n[k];if(p>q)[p,q]=[q,p];a=Math.max(a,p);b=Math.min(b,q);if(b<=a)return 0;
  }return Math.max(0,b-a);
 }
 const unit={lo:[0,0,0],hi:[1,1,1]};
 ck(slab([.5,.5,0],[0,0,1],unit)===1,"unit slab");
 ck(slab([1,.5,0],[0,0,1],unit)===0,"half open parallel edge");
 ck(Math.abs(slab([0,0,0],norm([1,1,1]),unit)-Math.sqrt(3))<1e-12,"diagonal slab");
 function project(n,u,v,S){
  const mass=new Float64Array(N*N),bbox=new Uint8Array(N*N);
  const xys=Array.from({length:N},(_,i)=>Array.from({length:S},(_,j)=>edge+(i+(j+.5)/S)*step));
  for(const c of cells){
   const xy=[];for(let i=0;i<8;i++){const p=sub(c.lo.map((a,k)=>i&(1<<k)?c.hi[k]:a),center);xy.push([dot(p,u),dot(p,v)]);}
   const lo=[0,1].map(k=>Math.min(...xy.map(p=>p[k]))),hi=[0,1].map(k=>Math.max(...xy.map(p=>p[k])));
   ck(lo.every(a=>a>edge+2*step)&&hi.every(a=>a<edge+(N-2)*step),"projection padding");
   const l=lo.map(a=>Math.floor((a-edge)/step)),r=hi.map(a=>Math.floor((a-edge)/step));
   for(let y=l[1];y<=r[1];y++)for(let x=l[0];x<=r[0];x++){
    const idx=y*N+x;bbox[idx]=1;
    let s=0;for(const sy of xys[y])for(const sx of xys[x]){
     const o=center.map((a,k)=>a+sx*u[k]+sy*v[k]);s+=slab(o,n,c);
    }
    mass[idx]+=s*c.density*step*step/(S*S);
   }
  }return {mass,bbox};
 }
 // Screen-space convolution models a postprocess filter, not a physical PSF.
 function blur(a){const out=new Float64Array(a.length),k=[1,4,6,4,1];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){let val=a[y*N+x]/256;if(!val)continue;
   for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){if(x+i>=0&&x+i<N&&y+j>=0&&y+j<N)out[(y+j)*N+x+i]+=val*k[i+2]*k[j+2];}
  }return out;
 }
 function analyticTop(){const a=new Float64Array(N*N);
  for(const c of cells)for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const px=center[0]+edge+x*step,py=center[1]+edge+y*step;
   const overlap=(p,k)=>Math.max(0,Math.min(p+step,c.hi[k])-Math.max(p,c.lo[k]));
   a[y*N+x]+=overlap(px,0)*overlap(py,1)*(c.hi[2]-c.lo[2])*c.density;
  }return a;
 }
 const views=[["top",[0,0,1],[1,0,0],[0,1,0]],["side",[0,1,0],[1,0,0],[0,0,-1]],["oblique",norm([1,-1,.7])]];
 const metrics=[], images=[];
 for(let [name,n,u,v] of views){
  if(!u){u=norm(cross([0,0,1],n));v=cross(n,u)}
  ck(Math.abs(dot(n,u))+Math.abs(dot(n,v))+Math.abs(dot(u,v))<1e-12,"orthogonal");
  const coarse=project(n,u,v,4),fine=project(n,u,v,8),a=fine.mass,b=fine.bbox,sm=blur(a);
  const l1=(p,q)=>sum(p.map((x,i)=>Math.abs(x-q[i])));
  const aSum=sum(a),smSum=sum(sm),masked=sm.map((x,i)=>a[i]>1e-12?x:0),keep=sum(masked);
  ck(Math.abs(aSum-total)/total<.02,"projection approximate conservation");
  ck(Math.abs(smSum-aSum)<1e-8,"blur conservation");
  ck(a.every((x,i)=>x<=1e-12||b[i]),"bbox covers samples");
  const maskedNorm=masked.map(x=>x*aSum/keep);
  ck(Math.abs(sum(maskedNorm)-aSum)<1e-8,"masked mass conservation");
  const outside=sm.map((x,i)=>b[i]?0:x),zero=sm.map((x,i)=>a[i]>1e-12?0:x);
  const unsupportedMass=sum(outside),sampleZeroMass=sum(zero);
  ck(unsupportedMass>0&&sampleZeroMass>=unsupportedMass-1e-9,"definite leakage");
  const m={view:name,reference_mass:aSum,relative_mass_error:(aSum-total)/total,coarse_fine_l1_over_total:l1(coarse.mass,a)/total,
   support_pixels:a.filter(x=>x>1e-12).length,blur_definitely_unsupported_pixels:outside.filter(x=>x>1e-12).length,
   blur_definitely_unsupported_mass_fraction:unsupportedMass/aSum,blur_sample_zero_mass_fraction:sampleZeroMass/aSum,
   masked_blur_l1_over_total:l1(maskedNorm,a)/aSum,unmasked_blur_l1_over_total:l1(sm,a)/aSum};
  if(name==="top"){m.analytic_top_l1_over_total=l1(analyticTop(),a)/total;ck(m.analytic_top_l1_over_total<1e-10,"independent analytic top");}
  metrics.push(m);if(name==="oblique")images.push(a,sm,maskedNorm,outside);
 }
 // SVG is the numerical oblique projection, not a generated anatomical shape.
 const max=Math.max(...images[0]), labels=["World-space voxel integral","Screen blur","Blur + sampled mask + normalize","Definite unsupported blur"];
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="355" viewBox="0 0 1040 355"><rect width="1040" height="355" fill="#121921"/><g fill="#e6edf3" font-family="sans-serif"><text x="20" y="28" font-size="21">Wavesense | oblique projection support audit</text><text x="20" y="49" font-size="13">500 actual synthetic candidate voxels; projected integrated heuristic weight, not opacity or occupancy.</text>';
 for(let p=0;p<4;p++){const ox=20+p*255,oy=84,scale=3;svg+=`<text x="${ox}" y="73" font-size="12">${labels[p]}</text><rect x="${ox}" y="${oy}" width="240" height="240" fill="#27313c"/>`;
  // Quantized colors for legibility; all panels share the same scale.
  const paths=Array.from({length:16},()=>"");
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const val=images[p][y*N+x];if(val<=1e-12)continue;const q=Math.min(15,Math.max(1,Math.ceil(15*val/max)));paths[q]+= `M${ox+x*scale} ${oy+(N-1-y)*scale}h3v3h-3z`;}
  for(let q=1;q<16;q++)if(paths[q])svg+=`<path d="${paths[q]}" fill="hsl(${p===3?32:190},80%,${20+q*3}%)"/>`;
 }
 svg+='<text x="20" y="343" font-size="12">Dark grey: no projected candidate contribution, not verified free space. Orange: outside every projected voxel bounding rectangle.</text></g></svg>';
 return {stats:{scope:"synthetic orthographic pixel-integrated voxel projection; no calibrated probabilities, perspective, Gaussian shader or GPU benchmark",fixture_blob:"7616ec27b85c8f5e34aa94b3acbbf8057332ead0",inherited_seed:93261,known_cells:cells.length,clipped_cells:cells.filter(c=>c.hi.some((a,i)=>a-c.lo[i]<h-1e-10)).length,source_weight_sum:total,pixels_per_view:N*N,screen_pixel_m:step,subsamples_per_axis:[4,8],checks,metrics},svg};
}
const raw=readFileSync(new URL('./frame.ndjson',import.meta.url));
if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!=='7616ec27b85c8f5e34aa94b3acbbf8057332ead0')throw Error('fixture blob');
const r=experiment(JSON.parse(raw));
console.log(JSON.stringify(r.stats,null,2));
if(process.argv.includes('--export'))writeFileSync(new URL('./projection-support-audit.svg',import.meta.url),r.svg);
