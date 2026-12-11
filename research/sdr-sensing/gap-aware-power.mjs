// Original host-side normalized CS16LE block feature baseline. Not a VITA/EBLK parser.
function featureWindows(blocks,{sampleRate,windowSamples,minimumCoverage=.8,fullScale=32768,clipCode=32767,maxWindows=100000}){
 if(!Number.isSafeInteger(sampleRate)||sampleRate<=0||!Number.isSafeInteger(windowSamples)||windowSamples<1||!(minimumCoverage>0&&minimumCoverage<=1)||!(fullScale>0)||!(clipCode>0))throw Error("bad settings");
 if(!blocks.length)return [];
 const W=BigInt(windowSamples),base=BigInt(blocks[0].firstSample);
 if(base<0n)throw Error("negative index");
 const windows=new Map();let previousEnd=base;
 for(const block of blocks){
  if(typeof block.firstSample!=="string"||!/^\d+$/.test(block.firstSample))throw Error("firstSample must be unsigned decimal string");
  const start=BigInt(block.firstSample), bytes=block.cs16le;
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length%4!==0)throw Error("invalid CS16LE payload");
  if(start<previousEnd)throw Error("overlap, reorder or reset; split session explicitly");
  const count=bytes.length/4,end=start+BigInt(count);
  if((end-base-1n)/W>=BigInt(maxWindows))throw Error("bounded window count exceeded");
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  for(let n=0;n<count;n++){
   const k=Number((start-base+BigInt(n))/W);
   let a=windows.get(k);
   if(!a){a={n:0,si:0,sq:0,ss:0,clipped:0};windows.set(k,a);}
   const ir=view.getInt16(4*n,true),qr=view.getInt16(4*n+2,true),i=ir/fullScale,q=qr/fullScale;
   a.n++;a.si+=i;a.sq+=q;a.ss+=i*i+q*q;
   if(Math.abs(ir)>=clipCode||Math.abs(qr)>=clipCode)a.clipped++;
  }
  previousEnd=end;
 }
 // Only complete nominal windows. Missing interior windows remain explicit and invalid.
 const count=Number((previousEnd-base)/W), out=[];
 for(let k=0;k<count;k++){
  const a=windows.get(k)||{n:0,si:0,sq:0,ss:0,clipped:0};
  const coverage=a.n/windowSamples,p=a.n?a.ss/a.n:null, dc=a.n?(a.si*a.si+a.sq*a.sq)/(a.n*a.n):null;
  out.push({firstSample:(base+BigInt(k)*W).toString(),duration_s:windowSamples/sampleRate,coverage,valid:coverage>=minimumCoverage&&a.clipped===0,observed_power:p,centered_power:a.n?Math.max(0,p-dc):null,zero_filled_power:a.ss/windowSamples,clip_fraction:a.n?a.clipped/a.n:null});
 }
 return out;
}
function experiment(){
 const fs=125000,W=2500,base=9007199254740993000n,seed=61210;
 const settings={sampleRate:fs,windowSamples:W,minimumCoverage:.8};
 const assert=(cond,msg)=>{if(!cond)throw Error(msg);};
 function fixture(modulated){
  let state=seed,blocks=[];
  const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
  // Synthetic 7 kHz tone, optional 5 Hz envelope, independent bounded noise; no assumed RF waveform.
  for(let first=0;first<100*W;first+=500){
   // Drop full and partial windows, with loss concentrated every tenth window.
   const win=Math.floor(first/W),slot=(first%W)/500;
   const drop=(win%10===3)||(win%10===6&&slot<2)||(win%10===8&&slot===0);
   const b=new Uint8Array(500*4),v=new DataView(b.buffer);
   for(let j=0;j<500;j++){
    const t=(first+j)/fs,am=.35*(modulated?1+.2*Math.cos(2*Math.PI*5*t):1);
    v.setInt16(4*j,Math.round(32768*(am*Math.cos(2*Math.PI*7000*t)+.01*(2*rand()-1))),true);
    v.setInt16(4*j+2,Math.round(32768*(am*Math.sin(2*Math.PI*7000*t)+.01*(2*rand()-1))),true);
   }
   if(!drop)blocks.push({firstSample:(base+BigInt(first)).toString(),cs16le:b});
  }
  return blocks;
 }
 const cv=a=>{const m=a.reduce((s,x)=>s+x,0)/a.length;return Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/a.length)/m;};
 const summary=[];
 for(const modulated of [false,true]){
  const blocks=fixture(modulated),out=featureWindows(blocks,settings);
  const valid=out.filter(x=>x.valid),target=.35**2+2*.01**2/3;
  const rmse=(x,ref)=>Math.sqrt(x.reduce((s,y,i)=>s+(y-ref[i])**2,0)/x.length);
  const expected=out.map((x,k)=>{
   let p=0;for(let j=0;j<W;j++){const t=(k*W+j)/fs; p+=(.35*(modulated?1+.2*Math.cos(2*Math.PI*5*t):1))**2;}
   return p/W+2*.01**2/3;
  });
  const a=valid.map(x=>x.observed_power),b=out.map(x=>x.zero_filled_power);
  summary.push({modulated,total_windows:out.length,valid_windows:valid.length,empty_windows:out.filter(x=>x.coverage===0).length,observed_fraction:out.reduce((s,x)=>s+x.coverage,0)/out.length,valid_power_cv:cv(a),zero_filled_power_cv:cv(b),valid_power_rmse:rmse(a,out.flatMap((x,k)=>x.valid?[expected[k]]:[])),zero_filled_power_rmse:rmse(b,expected),static_expected_power:modulated?null:target});
  assert(out.length===100&&valid.length===80,"coverage accounting");
  assert(out[3].observed_power===null&&!out[3].valid,"missing data must not be zero");
  assert(out[6].coverage===.6&&!out[6].valid,"partial window rejection");
  assert(out[8].coverage===.8&&out[8].valid,"inclusive coverage gate");
  assert(out[99].firstSample===(base+99n*BigInt(W)).toString(),"large index precision");
  if(!modulated)assert(cv(a)<.01&&cv(b)>.2,"static negative control");
  const err=(fn)=>{try{fn();return false;}catch{return true;}};
  assert(err(()=>featureWindows([blocks[0],blocks[0]],settings)),"overlap rejected");
  assert(err(()=>featureWindows([{firstSample:"0",cs16le:new Uint8Array(3)}],settings)),"partial complex sample rejected");
  assert(err(()=>featureWindows([blocks[0],{...blocks[1],firstSample:(base+100001n*BigInt(W)).toString()}],settings)),"bounded gap guard");
  const clipped=new Uint8Array(4);new DataView(clipped.buffer).setInt16(0,32767,true);
  assert(!featureWindows([{firstSample:"0",cs16le:clipped}],{...settings,windowSamples:1})[0].valid,"clipping invalidates window");
 }
 return {seed,fs_hz:fs,window_ms:20,coverage_gate:.8,synthetic_only:true,summary,tests:"all assertions passed"};
}
console.log(JSON.stringify(experiment(),null,2));
