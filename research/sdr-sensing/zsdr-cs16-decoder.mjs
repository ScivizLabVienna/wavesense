// Host-only ordinary CS16 bulk-IN decoder, independently implemented from pinned upstream protocol facts. No RF control.
function createRxDecoder(){
 // Strict aligned bulk-IN parser for the pinned ordinary CS16 mode. No USB control or radio TX.
 const B=4096,H=16,MAX=1020,MAGIC=0x4b4c4245;
 let buf=new Uint8Array(B),used=0,expected=null,failed=false,finished=false;
 const counters={blocks:0,samples:0n,missing:0n,flaggedGaps:0,overflows:0,unflaggedJumps:0,ambiguousBoundaries:0};
 function fail(msg){failed=true;throw Error(msg);}
 function parse(){
  const v=new DataView(buf.buffer),flags=v.getUint16(4,true),n=v.getUint16(6,true),start=v.getBigUint64(8,true);
  if(v.getUint32(0,true)!==MAGIC)fail("bad magic; restart aligned capture, no magic scan");
  if((flags&4)===0||(flags&~7)!==0)fail("not ordinary CS16 RX mode");
  if(n<1||n>MAX)fail("invalid complex sample count");
  const end=start+BigInt(n);
  if(end>1n<<64n)fail("sample index overflow");
  if(expected!==null&&start<expected)fail("backward/overlap/reset: new session required");
  const gap=expected===null?null:start-expected;
  const boundary=(flags&3)!==0&&(!gap||gap===0n);
  // A flag without quantifiable positive index loss is not evidence of continuity.
  // Caller must end feature segment before this block, not concatenate across it.
  if(boundary)counters.ambiguousBoundaries++;
  if(flags&1)counters.flaggedGaps++;
  if(flags&2)counters.overflows++;
  if(gap!==null&&gap>0n){counters.missing+=gap;if(!(flags&3))counters.unflaggedJumps++;}
  expected=end;counters.blocks++;counters.samples+=BigInt(n);
  return {firstSample:start.toString(),cs16le:buf.slice(H,H+4*n),gapBefore:gap===null?null:gap.toString(),gapFlag:!!(flags&1),overflowFlag:!!(flags&2),segmentBoundary:boundary};
 }
 return {
  push(chunk,emit){
   if(failed||finished)throw Error("decoder closed");
   if(!(chunk instanceof Uint8Array)||typeof emit!=="function")fail("invalid input");
   // emit synchronously, one bounded 4096-byte copy at a time; callback must not reenter.
   try{
    let i=0;while(i<chunk.length){const take=Math.min(B-used,chunk.length-i);buf.set(chunk.subarray(i,i+take),used);used+=take;i+=take;
     if(used===B){const block=parse();used=0;emit(block);}
    }
   }catch(e){failed=true;throw e;}
  },
  finish(){if(failed||finished)throw Error("decoder closed");if(used)fail("truncated final transport block");finished=true;},
  stats(){return {...counters,samples:counters.samples.toString(),missing:counters.missing.toString(),nextSample:expected===null?null:expected.toString(),bufferedBytes:used,failed,finished};}
 };
}
function test(){
 let tests=0;const eq=(a,b,msg)=>{tests++;if(a!==b)throw Error(msg+`: ${a} != ${b}`);};
 function fixture(index,n,flags=4){
  const b=new Uint8Array(4096),v=new DataView(b.buffer);b.set([0x45,0x42,0x4c,0x4b]);v.setUint16(4,flags,true);v.setUint16(6,n,true);v.setBigUint64(8,index,true);
  // padding deliberately contains magic and nonzero data; neither may become observations.
  b.fill(0x5a,16);b.set([0x45,0x42,0x4c,0x4b],4092);
  if(n>=1){b.set([0x00,0x80,0xff,0x7f],16);}
  return b;
 }
 const base=9007199254740993000n;
 const blocks=[fixture(base,1020),fixture(base+1020n,11),fixture(base+1038n,13,7),fixture(base+1051n,1,5),fixture(base+1055n,2)];
 const bytes=new Uint8Array(blocks.length*4096);blocks.forEach((b,i)=>bytes.set(b,i*4096));
 for(const size of [1,3,7,15,16,63,64,65,511,4095,4096,4097,16384,65536]){
  const d=createRxDecoder(),out=[];
  for(let i=0;i<bytes.length;i+=size)d.push(bytes.subarray(i,i+size),b=>out.push(b));
  d.finish();const s=d.stats();
  eq(out.length,5,"block count");eq(out[0].firstSample,base.toString(),"u64 index");eq(out[0].gapBefore,null,"unknown pre-capture gap");eq(out[0].cs16le.length,4080,"max samples");
  const v=new DataView(out[0].cs16le.buffer);eq(v.getInt16(0,true),-32768,"signed I");eq(v.getInt16(2,true),32767,"signed Q");
  eq(out[1].cs16le.length,44,"padding excluded");eq(out[1].gapBefore,"0","continuity");eq(out[2].gapBefore,"7","flagged missing");eq(out[2].overflowFlag,true,"overflow preserved");eq(out[2].segmentBoundary,false,"quantified gap");
  eq(out[3].segmentBoundary,true,"ambiguous discontinuity");eq(out[4].gapBefore,"3","unflagged jump");eq(s.samples,"1047","count");eq(s.missing,"10","missing");eq(s.flaggedGaps,2,"gap flags");eq(s.overflows,1,"overflow count");eq(s.unflaggedJumps,1,"unflagged count");eq(s.ambiguousBoundaries,1,"boundary count");eq(s.bufferedBytes,0,"empty buffer");
 }
 const rejected=[];
 const bad=(name,mutate)=>{const d=createRxDecoder();let threw=false;try{mutate(d);}catch{threw=true;}eq(threw,true,name);eq(d.stats().failed,true,name+" latched");rejected.push(name);};
 const feed=(d,b)=>d.push(b,()=>{});
 bad("bad magic",d=>{const b=fixture(0n,1);b[0]=0;feed(d,b);});
 for(const flag of [0,8|4,16|4,32|4,64|4,128|4,256|4,0x8004])bad("unsupported flags "+flag,d=>feed(d,fixture(0n,1,flag)));
 bad("zero count",d=>feed(d,fixture(0n,0)));
 bad("oversize count",d=>feed(d,fixture(0n,1021)));
 bad("truncation",d=>{feed(d,fixture(0n,1).subarray(0,4095));d.finish();});
 bad("overlap",d=>{feed(d,fixture(10n,3));feed(d,fixture(12n,1));});
 bad("reset",d=>{feed(d,fixture(10n,3));feed(d,fixture(0n,1,5));});
 bad("index wrap",d=>feed(d,fixture((1n<<64n)-1n,2)));
 bad("callback failure",d=>d.push(fixture(0n,1),()=>{throw Error("sink failure");}));
 return {synthetic_only:true,assertions:tests,chunk_sizes_tested:14,fixture_blocks:5,fixture_samples:1047,known_missing_samples:10,ambiguous_boundaries:1,rejected,block_bytes:4096,header_bytes:16,max_cs16_pairs_per_block:1020,wire_bytes_per_s_at_250ksps_full_blocks:250000*4096/1020,notes:"Synthetic fixtures, no physical USB capture or throughput test. Strict aligned input; never searches payload for magic."};
}
export {createRxDecoder,test};
// Executable self-test when invoked as the entry point.
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(test(),null,2));
