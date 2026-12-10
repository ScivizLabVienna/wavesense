// Original receive-only metadata reduction experiment; no hardware commands.
function experiment(){
 const D=64,L=1176,UNKNOWN=256,seed=6121024,cert=new Set([21,53,79]);let rng=seed,assertions=0;
 const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 const ck=(ok,msg)=>{assertions++;if(!ok)throw Error(msg)};
 const pack=(c,i=100,q=45)=>((c<<20)|(i<<10)|q)>>>0;
 const code=w=>w===null?UNKNOWN:(w>>>20)&255;
 const rail=w=>{if(w===null)return true;const i=(w>>>10)&1023,q=w&1023;return i===511||i===512||q===511||q===512};
 // Exact gain uniformity uses AND/OR reductions, with rail test on every word.
 const fresh=()=>({or:0,and:255,bad:false});
 const finish=s=>!s.bad&&s.or===s.and&&cert.has(s.or)?s.or:UNKNOWN;
 function gate(){
  let next=null,pos=0,full=fresh(),tail=fresh(),ring=Array(19).fill(UNKNOWN),cursor=0,run=0,prev=UNKNOWN,block=0n;
  function reset(){pos=0;full=fresh();tail=fresh();ring.fill(UNKNOWN);cursor=0;run=0;prev=UNKNOWN}
  return {feed(first,words,force=false){
   if(next!==null&&first<next)throw Error("rollback");
   if(force||first!==next){reset();block=(first+63n)/64n;}
   const out=[];let j=0;
   // Drop incomplete prefix after restart. An aligned block is never synthesized.
   const skip=block*64n-first;
   if(pos===0&&skip>0n)j=Number(skip<BigInt(words.length)?skip:BigInt(words.length));
   while(j<words.length){
    const limit=Math.min(words.length-j,(pos<40?40:64)-pos);
    // Aggregate each of the two regions independently. No per-word certificate lookup,
    // timestamp arithmetic, gain-transition state or support-window scan.
    const s=pos<40?full:tail;
    let a=s.and,o=s.or,bad=s.bad;
    for(let k=0;k<limit;k++){
     const w=words[j+k],c=code(w);a&=c;o|=c;bad=rail(w)||bad;
    }
    s.and=a;s.or=o;s.bad=bad;j+=limit;pos+=limit;
    if(pos===64){
     full.and&=tail.and;full.or|=tail.or;full.bad=full.bad||tail.bad;
     const c=finish(full),t=finish(tail);
     run=c===UNKNOWN?0:c===prev?Math.min(19,run+1):1;prev=c;
     const exact=run>=18&&ring[(cursor+1)%19]===c?c:UNKNOWN;
     const coarse=run>=19?c:UNKNOWN;
     out.push({index:block,exact,coarse});
     ring[cursor]=t;cursor=(cursor+1)%19;block++;
     pos=0;full=fresh();tail=fresh();
    }
   }
   next=first+BigInt(words.length);return out;
  }};
 }
 const base=2n**54n,rows={};let samples=0,outputs=0;
 function trial(kind,words,segments){
  const g=gate(),r=rows[kind]??(rows[kind]={captures:0,outputs:0,valid:0,exactFalseAccept:0,exactFalseReject:0,coarseFalseAccept:0,coarseFalseReject:0,subsampleFalseAccept:0,subsampleFalseReject:0});
  r.captures++;samples+=words.length;
  for(let n=0;n<segments.length;n++){
   const [a,b]=segments[n],start=Math.ceil(a/D)*D;let j=a,first=true,count=0;
   while(j<b){
    const len=Math.min(b-j,1+Math.floor(rand()*137));
    const out=g.feed(base+BigInt(j),words.slice(j,j+len),first&&n>0);first=false;j+=len;
    for(const v of out){
     const e=Number(v.index-base/64n)*64+63,s=e-L+1,c=code(words[e]);
     ck(e===start+64*count+63&&e<j,"output timeline");count++;
     const good=s>=start&&cert.has(c)&&words.slice(s,e+1).every(w=>!rail(w)&&code(w)===c);
     let sparse=s>=start&&cert.has(c);
     if(sparse)for(let k=s;k<=e;k+=8){if(rail(words[k])||code(words[k])!==c){sparse=false;break}}
     const truth=good?c:UNKNOWN;
     r.outputs++;outputs++;if(good)r.valid++;
     for(const [name,value] of [["exact",v.exact],["coarse",v.coarse],["subsample",sparse?c:UNKNOWN]]){
      if(value!==UNKNOWN&&value!==truth)r[name+"FalseAccept"]++;
      if(truth!==UNKNOWN&&value!==truth)r[name+"FalseReject"]++;
     }
     ck(v.exact===truth,"exact reduction mismatch "+kind);
     ck(v.coarse===UNKNOWN||v.coarse===truth,"coarse false accept "+kind);
    }
   }
   ck(count===Math.max(0,Math.floor((b-start)/64)),"output count");
  }
 }
 // Sweep every possible phase of a single-word error for all four rails and gain/invalid cases.
 for(const kind of ["gain","railIpos","railIneg","railQpos","railQneg","missing","uncertified"]){
  for(let phase=0;phase<64;phase++){
   const words=Array(4096).fill(pack(53)),k=1536+phase;
   words[k]=({gain:pack(21),railIpos:pack(53,511),railIneg:pack(53,512),railQpos:pack(53,100,511),railQneg:pack(53,100,512),missing:null,uncertified:pack(99)})[kind];
   trial(kind,words,[[0,words.length]]);
  }
 }
 for(const kind of ["stable","mixed","reset","gap","unaligned"]){
  for(let n=0;n<48;n++){
   const words=Array.from({length:8192},()=>pack(53,Math.floor(rand()*511),Math.floor(rand()*511)));
   const k=2000+Math.floor(rand()*2000),end=k+1+Math.floor(rand()*500);
   if(kind==="mixed")for(let j=k;j<end;j++)words[j]=j%17===0?null:pack(j%3===0?21:79);
   const segments=kind==="reset"?[[0,k],[k,words.length]]:kind==="gap"?[[0,k],[end,words.length]]:kind==="unaligned"?[[1+Math.floor(rand()*63),words.length]]:[[0,words.length]];
   trial(kind,words,segments);
  }
 }
 ck(rows.stable.valid===48*(128-18),"stable warmup");
 ck(rows.gain.subsampleFalseAccept>0&&rows.gain.coarseFalseReject>0,"negative controls");
 const g=gate();g.feed(base,[pack(53)]);let rejected=false;try{g.feed(base,[pack(53)])}catch{rejected=true}ck(rejected,"rollback");
 return {seed,syntheticOnly:true,assertions,samples,outputs,rows,aggregate:{fullBlocks:18,oldestTailWords:24,tailHistoryEntries:19,certificateLookupsPerOutputAtMost:2,rawWordsInspectedPerOutput:64},notes:"Exact equivalence to conservative 1176-word support gate, not physical gain validity. Subsample comparator checks one in eight support words and endpoint code; no firmware or timing benchmark."};
}
console.log(JSON.stringify(experiment(),null,2));
