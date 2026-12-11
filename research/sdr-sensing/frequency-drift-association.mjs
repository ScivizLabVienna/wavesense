/*
Frequency-drift-aware anonymous narrowband discovery, 2026-12-11. Synthetic only.
Main 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8: README, all docs, main noncoherent fusion and SDR reference experiments reviewed.
SDR parent e652a4d32b66653a5198efd6244e5a2d76cb9f83: blind-band-discovery, dynamic-reference-paired, README and clock-interval audit reviewed.
Issue #3 and hardware PR #1 head 7ac3018f6c530c7a40ba7816f737bf7574bdbf8d: no verified radar UART activity or concurrent SDR/UART.

Primary upstream sources (pinned, checked this run):
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/_crystal-calibration/01-principle-measurement-run.md (blob 9f9a5bb1b48c7f053c76782f311ad48dc56e4967): crystal-derived LO/sample clock, several ppm board differences.
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/_crystal-calibration/02-model-storage-use.md (blob 12e9e61da763ec394654e8617c5dac1795f048f1): running streams keep initial correction, temperature model per board/enclosure; PLL residual metadata.
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/apps/osmosdr/README.rst (blob f9f49badb9b813956564f1f9c8598629a0c79600): changes restart stream, index gaps, uncalibrated gain.
No LTE decoding implemented or proposed here; external authorized conducted independent calibration only; no RF commands, payload decoding, identifiers, private data, or TX. No new paper performance claim.

Method: blind Hann FFT with 3-bin power concentration and log-quadratic peak interpolation on synthetic isolated quantized CS16 tones, random phase per independent tile. 250 kS/s, 256 samples per tile; not a measured capture cadence, bandwidth or accuracy. Peak bound 150 Hz, independent hypothetical residual offset bound 100 Hz, 4 ms clock bound, source slope <=2500 Hz/s, 300 Hz maximum interval radius; these are provisional fixture assumptions, NOT derived hardware guarantees. Nominal epoch centers every 100 ms. Estimate f-correction +/- [peak error + residual CFO + source slope * (clock uncertainty + half capture)]. Correction estimated externally in this fixture, not from observed candidate. Drift model supplied externally; no RF coherence assumed. Require >=16 common valid slots and ALL intersect; mismatch is conflict only conditional on bounds; too few is unknown. Real system must additionally bind boot/config/retune/gain and support intervals, validate independent calibration over temperature, time and tune, maintain multiple peak hypotheses and avoid treating overlapping pairwise matches as source IDs. This implementation uses only one dominant peak, not wideband/OFDM discovery. Raw comparator requires all >=16 overlaps within 600 Hz; not a tuned optimal baseline. Epoch validity flag is provisional, expiration 1.5s, age synthetic. Gap fixture has two same-residue pairs with 16 shared slots; cross-residue pairs have 8 and remain unknown. Identical cochannel sources are unidentifiable, and hidden wrong calibration aligns distinct sources. No reference extraction/identity/geometry established. Radar baseline uses 5 synthetic 16x20 power tensors per session, 0.7m gates and known horizontal speed/height, 2D rank only; all SDR matches remain diagnostic, exact radar fallback checked. Pair counts correlated, not independent trials or probabilities; no physical accuracy or throughput.
Reproduce: node research/sdr-sensing/frequency-drift-association.mjs
Executed the exact experiment twice in V8 before commit, byte-identical JSON. Node CLI not independently executed. Seed and aggregate results below.
{
  "seed": 6121118,
  "sessions": 216,
  "tiles_per_session": 24,
  "fs_hz": 250000,
  "complex_pairs": 256,
  "iq_blocks": 24960,
  "radar_tensors": 1080,
  "assertions": 53472,
  "max_fixture_peak_error_hz": 22.233566902170423,
  "results": {
    "shared_drift": {
      "true_pairs": 240,
      "false_pairs": 0,
      "raw_tp": 0,
      "raw_fp": 0,
      "compatible_tp": 240,
      "compatible_fp": 0,
      "unknown_true": 0,
      "unknown_false": 0,
      "conflict_true": 0,
      "conflict_false": 0,
      "frequency_bound_misses": 0,
      "radar_exact_fallback": 24
    },
    "distinct_2500hz": {
      "true_pairs": 96,
      "false_pairs": 144,
      "raw_tp": 0,
      "raw_fp": 0,
      "compatible_tp": 96,
      "compatible_fp": 0,
      "unknown_true": 0,
      "unknown_false": 0,
      "conflict_true": 0,
      "conflict_false": 144,
      "frequency_bound_misses": 0,
      "radar_exact_fallback": 24
    },
    "cochannel_identical": {
      "true_pairs": 96,
      "false_pairs": 144,
      "raw_tp": 0,
      "raw_fp": 0,
      "compatible_tp": 96,
      "compatible_fp": 144,
      "unknown_true": 0,
      "unknown_false": 0,
      "conflict_true": 0,
      "conflict_false": 0,
      "frequency_bound_misses": 0,
      "radar_exact_fallback": 24
    },
    "diverging_sources": {
      "true_pairs": 96,
      "false_pairs": 144,
      "raw_tp": 0,
      "raw_fp": 0,
      "compatible_tp": 96,
      "compatible_fp": 0,
      "unknown_true": 0,
      "unknown_false": 0,
      "conflict_true": 0,
      "conflict_false": 144,
      "frequency_bound_misses": 0,
      "radar_exact_fallback": 24
    },
    "missing_clock": {
      "true_pairs": 240,
      "false_pairs": 0,
      "raw_tp": 0,
      "raw_fp": 0,
      "compatible_tp": 72,
      "compatible_fp": 0,
      "unknown_true": 168,
      "unknown_false": 0,
      "conflict_true": 0,
      "conflict_false": 0,
      "frequency_bound_misses": 0,
      "radar_exact_fallback": 24
    },
    "expired_calibration": {
      "true_pairs": 240,
      "false_pairs": 0,
      "raw_tp": 0,
      "raw_fp": 0,
      "compatible_tp": 72,
      "compatible_fp": 0,
      "unknown_true": 168,
      "unknown_false": 0,
      "conflict_true": 0,
      "conflict_false": 0,
      "frequency_bound_misses": 0,
      "radar_exact_fallback": 24
    },
    "gain_unknown": {
      "true_pairs": 240,
      "false_pairs": 0,
      "raw_tp": 0,
      "raw_fp": 0,
      "compatible_tp": 72,
      "compatible_fp": 0,
      "unknown_true": 168,
      "unknown_false": 0,
      "conflict_true": 0,
      "conflict_false": 0,
      "frequency_bound_misses": 0,
      "radar_exact_fallback": 24
    },
    "hidden_cfo_aligns_distinct": {
      "true_pairs": 96,
      "false_pairs": 144,
      "raw_tp": 0,
      "raw_fp": 0,
      "compatible_tp": 96,
      "compatible_fp": 144,
      "unknown_true": 0,
      "unknown_false": 0,
      "conflict_true": 0,
      "conflict_false": 0,
      "frequency_bound_misses": 1152,
      "radar_exact_fallback": 24
    },
    "gappy_shared": {
      "true_pairs": 240,
      "false_pairs": 0,
      "raw_tp": 0,
      "raw_fp": 0,
      "compatible_tp": 48,
      "compatible_fp": 0,
      "unknown_true": 192,
      "unknown_false": 0,
      "conflict_true": 0,
      "conflict_false": 0,
      "frequency_bound_misses": 0,
      "radar_exact_fallback": 24
    }
  }
}
*/
function experiment(){
  const seed=6121118,N=256,fs=250000,T=24,S=24,step=.1;
  let rng=seed,assertions=0,iqBlocks=0,tensors=0,maxPeakError=0;
  const u=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return(rng+.5)/4294967296};
  const normal=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
  const check=(v,m)=>{assertions++;if(!v)throw Error(m)};
  const window=Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));
  const rev=Array.from({length:N},(_,i)=>{let r=0;for(let j=0;j<8;j++)r=(r<<1)|((i>>j)&1);return r});
  function scan(raw){
    const re=new Float64Array(N),im=new Float64Array(N);
    for(let i=0;i<N;i++){re[rev[i]]=raw[2*i]*window[i];im[rev[i]]=raw[2*i+1]*window[i]}
    for(let len=2;len<=N;len*=2)for(let k=0;k<len/2;k++){
      const c=Math.cos(-2*Math.PI*k/len),s=Math.sin(-2*Math.PI*k/len);
      for(let j=k;j<N;j+=len){const l=j+len/2,x=re[l]*c-im[l]*s,y=re[l]*s+im[l]*c;re[l]=re[j]-x;im[l]=im[j]-y;re[j]+=x;im[j]+=y}
    }
    const p=Array.from(re,(x,i)=>x*x+im[i]*im[i]);let k=0;
    for(let i=8;i<N-8;i++)if(Math.abs(i-N/2)>5&&p[i]>p[k])k=i;
    if(k===0)return null;
    const total=p.reduce((a,b)=>a+b,0),local=p[k-1]+p[k]+p[k+1];
    if(local/total<.82)return null; // isolated narrowband tone only
    const a=Math.log(Math.max(1,p[k-1])),b=Math.log(Math.max(1,p[k])),c=Math.log(Math.max(1,p[k+1]));
    const d=.5*(a-c)/(a-2*b+c);
    if(!Number.isFinite(d)||Math.abs(d)>.5)return null;
    return (k+(k>N/2?-N:0)+d)*fs/N;
  }
  function rawIQ(f,amp){
    let raw=new Int16Array(2*N),phase=2*Math.PI*u();
    for(let i=0;i<N;i++){
      const a=2*Math.PI*f*(i-(N-1)/2)/fs+phase;
      raw[2*i]=Math.max(-32768,Math.min(32767,Math.round(32767*(amp*Math.cos(a)+.002*normal()))));
      raw[2*i+1]=Math.max(-32768,Math.min(32767,Math.round(32767*(amp*Math.sin(a)+.002*normal()))));
    }
    iqBlocks++;return raw;
  }
  const slopeBound=2500, peakBound=150, residualBound=100, clockBound=.004, maxRadius=300;
  function interval(o){
    if(!o||!o.freqValid||!o.gainValid||!o.clockValid||!o.epochValid||o.age>1.5||!Number.isFinite(o.f)||!Number.isFinite(o.corr)||!Number.isFinite(o.clockError)||o.clockError<0||!Number.isFinite(o.residual)||o.residual<0)return null;
    const radius=peakBound+o.residual+slopeBound*(o.clockError+(N-1)/2/fs);
    if(radius>maxRadius)return null;
    return [o.f-o.corr-radius,o.f-o.corr+radius];
  }
  function associate(a,b){
    let n=0,compatible=0,rawN=0,rawOK=0;
    for(let i=0;i<T;i++){
      if(a[i]&&b[i]&&Number.isFinite(a[i].f)&&Number.isFinite(b[i].f)){rawN++;if(Math.abs(a[i].f-b[i].f)<=600)rawOK++}
      const x=interval(a[i]),y=interval(b[i]);if(!x||!y)continue;
      n++;if(Math.max(x[0],y[0])<=Math.min(x[1],y[1]))compatible++;
    }
    return {raw:rawN>=16&&rawOK===rawN,state:n<16?"unknown":compatible===n?"compatible":"conflict",n,compatible,referenceVerified:false,geometryVerified:false};
  }
  const sites=[[0,0],[10,0],[10,10],[0,10],[5,0]],grid=[];
  for(let x=.25;x<10;x+=.5)for(let y=.25;y<10;y+=.5)grid.push([x,y]);
  const rd=(p,j)=>{let dx=p[0]-sites[j][0],dy=p[1]-sites[j][1],r=Math.hypot(dx,dy);return [r/.7-.5,9.5+3*dx/Math.max(.1,r)]};
  function radar(p){return sites.map((_,j)=>{const [r,d]=rd(p,j);tensors++;return Array.from({length:320},(_,k)=>Math.max(0,.15+.09*normal())+.6*Math.exp(-.5*((Math.floor(k/20)-r)**2/.75**2+(k%20-d)**2/.85**2)))})}
  function rank(maps,links){let best=-Infinity,id=-1;
    if(links.some(x=>x.state==="compatible"&&x.referenceVerified&&x.geometryVerified))throw Error("no calibrated map");
    for(let i=0;i<grid.length;i++){let s=0;for(let j=0;j<5;j++){let [r,d]=rd(grid[i],j);r=Math.round(r);d=Math.round(d);if(r>=0&&r<16&&d>=0&&d<20)s+=maps[j][r*20+d]}if(s>best){best=s;id=i}}
    return {id,score:best};
  }
  const modes=["shared_drift","distinct_2500hz","cochannel_identical","diverging_sources","missing_clock","expired_calibration","gain_unknown","hidden_cfo_aligns_distinct","gappy_shared"];
  const results={};
  for(const mode of modes){
    let q={true_pairs:0,false_pairs:0,raw_tp:0,raw_fp:0,compatible_tp:0,compatible_fp:0,unknown_true:0,unknown_false:0,conflict_true:0,conflict_false:0,frequency_bound_misses:0,radar_exact_fallback:0};
    for(let s=0;s<S;s++){
      const shared=["shared_drift","missing_clock","expired_calibration","gain_unknown","gappy_shared"].includes(mode);
      const group=shared?[0,0,0,0,0]:[0,0,0,1,1];
      const f0=35000+4000*u(), sourceSlope=800+600*u();
      const offsets=sites.map((_,j)=>(j-2)*5000+1000*(u()-.5)); // across-node spread ~20 kHz
      const drifts=sites.map(()=>500*(u()-.5)),residuals=sites.map(()=>140*(u()-.5));
      const hist=sites.map(()=>[]);
      for(let t=0;t<T;t++)for(let j=0;j<5;j++){
        if(mode==="gappy_shared"&&(t+j)%3===0){hist[j].push(null);continue}
        const time=t*step,jitter=(2*u()-1)*clockBound,actual=time+jitter,g=group[j];
        const diff=mode==="diverging_sources"?-1000+1200*actual:mode==="distinct_2500hz"||mode==="hidden_cfo_aligns_distinct"?2500:0;
        const f=f0+sourceSlope*actual+g*diff;
        const cfo=offsets[j]+drifts[j]*actual+residuals[j];
        const measured=scan(rawIQ(f+cfo,.055+.025*u()));
        check(measured!==null,"fixture tone not found");maxPeakError=Math.max(maxPeakError,Math.abs(measured-(f+cfo)));
        check(Math.abs(measured-(f+cfo))<=peakBound,"fixture peak bound exceeded");
        const o={f:measured,corr:offsets[j]+drifts[j]*time+(mode==="hidden_cfo_aligns_distinct"?2500*g:0),
          freqValid:true,clockValid:mode!=="missing_clock"||j<3,gainValid:mode!=="gain_unknown"||j<3,epochValid:true,
          age:mode==="expired_calibration"&&j>=3?2:0.2,residual:residualBound,clockError:clockBound};
        const v=interval(o),trueAtNominal=f0+sourceSlope*time+g*(mode==="diverging_sources"?-1000+1200*time:mode==="distinct_2500hz"||mode==="hidden_cfo_aligns_distinct"?2500:0);
        if(v&&(trueAtNominal<v[0]||trueAtNominal>v[1])){q.frequency_bound_misses++;check(mode==="hidden_cfo_aligns_distinct","unexpected bound miss")}
        hist[j].push(o);
      }
      const links=[];
      for(let j=0;j<5;j++)for(let k=j+1;k<5;k++){
        const truth=group[j]===group[k],a=associate(hist[j],hist[k]);links.push(a);
        q[truth?"true_pairs":"false_pairs"]++;
        if(a.raw)q[truth?"raw_tp":"raw_fp"]++;
        q[(a.state==="compatible"?"compatible":a.state)+"_"+(a.state==="compatible"?(truth?"tp":"fp"):(truth?"true":"false"))]++;
        check(!a.referenceVerified&&!a.geometryVerified,"promoted frequency");
      }
      const maps=radar([.5+9*u(),.5+9*u()]),a=rank(maps,[]),b=rank(maps,links);
      check(a.id===b.id&&a.score===b.score,"invalid geometry changed radar");q.radar_exact_fallback++;
    }
    check(q.compatible_tp+q.unknown_true+q.conflict_true===q.true_pairs,"true accounting");
    check(q.compatible_fp+q.unknown_false+q.conflict_false===q.false_pairs,"false accounting");
    results[mode]=q;
  }
  const row=results;
  check(row.shared_drift.compatible_tp===S*10,"common source missed");
  check(row.distinct_2500hz.compatible_fp===0&&row.diverging_sources.compatible_fp===0,"distinct sources accepted");
  check(row.cochannel_identical.compatible_fp===S*6&&row.hidden_cfo_aligns_distinct.compatible_fp===S*6,"negative control lost");
  check(row.hidden_cfo_aligns_distinct.frequency_bound_misses>0,"bad calibration not exposed by oracle");
  check(row.missing_clock.unknown_true===S*7&&row.expired_calibration.unknown_true===S*7&&row.gain_unknown.unknown_true===S*7,"invalid metadata gate");
  check(row.gappy_shared.unknown_true===S*7+S*1,"gap gate"); // groups of residue classes: only within-class pairs (2)
  return {seed,sessions:S*modes.length,tiles_per_session:T,fs_hz:fs,complex_pairs:N,iq_blocks:iqBlocks,radar_tensors:tensors,assertions,max_fixture_peak_error_hz:maxPeakError,results};
}
console.log(JSON.stringify(experiment(),null,2));
