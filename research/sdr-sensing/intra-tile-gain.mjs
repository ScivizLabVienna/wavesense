// Receive-only host diagnostic; no hardware control. Synthetic sample-level stress test.
import {extract} from './spectral-gap-guard.mjs';
function experiment(extract){
 const seed=6121021,N=256,T=8,W=160,base=9007199254740993000n;
 const cases=["constant","tile_scalar","slow_am","gain_step","crossband_am","crossband_am_random_phase"];
 let assertions=0; const check=(v,m)=>{assertions++;if(!v)throw Error(m)};
 const med=a=>{a=[...a].sort((a,b)=>a-b);return(a[(a.length-1)>>1]+a[a.length>>1])/2};
 const bounds=y=>[Math.max(0,y-.0002),y+.0001];
 function fixture(kind,k){
  let state=(seed+k*7919)>>>0; const rnd=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
  const truth=k%2?.25:1, p=2*Math.PI*rnd(),q=2*Math.PI*rnd(),commonPhase=2*Math.PI*rnd();
  const tiles=[];
  for(let t=0;t<T;t++){
   const scale=.65+.35*rnd(),split=64+Math.floor(128*rnd()),phase=2*Math.PI*rnd();
   const bytes=new Uint8Array(N*4),v=new DataView(bytes.buffer);
   for(let j=0;j<N;j++){
    const a=2*Math.PI*30*j/N+p,b=2*Math.PI*40*j/N+q;
    let gain=1;
    if(kind==="tile_scalar")gain=scale;
    if(kind==="slow_am")gain=.65+.3*Math.cos(2*Math.PI*j/N+commonPhase);
    if(kind==="gain_step")gain=j<split?1:.12;
    if(kind.startsWith("crossband_am"))gain=.65+.3*Math.cos(2*Math.PI*10*j/N+(kind.endsWith("random_phase")?phase:commonPhase));
    const i=gain*(.3*Math.sqrt(truth)*Math.cos(a)+.1*Math.cos(b))+(rnd()-.5)*.0002;
    const z=gain*(.3*Math.sqrt(truth)*Math.sin(a)+.1*Math.sin(b))+(rnd()-.5)*.0002;
    v.setInt16(j*4,Math.round(i*32768),true);v.setInt16(j*4+2,Math.round(z*32768),true);
   }
   const first=(base+BigInt(t*N)).toString();
   tiles.push(extract([{firstSample:first,cs16le:bytes}],first,{tiles:1,minTiles:1}));
  }
  return {truth,tiles};
 }
 function summarize(kind){
  let accepted=0,covered=0,quietAccepted=0,quietFalse=0,activeAccepted=0,activeFlags=0,tileAccepted=0,clip=0,guardRejected=0,errors=[],widths=[];
  for(let k=0;k<W;k++){
   const {truth,tiles}=fixture(kind,k);let lows=[],highs=[],ratios=[];
   for(const f of tiles){
    if(f.reason==="clip"){clip++;continue;}
    if(!f.valid){guardRejected++;continue;}
    const s=bounds(f.signal),r=bounds(f.reference);
    if(r[0]<.003)continue;
    lows.push(s[0]/r[1]/9);highs.push(s[1]/r[0]/9);ratios.push(f.signal/f.reference/9);tileAccepted++;
   }
   if(lows.length<3)continue;
   accepted++;const lo=med(lows),hi=med(highs),pt=med(ratios);
   check(lo<=pt&&pt<=hi,"point lies within numerical bounds");
   if(lo<=truth&&truth<=hi)covered++;
   errors.push(Math.abs(10*Math.log10(pt/truth)));widths.push(hi-lo);
   if(truth===1){quietAccepted++;if(hi<=10**(-3/10))quietFalse++;}
   else{activeAccepted++;if(hi<=10**(-3/10))activeFlags++;}
  }
  return {kind,windows:W,accepted,covered,quietAccepted,quietFalse,activeAccepted,activeFlags,tileAccepted,guardRejected,clip,medianAbsErrorDb:errors.length?med(errors):null,medianIntervalWidth:widths.length?med(widths):null};
 }
 const rows=cases.map(summarize),get=k=>rows.find(r=>r.kind===k);
 check(get("constant").covered===W,"constant coverage");
 check(get("tile_scalar").covered===W,"scalar between tiles cancels");
 check(get("slow_am").accepted>0&&get("slow_am").covered===get("slow_am").accepted,"slow modulation contained by these bands when reference passes");
 check(get("crossband_am").accepted>W/2,"cross-band modulation bypasses local guard");
 check(get("crossband_am").covered<get("crossband_am").accepted/2,"cross-band modulation breaks bounds");
 const original=.3**2/.1**2,alternate=(.65*.3+.15*.1)**2/(.65*.1+.15*.3)**2;
 check(Math.abs(original-9)<1e-12&&Math.abs(alternate-original)>1,"nonidentifiable pre-gain ratio");
 return {syntheticOnly:true,seed,N,T,nominalRateHz:125000,windowsPerCase:W,totalWindows:W*cases.length,totalTiles:W*T*cases.length,assertions,originalBandRatio:original,alternateCentralToneRatio:alternate,rows,notes:"Raw synthetic CS16 tiles, existing FFT guard. Conditional intervals scored against pre-gain tone-power ratio, not physical target attenuation. No actual AGC timing, hardware, acquisition, or fusion."};
}
console.log(JSON.stringify(experiment(extract),null,2));
