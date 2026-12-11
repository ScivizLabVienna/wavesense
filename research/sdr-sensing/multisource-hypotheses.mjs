/*
Multi-source anonymous frequency hypotheses and diagnostic switching, 2026-12-11.
Synthetic only; no RF commands, payload decoding, identifiers, private data, or TX.
Current main README, unified-sensing/acquisition-calibration/research docs, room10m and SDR-reference experiments, main fusion experiment, research index and SDR branch README/dynamic-reference-paired/frequency-drift-association reviewed. SDR parent cc75ccabb65a1e72098af000b5041c88804e5e42 confirmed at branch head. Issue #3 and PR #1 reviewed; no verified radar UART activity or concurrent SDR/UART.

Primary firmware documentation rechecked at pinned commit 25f7c167bd8878c2453559e6fe7dffbefbfb4339:
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/_crystal-calibration/02-model-storage-use.md (blob 12e9e61da763ec394654e8617c5dac1795f048f1): running streams keep initial correction.
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/apps/osmosdr/README.rst (blob f9f49badb9b813956564f1f9c8598629a0c79600): upstream S3 USB mode uses dedicated core and lists 125 kS/s; not measured on our Super Mini or concurrently with UART. No new paper performance claim.

Method: one mixed synthetic CS16 block with two narrowband tones per paired receiver, independent phase each block, Hann FFT 512 @125 kS/s (not measured), blind local peaks >2.5% total power, 4-bin minimum separation, exactly two peaks required. Hypothetical independently validated residual CFO, time and peak error are combined into a provisional +/-180 Hz interval; actual calibration not implemented. 200 ms nominal frame step, +/-400 Hz reachability per frame (assumes bounded frequency drift, not physical identity). Exhaustively enumerate 16 possible cross-node permutations with node0 as label anchor; require global common frequency intersection for each group, not merely connected pairwise graph. Strict five-node/two-peak coverage is deliberately conservative; missing or unresolved peaks fail closed. For temporal association require unique feasible permutation across frames, no immediate reacquisition on failure; new generations after gaps/declared epoch, no old identity restored. Diagnostic selection uses mean relative power (not calibrated source quality), 0.15 margin, two-frame hysteresis and two-frame warmup; resets on missing/ambiguous association. It does NOT prove source identity, reference extraction, Doppler, geometry, or independence. All diagnostic flags keep geometry/reference false, correlation group shared. Truth labels used only in evaluation, not grouping, ranking, or switching. Hidden equal-frequency replacement demonstrates unobservability even with unique hypotheses. Hidden CFO error is deliberately outside assumed bounds. No clutter/wideband/OFDM/more than two sources, no asynchronous queue replay or actual transport, no persistent tracker rollback. Strongest-power baseline is deliberately simplistic, counts only all-five evaluable frames. No physical accuracy or throughput.

Joint fixture: two moving synthetic targets, five 16x20 radar tensors with .7m gates and synthetic Doppler mapping, known horizontal velocity convention; grid 0.5m XY top two scores with NMS. Exact radar fallback checked because diagnostic source hypotheses are not verified; no geometric fusion or improvement claim. Counts are correlated frames/groups, not independent samples or confidence. Thresholds, coverage rule, and diagnostic scoring are research decisions, not deployment defaults.
Reproduce from repository root: node research/sdr-sensing/multisource-hypotheses.mjs
Executed twice in available V8 with identical JSON; independent Node CLI not executed. Seed and aggregate results:
{
  "seed": 6121119,
  "fs_hz": 125000,
  "samples_per_block": 512,
  "frames_per_session": 20,
  "sessions_per_scenario": 16,
  "scenarios": 8,
  "iq_blocks": 12736,
  "radar_tensors": 12800,
  "assertions": 7704,
  "results": {
    "separated": {
      "frames": 320,
      "unique_groups": 320,
      "unknown_groups": 0,
      "ambiguous_groups": 0,
      "mixed_groups": 0,
      "strongest_mixed_frames": 0,
      "strongest_evaluable_frames": 320,
      "track_resets": 0,
      "diagnostic_ready": 256,
      "diagnostic_withheld": 64,
      "selected_switches": 16,
      "hidden_track_identity_changes": 0,
      "radar_exact_fallback": 320
    },
    "crossing": {
      "frames": 320,
      "unique_groups": 272,
      "unknown_groups": 48,
      "ambiguous_groups": 0,
      "mixed_groups": 0,
      "strongest_mixed_frames": 0,
      "strongest_evaluable_frames": 272,
      "track_resets": 16,
      "diagnostic_ready": 208,
      "diagnostic_withheld": 112,
      "selected_switches": 0,
      "hidden_track_identity_changes": 0,
      "radar_exact_fallback": 320
    },
    "local_power_swap": {
      "frames": 320,
      "unique_groups": 320,
      "unknown_groups": 0,
      "ambiguous_groups": 0,
      "mixed_groups": 0,
      "strongest_mixed_frames": 320,
      "strongest_evaluable_frames": 320,
      "track_resets": 0,
      "diagnostic_ready": 288,
      "diagnostic_withheld": 32,
      "selected_switches": 0,
      "hidden_track_identity_changes": 0,
      "radar_exact_fallback": 320
    },
    "dropout": {
      "frames": 320,
      "unique_groups": 256,
      "unknown_groups": 64,
      "ambiguous_groups": 0,
      "mixed_groups": 0,
      "strongest_mixed_frames": 0,
      "strongest_evaluable_frames": 256,
      "track_resets": 16,
      "diagnostic_ready": 192,
      "diagnostic_withheld": 128,
      "selected_switches": 0,
      "hidden_track_identity_changes": 0,
      "radar_exact_fallback": 320
    },
    "declared_epoch": {
      "frames": 320,
      "unique_groups": 320,
      "unknown_groups": 0,
      "ambiguous_groups": 0,
      "mixed_groups": 0,
      "strongest_mixed_frames": 0,
      "strongest_evaluable_frames": 320,
      "track_resets": 16,
      "diagnostic_ready": 240,
      "diagnostic_withheld": 80,
      "selected_switches": 0,
      "hidden_track_identity_changes": 0,
      "radar_exact_fallback": 320
    },
    "hidden_replacement": {
      "frames": 320,
      "unique_groups": 320,
      "unknown_groups": 0,
      "ambiguous_groups": 0,
      "mixed_groups": 0,
      "strongest_mixed_frames": 0,
      "strongest_evaluable_frames": 320,
      "track_resets": 0,
      "diagnostic_ready": 256,
      "diagnostic_withheld": 64,
      "selected_switches": 16,
      "hidden_track_identity_changes": 16,
      "radar_exact_fallback": 320
    },
    "hidden_cfo": {
      "frames": 320,
      "unique_groups": 0,
      "unknown_groups": 320,
      "ambiguous_groups": 0,
      "mixed_groups": 0,
      "strongest_mixed_frames": 0,
      "strongest_evaluable_frames": 320,
      "track_resets": 0,
      "diagnostic_ready": 0,
      "diagnostic_withheld": 320,
      "selected_switches": 0,
      "hidden_track_identity_changes": 0,
      "radar_exact_fallback": 320
    },
    "close_unresolved": {
      "frames": 320,
      "unique_groups": 0,
      "unknown_groups": 320,
      "ambiguous_groups": 0,
      "mixed_groups": 0,
      "strongest_mixed_frames": 0,
      "strongest_evaluable_frames": 0,
      "track_resets": 0,
      "diagnostic_ready": 0,
      "diagnostic_withheld": 320,
      "selected_switches": 0,
      "hidden_track_identity_changes": 0,
      "radar_exact_fallback": 320
    }
  }
}
*/
function experiment(){
 const seed=6121119,N=512,fs=125000,T=20,S=16,step=.2,rad=180,move=400;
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
  if(peaks.length!==2||Math.abs(peaks[0].k-peaks[1].k)<4)return null;
  return peaks.sort((a,b)=>a.f-b.f);
 }
 const intersect=(a,b)=>{let lo=Math.max(a.lo,b.lo),hi=Math.min(a.hi,b.hi);return lo<=hi?{lo,hi}:null};
 function group(nodes){
  if(nodes.length!==5||nodes.some(x=>!x||x.length!==2))return [];
  let out=[];
  for(let mask=0;mask<16;mask++){let groups=[{...nodes[0][0],members:[nodes[0][0]]},{...nodes[0][1],members:[nodes[0][1]]}],ok=true;
   for(let j=1;j<5&&ok;j++){let bit=(mask>>(j-1))&1;for(let k=0;k<2;k++){let x=nodes[j][k^bit],g=groups[k],i=intersect(g,x);if(!i){ok=false;break}groups[k]={...i,members:[...g.members,x]}}}
   if(ok)out.push(groups.map(g=>({...g,quality:g.members.reduce((s,x)=>s+x.power,0)/5})));
  }return out;
 }
 function transitions(old,groups){
  const reach=old.map(g=>({lo:g.lo-move,hi:g.hi+move})),out=[];
  for(const g of groups)for(const p of [[0,1],[1,0]])if(p.every((k,j)=>intersect(reach[j],g[k])))out.push(p.map(k=>g[k]));
  return out;
 }
 // Pairwise chains do not imply a common intersection; competing permutations stay ambiguous.
 const interval=(lo,hi)=>({lo,hi,power:.5});
 check(group([[interval(0,2),interval(10,12)],[interval(1,3),interval(10,12)],[interval(2.5,4),interval(10,12)],[interval(2,4),interval(10,12)],[interval(2,4),interval(10,12)]]).length===0,"nontransitive chain");
 check(group(Array.from({length:5},()=>[interval(0,2),interval(1,3)])).length===16,"ambiguous permutations");
 check(transitions([interval(0,2),interval(1,3)],[[interval(0,2),interval(1,3)]]).length===2,"ambiguous temporal association");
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
 const modes=["separated","crossing","local_power_swap","dropout","declared_epoch","hidden_replacement","hidden_cfo","close_unresolved"];
 const results={};
 for(const mode of modes){const q={frames:0,unique_groups:0,unknown_groups:0,ambiguous_groups:0,mixed_groups:0,strongest_mixed_frames:0,strongest_evaluable_frames:0,track_resets:0,diagnostic_ready:0,diagnostic_withheld:0,selected_switches:0,hidden_track_identity_changes:0,radar_exact_fallback:0};
  for(let s=0;s<S;s++){
   const off=sites.map((_,j)=>(j-2)*4000+300*(u()-.5)),res=sites.map(()=>100*(u()-.5)),base=28000+1000*u();
   let prev=null,prevTruth=null,selected=null,pending=null,pendingCount=0,warm=0,gen=0;
   for(let t=0;t<T;t++){
    q.frames++;
    const f=mode==="crossing"?[base-3500+350*t,base+3500-350*t]:mode==="close_unresolved"?[base,base+350]:[base+100*t,base+5200-60*t];
    const ids=[0,mode==="hidden_replacement"&&t>=10?2:1],nodes=[];
    for(let j=0;j<5;j++){
     if(mode==="dropout"&&j===3&&t>=8&&t<12){nodes.push(null);continue}
     const jitter=(u()-.5)*.004,actual=f.map((x,k)=>x+(mode==="crossing"?(k? -1750:1750):(k?-300:500))*jitter);
     const a=mode==="local_power_swap"?((j+t)%2?[.06,.13]:[.13,.06]):t<10?[.13,.07]:[.07,.13];
     const corr=off[j]+20*t, real=actual.map((x,k)=>x+corr+res[j]+(mode==="hidden_cfo"&&j===4?1800:0));
     const peaks=scan(raw(real,a),corr);
     // Truth is attached only AFTER blind discovery for scoring. Algorithms never read it.
     if(peaks)for(const p of peaks){let k=Math.abs(p.f+ corr-real[0])<Math.abs(p.f+corr-real[1])?0:1;p.truth=ids[k]}
     nodes.push(peaks);
    }
    const valid=nodes.every(Boolean);
    if(valid){q.strongest_evaluable_frames++;const strong=nodes.map(n=>[...n].sort((a,b)=>b.power-a.power)[0].truth);if(new Set(strong).size>1)q.strongest_mixed_frames++}
    const groups=group(nodes);
    if(groups.length===1){q.unique_groups++;for(const g of groups[0])if(new Set(g.members.map(m=>m.truth)).size>1)q.mixed_groups++}
    else if(groups.length===0)q.unknown_groups++;else q.ambiguous_groups++;
    const epochBreak=mode==="declared_epoch"&&t===10;
    let ordered=null;
    if(epochBreak&&prev){prev=null;prevTruth=null;selected=null;pending=null;pendingCount=0;warm=0;gen++;q.track_resets++}
    if(prev){const options=transitions(prev,groups);if(options.length===1)ordered=options[0];else{prev=null;prevTruth=null;selected=null;pending=null;pendingCount=0;warm=0;gen++;q.track_resets++}}
    // No immediate reacquisition after failure with an active predecessor: next frame starts a new generation.
    else if(groups.length===1&&!epochBreak){ordered=groups[0];gen++}
    let diagnostic={referenceVerified:false,geometryVerified:false,generation:gen,ready:false};
    if(ordered){
     const truth=ordered.map(g=>g.members[0].truth);
     if(prevTruth)for(let j=0;j<2;j++)if(truth[j]!==prevTruth[j])q.hidden_track_identity_changes++;
     prev=ordered;prevTruth=truth;
     const want=ordered[0].quality>=ordered[1].quality?0:1;
     if(selected===null){selected=want;warm=2;pending=null;pendingCount=0}
     else if(want!==selected&&ordered[want].quality-ordered[selected].quality>.15){
      if(pending===want)pendingCount++;else{pending=want;pendingCount=1}
      if(pendingCount>=2){selected=want;warm=2;gen++;q.selected_switches++;pending=null;pendingCount=0}
     }else{pending=null;pendingCount=0}
     if(warm>0)warm--;else{diagnostic={...diagnostic,generation:gen,ready:true,selected,correlationGroup:"unverified-mixed-band"};q.diagnostic_ready++}
    }
    if(!diagnostic.ready)q.diagnostic_withheld++;
    check(!diagnostic.ready||!!ordered,"stale readiness");check(!diagnostic.referenceVerified&&!diagnostic.geometryVerified,"no identity upgrade");
    const maps=radar([[2+.12*t,3+.02*s],[8-.12*t,7-.02*s]]);
    check(JSON.stringify(rank(maps,null))===JSON.stringify(rank(maps,diagnostic)),"radar fallback");q.radar_exact_fallback++;
   }
  }
  check(q.frames===q.unique_groups+q.unknown_groups+q.ambiguous_groups,"group accounting");
  check(q.frames===q.diagnostic_ready+q.diagnostic_withheld,"readiness accounting");
  results[mode]=q;
 }
 check(results.separated.unique_groups===S*T,"separated fixture");
 check(results.local_power_swap.strongest_mixed_frames>0&&results.local_power_swap.mixed_groups===0,"power swap");
 check(results.hidden_replacement.hidden_track_identity_changes===S,"hidden source replacement");
 check(results.crossing.track_resets>0&&results.dropout.track_resets>0,"reset");
 check(results.close_unresolved.diagnostic_ready===0,"unresolved");
 return {seed,fs_hz:fs,samples_per_block:N,frames_per_session:T,sessions_per_scenario:S,scenarios:modes.length,iq_blocks:iqBlocks,radar_tensors:tensors,assertions,results};
}
console.log(JSON.stringify(experiment(),null,2));
