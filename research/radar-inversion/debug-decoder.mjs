// Waveshare HMMD debug frame decoder. Documented bytes, not calibrated physical units.
// Doppler-major wire order -> range-major output. Uint32 raw power, not I/Q.
export const RANGES=16,DOPPLERS=20,FRAME_BYTES=1288;
const HEAD=[0xaa,0xbf,0x10,0x14],TAIL=[0xfd,0xfc,0xfb,0xfa];
function has(a,i,m){return i>=0&&i+m.length<=a.length&&m.every((x,j)=>a[i+j]===x);}
function seek(a,start){for(let i=start;i<=a.length-HEAD.length;i++)if(has(a,i,HEAD))return i;return -1;}
export class DebugDecoder{
 constructor(){this.pending=new Uint8Array(0);this.frames=0;this.rejected=0;this.skipped=0;}
 push(chunk){
  if(!(chunk instanceof Uint8Array))throw new TypeError('Uint8Array required');
  const data=new Uint8Array(this.pending.length+chunk.length);
  data.set(this.pending);data.set(chunk,this.pending.length);
  let cursor=0;const out=[];
  while(cursor<data.length){
   const start=seek(data,cursor);
   if(start<0){
    let k=Math.min(HEAD.length-1,data.length-cursor);
    while(k>0&&!HEAD.slice(0,k).every((x,j)=>data[data.length-k+j]===x))k--;
    this.skipped+=data.length-cursor-k;cursor=data.length-k;break;
   }
   this.skipped+=start-cursor;cursor=start;
   if(data.length-start<FRAME_BYTES)break;
   if(!has(data,start+FRAME_BYTES-TAIL.length,TAIL)){this.rejected++;this.skipped++;cursor++;continue;}
   const raw=data.slice(start,start+FRAME_BYTES),view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
   const power=new Uint32Array(RANGES*DOPPLERS);
   for(let d=0;d<DOPPLERS;d++)for(let r=0;r<RANGES;r++)power[r*DOPPLERS+d]=view.getUint32(4+4*(d*RANGES+r),true);
   out.push({raw,power,index:this.frames++});cursor=start+FRAME_BYTES;
  }
  this.pending=data.slice(cursor);
  if(this.pending.length>=FRAME_BYTES)throw new Error('decoder buffer invariant');
  return out;
 }
}
