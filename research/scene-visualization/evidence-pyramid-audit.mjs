// Quantitative multiresolution image hierarchy; synthetic reconstruction only.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
function audit(frame,now=()=>Date.now()){
 const room=[10000,10000,2800],dims=[29,29,8],cells=[],seen=new Set();
 let checks=0;const ck=(ok,msg)=>{checks++;if(!ok)throw Error(msg)};
 const overlap=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
 const sum=a=>a.reduce((s,x)=>s+x,0);
 ck(frame.source==='synthetic_radar_inference'&&frame.value==='heuristic_evidence_milli'&&frame.unknown==='unlisted_cells_unknown'&&frame.grid_m===.35&&JSON.stringify(frame.dims)===JSON.stringify(dims),'metadata');
 for(const [x,y,mask,...scores] of frame.columns){
  ck(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<29&&y>=0&&y<29&&Number.isInteger(mask)&&mask>0&&mask<=255,'column');
  let i=0;for(let z=0;z<8;z++)if(mask&(1<<z)){const id=(x*29+y)*8+z,w=scores[i++];ck(!seen.has(id)&&Number.isInteger(w)&&w>=0&&w<=1000,'candidate');seen.add(id);cells.push({q:[x,y,z],w});}ck(i===scores.length,'mask');
 }ck(cells.length===500,'fixture count');
 const views=[
 {name:'top',axes:[0,1,2],start:[0,0],end:[10000,10000],size:[60,60]},
 {name:'front_padded',axes:[0,2,1],start:[-337,-123],end:[10431,2987],size:[61,37]},
 {name:'side_crop',axes:[1,2,0],start:[1703,223],end:[9027,2651],size:[53,41]}];
 const edges=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
 const bounds=(a,i)=>[350*i,Math.min(room[a],350*(i+1))];
 function project(input,v,X,Y,lo,hi){
  const [a,b,c]=v.axes,W=X.length-1,H=Y.length-1,n=W*H,channels=Array.from({length:4},()=>new Float64Array(n));
  const [mass,support,zero,domain]=channels;
  const depth=overlap(lo,hi,0,room[c]);
  const lists=[a,b].map((axis,k)=>Array.from({length:dims[axis]},(_,i)=>{
   const E=k?Y:X,[l,h]=bounds(axis,i),out=[];
   for(let j=0;j<E.length-1;j++){let d=overlap(l,h,E[j],E[j+1]);if(d>0)out.push([j,d]);}return out;
  }));
  for(let j=0;j<H;j++)for(let i=0;i<W;i++)domain[j*W+i]=depth*overlap(0,room[a],X[i],X[i+1])*overlap(0,room[b],Y[j],Y[j+1])/1e9;
  for(const {q,w} of input){
   const [l,h]=bounds(c,q[c]),dz=overlap(l,h,lo,hi);if(!dz)continue;
   const [al,ah]=bounds(a,q[a]),[bl,bh]=bounds(b,q[b]),cellvol=(ah-al)*(bh-bl)*(h-l);
   for(const [i,dx] of lists[0][q[a]])for(const [j,dy] of lists[1][q[b]]){
    const k=j*W+i,V=dx*dy*dz;mass[k]+=w/1000*V/cellvol;support[k]+=V/1e9;if(!w)zero[k]+=V/1e9;
   }
  }return {X,Y,W,H,channels};
 }
 function coarseEdges(E){return E.filter((_,i)=>i%2===0||i===E.length-1)}
 function reduce(src){
  const X=coarseEdges(src.X),Y=coarseEdges(src.Y),W=X.length-1,H=Y.length-1;
  const channels=Array.from({length:4},()=>new Float64Array(W*H));
  for(let j=0;j<src.H;j++)for(let i=0;i<src.W;i++){
   const k=j*src.W+i,l=Math.floor(j/2)*W+Math.floor(i/2);
   for(let c=0;c<4;c++)channels[c][l]+=src.channels[c][k];
  }return {X,Y,W,H,channels};
 }
 function pack(src){
  const out=new ArrayBuffer(src.W*src.H*16),dv=new DataView(out);
  for(let i=0;i<src.W*src.H;i++)for(let c=0;c<4;c++)dv.setFloat32((4*i+c)*4,src.channels[c][i],true);
  return out;
 }
 function ratios(src,parent){
  // Deliberately naive equal-child weighting, ignoring each child's in-room volume.
  const [_,s,z,d]=src.channels, [__,ps,pz,pd]=parent.channels;
  let max=0,avgSum=0,affected=0,n=0,zeroPadding=0;
  for(let j=0;j<parent.H;j++)for(let i=0;i<parent.W;i++){
   const k=j*parent.W+i;if(!pd[k])continue;
   let a=0,valid=0,all=0;
   for(let y=2*j;y<Math.min(2*j+2,src.H);y++)for(let x=2*i;x<Math.min(2*i+2,src.W);x++){
    const l=y*src.W+x;all++;if(d[l]>0){a+=s[l]/d[l];valid++;}
   }
   ck(valid>0,'parent domain without child');
   const trueRatio=ps[k]/pd[k],err=Math.abs(a/valid-trueRatio),padErr=Math.abs(a/all-trueRatio);
   max=Math.max(max,err);avgSum+=err;affected+=Number(err>1e-8);zeroPadding=Math.max(zeroPadding,padErr);n++;
  }return {max,mean:n?avgSum/n:0,affected,n,zeroPadding};
 }
 const seed=821401;let state=seed;
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const variants=[['fixture',cells],['absent',[]],['zero',cells.map(c=>({...c,w:0}))],['weak_sparse',cells.filter(()=>rand()<.5).map(c=>({...c,w:rand()<.5?0:1}))],['full_grid',Array.from({length:6728},(_,id)=>({q:[Math.floor(id/232),Math.floor(id/8)%29,id%8],w:id%1001}))]];
 let cases=0,levels=0,maxReferenceError=0,maxTotalError=0,maxFloat32RelativeError=0,lostPositive=0;const findings=[],timings=[];
 for(const v of views){
  const X=edges(v.start[0],v.end[0],v.size[0]),Y=edges(v.start[1],v.end[1],v.size[1]),R=room[v.axes[2]];
  const slabs=[[0,R],[-1,0],[R-1,R],[349,351],[100,R-100],[0,1]];
  for(let j=0;j<6;j++){let a=Math.floor(rand()*(R+800))-400,b=Math.floor(rand()*(R+800))-400;if(a===b)b++;slabs.push([Math.min(a,b),Math.max(a,b)])}
  for(const [name,input] of variants)for(const [lo,hi] of slabs){
   cases++;
   let src=project(input,v,X,Y,lo,hi),totals=src.channels.map(sum),lev=0,worst=0,worstPad=0,affected=0,ratioCount=0,firstDrop=null;
   while(src.W>1||src.H>1){
    const dst=reduce(src),ref=project(input,v,dst.X,dst.Y,lo,hi);levels++;lev++;
    const stats=ratios(src,dst);worst=Math.max(worst,stats.max);worstPad=Math.max(worstPad,stats.zeroPadding);affected+=stats.affected;ratioCount+=stats.n;
    if(lev===1){
     let keep=[0,0,0,0];for(let j=0;j<src.H-src.H%2;j++)for(let i=0;i<src.W-src.W%2;i++)for(let c=0;c<4;c++)keep[c]+=src.channels[c][j*src.W+i];
     firstDrop=totals.map((t,c)=>t?Math.max(0,(t-keep[c])/t):0);
    }
    const dv=new DataView(pack(dst));
    for(let c=0;c<4;c++){
     const e=Math.abs(sum(dst.channels[c])-totals[c]);maxTotalError=Math.max(e,maxTotalError);ck(e<1e-8,'total');
     for(let k=0;k<dst.W*dst.H;k++){
      const x=dst.channels[c][k],y=ref.channels[c][k],e=Math.abs(x-y);maxReferenceError=Math.max(e,maxReferenceError);ck(e<1e-9,'coarse direct projection');
      const f=dv.getFloat32((4*k+c)*4,true);ck(Number.isFinite(f)&&f>=0,'float32');
      if(x>0){lostPositive+=Number(f===0);maxFloat32RelativeError=Math.max(maxFloat32RelativeError,Math.abs(f-x)/x);}
     }
    }
    for(let k=0;k<dst.W*dst.H;k++){
     const [m,s,z,d]=dst.channels.map(a=>a[k]);ck(z<=s+1e-10&&s<=d+1e-10,'volume hierarchy');
     if(name==='absent')ck(m===0&&s===0&&z===0,'absent');
     if(name==='zero')ck(m===0&&s===z,'explicit zero');
     if(name==='full_grid')ck(Math.abs(s-d)<1e-9,'full grid');
    }src=dst;
   }
   if(lo===0&&hi===R&&name==='fixture')findings.push({view:v.name,levels:lev,base_totals:totals,root_totals:src.channels.map(a=>a[0]),max_equal_valid_child_ratio_error:worst,max_zero_padding_ratio_error:worstPad,affected_ratio_nodes:affected,ratio_nodes:ratioCount,floor_crop_first_level_lost_fraction:firstDrop});
  }
  const base=project(cells,v,X,Y,0,R);
  function pyramid(){let a=base,all=[];while(a.W>1||a.H>1){a=reduce(a);all.push(a)}return all;}
  const loops=300;for(let j=0;j<30;j++)pyramid();
  let checksum=0,start=now();for(let j=0;j<loops;j++){let a=pyramid();checksum+=a.at(-1).channels[0][0]}const reduceMs=now()-start;
  const all=pyramid();start=now();for(let j=0;j<loops;j++)for(const a of all){const buf=pack(a);checksum+=buf.byteLength}const packMs=now()-start;
  ck(checksum>0,'benchmark');timings.push({view:v.name,loops,reduce_ms:reduceMs,pack_ms:packMs,derived_levels_bytes:all.reduce((s,a)=>s+a.W*a.H*16,0),base_bytes:base.W*base.H*16,checksum});
 }
 ck(lostPositive===0,'positive channel lost');
 return {deterministic:{scope:'synthetic only; additive evidence/volume hierarchy, no occupancy probability',fixture_blob:'7616ec27b85c8f5e34aa94b3acbbf8057332ead0',inherited_seed:93261,stress_seed:seed,cases,levels,checks,maxReferenceError,maxTotalError,maxFloat32RelativeError,lostPositive,findings},timings};
}
const raw=readFileSync(new URL('./frame.ndjson',import.meta.url));
if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!=='7616ec27b85c8f5e34aa94b3acbbf8057332ead0')throw Error('fixture blob');
console.log(JSON.stringify(audit(JSON.parse(raw),()=>performance.now()),null,2));
