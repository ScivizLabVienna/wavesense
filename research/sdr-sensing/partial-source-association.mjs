/*
Partial-node anonymous source association and same-support switching, 2026-12-11.
Synthetic only; no RF commands, payload decoding, identifiers, private data, or TX.
Reviewed main 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8 README, unified-sensing/acquisition-calibration/research docs, research index, SDR reference and first noncoherent fusion experiments. SDR parent 3f29f29c7bdf02879347acdc1925287f0bee3bed: README, frequency-drift-association and multisource-hypotheses reviewed. Issue #3 and PR #1 read; no new verified radar UART activity or concurrent SDR/UART.
Primary upstream sources checked at 25f7c167bd8878c2453559e6fe7dffbefbfb4339:
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/apps/osmosdr/README.rst (blob f9f49badb9b813956564f1f9c8598629a0c79600): upstream lists 125 kS/s and stream restart/gaps on setting changes, not verified here.
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/_crystal-calibration/02-model-storage-use.md (blob 12e9e61da763ec394654e8617c5dac1795f048f1): running streams keep initial correction. No new paper performance claim.

Method: reuse previous synthetic CS16 Hann FFT, 512 samples at assumed 125 kS/s, blind one/two peak discovery. Every observed accepted peak must be assigned, with at most one per receiver per group. Exhaustive two-group assignment, global frequency interval intersection, disjoint ordered group intervals and unique feasible partition (up to label exchange); at least three receiver observations per group. Null is declared missing/invalid metadata; unresolved >2 detected peaks or detected too-close pair is not missing, rejects whole frame. Missing peaks are not zero power; no assumption of independent receiver errors, no probabilistic confidence from support. Frequency bounds +/-180Hz, frame step 200ms, reachability +/-400Hz/frame, thresholds and minimum support provisional. Known two-source count is a simulation prior, not established by discovery; actual undetected peaks, unresolved merged peaks, unseen emitters, calibration bias and cochannel source substitution are possible. Frequency compatibility cannot establish identity or a reference channel.
Same-block relative peak contrast only over >=2 common receivers; naive diagnostic averages over differing receiver populations (not a calibrated score). Two-frame warmup and two-frame switching hysteresis, reset on support change, absence, insufficient overlap or frequency discontinuity. No cross-gap interpolation or geometric contribution; diagnostic only. This is intentionally conservative and may be unusable under rapidly changing support. Fixture flags reported calibration loss as unavailable, not a measured detector. Real epoch/clock/gain/lifetime checks must be implemented upstream. No calibrated source-quality metric, wideband/OFDM, clutter, asynchronous transport, RF coherence, bistatic range, or persistent track rollback.
Joint fixture uses synthetic two-target 16x20 radar tensors with .7m gates and synthetic Doppler convention; 2D rank top two with NMS; exact fallback for all frames, not a spatial performance comparison. Frame counts correlated; no statistical confidence or physical accuracy/throughput claim. All raw samples generated in memory; no files or device access. 
Reproduce: node research/sdr-sensing/partial-source-association.mjs
Executed core twice in V8 with identical JSON; local Node CLI not independently run because container cannot resolve github.com. 
Results:
{
  "seed": 6121120,
  "fs_hz": 125000,
  "samples_per_block": 512,
  "frames_per_session": 20,
  "sessions_per_scenario": 16,
  "scenarios": 10,
  "iq_blocks": 15552,
  "radar_tensors": 16000,
  "assertions": 7714,
  "results": {
    "complete": {
      "frames": 320,
      "strict_groups": 320,
      "partial_groups": 320,
      "partial_mixed_groups": 0,
      "partial_unknown": 0,
      "partial_ambiguous": 0,
      "contrast_available": 320,
      "diagnostic_ready": 256,
      "support_resets": 0,
      "continuity_resets": 0,
      "selected_switches": 16,
      "hidden_mixed_ready_frames": 0,
      "naive_disjoint_rank_reversals": 0,
      "radar_exact_fallback": 320
    },
    "rotating_dropout": {
      "frames": 320,
      "strict_groups": 0,
      "partial_groups": 320,
      "partial_mixed_groups": 0,
      "partial_unknown": 0,
      "partial_ambiguous": 0,
      "contrast_available": 320,
      "diagnostic_ready": 192,
      "support_resets": 48,
      "continuity_resets": 0,
      "selected_switches": 0,
      "hidden_mixed_ready_frames": 0,
      "naive_disjoint_rank_reversals": 0,
      "radar_exact_fallback": 320
    },
    "complementary_visibility": {
      "frames": 320,
      "strict_groups": 0,
      "partial_groups": 320,
      "partial_mixed_groups": 0,
      "partial_unknown": 0,
      "partial_ambiguous": 0,
      "contrast_available": 320,
      "diagnostic_ready": 256,
      "support_resets": 0,
      "continuity_resets": 0,
      "selected_switches": 16,
      "hidden_mixed_ready_frames": 0,
      "naive_disjoint_rank_reversals": 0,
      "radar_exact_fallback": 320
    },
    "one_shared_receiver": {
      "frames": 320,
      "strict_groups": 0,
      "partial_groups": 320,
      "partial_mixed_groups": 0,
      "partial_unknown": 0,
      "partial_ambiguous": 0,
      "contrast_available": 0,
      "diagnostic_ready": 0,
      "support_resets": 0,
      "continuity_resets": 0,
      "selected_switches": 0,
      "hidden_mixed_ready_frames": 0,
      "naive_disjoint_rank_reversals": 0,
      "radar_exact_fallback": 320
    },
    "alternating_support": {
      "frames": 320,
      "strict_groups": 0,
      "partial_groups": 320,
      "partial_mixed_groups": 0,
      "partial_unknown": 0,
      "partial_ambiguous": 0,
      "contrast_available": 320,
      "diagnostic_ready": 0,
      "support_resets": 304,
      "continuity_resets": 0,
      "selected_switches": 0,
      "hidden_mixed_ready_frames": 0,
      "naive_disjoint_rank_reversals": 0,
      "radar_exact_fallback": 320
    },
    "reported_calibration_loss": {
      "frames": 320,
      "strict_groups": 256,
      "partial_groups": 320,
      "partial_mixed_groups": 0,
      "partial_unknown": 0,
      "partial_ambiguous": 0,
      "contrast_available": 320,
      "diagnostic_ready": 208,
      "support_resets": 32,
      "continuity_resets": 0,
      "selected_switches": 16,
      "hidden_mixed_ready_frames": 0,
      "naive_disjoint_rank_reversals": 0,
      "radar_exact_fallback": 320
    },
    "unflagged_conflict": {
      "frames": 320,
      "strict_groups": 0,
      "partial_groups": 0,
      "partial_mixed_groups": 0,
      "partial_unknown": 320,
      "partial_ambiguous": 0,
      "contrast_available": 0,
      "diagnostic_ready": 0,
      "support_resets": 0,
      "continuity_resets": 0,
      "selected_switches": 0,
      "hidden_mixed_ready_frames": 0,
      "naive_disjoint_rank_reversals": 0,
      "radar_exact_fallback": 320
    },
    "cochannel_substitution": {
      "frames": 320,
      "strict_groups": 320,
      "partial_groups": 320,
      "partial_mixed_groups": 160,
      "partial_unknown": 0,
      "partial_ambiguous": 0,
      "contrast_available": 320,
      "diagnostic_ready": 256,
      "support_resets": 0,
      "continuity_resets": 0,
      "selected_switches": 16,
      "hidden_mixed_ready_frames": 128,
      "naive_disjoint_rank_reversals": 0,
      "radar_exact_fallback": 320
    },
    "close_unresolved": {
      "frames": 320,
      "strict_groups": 0,
      "partial_groups": 0,
      "partial_mixed_groups": 0,
      "partial_unknown": 320,
      "partial_ambiguous": 0,
      "contrast_available": 0,
      "diagnostic_ready": 0,
      "support_resets": 0,
      "continuity_resets": 0,
      "selected_switches": 0,
      "hidden_mixed_ready_frames": 0,
      "naive_disjoint_rank_reversals": 0,
      "radar_exact_fallback": 320
    },
    "third_peak": {
      "frames": 320,
      "strict_groups": 0,
      "partial_groups": 0,
      "partial_mixed_groups": 0,
      "partial_unknown": 320,
      "partial_ambiguous": 0,
      "contrast_available": 0,
      "diagnostic_ready": 0,
      "support_resets": 0,
      "continuity_resets": 0,
      "selected_switches": 0,
      "hidden_mixed_ready_frames": 0,
      "naive_disjoint_rank_reversals": 0,
      "radar_exact_fallback": 320
    }
  }
}
*/

