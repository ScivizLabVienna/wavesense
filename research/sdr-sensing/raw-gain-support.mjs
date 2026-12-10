// Original host-only synthetic diagnostic. No hardware commands or upstream source copied.
function run(){
 const seed=6121022,D1=8,L1=32,D2=8,L2=144,D=D1*D2,L=L1+D1*(L2-1),N=8192,K=80,tol=.08;
 let assertions=0; const check=(v,m)=>{assertions++;if(!v)throw Error(m)};
 const signed10=x=>x&512?x-1024:x;
 function decode(w){return {i:signed10((w>>>10)&1023),q:signed10(w&1023),code:(w>>>20)&255,reserved:w>>>28}}
 function pack(i,q,code,reserved){return (((reserved&15)<<28)|((code&255)<<20)|((i&1023)<<10)|(q&1023))>>>0}
 const scale={21:.25,53:1,79:2};
 for(let k=-512;k<512;k++){const a=decode(pack(k,-1-k,k&255,k&15));check(a.i===k&&a.q===-1-k&&a.code===(k&255)&&a.reserved===(k&15),"word extraction")}
 check((pack(50,-17,21,0)&0xfffff)===(pack(50,-17,79,15)&0xfffff),"I/Q packing cannot retain upper bits");
 check(L===1176&&D===64,"support length");
 function filtered(a){
  const first=[];let s=0;for(let j=0;j<a.length;j++){s+=a[j];if(j>=L1)s-=a[j-L1];if(j>=L1-1&&(j-L1+1)%D1===0)first.push(s/L1)}
  const out=[];s=0;for(let j=0;j<first.length;j++){s+=first[j];if(j>=L2)s-=first[j-L2];if(j>=L2-1&&(j-L2+1)%D2===0)out.push(s/L2)}return out;
 }
 const ones=Array(L).fill(1);check(filtered(ones).length===1&&filtered(ones)[0]===1,"exact support");
 const left=Array(L).fill(0),right=left.slice();left[0]=1;right[L-1]=1;check(filtered(left)[0]>0&&filtered(right)[0]>0,"both endpoints contribute");check(filtered(ones.slice(1)).length===0,"incomplete support");
 function classify(words,valid,certificate){
  if(words.length!==valid.length)throw Error("length mismatch");
  const i=[],q=[],codes=[],bad=[0],change=[0];
  for(let n=0;n<words.length;n++){const a=decode(words[n]);i.push(a.i);q.push(a.q);codes.push(a.code);bad.push(bad[n]+(!valid[n]||scale[a.code]===undefined||a.i===-512||a.i===511||a.q===-512||a.q===511?1:0));change.push(change[n]+(n>0&&a.code!==codes[n-1]?1:0))}
  const fi=filtered(i),fq=filtered(q);return fi.map((x,k)=>{const a=k*D,b=a+L,code=codes[b-1],s=scale[code];const endpoint=certificate&&s!==undefined&&valid[b-1]&&codes[a]===code;const full=certificate&&s!==undefined&&bad[b]===bad[a]&&change[b]===change[a+1];const p=s===undefined?null:(x*x+fq[k]*fq[k])/(s*s);return {a,b,endpoint,full,p}});
 }
 const cases=["stable","step","hidden_excursion","unknown_code","gap","raw_clip","false_metadata","unverified"];
 const rows=[];
 for(const kind of cases){let endpoint=0,full=0,endpointWrong=0,fullWrong=0,total=0,maxStableError=0;
  for(let k=0;k<K;k++){
   let st=(seed+k*7919)>>>0;const rnd=()=>{st=(Math.imul(st,1664525)+1013904223)>>>0;return(st+.5)/4294967296};
   const theta=2*Math.PI*rnd(),amp=80+40*rnd(),x=amp*Math.cos(theta),y=amp*Math.sin(theta),truth=x*x+y*y,start=1400+Math.floor(rnd()*3200),end=start+200+Math.floor(rnd()*500),words=[],valid=[];
   for(let n=0;n<N;n++){
    let g=53,c=53,ok=true;
    if(kind==="stable")g=c=[21,53,79][k%3];
    if(kind==="step"&&n>=start)g=c=21;
    if((kind==="hidden_excursion"||kind==="false_metadata")&&n>=start&&n<end){g=21;if(kind!=="false_metadata")c=21}
    if(kind==="unknown_code"&&n>=start&&n<end)c=255;
    if(kind==="gap"&&n>=start&&n<end)ok=false;
    const clamp=v=>Math.max(-512,Math.min(511,Math.round(v)));
    let i=ok?clamp(x*scale[g]):0,q=ok?clamp(y*scale[g]):0;
    if(kind==="raw_clip"&&n>=start&&n<end)i=511;
    words.push(pack(i,q,c,Math.floor(rnd()*16)));valid.push(ok);
   }
   for(const f of classify(words,valid,kind!=="unverified")){
    total++;const wrong=f.p!==null&&Math.abs(f.p/truth-1)>tol;
    if(f.endpoint){endpoint++;if(wrong)endpointWrong++}
    if(f.full){full++;if(wrong)fullWrong++;check(f.endpoint,"full implies endpoint");if(kind==="stable")maxStableError=Math.max(maxStableError,Math.abs(f.p/truth-1))}
   }
  }
  rows.push({kind,total,endpointAccepted:endpoint,endpointWrong,fullAccepted:full,fullWrong,...(kind==="stable"?{maxStableError}: {})});
 }
 const get=k=>rows.find(r=>r.kind===k);
 check(get("stable").fullAccepted===get("stable").total&&get("stable").fullWrong===0,"stable calibration");
 for(const k of ["step","hidden_excursion","unknown_code","gap","raw_clip"])check(get(k).fullWrong===0&&get(k).fullAccepted<get(k).total,"support rejects "+k);
 check(get("hidden_excursion").endpointWrong>0,"endpoint misses excursion");
 check(get("false_metadata").fullWrong>0,"false metadata defeats full support");
 check(get("unverified").fullAccepted===0,"unknown semantics abstain");
 return {syntheticOnly:true,seed,rawRateHz:16000000,D1,L1,D2,L2,D,L,N,capturesPerCase:K,totalCaptures:K*cases.length,totalRawWords:K*cases.length*N,relativePowerErrorThreshold:tol,assertions,rows,notes:"Illustrative rectangular cascade with upstream nominal support dimensions at decimation 64, not upstream coefficients or exact device indexing. Hypothetical gain codes and certificate; no RF or actual metadata validation."}
}
console.log(JSON.stringify(run(),null,2));
