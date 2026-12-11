// Host-only replay. No RF control. Synthetic fixture and provisional calibration.
import {createRxDecoder} from './zsdr-cs16-decoder.mjs';
import {extract} from './spectral-gap-guard.mjs';
function createReplay(emit,opt={}) {
  const N=256,T=8,W=BigInt(N*T),denom=.09/.01;
  const floorLo=opt.floorLo??0,floorHi=opt.floorHi??.0001,err=opt.error??.0001,refMin=opt.refMin??.003;
  if(typeof emit!=="function"||![floorLo,floorHi,err,refMin].every(Number.isFinite)||floorLo<0||floorHi<floorLo||err<0||refMin<=0)throw Error("bad replay config");
  const decoder=createRxDecoder();
  let start=null,segment=-1,parts=[],observed=0,ended=false,failed=false;
  const bounds=y=>Number.isFinite(y)&&y+err>=floorLo?[Math.max(0,y-err-floorHi),Math.max(0,y+err-floorLo)]:null;
  const median=a=>{a.sort((x,y)=>x-y);return (a[(a.length-1)>>1]+a[a.length>>1])/2};
  function finalize(force=null) {
    if(start===null)return;
    let complete=0,guardRejected=0,clipped=0,contradictions=0,lo=[],hi=[],sumS=0,sumR=0,bandTiles=0;
    for(let k=0;k<T;k++){
      const a=start+BigInt(k*N),b=a+BigInt(N),tile=[];
      for(const p of parts){
        const x=BigInt(p.firstSample),y=x+BigInt(p.cs16le.length/4),l=x>a?x:a,h=y<b?y:b;
        if(l<h)tile.push({firstSample:l.toString(),cs16le:p.cs16le.subarray(Number(l-x)*4,Number(h-x)*4)});
      }
      const count=tile.reduce((s,p)=>s+p.cs16le.length/4,0);
      if(count!==N)continue;
      complete++;
      const f=extract(tile,a.toString(),{tiles:1,minTiles:1});
      if(f.reason==="clip"){clipped++;continue;}
      if(!Number.isFinite(f.signal)||!Number.isFinite(f.reference))continue;
      sumS+=f.signal;sumR+=f.reference;bandTiles++;
      // A quiet/absent reference is not equivalent to a verified reference.
      if(!f.valid){guardRejected++;continue;}
      const s=bounds(f.signal),r=bounds(f.reference);
      if(!s||!r){contradictions++;continue;}
      if(r[0]<refMin)continue;
      lo.push(s[0]/r[1]/denom);hi.push(s[1]/r[0]/denom);
    }
    const reason=force??(clipped?"numeric_clip":contradictions?"floor_contradiction":complete<4?"insufficient_complete":lo.length<3?"insufficient_reference":"conditional_band_ratio_interval");
    const interval=reason==="conditional_band_ratio_interval"?[median(lo),median(hi)]:null;
    emit({type:"window",segment,firstSample:start.toString(),endExclusive:(start+W).toString(),status:reason,observedSamples:observed,completeTiles:complete,guardRejected,clipped,referenceTiles:lo.length,bandPower:bandTiles?[sumS/bandTiles,sumR/bandTiles]:null,interval,sourceIdentityVerified:false,clockCalibrated:false,geometryEnabled:false});
    parts=[];observed=0;
  }
  function ingest(block){
    let x=BigInt(block.firstSample),offset=0,total=block.cs16le.length/4;
    if(start===null||block.segmentBoundary){
      if(start!==null&&observed>0)finalize("ambiguous_boundary");
      start=x;segment++;
    }
    while(offset<total){
      if(x>=start+W){
        if(observed)finalize();
        else emit({type:"gap",segment,firstSample:start.toString(),windows:"1",samples:W.toString()});
        start+=W;
        const skip=(x-start)/W;
        if(skip>0n){emit({type:"gap",segment,firstSample:start.toString(),windows:skip.toString(),samples:(skip*W).toString()});start+=skip*W;}
      }
      const take=Math.min(total-offset,Number(start+W-x));
      parts.push({firstSample:x.toString(),cs16le:block.cs16le.subarray(offset*4,(offset+take)*4)});
      observed+=take;x+=BigInt(take);offset+=take;
      // Reaching the exact end proves the window is complete on the index axis.
      if(x===start+W){finalize();start+=W;}
    }
  }
  return {
    push(bytes){if(ended||failed)throw Error("replay closed");try{decoder.push(bytes,ingest);}catch(e){failed=true;throw e;}},
    finish(){if(ended||failed)throw Error("replay closed");try{decoder.finish();if(observed)finalize("partial_tail");ended=true;}catch(e){failed=true;throw e;}},
    stats(){return decoder.stats();}
  };
}
function experiment(){
  const seed=6121019,base=9007199254740993000n,N=256,W=2048;
  let assertions=0;const check=(v,m)=>{assertions++;if(!v)throw Error(m)};
  function fixture(kind,trial){
    let state=(seed+trial*7919)>>>0;
    const rnd=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
    const p=2*Math.PI*rnd(),q=2*Math.PI*rnd(),r=2*Math.PI*rnd();
    const sample=new Uint8Array(W*4),v=new DataView(sample.buffer);
    for(let j=0;j<W;j++){
      let i=.01,qq=-.01;
      const tone=(am,f,phase)=>{const a=2*Math.PI*f*j/N+phase;i+=am*Math.cos(a);qq+=am*Math.sin(a)};
      const active=kind!=="bursty"||Math.floor(j/N)%2===0;
      if(active){tone(kind==="deep_fade"?.003:.3,30,p);if(kind!=="absent")tone(.1,40,q);}
      if(kind==="cochannel")tone(.1,40,q);
      if(kind==="adjacent")tone(.3,36,r);
      i+=(rnd()-.5)*.002;qq+=(rnd()-.5)*.002;
      v.setInt16(j*4,Math.round(i*32768),true);v.setInt16(j*4+2,Math.round(qq*32768),true);
    }
    if(kind==="clip")v.setInt16(0,32767,true);
    const runs=kind==="clustered"?[[0,768],[1024,W]]:kind==="scattered"?Array.from({length:8},(_,k)=>[k*N,k*N+240]):[[0,W]];
    const blocks=[];
    for(const [a,b] of runs)for(let k=a;k<b;){
      const n=Math.min(701,b-k),buf=new Uint8Array(4096),h=new DataView(buf.buffer);
      h.setUint32(0,0x4b4c4245,true);h.setUint16(4,4,true);h.setUint16(6,n,true);h.setBigUint64(8,base+BigInt(k),true);
      buf.fill(0x5a,16);buf.set(sample.subarray(k*4,(k+n)*4),16);blocks.push(buf);k+=n;
    }
    // A one-sample sentinel at the next window start advances the sample axis;
    // it allows a window ending with missing samples to close, without zero filling.
    const sentinel=new Uint8Array(4096),h=new DataView(sentinel.buffer);
    h.setUint32(0,0x4b4c4245,true);h.setUint16(4,4,true);h.setUint16(6,1,true);h.setBigUint64(8,base+BigInt(W),true);blocks.push(sentinel);
    return blocks;
  }
  function replay(blocks,chunk=4096){
    const out=[],d=createReplay(x=>out.push(x));
    const data=new Uint8Array(blocks.length*4096);blocks.forEach((b,i)=>data.set(b,i*4096));
    for(let i=0;i<data.length;i+=chunk)d.push(data.subarray(i,i+chunk));
    d.finish();return {out,stats:d.stats()};
  }
  const rows=[];
  for(const kind of ["clean","clustered","scattered","bursty","deep_fade","absent","adjacent","cochannel","clip"]){
    let accepted=0,covered=0,zeros=0,reasons={},complete=0;
    const truth=kind==="deep_fade"?.0001:kind==="cochannel"?.25:1;
    for(let t=0;t<40;t++){
      const r=replay(fixture(kind,t),4093),x=r.out[0];
      check(x.firstSample===base.toString()&&x.endExclusive===(base+2048n).toString(),"exact index");
      check(r.out.at(-1).status==="partial_tail","partial tail unavailable");
      check(x.geometryEnabled===false&&x.sourceIdentityVerified===false,"provenance");
      complete+=x.completeTiles;reasons[x.status]=(reasons[x.status]||0)+1;
      if(x.interval){accepted++;if(x.interval[0]<=truth&&truth<=x.interval[1])covered++;if(x.interval[0]===0)zeros++;}
    }
    rows.push({kind,windows:40,accepted,conditional_truth_covered:covered,zero_lower:zeros,mean_complete_tiles:complete/40,reasons});
  }
  const row=k=>rows.find(x=>x.kind===k);
  for(const k of ["clean","clustered","bursty","deep_fade","cochannel"])check(row(k).accepted===40&&row(k).conditional_truth_covered===40,k+" conditional interval");
  for(const k of ["scattered","absent","adjacent","clip"])check(row(k).accepted===0,k+" abstain");
  check(row("deep_fade").zero_lower===40,"censored deep fade");
  const blocks=fixture("clean",0),expected=JSON.stringify(replay(blocks));
  for(const size of [1,17,4095,4096,4097,16384])check(JSON.stringify(replay(blocks,size))===expected,"fragmentation invariance");
  const flag=fixture("clean",0);new DataView(flag[1].buffer).setUint16(4,5,true);
  const split=replay(flag).out;check(split[0].status==="ambiguous_boundary"&&split[0].interval===null,"ambiguous boundary flush");check(split[1].segment===1,"new segment");
  const far=fixture("clean",0);const last=far.pop();new DataView(last.buffer).setBigUint64(8,base+2048n*1000001n,true);far.push(last);
  const gap=replay(far).out.filter(x=>x.type==="gap");check(gap.reduce((s,x)=>s+BigInt(x.windows),0n)===1000000n&&gap.length<=2,"bounded gap representation");
  let closed=false;const d=createReplay(()=>{});d.push(blocks[0].subarray(0,3));try{d.finish()}catch{closed=true}check(closed,"truncated transport rejected");
  return {synthetic_only:true,seed,windows_per_condition:40,assertions,rows,nominal_rate_hz:125000,window_samples:2048,tile_samples:256,notes:"Raw synthetic CS16 EBLK replay, conditional reference band ratio only. No acquisition, motion, RF control, hardware or throughput."};
}
export {createReplay,experiment};
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(experiment(),null,2));
