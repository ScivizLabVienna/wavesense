// Exact viewport rebinning from voxel-aligned projected columns; synthetic only.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
function audit(frame,now=()=>Date.now()){
 const dims=[29,29,8],room=[10000,10000,2800],cells=[],seen=new Set();let checks=0;
 const ck=(ok,msg)=>{checks++;if(!ok)throw Error(msg)};
 const ov=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c)),sum=a=>a.reduce((s,x)=>s+x,0);
 ck(frame.source==='synthetic_radar_inference'&&frame.value==='heuristic_evidence_milli'&&frame.unknown==='unlisted_cells_unknown'&&frame.grid_m===.35&&JSON.stringify(frame.dims)===JSON.stringify(dims)&&frame.acquisition_ns===null,'fixture metadata');
 for(const [x,y,mask,...scores] of frame.columns){ck(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<29&&y>=0&&y<29&&Number.isInteger(mask)&&mask>0&&mask<=255,'column');let n=0;for(let z=0;z<8;z++)if(mask&(1<<z)){const id=(x*29+y)*8+z,w=scores[n++];ck(!seen.has(id)&&Number.isInteger(w)&&w>=0&&w<=1000,'cell');seen.add(id);cells.push({q:[x,y,z],w});}ck(n===scores.length,'scores');}ck(cells.length===500,'count');
 const native=a=>Array.from({length:dims[a]+1},(_,i)=>Math.min(350*i,room[a])), uniform=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
 const blank=(X,Y)=>({X,Y,W:X.length-1,H:Y.length-1,C:Array.from({length:4},()=>new Float64Array((X.length-1)*(Y.length-1)))});
 function direct(input,axes,X,Y,lo,hi){
  const [a,b,c]=axes,out=blank(X,Y),[M,S,Z,D]=out.C;const dzRoom=ov(lo,hi,0,room[c]);
  for(let j=0;j<out.H;j++)for(let i=0;i<out.W;i++)D[j*out.W+i]=ov(X[i],X[i+1],0,room[a])*ov(Y[j],Y[j+1],0,room[b])*dzRoom/1e9;
  for(const {q,w} of input){
   const l=q.map(i=>350*i),h=l.map((v,k)=>Math.min(v+350,room[k])),dz=ov(l[c],h[c],lo,hi);if(!dz)continue;
   const V=(h[0]-l[0])*(h[1]-l[1])*(h[2]-l[2]);
   for(let j=0;j<out.H;j++){const dy=ov(Y[j],Y[j+1],l[b],h[b]);if(!dy)continue;for(let i=0;i<out.W;i++){const dx=ov(X[i],X[i+1],l[a],h[a]);if(!dx)continue;const k=j*out.W+i,v=dx*dy*dz;M[k]+=w/1000*v/V;S[k]+=v/1e9;if(!w)Z[k]+=v/1e9;}}
  }return out;
 }
 function nativeSlab(input,axes,lo,hi){
  const [a,b,c]=axes,X=native(a),Y=native(b),out=blank(X,Y),[M,S,Z,D]=out.C,d=ov(lo,hi,0,room[c]);
  for(let j=0;j<out.H;j++)for(let i=0;i<out.W;i++)D[j*out.W+i]=(X[i+1]-X[i])*(Y[j+1]-Y[j])*d/1e9;
  for(const {q,w} of input){const i=q[a],j=q[b],l=q[c]*350,h=Math.min(l+350,room[c]),dz=ov(l,h,lo,hi),k=j*out.W+i;
   const v=(X[i+1]-X[i])*(Y[j+1]-Y[j])*dz/1e9;M[k]+=w/1000*dz/(h-l);S[k]+=v;if(!w)Z[k]+=v;
  }return out;
 }
 // Piecewise-constant projected density: exactly valid on native columns, only an approximation on coarsened columns.
 function rebin(src,X,Y){
  const out=blank(X,Y);
  const links=(E,F)=>Array.from({length:E.length-1},(_,i)=>{const a=[];for(let j=0;j<F.length-1;j++){const d=ov(E[i],E[i+1],F[j],F[j+1]);if(d>0)a.push([j,d/(E[i+1]-E[i])]);}return a;});
  const lx=links(src.X,X),ly=links(src.Y,Y);
  for(let j=0;j<src.H;j++)for(let i=0;i<src.W;i++){const k=j*src.W+i;for(const [v,fy] of ly[j])for(const [u,fx] of lx[i]){const p=v*out.W+u,t=fx*fy;for(let c=0;c<4;c++)out.C[c][p]+=src.C[c][k]*t;}}
  return out;
 }
 function coarse(src){const E=a=>a.filter((_,i)=>i%2===0||i===a.length-1);return rebin(src,E(src.X),E(src.Y));}
 function pack(out){const b=new ArrayBuffer(out.W*out.H*16),v=new DataView(b);for(let i=0;i<out.W*out.H;i++)for(let c=0;c<4;c++)v.setFloat32(16*i+4*c,out.C[c][i],true);return b;}
 const seed=821411;let state=seed;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const variants=[['fixture',cells],['absent',[]],['zero',cells.map(c=>({...c,w:0}))],['weak',cells.filter(()=>rand()<.4).map(c=>({...c,w:1}))],['full',Array.from({length:6728},(_,id)=>({q:[Math.floor(id/232),Math.floor(id/8)%29,id%8],w:id%1001}))]];
 let cases=0,maxError=0,maxTotal=0,positiveMismatch=0,floatLost=0;const findings=[],timings=[];
 for(const [name,axes] of [['top',[0,1,2]],['front',[0,2,1]],['side',[1,2,0]]]){
  const [a,b,c]=axes,A=room[a],B=room[b],R=room[c];
  const windows=[[0,A,0,B,61,37],[-321,A+483,-123,B+271,53,41],[A*.171,A*.903,B*.079,B*.947,47,39],[A*.41,A*.46,B*.36,B*.44,31,29],[A-300,A+100,B-300,B+100,23,21]];
  for(let i=0;i<3;i++){const x=rand()*A,y=rand()*B;windows.push([x,Math.min(A+50,x+A*.15),y,Math.min(B+50,y+B*.21),19+i,17+i]);}
  const slabs=[[0,R],[100,R-100],[349,351],[R-1,R],[-20,0]];
  for(const [variant,input] of variants)for(const [lo,hi] of slabs){
   const n=nativeSlab(input,axes,lo,hi),p=coarse(n),q=coarse(p);
   for(let k=0;k<windows.length;k++){
    const [x0,x1,y0,y1,W,H]=windows[k],X=uniform(x0,x1,W),Y=uniform(y0,y1,H);
    const ref=direct(input,axes,X,Y,lo,hi),r=rebin(n,X,Y),s=rebin(p,X,Y),t=rebin(q,X,Y);cases++;
    const bytes=new DataView(pack(r));
    for(let c=0;c<4;c++){const e=Math.abs(sum(r.C[c])-sum(ref.C[c]));maxTotal=Math.max(maxTotal,e);ck(e<1e-8,'total');
     for(let i=0;i<W*H;i++){const v=r.C[c][i],u=ref.C[c][i],e=Math.abs(v-u);maxError=Math.max(e,maxError);ck(e<1e-9,'pixel reference');if((v>0)!==(u>0))positiveMismatch++;const f=bytes.getFloat32(i*16+c*4,true);if(v>0&&f===0)floatLost++;}
    }
    for(let i=0;i<W*H;i++){const [m,s,z,d]=r.C.map(a=>a[i]);ck(z<=s+1e-10&&s<=d+1e-10&&m>=0,'volume');if(variant==='absent')ck(m===0&&s===0&&z===0,'absent');if(variant==='zero')ck(m===0&&s===z,'zero');if(variant==='full')ck(Math.abs(s-d)<1e-9,'full');}
    if(variant==='fixture'&&lo===0&&hi===R&&k<5){
     const score=(out)=>{const base=sum(ref.C[0]);let l1=0,falsePixels=0,miss=0,unsupported=0,maxCoverage=0,domainError=0;for(let i=0;i<W*H;i++){const a=ref.C[0][i],b=out.C[0][i];l1+=Math.abs(a-b);if(a===0&&b>0){falsePixels++;unsupported+=b;}if(a>0&&b===0)miss++;const d=ref.C[3][i],e=out.C[3][i];domainError+=Math.abs(d-e);if(d>0&&e>0)maxCoverage=Math.max(maxCoverage,Math.abs(ref.C[1][i]/d-out.C[1][i]/e));}return {relative_l1:base?l1/base:null,unsupported_pixels:falsePixels,missing_pixels:miss,unsupported_mass:unsupported,total_mass:sum(out.C[0]),max_coverage_error:maxCoverage,domain_l1:domainError};};
     findings.push({view:name,window:k,reference_mass:sum(ref.C[0]),native:score(r),coarse_2x:score(s),coarse_4x:score(t)});
    }
   }
  }
  const X=uniform(-321,A+483,96),Y=uniform(-123,B+271,96),loops=120,n=nativeSlab(cells,axes,0,R);
  for(let i=0;i<15;i++){nativeSlab(cells,axes,0,R);rebin(n,X,Y);direct(cells,axes,X,Y,0,R);}
  let checksum=0,start=now();for(let i=0;i<loops;i++)checksum+=nativeSlab(cells,axes,0,R).C[0][0];const build=now()-start;
  start=now();for(let i=0;i<loops;i++)checksum+=sum(rebin(n,X,Y).C[0]);const reb=now()-start;
  start=now();for(let i=0;i<loops;i++)checksum+=sum(direct(cells,axes,X,Y,0,R).C[0]);const dir=now()-start;
  const r=rebin(n,X,Y);start=now();for(let i=0;i<loops;i++)checksum+=pack(r).byteLength;const serial=now()-start;
  timings.push({view:name,loops,native_slab_ms:build,rebin_ms:reb,direct_ms:dir,pack_ms:serial,bytes:96*96*16,native_channel_bytes:n.W*n.H*32,checksum});
 }
 ck(positiveMismatch===0&&floatLost===0,'positive support');
 return {deterministic:{fixture_blob:'7616ec27b85c8f5e34aa94b3acbbf8057332ead0',inherited_seed:93261,stress_seed:seed,cases,checks,maxError,maxTotal,positiveMismatch,floatLost,findings},timings};
}
const raw=readFileSync(new URL('./frame.ndjson',import.meta.url));
if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!=='7616ec27b85c8f5e34aa94b3acbbf8057332ead0')throw Error('fixture blob');
console.log(JSON.stringify(audit(JSON.parse(raw),()=>performance.now()),null,2));
