/*
Adaptive receiver-local warmup for anonymous reference ranking, 2026-12-11.
Synthetic only; no RF commands, payload decoding, identifiers, private data or TX.
Reviewed main 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8 README, unified-sensing/acquisition-calibration/research docs, research index, SDR reference and first noncoherent fusion code. SDR parent 42080700174108b5e097359e81e03350505da825: README, partial-source-association and dynamic-reference-paired reviewed. Issue #3 and PR #1: no new verified radar UART or concurrent acquisition.
Verified primary upstream at 25f7c167bd8878c2453559e6fe7dffbefbfb4339:
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/apps/osmosdr/README.rst (f9f49badb9b813956564f1f9c8598629a0c79600): settings changes restart stream, sample index gaps, uncalibrated gain indices.
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md (3e600265c989de6dd4b04b3ee8d67d9780632bfa): gain and saturation limitations; no measurement here. No new paper performance claim.
Reuses the original track's blind CS16 FFT, two-group association and two-target synthetic RD ranker from partial-source-association.mjs at 42080700174108b5e097359e81e03350505da825. Assumed 125kS/s, 512 pairs/block, 200ms abstract frames, +/-180Hz CFO bounds, 16x20/.7m RD bins and synthetic Doppler. These are not verified radar protocol or live cadence.
Compare whole-support warmup against receiver-local warmup. Both require >=2 current paired observations after three uninterrupted frames with matching boot/config/gain key, calibration lease covers full synthetic support (t +/- .1 frame), independent gain/clock flags and no clip/gap; two consecutive unanimous sign decisions before emitting diagnostic. Each valid current receiver, even one warming up, vetoes conflicting/uncertain relative peak contrast. No previous power values enter the current estimate, no hold during switching, no geometry, and no counting receiver observations as independent evidence. Missing/invalid resets receiver; association ambiguity or discontinuity resets all. No actual timing fit, gain detector, authenticated leases, calibrated contrast errors or reference extractor. Provisional .06 contrast radius, .05 margin; source quality not measured. Same-block relative peak contrast is not a calibrated reference quality metric. Epoch changes are synthetic per-node metadata, not necessarily real gain changes; known two-source count, simple narrowband signals, ideal source separation, no clutter/wideband/phase coherence. Hidden cochannel substitution and shared spectral bias are explicit negative controls. Alternating visibility may leave insufficient warmed support. Exact radar ranking fallback is by design, not spatial improvement. No production geometric SDR fusion. Frame counts correlated, no statistical confidence or physical accuracy/throughput claim.
Reproduce from repository root: node research/sdr-sensing/adaptive-reference-support.mjs
Executed core twice in V8 with identical results before commit. Node CLI available locally but direct git access blocked by DNS; no independent Node CLI reproduction in this run.
Results:
{
  "seed": 6121121,
  "fs_hz": 125000,
  "samples_per_block": 512,
  "frames_per_session": 20,
  "sessions_per_scenario": 16,
  "scenarios": 10,
  "iq_blocks": 15552,
  "radar_tensors": 16000,
  "assertions": 33463,
  "results": {
    "complete": {
      "frames": 320,
      "associated": 320,
      "fixed_ready": 256,
      "adaptive_ready": 256,
      "adaptive_only": 0,
      "adaptive_wrong_nominal": 0,
      "adaptive_mixed_ready": 0,
      "adaptive_used_links": 1280,
      "adaptive_withheld": {
        "warmup": 32,
        "confirmation": 32
      },
      "radar_exact_fallback": 320
    },
    "rotating_dropout": {
      "frames": 320,
      "associated": 320,
      "fixed_ready": 0,
      "adaptive_ready": 256,
      "adaptive_only": 256,
      "adaptive_wrong_nominal": 0,
      "adaptive_mixed_ready": 0,
      "adaptive_used_links": 512,
      "adaptive_withheld": {
        "warmup": 32,
        "confirmation": 32
      },
      "radar_exact_fallback": 320
    },
    "alternating_visibility": {
      "frames": 320,
      "associated": 320,
      "fixed_ready": 0,
      "adaptive_ready": 0,
      "adaptive_only": 0,
      "adaptive_wrong_nominal": 0,
      "adaptive_mixed_ready": 0,
      "adaptive_used_links": 0,
      "adaptive_withheld": {
        "warmup": 320
      },
      "radar_exact_fallback": 320
    },
    "staggered_epochs": {
      "frames": 320,
      "associated": 320,
      "fixed_ready": 0,
      "adaptive_ready": 256,
      "adaptive_only": 256,
      "adaptive_wrong_nominal": 0,
      "adaptive_mixed_ready": 0,
      "adaptive_used_links": 512,
      "adaptive_withheld": {
        "warmup": 32,
        "confirmation": 32
      },
      "radar_exact_fallback": 320
    },
    "lease_expiry": {
      "frames": 320,
      "associated": 320,
      "fixed_ready": 160,
      "adaptive_ready": 160,
      "adaptive_only": 0,
      "adaptive_wrong_nominal": 0,
      "adaptive_mixed_ready": 0,
      "adaptive_used_links": 800,
      "adaptive_withheld": {
        "warmup": 64,
        "confirmation": 32,
        "support": 64
      },
      "radar_exact_fallback": 320
    },
    "reported_gap": {
      "frames": 320,
      "associated": 320,
      "fixed_ready": 160,
      "adaptive_ready": 160,
      "adaptive_only": 0,
      "adaptive_wrong_nominal": 0,
      "adaptive_mixed_ready": 0,
      "adaptive_used_links": 800,
      "adaptive_withheld": {
        "warmup": 64,
        "confirmation": 32,
        "support": 64
      },
      "radar_exact_fallback": 320
    },
    "opposed_contrast": {
      "frames": 320,
      "associated": 320,
      "fixed_ready": 192,
      "adaptive_ready": 192,
      "adaptive_only": 0,
      "adaptive_wrong_nominal": 0,
      "adaptive_mixed_ready": 0,
      "adaptive_used_links": 960,
      "adaptive_withheld": {
        "warmup": 32,
        "confirmation": 32,
        "contrast": 64
      },
      "radar_exact_fallback": 320
    },
    "hidden_cochannel_substitution": {
      "frames": 320,
      "associated": 320,
      "fixed_ready": 256,
      "adaptive_ready": 256,
      "adaptive_only": 0,
      "adaptive_wrong_nominal": 0,
      "adaptive_mixed_ready": 144,
      "adaptive_used_links": 1280,
      "adaptive_withheld": {
        "warmup": 32,
        "confirmation": 32
      },
      "radar_exact_fallback": 320
    },
    "hidden_spectral_bias": {
      "frames": 320,
      "associated": 320,
      "fixed_ready": 272,
      "adaptive_ready": 272,
      "adaptive_only": 0,
      "adaptive_wrong_nominal": 160,
      "adaptive_mixed_ready": 0,
      "adaptive_used_links": 1360,
      "adaptive_withheld": {
        "warmup": 32,
        "confirmation": 16
      },
      "radar_exact_fallback": 320
    },
    "late_rejoin": {
      "frames": 320,
      "associated": 320,
      "fixed_ready": 160,
      "adaptive_ready": 256,
      "adaptive_only": 96,
      "adaptive_wrong_nominal": 0,
      "adaptive_mixed_ready": 0,
      "adaptive_used_links": 1136,
      "adaptive_withheld": {
        "warmup": 32,
        "confirmation": 32
      },
      "radar_exact_fallback": 320
    }
  }
}
*/
function experiment(){
 const seed=6121121,N=512,fs=125000,T=20,S=16,rad=180,move=400;
 let rng=seed,assertions=0,iqBlocks=0,tensors=0;
 const u=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return(rng+.5)/4294967296};
 const norm=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const check=(v,m)=>{assertions++;if(!v)throw Error(m)};
 const w=Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));
 const rev=Array.from({length:N},(_,i)=>{let r=0;for(let j=0;j<9;j++)r=(r<<1)|((i>>j)&1);return r});
 function raw(freq,amp){
  const ph=freq.map(()=>2*Math.PI*u()),a=new Int16Array(2*N);
  for(let i=0;i<N;i++){let x=.002*norm(),y=.002*norm();for(let j=0;j<freq.length;j++){let p=2*Math.PI*freq[j]*(i-(N-1)/2)/fs+ph[j];x+=amp[j]*Math.cos(p);y+=amp[j]*Math.sin(p)}a[2*i]=Math.round(32767*x);a[2*i+1]=Math.round(32767*y)}
  iqBlocks++;return a;
 }
 function scan(a,corr){
  const re=new Float64Array(N),im=new Float64Array(N);
  for(let i=0;i<N;i++){re[rev[i]]=a[2*i]*w[i];im[rev[i]]=a[2*i+1]*w[i]}
  for(let l=2;l<=N;l*=2)for(let k=0;k<l/2;k++){const c=Math.cos(-2*Math.PI*k/l),s=Math.sin(-2*Math.PI*k/l);for(let j=k;j<N;j+=l){let h=j+l/2,x=re[h]*c-im[h]*s,y=re[h]*s+im[h]*c;re[h]=re[j]-x;im[h]=im[j]-y;re[j]+=x;im[j]+=y}}
  const p=Array.from(re,(x,i)=>x*x+im[i]*im[i]),total=p.reduce((a,b)=>a+b,0),peaks=[];
  for(let k=5;k<N-5;k++){if(p[k]<=p[k-1]||p[k]<=p[k+1]||p[k]/total<.025)continue;
   const x=Math.log(Math.max(1,p[k-1])),y=Math.log(Math.max(1,p[k])),z=Math.log(Math.max(1,p[k+1])),d=.5*(x-z)/(x-2*y+z);
   if(!Number.isFinite(d)||Math.abs(d)>.5)continue;
   const f=(k+(k>N/2?-N:0)+d)*fs/N-corr;
   peaks.push({lo:f-rad,hi:f+rad,f,power:(p[k-1]+p[k]+p[k+1])/total,k});
  }
  if(peaks.length>2||(peaks.length===2&&Math.abs(peaks[0].k-peaks[1].k)<4))return {unresolved:true};
  return peaks.sort((a,b)=>a.f-b.f);
 }

 // Null = unavailable capture/metadata. [] = no accepted peak. unresolved != missing.
 const intersect=(a,b)=>{let lo=Math.max(a.lo,b.lo),hi=Math.min(a.hi,b.hi);return lo<=hi?{lo,hi}:null};
 function associate(nodes,minSupport){
  if(nodes.length!==5||nodes.some(n=>n!==null&&(!Array.isArray(n)||n.length>2||n.some(p=>!Number.isFinite(p.lo)||!Number.isFinite(p.hi)||p.lo>p.hi))))return [];
  let out=[],g=[[],[]],first=nodes.findIndex(n=>n?.length>0);
  if(first<0)return [];
  function descend(j){
   if(j===5){
    if(g.some(a=>a.length<minSupport))return;
    const groups=g.map(a=>({lo:Math.max(...a.map(m=>m.p.lo)),hi:Math.min(...a.map(m=>m.p.hi)),members:[...a],support:a.reduce((m,x)=>m|(1<<x.j),0)}));
    if(groups.some(a=>a.lo>a.hi))return;
    // Do not assign ordered track labels when the common feasible intervals overlap.
    if(intersect(groups[0],groups[1])){out.push({ambiguous:true});return;}
    out.push(groups.sort((a,b)=>a.lo-b.lo));return;
   }
   const n=nodes[j];if(!n||!n.length){descend(j+1);return;}
   for(let b=0;b<2;b++){
    if(j===first&&b===1)continue; // remove only global label symmetry
    g[b].push({j,p:n[0]});if(n.length===2)g[1-b].push({j,p:n[1]});
    descend(j+1);g[b].pop();if(n.length===2)g[1-b].pop();
   }
  }descend(0);return out;
 }
 function unique(nodes,min){const h=associate(nodes,min);return h.length===1&&!h[0].ambiguous?h[0]:null}
 function compare(g){
  const pairs=g[0].members.flatMap(a=>g[1].members.filter(b=>a.j===b.j).map(b=>a.p.power-b.p.power));
  if(pairs.length<2)return null;
  // Same-block relative peak contrast, NOT absolute calibrated power or reference quality.
  return pairs.reduce((s,x)=>s+x,0)/pairs.length;
 }
 const I=(lo,hi,power=.5)=>({lo,hi,power});
 const A=I(0,2),B=I(10,12),C=I(20,22);
 check(!unique([[A],[A],[A],[B],[B]],3),"undercoverage");
 check(!!unique([[A],[A],[A,B],[B],[B]],3),"partial coverage");
 check(compare(unique([[A],[A],[A,B],[B],[B]],3))===null,"insufficient paired contrast");
 check(!unique([[A,B],[A,B],[A,B],[C],null],3),"do not discard conflicting observed peak");
 check(!unique([[A,B],[A,B],[A,B],{unresolved:true},null],3),"unresolved is not missing");
 check(!unique(Array.from({length:5},()=>[I(0,3),I(1,4)]),3),"ambiguous intervals");
 check(!unique([[I(0,2),B],[I(1,3),B],[I(2.5,4),B],null,null],3),"pairwise chain");
 // Fixed finite workload: at most 2^4 assignments for exactly five nodes, no unknown identity upgrade.
 const sites=[[0,0],[10,0],[10,10],[0,10],[5,0]],grid=[];
 for(let x=.25;x<10;x+=.5)for(let y=.25;y<10;y+=.5)grid.push([x,y]);
 const rd=(p,j)=>{let dx=p[0]-sites[j][0],dy=p[1]-sites[j][1],r=Math.hypot(dx,dy);return [r/.7-.5,9.5+3*dx/Math.max(.1,r)]};
 const pre=grid.map(p=>sites.map((_,j)=>{let [r,d]=rd(p,j);r=Math.round(r);d=Math.round(d);return r>=0&&r<16&&d>=0&&d<20?r*20+d:-1}));
 function radar(truth){return sites.map((_,j)=>{let v=truth.map(p=>rd(p,j));tensors++;return Array.from({length:320},(_,k)=>Math.max(0,.12+.04*norm())+v.reduce((s,[r,d])=>s+.6*Math.exp(-.5*((Math.floor(k/20)-r)**2/.75**2+(k%20-d)**2/.85**2)),0))})}
 function rank(maps,diagnostic){
  if(diagnostic?.referenceVerified||diagnostic?.geometryVerified)throw Error("no calibrated map");
  const scores=pre.map((p,id)=>({id,s:p.reduce((s,k,j)=>s+(k<0?0:maps[j][k]),0)})).sort((a,b)=>b.s-a.s||a.id-b.id);
  const a=scores[0],b=scores.find(x=>Math.hypot(grid[x.id][0]-grid[a.id][0],grid[x.id][1]-grid[a.id][1])>=1.5);return [a,b];
 }


 // Warmup is receiver-local, and only current paired contrast enters a decision.
 // Every valid current receiver (even a warming one) can veto disagreement.
 function selector(adaptive){
  let history=Array(5).fill(null),previous=null,maskKey=null,streak=0,choice=null,choiceCount=0;
  function reset(){history.fill(null);previous=null;maskKey=null;streak=0;choice=null;choiceCount=0}
  return (g,meta,t)=>{
   if(!g||previous&&g.some((a,k)=>!intersect(a,{lo:previous[k].lo-move,hi:previous[k].hi+move}))){reset();return {ready:false,why:"association",used:[]}}
   previous=g;
   const now=[];
   for(let j=0;j<5;j++){
    const a=g[0].members.find(m=>m.j===j),b=g[1].members.find(m=>m.j===j),m=meta[j];
    // Synthetic lease bounds expressed in frame ticks, inclusive acquisition support.
    // Identity or geometry never inferred from these metadata.
    if(!a||!b||!m||m.gap||m.clip||!m.gainOK||!m.clockOK||m.key!==m.calKey||m.from>t-.1||m.to<t+.1){history[j]=null;continue}
    const d=a.p.power-b.p.power-m.bias;
    if(!Number.isFinite(d)||!Number.isFinite(m.err)||m.err<0){history[j]=null;continue}
    const old=history[j],count=old&&old.key===m.key&&old.t===t-1?Math.min(3,old.count+1):1;
    history[j]={key:m.key,t,count};
    now.push({j,key:m.key,lo:d-m.err,hi:d+m.err,count});
   }
   const key=now.map(x=>x.j+":"+x.key).join(",");
   if(key===maskKey)streak=Math.min(3,streak+1);else{streak=1;maskKey=key}
   const warm=adaptive?now.filter(x=>x.count>=3):(streak>=3?now:[]);
   const sign=now.length>=2&&now.every(x=>x.lo>.05)?0:now.length>=2&&now.every(x=>x.hi<-.05)?1:null;
   // No stale selected source during pending confirmation, any conflict or insufficient support.
   if(warm.length<2||sign===null){choice=null;choiceCount=0;return {ready:false,why:now.length<2?"support":sign===null?"contrast":"warmup",used:[]}}
   if(choice===sign)choiceCount=Math.min(2,choiceCount+1);else{choice=sign;choiceCount=1}
   if(choiceCount<2)return {ready:false,why:"confirmation",used:[]};
   return {ready:true,choice,used:warm.map(x=>x.j),referenceVerified:false,geometryVerified:false,correlationGroup:"unverified-mixed-band"};
  };
 }
 const modes=["complete","rotating_dropout","alternating_visibility","staggered_epochs","lease_expiry","reported_gap","opposed_contrast","hidden_cochannel_substitution","hidden_spectral_bias","late_rejoin"];
 const results={};
 for(const mode of modes){
  const q={frames:0,associated:0,fixed_ready:0,adaptive_ready:0,adaptive_only:0,adaptive_wrong_nominal:0,adaptive_mixed_ready:0,adaptive_used_links:0,adaptive_withheld:{},radar_exact_fallback:0};
  for(let s=0;s<S;s++){
   const off=sites.map((_,j)=>(j-2)*4000+300*(u()-.5)),res=sites.map(()=>100*(u()-.5)),base=28000+1000*u();
   const fixed=selector(false),adaptive=selector(true),trace=[];
   for(let t=0;t<T;t++){
    q.frames++;
    const f=[base+100*t,base+5200-60*t],nodes=[],meta=[];
    const nominal=t<10?0:1;
    for(let j=0;j<5;j++){
     let epoch=mode==="staggered_epochs"?Math.floor((t+j)/5):0;
     let m={key:"b0:c0:g"+epoch,calKey:"b0:c0:g"+epoch,from:-1,to:T,bias:0,err:.06,gainOK:true,clockOK:true,gap:false,clip:false};
     if(mode==="staggered_epochs"&&(t+j)%5===0)m.calKey="old";
     if(mode==="lease_expiry"&&t>=8&&t<12)m.to=7.95;
     if(mode==="reported_gap"&&t>=8&&t<12)m.gap=true;
     meta.push(m);
     if(mode==="rotating_dropout"&&j===t%5||mode==="late_rejoin"&&j===4&&t>=4&&t<12){nodes.push(null);continue}
     let idx=[0,1];
     if(mode==="alternating_visibility")idx=j===t%5?[0]:j===(t+1)%5?[1]:[0,1];
     const corr=off[j]+20*t,jitter=(u()-.5)*.004;
     const freq=idx.map(k=>f[k]+corr+res[j]+(k===0?500:-300)*jitter);
     let strong=nominal;
     if(mode==="opposed_contrast"&&j===4&&t>=6&&t<10)strong=1-nominal;
     if(mode==="hidden_spectral_bias"&&t>=10)strong=1-nominal;
     const amp=idx.map(k=>idx.length===1?.13:k===strong?.12:.07);
     const peaks=scan(raw(freq,amp),corr);
     if(Array.isArray(peaks))for(const p of peaks){
      let k=idx.length===1?idx[0]:Math.abs(p.f+corr-freq[0])<Math.abs(p.f+corr-freq[1])?0:1;
      p.truth=mode==="hidden_cochannel_substitution"&&j===4&&k===1&&t>=10?3:k;
     }
     nodes.push(peaks);
    }
    const g=unique(nodes,3);
    if(g)q.associated++;
    const a=adaptive(g,meta,t),b=fixed(g,meta,t);
    trace.push({g,meta});
    if(b.ready)q.fixed_ready++;
    if(a.ready){
     q.adaptive_ready++;q.adaptive_used_links+=a.used.length;
     if(!b.ready)q.adaptive_only++;
     if(a.choice!==nominal)q.adaptive_wrong_nominal++;
     if(new Set(g[a.choice].members.map(m=>m.p.truth)).size>1)q.adaptive_mixed_ready++;
     check(a.used.length>=2&&new Set(a.used).size===a.used.length,"minimum unique warm support");
     for(const j of a.used)for(let k=t-2;k<=t;k++){
      const h=trace[k],m=h.meta[j];
      check(!!h.g&&h.g.every(x=>x.members.some(y=>y.j===j))&&m.key===meta[j].key&&m.calKey===m.key&&!m.gap&&!m.clip&&m.gainOK&&m.clockOK&&m.from<=k-.1&&m.to>=k+.1,"fresh same-epoch three-frame support");
     }
     check(!a.referenceVerified&&!a.geometryVerified,"no identity upgrade");
    }else q.adaptive_withheld[a.why]=(q.adaptive_withheld[a.why]||0)+1;
    if((mode==="lease_expiry"||mode==="reported_gap")&&t>=8&&t<12)check(!a.ready&&!b.ready,"all invalid");
    if(mode==="opposed_contrast"&&t>=6&&t<10)check(!a.ready&&!b.ready,"conflicting valid receiver veto");
    const maps=radar([[2+.12*t,3+.02*s],[8-.12*t,7-.02*s]]);
    check(JSON.stringify(rank(maps,null))===JSON.stringify(rank(maps,a)),"exact radar fallback");q.radar_exact_fallback++;
   }
  }
  check(q.frames===q.adaptive_ready+Object.values(q.adaptive_withheld).reduce((a,b)=>a+b,0),"accounting");
  results[mode]=q;
 }
 check(results.complete.adaptive_ready===results.complete.fixed_ready&&results.complete.adaptive_ready>0,"same baseline");
 check(results.rotating_dropout.fixed_ready===0&&results.rotating_dropout.adaptive_ready>0,"rotating coverage");
 check(results.alternating_visibility.adaptive_ready===0,"too little continuous support");
 check(results.staggered_epochs.adaptive_ready>results.staggered_epochs.fixed_ready,"staggered calibration changes");
 check(results.hidden_cochannel_substitution.adaptive_mixed_ready>0,"identity failure remains");
 check(results.hidden_spectral_bias.adaptive_wrong_nominal>0,"hidden spectral bias remains");
 return {seed,fs_hz:fs,samples_per_block:N,frames_per_session:T,sessions_per_scenario:S,scenarios:modes.length,iq_blocks:iqBlocks,radar_tensors:tensors,assertions,results};
}

console.log(JSON.stringify(experiment(),null,2));
