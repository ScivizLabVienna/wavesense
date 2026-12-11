// Synthetic depth-slab projection and support-volume audit. No hardware data.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
function audit(frame,now=()=>Date.now()){
const dims=[29,29,8],room=[10,10,2.8],h=.35,K=6728;
let checks=0;const ck=(ok,msg)=>{checks++;if(!ok)throw Error(msg)};
const sum=a=>a.reduce((s,x)=>s+x,0),decode=id=>[Math.floor(id/232),Math.floor(id/8)%29,id%8];
// Integer millimetres for geometry, convert overlap lengths to metres.
const mm=[10000,10000,2800],lo=i=>i*350,hi=(a,i)=>Math.min((i+1)*350,mm[a]),ov=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
ck(frame.source==='synthetic_radar_inference'&&frame.value==='heuristic_evidence_milli'&&frame.unknown==='unlisted_cells_unknown'&&frame.grid_m===h&&JSON.stringify(frame.dims)===JSON.stringify(dims),'metadata');
const cells=[],seen=new Set();
for(const [x,y,mask,...scores] of frame.columns){
 ck(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<29&&y>=0&&y<29&&Number.isInteger(mask)&&mask>0&&mask<=255,'column');
 let j=0;for(let z=0;z<8;z++)if(mask&(1<<z)){const id=(x*29+y)*8+z,w=scores[j++];ck(!seen.has(id)&&Number.isInteger(w)&&w>=0&&w<=1000,'candidate');seen.add(id);cells.push({id,w})}ck(j===scores.length,'mask');
}
ck(cells.length===500,'fixture count');
const views=[
{name:'top',a:0,b:1,c:2,start:[0,0],end:[10000,10000],size:[60,60],cuts:[0,413,1197,2081,2800]},
{name:'front_padded',a:0,b:2,c:1,start:[-337,-123],end:[10431,2987],size:[61,37],cuts:[-300,1777,5133,8021,10300]},
{name:'side_crop',a:1,b:2,c:0,start:[1703,223],end:[9027,2651],size:[53,41],cuts:[0,2123,5555,9103,10000]}];
function length(a,i,v,k,j){const N=v.size[k],s=v.start[k],span=v.end[k]-s;return ov(lo(i)*N,hi(a,i)*N,s*N+j*span,s*N+(j+1)*span)/N/1000}
function prepare(v){return [v.a,v.b].map((a,k)=>Array.from({length:dims[a]},(_,i)=>Array.from({length:v.size[k]},(_,j)=>[j,length(a,i,v,k,j)]).filter(x=>x[1]>0)))}
function arrays(v,z0,z1){
 const [W,H]=v.size,n=W*H,domain=new Float64Array(n),volume=new Float64Array(n),mass=new Float64Array(n),zero=new Float64Array(n),sx=v.end[0]-v.start[0],sy=v.end[1]-v.start[1],dz=ov(0,mm[v.c],z0,z1)/1000;
 for(let j=0;j<H;j++)for(let i=0;i<W;i++)domain[j*W+i]=ov(0,mm[v.a]*W,v.start[0]*W+i*sx,v.start[0]*W+(i+1)*sx)/W/1000*ov(0,mm[v.b]*H,v.start[1]*H+j*sy,v.start[1]*H+(j+1)*sy)/H/1000*dz;
 return {domain,volume,mass,zero};
}
function project(input,v,t,z0,z1){
 const o=arrays(v,z0,z1),[W,H]=v.size,A=dims[v.a],B=dims[v.b],m=new Float64Array(A*B),d=new Float64Array(A*B),z=new Float64Array(A*B),active=new Uint8Array(K);
 for(const {id,w} of input){
  if(!Number.isInteger(id)||id<0||id>=K||active[id]||!Number.isInteger(w)||w<0||w>1000)throw Error('candidate');active[id]=1;
  const q=decode(id),a=q[v.a],b=q[v.b],c=q[v.c],k=b*A+a,depth=ov(lo(c),hi(v.c,c),z0,z1)/1000,area=(hi(v.a,a)-lo(a))*(hi(v.b,b)-lo(b))/1e6;
  m[k]+=w/1000*depth/((hi(v.c,c)-lo(c))/1000)/area;d[k]+=depth;if(w===0)z[k]+=depth;
 }
 for(let b=0;b<B;b++)for(let a=0;a<A;a++){const k=b*A+a;if(!d[k])continue;
  for(const [i,dx] of t[0][a])for(const [j,dy] of t[1][b]){const p=j*W+i,area=dx*dy;o.mass[p]+=m[k]*area;o.volume[p]+=d[k]*area;o.zero[p]+=z[k]*area}
 }return o;
}
// Direct candidate-by-candidate reference without depth grouping or cached tables.
function ref(input,v,z0,z1){
 const o=arrays(v,z0,z1),[W,H]=v.size;let expectedMass=0,expectedVolume=0;
 for(const {id,w} of input){
  const q=decode(id),a=q[v.a],b=q[v.b],c=q[v.c],x=lo(a),X=hi(v.a,a),y=lo(b),Y=hi(v.b,b),z=lo(c),Z=hi(v.c,c),depth=ov(z,Z,z0,z1)/1000,cv=(X-x)*(Y-y)*(Z-z)/1e9;if(!depth)continue;
  const clipped=ov(x,X,v.start[0],v.end[0])*ov(y,Y,v.start[1],v.end[1])*depth/1e6;expectedVolume+=clipped;expectedMass+=w/1000*clipped/cv;
  for(let j=0;j<H;j++){const dy=length(v.b,b,v,1,j);if(!dy)continue;
   for(let i=0;i<W;i++){const dx=length(v.a,a,v,0,i);if(!dx)continue;const p=j*W+i,vol=dx*dy*depth;o.volume[p]+=vol;o.mass[p]+=w/1000*vol/cv;if(w===0)o.zero[p]+=vol}
  }
 }return {...o,expectedMass,expectedVolume};
}
const seed=519231;let state=seed;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
const variants=[['fixture',cells],['absent',[]],['known_zero',cells.map(c=>({...c,w:0}))],['full_grid_stress',Array.from({length:K},(_,id)=>({id,w:id%1001}))],['rescore_stress',cells.filter(()=>rand()<.5).map(c=>({...c,w:Math.floor(rand()*1001)}))]];
const metrics=[],timings=[],panels=[];let worstMassL1=0,worstVolumeL1=0,maxPartitionMass=0,maxPartitionVolume=0;
for(const v of views){
 const t=prepare(v),ranges=[[v.cuts[0],v.cuts.at(-1)],...v.cuts.slice(1).map((end,i)=>[v.cuts[i],end])];
 for(const [name,input] of variants){
  const outputs=[];
  for(const [z0,z1] of ranges){
   const a=project(input,v,t,z0,z1),b=ref(input,v,z0,z1);outputs.push(a);
   let lm=0,lv=0,positive=0,partial=0,quarter=0,unlisted=0,outside=0,knownZeroOnly=0,knownZeroPixels=0;
   for(let i=0;i<a.mass.length;i++){
    const D=a.domain[i],V=a.volume[i],M=a.mass[i],Z=a.zero[i];
    ck(Number.isFinite(M)&&M>=0&&V>=0&&Z>=0,'nonnegative');ck(V<=D+1e-12&&Z<=V+1e-12,'volume bounds');
    ck(Math.abs(Z-b.zero[i])<1e-12,'zero-score volume');ck((V>0)===(b.volume[i]>0)&&(M>0)===(b.mass[i]>0),'positive support');
    if(name==='full_grid_stress')ck(Math.abs(V-D)<1e-12,'full grid covers room');
    lm+=Math.abs(M-b.mass[i]);lv+=Math.abs(V-b.volume[i]);
    if(!D)outside++;else if(!V)unlisted++;if(Z>0)knownZeroPixels++;if(V>0&&M===0)knownZeroOnly++;
    if(M>0){positive++;if(V<D-1e-12)partial++;if(V/D<=.25+1e-12)quarter++}
   }
   const mass=sum(a.mass),vol=sum(a.volume),domain=sum(a.domain);
   ck(Math.abs(mass-b.expectedMass)<1e-8,'crop mass');ck(Math.abs(vol-b.expectedVolume)<1e-8,'crop volume');ck(lm<1e-10*Math.max(1,mass)&&lv<1e-10*Math.max(1,vol),'direct reference');
   worstMassL1=Math.max(worstMassL1,lm/Math.max(1,mass));worstVolumeL1=Math.max(worstVolumeL1,lv/Math.max(1,vol));
   if(name==='fixture'){metrics.push({view:v.name,depth_mm:[z0,z1],mass,support_volume_m3:vol,in_room_prism_m3:domain,positive_pixels:positive,positive_partial:partial,positive_at_most_quarter:quarter,unlisted_pixels:unlisted,outside_pixels:outside});if(v.name==='top')panels.push({a,z0,z1,W:v.size[0]})}
   if(name==='known_zero')ck(knownZeroOnly===knownZeroPixels&&mass===0,'known-zero separate');if(name==='absent')ck(vol===0&&mass===0&&knownZeroPixels===0,'unknown distinct');
  }
  for(let i=0;i<outputs[0].mass.length;i++){
   const dm=Math.abs(outputs[0].mass[i]-outputs.slice(1).reduce((s,x)=>s+x.mass[i],0)),dv=Math.abs(outputs[0].volume[i]-outputs.slice(1).reduce((s,x)=>s+x.volume[i],0));
   ck(dm<1e-10&&dv<1e-12,'slice partition');maxPartitionMass=Math.max(maxPartitionMass,dm);maxPartitionVolume=Math.max(maxPartitionVolume,dv);
  }
 }
 const loops=200;for(let i=0;i<10;i++)project(cells,v,t,...ranges[0]);
 let start=now(),checksum=0;for(let i=0;i<loops;i++){const a=project(cells,v,t,...ranges[0]);checksum+=sum(a.mass)+sum(a.volume)}const projectMs=now()-start;
 const a=project(cells,v,t,...ranges[0]);let bytecheck=0;start=now();
 const prism=(v.end[0]-v.start[0])/v.size[0]*(v.end[1]-v.start[1])/v.size[1]*(ranges[0][1]-ranges[0][0])/1e9;
 for(let j=0;j<loops;j++){const buf=new ArrayBuffer(a.mass.length*16),dv=new DataView(buf);for(let i=0;i<a.mass.length;i++){
  dv.setFloat32(i*16,a.mass[i],true);dv.setFloat32(i*16+4,a.domain[i]?a.volume[i]/a.domain[i]:0,true);dv.setFloat32(i*16+8,a.domain[i]?a.zero[i]/a.domain[i]:0,true);dv.setFloat32(i*16+12,a.domain[i]/prism,true)
 }bytecheck+=dv.byteLength}const serializeMs=now()-start;
 ck(checksum>0&&bytecheck>0,'benchmark');timings.push({view:v.name,loops,project_ms:projectMs,serialize_ms:serializeMs,bytes_per_image:a.mass.length*16,checksum,bytecheck});
}
const v=views[0],t=prepare(v);for(const input of [[cells[0],cells[0]],[{id:-1,w:1}],[{id:K,w:1}],[{id:0,w:1001}],[{id:0,w:NaN}]]){
 let failed=false;try{project(input,v,t,0,2800)}catch{failed=true}ck(failed,'invalid input');
}
const max=Math.max(...panels.flatMap(p=>Array.from(p.a.mass)));
let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="476" viewBox="0 0 1000 476"><rect width="1000" height="476" fill="#141820"/><g font-family="sans-serif" fill="#eee" font-size="12"><text x="15" y="23" font-size="17">Wavesense | synthetic exported voxel evidence and support coverage</text><text x="15" y="43">Not hardware data. Unlisted volume is unknown; coverage is not occupancy probability.</text>';
for(let k=0;k<panels.length;k++){const {a,z0,z1,W}=panels[k],x=20+k*195;
 svg+='<text x="'+x+'" y="66">'+z0+'–'+z1+' mm depth</text>';
 for(let i=0;i<a.mass.length;i++){if(!a.volume[i])continue;const px=x+(i%W)*3,py=Math.floor(i/W)*3,m=Math.round(255*Math.sqrt(a.mass[i]/max)),c=Math.round(255*Math.min(1,a.volume[i]/a.domain[i]));svg+='<rect x="'+px+'" y="'+(73+py)+'" width="3" height="3" fill="rgb('+m+','+Math.round(m*.72)+',30)"/><rect x="'+px+'" y="'+(278+py)+'" width="3" height="3" fill="rgb(25,'+c+','+c+')"/>'}
}
svg+='<text x="20" y="269">Integrated heuristic score (common sqrt display scale above) | support coverage fraction below (linear)</text><text x="20" y="471">Dark background = no exported support. Depth slabs partition full view; no interpolation or anatomical prior.</text></g></svg>';
return {deterministic:{scope:'synthetic score and exported-support volume; not occupancy',fixture_blob:'7616ec27b85c8f5e34aa94b3acbbf8057332ead0',inherited_seed:93261,stress_seed:seed,checks,worstMassL1,worstVolumeL1,maxPartitionMass,maxPartitionVolume,metrics},timings,svg};
}
const raw=readFileSync(new URL('./frame.ndjson',import.meta.url));
if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!=='7616ec27b85c8f5e34aa94b3acbbf8057332ead0')throw Error('fixture blob');
const {svg,...result}=audit(JSON.parse(raw),()=>performance.now());
if(process.argv.includes('--export'))writeFileSync(new URL('./slab-coverage-audit.svg',import.meta.url),svg);
console.log(JSON.stringify(result,null,2));