function experiment(){
 const seed=6121120,N=512,fs=125000,T=20,S=16,rad=180,move=400;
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

 const modes=["complete","rotating_dropout","complementary_visibility","one_shared_receiver","alternating_support","reported_calibration_loss","unflagged_conflict","cochannel_substitution","close_unresolved","third_peak"];
 const results={};
 for(const mode of modes){
  const q={frames:0,strict_groups:0,partial_groups:0,partial_mixed_groups:0,partial_unknown:0,partial_ambiguous:0,contrast_available:0,diagnostic_ready:0,support_resets:0,continuity_resets:0,selected_switches:0,hidden_mixed_ready_frames:0,naive_disjoint_rank_reversals:0,radar_exact_fallback:0};
  for(let s=0;s<S;s++){
   const off=sites.map((_,j)=>(j-2)*4000+300*(u()-.5)),res=sites.map(()=>100*(u()-.5)),base=28000+1000*u();
   let prev=null,selected=null,warm=0,pending=null,pendingCount=0;
   for(let t=0;t<T;t++){
    q.frames++;
    const f=[base+100*t,base+5200-60*t],nodes=[];
    if(mode==="close_unresolved")f[1]=f[0]+350;
    for(let j=0;j<5;j++){
     if(mode==="rotating_dropout"&&j===Math.floor(t/5)%5||mode==="reported_calibration_loss"&&j>=3&&t>=8&&t<12){nodes.push(null);continue}
     let idx=[0,1];
     if(mode==="complementary_visibility")idx=j===0?[0]:j===4?[1]:[0,1];
     if(mode==="one_shared_receiver")idx=j<2?[0]:j>2?[1]:[0,1];
     if(mode==="alternating_support")idx=j===(t%5)?[0]:j===((t+1)%5)?[1]:[0,1];
     if(mode==="third_peak"&&j===4)idx=[0,1,2];
     const corr=off[j]+20*t,jitter=(u()-.5)*.004;
     const freq=idx.map(k=>(k===2?base+10000:f[k])+corr+res[j]+(k===0?500:-300)*jitter+(mode==="unflagged_conflict"&&j===4?1800:0));
     const amp=idx.map(k=>k===2?.11:idx.length===1?.13:(t<10?(k===0?.12:.07):(k===0?.07:.12)));
     const peaks=scan(raw(freq,amp),corr);
     if(Array.isArray(peaks)){
      // Evaluation only; association and selection never read truth labels.
      for(const p of peaks){let k=0;for(let i=1;i<freq.length;i++)if(Math.abs(p.f+corr-freq[i])<Math.abs(p.f+corr-freq[k]))k=i;p.truth=mode==="cochannel_substitution"&&j===4&&idx[k]===1&&t>=10?3:idx[k]}
     }
     nodes.push(peaks);
    }
    const strict=unique(nodes,5),h=associate(nodes,3),g=h.length===1&&!h[0].ambiguous?h[0]:null;
    if(strict)q.strict_groups++;
    let mixed=false;
    if(g){
     q.partial_groups++;for(const a of g)if(new Set(a.members.map(m=>m.p.truth)).size>1){q.partial_mixed_groups++;mixed=true;}
     check(g.every(a=>a.members.length>=3&&a.lo<=a.hi),"valid group");
     check(g.reduce((n,a)=>n+a.members.length,0)===nodes.reduce((n,a)=>n+(a?.length??0),0),"no silent peak discard");
    }else if(h.length)q.partial_ambiguous++;else q.partial_unknown++;
    const c=g?compare(g):null;
    if(c!==null){
     q.contrast_available++;
     const naive=g.map(a=>a.members.reduce((s,m)=>s+m.p.power,0)/a.members.length);
     if(Math.sign(naive[0]-naive[1])!==Math.sign(c))q.naive_disjoint_rank_reversals++;
    }
    // Reset on changed support even if frequencies remain compatible. This sacrifices availability
    // but does not silently compare different populations or carry old evidence across epochs.
    if(!g||c===null){
     if(prev)q.continuity_resets++;prev=null;selected=null;warm=0;pending=null;pendingCount=0;
    }else{
     let reset=false;
     if(prev&&g.some((a,k)=>a.support!==prev[k].support)){q.support_resets++;reset=true;}
     if(prev&&g.some((a,k)=>!intersect(a,{lo:prev[k].lo-move,hi:prev[k].hi+move}))){q.continuity_resets++;reset=true;}
     if(reset){prev=null;selected=null;warm=0;pending=null;pendingCount=0;}
     prev=g;
     const want=c>=0?0:1;
     if(selected===null){selected=want;warm=2;}
     else if(want!==selected&&Math.abs(c)>.15){
      if(pending===want)pendingCount++;else{pending=want;pendingCount=1;}
      if(pendingCount>=2){selected=want;warm=2;pending=null;pendingCount=0;q.selected_switches++;}
     }else{pending=null;pendingCount=0;}
     if(warm>0)warm--;else{q.diagnostic_ready++;if(mixed)q.hidden_mixed_ready_frames++;}
    }
    const diagnostic={referenceVerified:false,geometryVerified:false,correlationGroup:"unverified-mixed-band"};
    const maps=radar([[2+.12*t,3+.02*s],[8-.12*t,7-.02*s]]);
    check(JSON.stringify(rank(maps,null))===JSON.stringify(rank(maps,diagnostic)),"radar fallback");q.radar_exact_fallback++;
   }
  }
  check(q.frames===q.partial_groups+q.partial_unknown+q.partial_ambiguous,"group accounting");
  check(q.strict_groups<=q.partial_groups&&q.diagnostic_ready<=q.contrast_available&&q.contrast_available<=q.partial_groups,"subset accounting");
  results[mode]=q;
 }
 check(results.complete.strict_groups===S*T,"complete");
 check(results.rotating_dropout.partial_groups===S*T&&results.rotating_dropout.strict_groups===0,"rotating dropout");
 check(results.complementary_visibility.partial_groups===S*T&&results.complementary_visibility.contrast_available===S*T,"partial visibility");
 check(results.one_shared_receiver.partial_groups===S*T&&results.one_shared_receiver.contrast_available===0,"no paired ranking");
 check(results.alternating_support.diagnostic_ready===0,"changing support cannot warm");
 check(results.unflagged_conflict.partial_groups===0&&results.third_peak.partial_groups===0,"contradictory data");
 check(results.cochannel_substitution.partial_mixed_groups>0&&results.cochannel_substitution.hidden_mixed_ready_frames>0,"identity negative control");
 return {seed,fs_hz:fs,samples_per_block:N,frames_per_session:T,sessions_per_scenario:S,scenarios:modes.length,iq_blocks:iqBlocks,radar_tensors:tensors,assertions,results};
}

console.log(JSON.stringify(experiment(),null,2));
