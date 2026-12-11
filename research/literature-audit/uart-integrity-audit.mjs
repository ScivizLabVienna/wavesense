// Standalone synthetic UART debug-frame integrity audit, no dependencies.
function experiment(){
 const seed=2026121104; let state=seed>>>0, assertions=0;
 function rand(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
 function check(x){if(!x)throw Error("assertion "+assertions);assertions++}
 const H=[0xaa,0xbf,0x10,0x14], T=[0xfd,0xfc,0xfb,0xfa], N=1288;
 function encode(v){const b=new Uint8Array(N);b.set(H);b.set(T,N-4);const d=new DataView(b.buffer);v.forEach((x,i)=>d.setUint32(4+4*i,x,true));return b}
 function matches(b,i,m){return m.every((x,j)=>b[i+j]===x)}
 function parse(b){const out=[];for(let i=0;i+N<=b.length;){if(matches(b,i,H)&&matches(b,i+N-4,T)){const d=new DataView(b.buffer,b.byteOffset+i,N),v=Array.from({length:320},(_,j)=>d.getUint32(4+4*j,true));out.push({offset:i,v});i+=N}else i++}return out}
 function argmax(v){let k=0;for(let i=1;i<v.length;i++)if(v[i]>v[k])k=i;return k}
 function concat(a,b){const x=new Uint8Array(a.length+b.length);x.set(a);x.set(b,a.length);return x}
 function crc(b){let c=0xffffffff;for(const x of b){c^=x;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
 const totals=Array.from({length:4},()=>({cases:0,accepted:0,peakChanged:0,capRejected:0,capRejectedPeakChanged:0}));
 let slip={cases:0,correctNextRecovered:0,malformedAccepted:0}, originalCapRejected=0, highPowerControlRejected=0;
 const cap=20000;
 for(let f=0;f<8;f++){
  const v=Array.from({length:320},()=>20+Math.floor(rand()*61)); const peak=Math.floor(rand()*320);v[peak]=10000+Math.floor(rand()*1000);
  const a=encode(v), next=encode(v.map(x=>x+3));
  check(JSON.stringify(parse(a)[0].v)===JSON.stringify(v));
  check(crc(new Uint8Array([49,50,51,52,53,54,55,56,57]))===0xcbf43926);
  if(Math.max(...v)>cap)originalCapRejected++;
  const high=v.slice();high[peak]=40000; if(Math.max(...parse(encode(high))[0].v)>cap)highPowerControlRejected++;
  // Exhaustive single payload-bit flips, keeping header and footer intact.
  for(let j=4;j<N-4;j++)for(let bit=0;bit<8;bit++){
   const k=(j-4)%4, t=totals[k], b=a.slice();b[j]^=1<<bit;t.cases++;
   const got=parse(b);check(got.length===1);t.accepted++;
   const changed=argmax(got[0].v)!==peak, rejected=Math.max(...got[0].v)>cap;
   if(changed)t.peakChanged++;if(rejected)t.capRejected++;if(changed&&rejected)t.capRejectedPeakChanged++;
   // CRC created after UART receipt is identical on sender/receiver of the subsequent hop.
   if(j===4&&bit===0){check(crc(b)!==crc(a));check(crc(b)===crc(b.slice()))}
  }
  // Exhaustive payload-byte deletion and insertion (fixed inserted byte 0x55).
  for(let j=4;j<N-4;j++)for(const insert of [false,true]){
   const b=insert?concat(concat(a.slice(0,j),new Uint8Array([0x55])),a.slice(j)):concat(a.slice(0,j),a.slice(j+1));
   const got=parse(concat(b,next));slip.cases++;
   if(got.some(x=>x.offset===b.length&&JSON.stringify(x.v)===JSON.stringify(v.map(y=>y+3))))slip.correctNextRecovered++;
   if(got.some(x=>x.offset<b.length))slip.malformedAccepted++;
  }
 }
 // Marker bytes can legitimately occur inside a uint32 payload.
 const embedded=Array(320).fill(42);embedded[0]=0x1410bfaa;embedded[1]=0xfafbfcfd;
 check(JSON.stringify(parse(encode(embedded))[0].v)===JSON.stringify(embedded));
 const total=Object.fromEntries(Object.keys(totals[0]).map(k=>[k,totals.reduce((s,t)=>s+t[k],0)]));
 check(total.cases===8*1280*8);check(total.accepted===total.cases);check(slip.cases===8*1280*2);
 return {seed,assertions,frames:8,cap,originalCapRejected,highPowerControlRejected,bitFlipsByByteLSBFirst:totals,total,slip,wire:{bytes:N,baud:115200,bitsPerByte:10,seconds:N*10/115200,maxFramesPerSecond:115200/(N*10)},notes:"Synthetic payload faults, not measured error rates; cap is arbitrary. No physical data or throughput."};
}
console.log(JSON.stringify(experiment(),null,2));
