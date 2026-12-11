import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function perspectiveAudit(frame){
 let checks=0;const ck=(c,m)=>{checks++;if(!c)throw Error(m)};
 const sum=a=>a.reduce((s,x)=>s+x,0),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),sub=(a,b)=>a.map((x,i)=>x-b[i]),unit=a=>a.map(x=>x/Math.hypot(...a)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const room=[10,10,2.8],h=.35,N=96,cells=[],seen=new Set();
 ck(frame.source==="synthetic_radar_inference"&&frame.value==="heuristic_evidence_milli"&&frame.unknown==="unlisted_cells_unknown"&&frame.grid_m===h,"fixture semantics");
 for(const [x,y,mask,...scores] of frame.columns){
  ck([x,y,mask].every(Number.isInteger)&&x>=0&&x<29&&y>=0&&y<29&&mask>0&&mask<=255&&!seen.has(x+","+y),"column");
  seen.add(x+","+y);let j=0;
  for(let z=0;z<8;z++)if(mask&(1<<z)){
   const score=scores[j++];ck(Number.isInteger(score)&&score>0&&score<=1000,"score");
   const lo=[x,y,z].map(i=>i*h),hi=lo.map((a,i)=>Math.min(a+h,room[i])),vol=hi.reduce((s,a,i)=>s*(a-lo[i]),1);
   ck(vol>0,"volume");cells.push({lo,hi,w:score/1000,d:score/1000/vol});
  }ck(j===scores.length,"mask");
 }
 ck(cells.length===500&&seen.size===87,"fixture size");const total=sum(cells.map(c=>c.w));
 // t is axial camera depth, not Euclidean distance. Return half-open box intersection.
 function slab(o,r,c){let a=0,b=Infinity;for(let i=0;i<3;i++){if(Math.abs(r[i])<1e-14){if(o[i]<c.lo[i]||o[i]>=c.hi[i])return null;continue}let l=(c.lo[i]-o[i])/r[i],u=(c.hi[i]-o[i])/r[i];if(l>u)[l,u]=[u,l];a=Math.max(a,l);b=Math.min(b,u);if(b<=a)return null;}return [a,b]}
 const box={lo:[-1,-1,2],hi:[1,1,3]};
 ck(JSON.stringify(slab([0,0,0],[0,0,1],box))==="[2,3]","axial slab");
 ck(slab([0,0,0],[1,0,1],box)===null,"miss");
 // Independent exact frustum volume: square slope interval [-.2,.2]^2, z=2..3.
 const frustum=.4*.4*(27-8)/3;ck(Math.abs(frustum-1.0133333333333334)<1e-14,"frustum analytic");
 const cameras=[{name:"overhead",eye:[5,5,12],aim:[5,5,1.4],up:[0,1,0],extent:1},
 {name:"oblique-near",eye:[5,-2,4.5],aim:[5,5,1.4],up:[0,0,1],extent:1.6},
 {name:"oblique-far",eye:[5,-16,10.7],aim:[5,5,1.4],up:[0,0,1],extent:1.6}];
 function run(cam,S){
  const {eye,aim,extent}=cam,n=unit(sub(aim,eye)),u=unit(cross(n,cam.up)),v=cross(u,n),dx=2*extent/N;
  ck(Math.abs(dot(n,u))+Math.abs(dot(n,v))+Math.abs(dot(u,v))<1e-12,"camera basis");
  const mass=new Float64Array(N*N),line=new Float64Array(N*N),center=new Float64Array(N*N),cm=[],cl=[],cc=[];
  const weight=dx*dx/(S*S);
  for(const c of cells){
   let a=0,b=0,d=0;const p=[];
   for(let j=0;j<8;j++){const q=sub(c.lo.map((x,i)=>j&(1<<i)?c.hi[i]:x),eye),t=dot(q,n);ck(t>0,"front");p.push([dot(q,u)/t,dot(q,v)/t]);}
   const l=[0,1].map(i=>Math.min(...p.map(q=>q[i]))),r=[0,1].map(i=>Math.max(...p.map(q=>q[i])));
   ck(l.every(x=>x>-extent)&&r.every(x=>x<extent),"no frustum clipping");
   const low=l.map(x=>Math.floor((x+extent)/dx)),high=r.map(x=>Math.floor((x+extent)/dx));
   const mid=c.lo.map((x,i)=>(x+c.hi[i])/2),t0=dot(sub(mid,eye),n);
   for(let y=low[1];y<=high[1];y++)for(let x=low[0];x<=high[0];x++){
    let ma=0,li=0,ce=0;
    for(let j=0;j<S;j++)for(let i=0;i<S;i++){
     const sx=-extent+(x+(i+.5)/S)*dx,sy=-extent+(y+(j+.5)/S)*dx;
     const ray=n.map((a,k)=>a+sx*u[k]+sy*v[k]),hit=slab(eye,ray,c);
     if(!hit)continue;const [p,q]=hit,len=q-p;
     // Volume Jacobian is t^2 for orthonormal pinhole slope coordinates.
     ma+=len*(p*p+p*q+q*q)/3;
     li+=len*Math.hypot(1,sx,sy);
     ce+=len*t0*t0;
    }
    const idx=y*N+x,k=c.d*weight;
    mass[idx]+=ma*k;line[idx]+=li*k;center[idx]+=ce*k;
    a+=ma*k;b+=li*k;d+=ce*k;
   }cm.push(a);cl.push(b);cc.push(d);
  }return {mass,line,center,cm,cl,cc};
 }
 const l1=(a,b)=>sum(a.map((x,i)=>Math.abs(x-b[i]))),weights=cells.map(c=>c.w),normalize=a=>a.map(x=>x*total/sum(a));
 const metrics=[],panels=[];
 for(const cam of cameras){
  const coarse=run(cam,4),fine=run(cam,8),ref=run(cam,16);
  ck(Math.abs(sum(ref.mass)-total)/total<.01,"reference mass approximate");
  ck(Math.abs(sum(ref.mass)-sum(ref.cm))<1e-8,"pixel/cell agreement");
  ck(Math.abs(sum(ref.line)-sum(ref.cl))<1e-8,"line/cell agreement");
  const refNorm=normalize(ref.mass),lineNorm=normalize(ref.line),centerNorm=normalize(ref.center);
  const cNorm=normalize(ref.cl);
  ck(Math.abs(sum(lineNorm)-total)<1e-8,"normalization");
  const support=ref.mass.filter(x=>x>0).length;
  ck(ref.mass.every((x,i)=>(x>0)===(ref.line[i]>0)),"identical ray support");
  const errs=cNorm.map((x,i)=>x/weights[i]-1);
  const m={camera:cam.name,extent:cam.extent,source_total:total,reference_total:sum(ref.mass),
   reference_relative_mass_error:(sum(ref.mass)-total)/total,
   reference_per_cell_l1_over_total:l1(ref.cm,weights)/total,
   coarse4_pixel_l1_vs16_over_total:l1(coarse.mass,ref.mass)/total,
   fine8_pixel_l1_vs16_over_total:l1(fine.mass,ref.mass)/total,
   line_global_normalized_pixel_l1_over_total:l1(lineNorm,refNorm)/total,
   line_global_normalized_cell_l1_over_total:l1(cNorm,weights)/total,
   line_cell_relative_error_min:Math.min(...errs),line_cell_relative_error_max:Math.max(...errs),
   center_depth_squared_pixel_l1_over_total:l1(centerNorm,refNorm)/total,
   center_depth_squared_cell_l1_over_total:l1(normalize(ref.cc),weights)/total,
   support_pixels:support};
  metrics.push(m);
  if(cam.name==="oblique-near")panels.push(refNorm,lineNorm,centerNorm,lineNorm.map((x,i)=>x-refNorm[i]));
 }
 const max=Math.max(...panels[0],...panels[1],...panels[2]),emax=Math.max(...panels[3].map(Math.abs));
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="340" viewBox="0 0 1040 340"><rect width="1040" height="340" fill="#121921"/><g fill="#e6edf3" font-family="sans-serif"><text x="20" y="25" font-size="20">Wavesense | perspective evidence mass audit</text><text x="20" y="45" font-size="13">500 synthetic radar candidates; near oblique camera; shared weight scale, not physical occupancy.</text>';
 const names=["Frustum volume reference","Ray integral (normalized)","Center depth squared","Ray minus reference (signed)"];
 for(let p=0;p<4;p++){const ox=20+p*255,oy=80,sc=2.5;
  svg+=`<text x="${ox}" y="69" font-size="12">${names[p]}</text><rect x="${ox}" y="${oy}" width="240" height="240" fill="#27313c"/>`;
  const paths=Array.from({length:31},()=> "");
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const z=panels[p][y*N+x];if(Math.abs(z)<1e-12)continue;const q=Math.min(15,Math.max(1,Math.ceil(15*Math.abs(z)/(p===3?emax:max))))*(z<0?-1:1)+15;paths[q]+=`M${ox+x*sc} ${oy+(N-1-y)*sc}h2.5v2.5h-2.5z`;}
  for(let q=0;q<31;q++)if(paths[q])svg+=`<path d="${paths[q]}" fill="hsl(${p===3?(q<15?28:215):190},80%,${20+Math.abs(q-15)*3}%)"/>`;
 }svg+='<text x="20" y="334" font-size="11">Grey = no sampled contribution, not free space. Difference panel: orange negative, blue positive, independent magnitude scale.</text></g></svg>';
 return {stats:{scope:"synthetic perspective projection; integrated heuristic weight, not opacity or occupancy",fixture_blob:"7616ec27b85c8f5e34aa94b3acbbf8057332ead0",inherited_seed:93261,cells:cells.length,columns:seen.size,pixels:N*N,subsamples:[4,8,16],cameras,checks,metrics},svg};
}
const raw=readFileSync(new URL('./frame.ndjson',import.meta.url));
if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!=='7616ec27b85c8f5e34aa94b3acbbf8057332ead0')throw Error('fixture blob');
const r=perspectiveAudit(JSON.parse(raw));
console.log(JSON.stringify(r.stats,null,2));
if(process.argv.includes('--export'))writeFileSync(new URL('./perspective-mass-audit.svg',import.meta.url),r.svg);
