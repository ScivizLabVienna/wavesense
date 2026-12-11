// Synthetic wire fixture, NOT captured hardware data.
import {DebugDecoder,FRAME_BYTES,RANGES,DOPPLERS} from './debug-decoder.mjs';
function assert(ok,msg){if(!ok)throw new Error(msg);}
function frame(offset=0){
 const a=new Uint8Array(FRAME_BYTES);a.set([0xaa,0xbf,0x10,0x14]);a.set([0xfd,0xfc,0xfb,0xfa],FRAME_BYTES-4);
 const v=new DataView(a.buffer);
 for(let d=0;d<DOPPLERS;d++)for(let r=0;r<RANGES;r++)v.setUint32(4+4*(d*RANGES+r),0x80000000+offset+d*100+r,true);
 a.set([0xaa,0xbf,0x10,0x14],4+4*(7*RANGES+3));
 a.set([0xfd,0xfc,0xfb,0xfa],4+4*(8*RANGES+5));return a;
}
function join(...arrays){const a=new Uint8Array(arrays.reduce((s,x)=>s+x.length,0));let o=0;for(const x of arrays){a.set(x,o);o+=x.length;}return a;}
function expect(o,offset){
 const v=new DataView(o.raw.buffer,o.raw.byteOffset,o.raw.byteLength);
 for(let r=0;r<RANGES;r++)for(let d=0;d<DOPPLERS;d++){
  const expected=(r===3&&d===7)?0x1410bfaa:(r===5&&d===8)?0xfafbfcfd:0x80000000+offset+d*100+r;
  assert(o.power[r*DOPPLERS+d]===expected,'transpose/unsigned data mismatch');
  assert(v.getUint32(4+4*(d*RANGES+r),true)===expected,'raw fixture mismatch');
 }
}
let cases=0;
for(let split=0;split<=FRAME_BYTES;split++){
 const d=new DebugDecoder(),a=frame(),o=[...d.push(a.subarray(0,split)),...d.push(a.subarray(split))];
 assert(o.length===1&&d.pending.length===0,'split '+split);expect(o[0],0);cases++;
}
const first=frame(5),second=frame(10),third=frame(15),bad=frame();bad[FRAME_BYTES-1]=0;
const wire=join(Uint8Array.of(0,1,2,0xaa,0xaa),first,bad,second.subarray(0,711),third,Uint8Array.of(0xaa,0xbf,0x10));
for(const size of [1,2,3,7,31,128,511,1288,4096]){
 const d=new DebugDecoder(),out=[];
 for(let i=0;i<wire.length;i+=size)out.push(...d.push(wire.subarray(i,i+size)));
 assert(out.length===2,'corrupt/truncated recovery '+size);expect(out[0],5);expect(out[1],15);
 assert(d.rejected>=2&&d.pending.length===3,'recovery counters');
 assert(d.push(join(Uint8Array.of(0x14),frame(20).subarray(4))).length===1,'partial header recovery');cases++;
}
const result={cases,frame_bytes:FRAME_BYTES,uart_115200_8n1_wire_ms:FRAME_BYTES*10/115200*1000,uart_115200_8n1_ceiling_fps:115200/(FRAME_BYTES*10),fixture:'synthetic only'};
console.log(JSON.stringify(result,null,2));
