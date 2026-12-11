// Host-only synthetic spectral diagnostic. No RF control or waveform assumption in extractor.
function extract(blocks,firstSample,{n=256,tiles=8,minTiles=4,window="hann",gapPolicy="complete",guardLimit=.1}={}){
 const base=BigInt(firstSample),count=n*tiles;
 if(n!==256||!Number.isInteger(tiles)||tiles<1||tiles>64||!Number.isInteger(minTiles)||minTiles<1||minTiles>tiles||!["hann","rect"].includes(window)||!["complete","zero"].includes(gapPolicy))throw Error("bad configuration");
 const re=new Float64Array(count),im=new Float64Array(count),seen=new Uint8Array(count);
 let end=base;
 for(const b of blocks){
  if(typeof b.firstSample!=="string"||!/^\d+$/.test(b.firstSample)||!(b.cs16le instanceof Uint8Array)||!b.cs16le.length||b.cs16le.length%4)throw Error("bad block");
  const s=BigInt(b.firstSample),e=s+BigInt(b.cs16le.length/4);
  if(s<end||e>base+BigInt(count)||s<base)throw Error("overlap or outside window");
  if(b.segmentBoundary)throw Error("split ambiguous segment before extraction");
  const v=new DataView(b.cs16le.buffer,b.cs16le.byteOffset,b.cs16le.byteLength);
  for(let j=0;j<b.cs16le.length/4;j++){
   const k=Number(s-base)+j, i=v.getInt16(4*j,true),q=v.getInt16(4*j+2,true);
   if(Math.abs(i)>=32767||Math.abs(q)>=32767)return {valid:false,reason:"clip",usedTiles:0};
   re[k]=i/32768;im[k]=q/32768;seen[k]=1;
  }
  end=e;
 }
 const w=Array.from({length:n},(_,i)=>window==="hann"?.5-.5*Math.cos(2*Math.PI*i/n):1),den=n*w.reduce((s,x)=>s+x*x,0);
 const bands=[[27,33],[38,42],[35,37],[43,45]];
 const accum=[0,0,0,0];let used=0,complete=0;
 for(let t=0;t<tiles;t++){
  const start=t*n,full=seen.subarray(start,start+n).every(x=>x===1);
  if(full)complete++;
  if(!full&&gapPolicy==="complete")continue;
  const a=new Float64Array(n),b=new Float64Array(n);
  for(let j=0;j<n;j++){let k=0;for(let m=0;m<8;m++)k=(k<<1)|((j>>m)&1);a[k]=re[start+j]*w[j];b[k]=im[start+j]*w[j];}
  for(let len=2;len<=n;len*=2)for(let k=0;k<n;k+=len)for(let j=0;j<len/2;j++){
   const p=k+j,q=p+len/2,theta=-2*Math.PI*j/len,c=Math.cos(theta),s=Math.sin(theta),x=a[q]*c-b[q]*s,y=a[q]*s+b[q]*c;
   a[q]=a[p]-x;b[q]=b[p]-y;a[p]+=x;b[p]+=y;
  }
  for(let k=0;k<bands.length;k++)for(let j=bands[k][0];j<=bands[k][1];j++)accum[k]+=(a[j]*a[j]+b[j]*b[j])/den;
  used++;
 }
 const coverage=seen.reduce((a,b)=>a+b,0)/count;
 if(used<minTiles)return {valid:false,reason:"insufficient_contiguous_tiles",usedTiles:used,completeTiles:complete,coverage};
 const [signal,reference,g1,g2]=accum.map(x=>x/used);
 const guardRatio=reference>0?(g1+g2)/reference:Infinity;
 return {valid:guardRatio<=guardLimit&&reference>0,reason:guardRatio>guardLimit?"reference_guard":"ok",usedTiles:used,completeTiles:complete,coverage,signal,reference,guardRatio,ratioDb:10*Math.log10(signal/reference)};
}
function experiment(){
 const seed=6121016,base=9007199254740993000n,n=256,tiles=8,fs=125000,truth=.025**2;
 let checks=0;const assert=(v,m)=>{checks++;if(!v)throw Error(m)};
 function fixture(scenario,trial){
  let state=(seed+trial*7919)>>>0;
  const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
  const phases=[rand(),rand(),rand()].map(x=>2*Math.PI*x);
  const bytes=new Uint8Array(n*tiles*4),v=new DataView(bytes.buffer);
  for(let j=0;j<n*tiles;j++){
   let x=.1,y=-.06;
   const tone=(am,f,p)=>{const a=2*Math.PI*f*j/n+p;x+=am*Math.cos(a);y+=am*Math.sin(a)};
   tone(.45,30.37,phases[0]);tone(.025,40.2,phases[1]);
   if(scenario==="nearby")tone(.09,36.3,phases[2]);
   if(scenario==="cochannel")tone(.05,40.2,phases[1]);
   x+=.003*(2*rand()-1);y+=.003*(2*rand()-1);
   v.setInt16(j*4,Math.round(x*32768),true);v.setInt16(j*4+2,Math.round(y*32768),true);
  }
  const blocks=[];
  for(let t=0;t<tiles;t++){
   const start=t*n;
   if(scenario==="clustered"&&t===3)continue;
   if(scenario==="scattered"||scenario==="clustered"&&t===5){
    // one absent run inside a tile; never invent zero samples in the normalized input.
    for(const [a,b] of [[0,80],[112,n]])blocks.push({firstSample:(base+BigInt(start+a)).toString(),cs16le:bytes.slice(4*(start+a),4*(start+b))});
   }else blocks.push({firstSample:(base+BigInt(start)).toString(),cs16le:bytes.slice(4*start,4*(start+n))});
  }
  return blocks;
 }
 const cases=["clean","clustered","scattered","nearby","cochannel"],methods=[["rect_zero",{window:"rect",gapPolicy:"zero"}],["hann_zero",{gapPolicy:"zero"}],["hann_complete",{gapPolicy:"complete"}]];
 const rows=[];
 for(const scenario of cases)for(const [method,opt] of methods){
  const features=Array.from({length:80},(_,i)=>extract(fixture(scenario,i),base.toString(),opt));
  const accepted=features.filter(x=>x.valid),errors=accepted.map(x=>10*Math.log10(x.reference/truth));
  const median=a=>a.length?[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)]:null;
  rows.push({scenario,method,windows:features.length,accepted:accepted.length,coverage:features[0].coverage,completeTiles:features[0].completeTiles,median_reference_bias_db:median(errors),median_absolute_reference_error_db:median(errors.map(Math.abs)),accepted_over_1db_error:errors.filter(x=>Math.abs(x)>1).length,reasons:features.reduce((a,x)=>(a[x.reason]=(a[x.reason]||0)+1,a),{})});
 }
 const get=(s,m)=>rows.find(x=>x.scenario===s&&x.method===m);
 assert(get("clean","hann_complete").accepted===80,"clean accepted");
 assert(get("clean","hann_complete").median_absolute_reference_error_db<.1,"clean power calibration");
 assert(get("clustered","hann_complete").completeTiles===6,"complete tile count");
 assert(get("clustered","hann_complete").median_absolute_reference_error_db<.1,"clustered gaps do not contaminate kept FFTs");
 assert(get("scattered","hann_complete").accepted===0,"distributed gaps abstain");
 assert(get("nearby","hann_complete").accepted===0,"nearby guard detects");
 assert(get("cochannel","hann_complete").accepted===80,"cochannel negative control invisible to guard");
 assert(get("cochannel","hann_complete").median_reference_bias_db>9,"cochannel bias");
 const fail=fn=>{try{fn();return false}catch{return true}};
 const clean=fixture("clean",0);
 assert(fail(()=>extract([clean[0],clean[0]],base.toString())),"overlap rejected");
 assert(fail(()=>extract([{...clean[0],segmentBoundary:true}],base.toString())),"ambiguous boundary rejected");
 assert(fail(()=>extract([{...clean[0],firstSample:(base-1n).toString()}],base.toString())),"out of window rejected");
 const clip=fixture("clean",0);new DataView(clip[0].cs16le.buffer).setInt16(0,32767,true);
 assert(extract(clip,base.toString()).reason==="clip","clip rejection");
 return {synthetic_only:true,seed,fs_hz:fs,fft_size:n,tiles,window_ms:1000*n*tiles/fs,bin_hz:fs/n,reference_power:truth,signal_bins:[27,33],reference_bins:[38,42],guard_bins:[[35,37],[43,45]],min_complete_tiles:4,guard_limit:.1,assertions:checks,rows};
}
export {extract,experiment};
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(experiment(),null,2));
