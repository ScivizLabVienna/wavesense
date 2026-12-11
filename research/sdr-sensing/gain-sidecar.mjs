// Original host-only synthetic metadata sidecar prototype; no RF commands.
function experiment(){
 const D=64,L=1176,MAX=1020,HEADER=32,UNKNOWN=256,seed=6121023;
 let assertions=0;const ck=(x,m)=>{assertions++;if(!x)throw Error(m)};
 const fail=(fn,m)=>{let ok=false;try{fn()}catch{ok=true}ck(ok,m)};
 function gate(cert){
  let next=null,start=null,lastBad=null,lastChange=null,prev=null;
  return {feed(first,words,reset=false){
   if(typeof first!=="bigint"||first<0n||!Array.isArray(words))throw Error("bad raw chunk");
   if(next!==null&&first<next)throw Error("rollback; new epoch required");
   if(reset||next!==first){start=null;lastBad=null;lastChange=null;prev=null}
   const out=[];
   for(let j=0;j<words.length;j++){
    const n=first+BigInt(j),w=words[j];
    if(start===null){if(n%64n!==0n)continue;start=n}
    // null is an explicitly invalid raw observation, not an omitted index.
    const code=w===null?UNKNOWN:(w>>>20)&255;
    const i=w===null?0:(w>>>10)&1023,q=w===null?0:w&1023;
    if(w===null||!cert.has(code)||i===511||i===512||q===511||q===512)lastBad=n;
    if(prev!==null&&prev!==code)lastChange=n;prev=code;
    if((n+1n)%64n===0n){const a=n-BigInt(L-1);
     out.push({index:n/64n,value:a>=start&&(lastBad===null||lastBad<a)&&(lastChange===null||lastChange<=a)?code:UNKNOWN});
    }
   }
   next=first+BigInt(words.length);return out;
  }};
 }
 const crc=(a,b=new Uint8Array())=>{let c=0xffffffff;for(const z of [a,b])for(const x of z){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^0xffffffff)>>>0};
 const view=a=>new DataView(a.buffer,a.byteOffset,a.byteLength);
 function encode(epoch,first,iq,vals){
  const n=vals.length;if(n<1||n>MAX||iq.length!==4*n||vals.some(v=>!Number.isInteger(v)||v<0||v>UNKNOWN)||epoch<0n||epoch>0xffffffffffffffffn||first<0n||first+BigInt(n)-1n>0xffffffffffffffffn)throw Error("invalid block");
  const runs=[];for(const v of vals){if(runs.length&&runs[runs.length-1][1]===v)runs[runs.length-1][0]++;else runs.push([1,v])}
  const bitmap=Math.ceil(n/8),dense=n+bitmap,mode=4*runs.length<dense?1:0;
  const a=new Uint8Array(HEADER+(mode?4*runs.length:dense)),d=view(a);
  a.set([87,71,83,49]);d.setBigUint64(4,epoch,true);d.setBigUint64(12,first,true);d.setUint16(20,n,true);a[22]=mode;d.setUint32(24,crc(iq),true);
  if(mode)runs.forEach(([len,v],j)=>{d.setUint16(HEADER+4*j,len,true);d.setUint16(HEADER+4*j+2,v,true)});
  else vals.forEach((v,j)=>{if(v!==UNKNOWN){a[HEADER+(j>>3)]|=1<<(j&7);a[HEADER+bitmap+j]=v}});
  d.setUint32(28,crc(a.subarray(0,28),a.subarray(HEADER)),true);return a;
 }
 function decode(a,epoch,first,iq){
  if(!(a instanceof Uint8Array)||a.length<HEADER||a.length>HEADER+MAX+Math.ceil(MAX/8))throw Error("bad length");
  const d=view(a),n=d.getUint16(20,true),mode=a[22],bitmap=Math.ceil(n/8);
  if(d.getUint32(0,true)!==0x31534757||a[23]!==0||n<1||n>MAX||iq.length!==4*n||d.getBigUint64(4,true)!==epoch||d.getBigUint64(12,true)!==first||first+BigInt(n)-1n>0xffffffffffffffffn||d.getUint32(24,true)!==crc(iq)||d.getUint32(28,true)!==crc(a.subarray(0,28),a.subarray(HEADER)))throw Error("binding or checksum");
  const vals=[];
  if(mode===0){if(a.length!==HEADER+bitmap+n)throw Error("dense length");if(n%8&&a[HEADER+bitmap-1]>>>(n%8))throw Error("padding");for(let j=0;j<n;j++){const v=a[HEADER+bitmap+j],ok=a[HEADER+(j>>3)]&(1<<(j&7));if(!ok&&v!==0)throw Error("noncanonical invalid");vals.push(ok?v:UNKNOWN)}}
  else if(mode===1){if((a.length-HEADER)%4)throw Error("rle length");for(let j=HEADER;j<a.length;j+=4){const len=d.getUint16(j,true),v=d.getUint16(j+2,true);if(!len||v>UNKNOWN||vals.length+len>n||vals[vals.length-1]===v)throw Error("bad run");for(let k=0;k<len;k++)vals.push(v)}if(vals.length!==n)throw Error("short run")}
  else throw Error("mode");return vals;
 }
 let state=seed;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const cert=new Set([21,53,79]),base=2n**54n,pack=(c,i=100,q=45)=>((c<<20)|(i<<10)|q)>>>0;
 const kinds=["stable","transition","hidden","clip","missing","gap","reset","uncertified"];
 let total=0;const rows=[];
 for(const kind of kinds){let candidates=0,accepted=0,naive=0,naiveWrong=0;
  for(let trial=0;trial<40;trial++){
   const words=Array(8192).fill(pack(53)),k=1000+Math.floor(rand()*4000),end=k+20+Math.floor(rand()*700);
   if(kind==="transition"||kind==="hidden")for(let j=k;j<(kind==="transition"?words.length:end);j++)words[j]=pack(21);
   if(kind==="clip")for(let j=k;j<end;j++)words[j]=pack(53,511);
   if(kind==="missing")for(let j=k;j<end;j++)words[j]=null;
   const cuts=kind==="gap"?[[0,k],[end,words.length]]:kind==="reset"?[[0,k],[k,words.length]]:[[0,words.length]];
   const g=gate(kind==="uncertified"?new Set():cert);
   for(const [a,b] of cuts){
    let pos=a,first=true;const start=Math.ceil(a/D)*D;
    while(pos<b){
     const n=Math.min(b-pos,1+Math.floor(rand()*511)),out=g.feed(base+BigInt(pos),words.slice(pos,pos+n),first&&kind==="reset"&&a!==0);
     first=false;pos+=n;
     for(const v of out){
      const e=Number(v.index-base/64n)*D+D-1,s=e-L+1;
      const w=words[e],code=w===null?UNKNOWN:(w>>>20)&255;
      const valid=kind!=="uncertified"&&s>=start&&words.slice(Math.max(s,0),e+1).every(x=>x!==null&&((x>>>20)&255)===code&&![511,512].includes((x>>>10)&1023)&&![511,512].includes(x&1023))&&cert.has(code);
      ck(v.value===(valid?code:UNKNOWN),"stream vs brute support "+kind);
      candidates++;if(valid)accepted++;if(kind!=="uncertified"&&cert.has(code)){naive++;if(!valid)naiveWrong++}
     }
    }
   }
  }
  total+=candidates;rows.push({kind,candidates,accepted,endpointOnlyAccepted:naive,endpointOnlyInvalid:naiveWrong});
 }
 const iq=new Uint8Array(MAX*4);for(let i=0;i<iq.length;i++)iq[i]=i%251;
 const layouts={stable:Array(MAX).fill(53),warmup:Array.from({length:MAX},(_,i)=>i<18?UNKNOWN:53),frequent:Array.from({length:MAX},(_,i)=>[21,53,79,UNKNOWN][i%4])};
 const sizes={};
 for(const [kind,vals] of Object.entries(layouts)){
  const a=encode(91n,base,iq,vals);ck(decode(a,91n,base,iq).every((v,i)=>v===vals[i]),"roundtrip");sizes[kind]={bytes:a.length,mode:a[22],percentOf4096:+(100*a.length/4096).toFixed(4)};
  fail(()=>decode(a,92n,base,iq),"epoch");fail(()=>decode(a,91n,base+1n,iq),"index");
  const badIq=iq.slice();badIq[9]^=1;fail(()=>decode(a,91n,base,badIq),"wrong payload");
  for(let i=0;i<a.length;i++){const bad=a.slice();bad[i]^=1;fail(()=>decode(bad,91n,base,iq),"single bit mutation")}
  fail(()=>decode(a.slice(0,-1),91n,base,iq),"truncated");
 }
 for(let n=1;n<=MAX;n+=7){const vals=Array.from({length:n},()=>Math.floor(rand()*257)),iq=new Uint8Array(4*n),a=encode(1n,base,iq,vals);ck(decode(a,1n,base,iq).every((v,i)=>v===vals[i]),"variable lengths")}
 const g=gate(cert);g.feed(base,[pack(53)]);fail(()=>g.feed(base,[pack(53)]),"raw rollback");
 ck(rows[0].accepted===40*(128-18),"18 startup outputs invalid");
 ck(rows[7].accepted===0,"uncertified");
 return {seed,syntheticOnly:true,D,L,assertions,rawWordsGenerated:8*40*8192,totalCandidates:total,rows,sidecarSizes:sizes,notes:"Proposed WGS1 sidecar, not upstream protocol. CRC32 detects accidental corruption, not authenticity. A validated gain certificate and exact producer association are prerequisites. No RF acquisition or throughput."};
}
console.log(JSON.stringify(experiment(),null,2));
