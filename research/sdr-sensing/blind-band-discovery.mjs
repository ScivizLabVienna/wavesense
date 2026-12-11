/*
Wavesense SDR sensing: blind dominant-band discovery, 2026-12-11.
Synthetic only; no RF control, payload decoding, identifiers, private data, or firmware copied.
Read main README, unified-sensing, research, acquisition-calibration, radar-sdr-fusion README/code,
experiments/sdr-reference; prior SDR README, dynamic-reference-paired and burst availability audit.
Starting SDR head ea18ad533f53019e4e514d345a2a291c38176313; main tree 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8.
Issue #3 and draft hardware PR #1 read: standalone USB bridge, no verified radar UART activity,
no concurrent SDR+UART. No new physical reports in PR body.
Primary upstream sources rechecked:
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/apps/osmosdr/README.rst
(blob f9f49badb9b813956564f1f9c8598629a0c79600): RX sample rates, CPU1 interrupt masking, settings restart stream.
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md
(blob 3e600265c989de6dd4b04b3ee8d67d9780632bfa): gain/floor/clipping caveats. No new paper claim.

Method: 64 complex CS16 samples per abstract tile; Hann DFT across all +/-3..20 integer bins.
No prior source frequencies supplied to scan. Strongest peak only, >12x median scanned power;
median bin and >=80% within one bin over >=16 valid observations. Compare receiver pairs by
frequency proximity (<=1 bin) and then Pearson correlation of log peak power across >=16
co-observed tiles, both std >=1 dB, r>=.75, externally supplied clock validity. Thresholds
are exploratory, not calibrated; no lag search. Candidate pair is a diagnostic only, never
a verified source or reference. No transitive clustering, no geometry, no cross-node RF phase.
Assume same nominal frequency grid with limited per-node CFO; real tuning/bandwidth unverified.
Synthetic dominant tone, weak independent interferer, arbitrary tile timing and independent phases;
not Wi-Fi or full-channel acquisition. Common activity and common gain stress cases are deliberate
confounds. Clock-invalid flags are supplied, not estimated. Missing tiles are null, not zero.
One paired 16x20 radar frame per receiver per session, fixed-height planar single-target
grid, known synthetic velocity; nominal .7m gates and .2m/s Doppler bins unverified. Ranking
is synthetic radar-only and exact fallback when anonymous candidate diagnostics are attached.
No demonstrated joint localization gain, physical bandwidth, detection, or throughput.
A shared band/envelope does not establish a common emitter; even a known common emitter
does not establish an independently separable reference or stable geometry. Common gain
or synchronized independent sources can be observationally indistinguishable. Flat sources
may be rejected; this is abstention, not proof of distinct sources. No negative evidence
about occupancy from missing SDR. Pair counts correlated within sessions, not independent
confidence intervals. No source-specific attenuation ratios computed. Next: validate
anonymous candidate stability with frequency uncertainty and an independent permitted reference
monitor, then pass only externally calibrated reference/gain/geometry/lease fields to joint
fusion. Keep production SDR geometry disabled. Hardware request: report frequency drift,
peak widths, aggregate simultaneous band availability, clipping/gap counters and clock bounds
during RX-only UART concurrency; do not retain identifiers or raw captures in public GitHub.

Reproduce: node research/sdr-sensing/blind-band-discovery.mjs
Exact experiment function executed twice in JS runtime before commit; outputs identical.
Independent Node CLI not executed here. Seed and aggregate results:
{
  "seed": 6121117,
  "sessions_per_mode": 32,
  "tiles_per_session": 32,
  "iq_blocks": 38912,
  "radar_tensors": 1280,
  "assertions": 3051,
  "results": {
    "shared": {
      "true_pairs": 320,
      "false_pairs": 0,
      "frequency_tp": 320,
      "frequency_fp": 0,
      "candidate_tp": 320,
      "candidate_fp": 0,
      "unknown_clock_pairs": 0,
      "peak_missing": 0,
      "radar_exact_fallback": 32
    },
    "separate_frequency": {
      "true_pairs": 128,
      "false_pairs": 192,
      "frequency_tp": 128,
      "frequency_fp": 0,
      "candidate_tp": 128,
      "candidate_fp": 0,
      "unknown_clock_pairs": 0,
      "peak_missing": 0,
      "radar_exact_fallback": 32
    },
    "cochannel_independent": {
      "true_pairs": 128,
      "false_pairs": 192,
      "frequency_tp": 128,
      "frequency_fp": 192,
      "candidate_tp": 128,
      "candidate_fp": 0,
      "unknown_clock_pairs": 0,
      "peak_missing": 0,
      "radar_exact_fallback": 32
    },
    "cochannel_common_activity": {
      "true_pairs": 128,
      "false_pairs": 192,
      "frequency_tp": 128,
      "frequency_fp": 192,
      "candidate_tp": 128,
      "candidate_fp": 192,
      "unknown_clock_pairs": 0,
      "peak_missing": 0,
      "radar_exact_fallback": 32
    },
    "flat_shared": {
      "true_pairs": 320,
      "false_pairs": 0,
      "frequency_tp": 320,
      "frequency_fp": 0,
      "candidate_tp": 0,
      "candidate_fp": 0,
      "unknown_clock_pairs": 0,
      "peak_missing": 0,
      "radar_exact_fallback": 32
    },
    "clock_invalid": {
      "true_pairs": 320,
      "false_pairs": 0,
      "frequency_tp": 320,
      "frequency_fp": 0,
      "candidate_tp": 96,
      "candidate_fp": 0,
      "unknown_clock_pairs": 224,
      "peak_missing": 0,
      "radar_exact_fallback": 32
    },
    "gappy_shared": {
      "true_pairs": 320,
      "false_pairs": 0,
      "frequency_tp": 192,
      "frequency_fp": 0,
      "candidate_tp": 32,
      "candidate_fp": 0,
      "unknown_clock_pairs": 0,
      "peak_missing": 2048,
      "radar_exact_fallback": 32
    },
    "common_gain": {
      "true_pairs": 128,
      "false_pairs": 192,
      "frequency_tp": 128,
      "frequency_fp": 192,
      "candidate_tp": 128,
      "candidate_fp": 192,
      "unknown_clock_pairs": 0,
      "peak_missing": 0,
      "radar_exact_fallback": 32
    }
  }
}
*/
function experiment(){
  const seed=6121117,N=64,T=32,S=32;let state=seed,assertions=0,iqBlocks=0,tensors=0;
  const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296};
  const normal=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
  const check=(v,m)=>{assertions++;if(!v)throw Error(m)};
  const bins=Array.from({length:41},(_,i)=>i-20).filter(k=>Math.abs(k)>=3);
  const win=Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));
  const bank=bins.map(k=>win.map((w,i)=>[w*Math.cos(2*Math.PI*k*i/N),w*Math.sin(2*Math.PI*k*i/N)]));
  const median=a=>{let b=[...a].sort((x,y)=>x-y);return (b[(b.length-1)>>1]+b[b.length>>1])/2};
  function scan(raw){
    let power=bank.map(t=>{let re=0,im=0;for(let i=0;i<N;i++){const [c,s]=t[i];re+=raw[2*i]*c+raw[2*i+1]*s;im+=raw[2*i+1]*c-raw[2*i]*s;}return re*re+im*im});
    let idx=power.indexOf(Math.max(...power)),floor=median(power);
    if(!(power[idx]>12*Math.max(1,floor)))return null;
    return {bin:bins[idx],db:10*Math.log10(power[idx]),contrast:power[idx]/Math.max(1,floor)};
  }
  function summarize(v){
    const obs=v.filter(x=>x!==null);if(obs.length<16)return null;
    const bin=median(obs.map(x=>x.bin));
    const stable=obs.filter(x=>Math.abs(x.bin-bin)<=1).length/obs.length;
    return stable>=.8?{bin,stable}:null;
  }
  function compare(a,b,sa,sb,clockValid){
    const frequency=!!sa&&!!sb&&Math.abs(sa.bin-sb.bin)<=1;
    const pairs=[];if(frequency)for(let k=0;k<T;k++)if(a[k]&&b[k]&&Math.abs(a[k].bin-sa.bin)<=1&&Math.abs(b[k].bin-sb.bin)<=1)pairs.push([a[k].db,b[k].db]);
    let correlation=null,sdA=null,sdB=null;
    if(pairs.length>=16){
      let ma=pairs.reduce((s,p)=>s+p[0],0)/pairs.length,mb=pairs.reduce((s,p)=>s+p[1],0)/pairs.length;
      let aa=0,bb=0,ab=0;for(const [x,y] of pairs){aa+=(x-ma)**2;bb+=(y-mb)**2;ab+=(x-ma)*(y-mb);}
      sdA=Math.sqrt(aa/pairs.length);sdB=Math.sqrt(bb/pairs.length);
      if(sdA>=1&&sdB>=1)correlation=ab/Math.sqrt(aa*bb);
    }
    const candidate=frequency&&clockValid&&correlation!==null&&correlation>=.75;
    // A correlation is not source identity, a separated reference, gain calibration or geometry.
    return {frequency,candidate,correlation,overlap:pairs.length,geometryVerified:false,referenceVerified:false};
  }
  const sites=[[0,0],[10,0],[10,10],[0,10],[5,0]];
  const grid=[];for(let x=.25;x<10;x+=.5)for(let y=.25;y<10;y+=.5)grid.push([x,y]);
  const rd=(p,j)=>{const [x,y]=sites[j];let r=Math.hypot(p[0]-x,p[1]-y),d=(p[0]-x)*.6/Math.max(.1,r)/.2+9.5;return [r/.7-.5,d]};
  function radar(p){return sites.map((_,j)=>{const [r,d]=rd(p,j);const a=Array.from({length:320},(_,k)=>Math.max(0,.15+.09*normal())+.6*Math.exp(-.5*((Math.floor(k/20)-r)**2/.75**2+(k%20-d)**2/.85**2)));tensors++;return a})}
  function rank(maps,links){let best=-Infinity,id=-1;
    // No geometry eligible in this experiment; discovery metadata alone must not alter ranking.
    const eligible=links.filter(x=>x.candidate&&x.geometryVerified&&x.referenceVerified);
    if(eligible.length)throw Error("no calibrated map implemented");
    for(let i=0;i<grid.length;i++){let s=0;for(let j=0;j<5;j++){const [r,d]=rd(grid[i],j),k=Math.round(r),l=Math.round(d);if(k>=0&&k<16&&l>=0&&l<20)s+=maps[j][k*20+l];}if(s>best){best=s;id=i;}}
    return {id,score:best};
  }
  const modes=["shared","separate_frequency","cochannel_independent","cochannel_common_activity","flat_shared","clock_invalid","gappy_shared","common_gain"];
  const results={};
  for(const mode of modes){
    let q={true_pairs:0,false_pairs:0,frequency_tp:0,frequency_fp:0,candidate_tp:0,candidate_fp:0,unknown_clock_pairs:0,peak_missing:0,radar_exact_fallback:0};
    for(let s=0;s<S;s++){
      const group=mode==="shared"||mode==="flat_shared"||mode==="clock_invalid"||mode==="gappy_shared"?[0,0,0,0,0]:[0,0,0,1,1];
      let f=(u()<.5?-1:1)*(5+Math.floor(u()*7))+.3*(u()-.5);
      const fs=[f,mode==="separate_frequency"?f+(f>0?5:-5):f];
      const offsets=sites.map(()=>.6*(u()-.5));
      const nodeGain=sites.map(()=>2*(u()-.5));
      const histories=sites.map(()=>[]);
      for(let t=0;t<T;t++){
        const a=4*normal(),b=4*normal(),common=5*normal();
        for(let j=0;j<5;j++){
          const g=group[j],ampDb=(mode==="flat_shared"?0:mode==="cochannel_common_activity"?a:mode==="common_gain"?common+.25*(g?a:b):g?b:a)+nodeGain[j]+.3*normal();
          if(mode==="gappy_shared"&&((j+t)%3===0||(j===4&&t%2===0))){histories[j].push(null);q.peak_missing++;continue}
          let amp=.055*10**(ampDb/20), phase=2*Math.PI*u(),phase2=2*Math.PI*u();
          const raw=new Int16Array(2*N);let clipped=false;
          // Dominant anonymous component and a weak independent interferer. Arbitrary tone fixture, not Wi-Fi.
          let other=f>0?-15:15;
          for(let k=0;k<N;k++){
            let angle=2*Math.PI*(fs[g]+offsets[j])*k/N+phase,z=2*Math.PI*other*k/N+phase2;
            let re=amp*Math.cos(angle)+.007*Math.cos(z)+.006*normal(),im=amp*Math.sin(angle)+.007*Math.sin(z)+.006*normal();
            if(Math.abs(re)>=1||Math.abs(im)>=1)clipped=true;
            raw[2*k]=Math.max(-32768,Math.min(32767,Math.round(re*32767)));raw[2*k+1]=Math.max(-32768,Math.min(32767,Math.round(im*32767)));
          }
          iqBlocks++;const obs=clipped?null:scan(raw);if(!obs)q.peak_missing++;histories[j].push(obs);
        }
      }
      const summary=histories.map(summarize),links=[];
      for(let j=0;j<5;j++)for(let k=j+1;k<5;k++){
        const truth=group[j]===group[k],clockValid=mode!=="clock_invalid"||k<3;
        const x=compare(histories[j],histories[k],summary[j],summary[k],clockValid);links.push(x);
        q[truth?"true_pairs":"false_pairs"]++;
        if(x.frequency)q[truth?"frequency_tp":"frequency_fp"]++;
        if(x.candidate)q[truth?"candidate_tp":"candidate_fp"]++;
        if(!clockValid){q.unknown_clock_pairs++;check(!x.candidate,"unverified timing accepted")}
        check(!x.referenceVerified&&!x.geometryVerified,"discovery promoted to reference");
      }
      const maps=radar([.5+9*u(),.5+9*u()]);
      const base=rank(maps,[]),guarded=rank(maps,links);
      check(base.id===guarded.id&&base.score===guarded.score,"discovery changed radar output");q.radar_exact_fallback++;
    }
    check(q.true_pairs+q.false_pairs===S*10,"pair count");
    results[mode]=q;
  }
  // Identical observed histories may be generated by one source or two synchronized emitters.
  const a=Array.from({length:T},(_,i)=>({bin:8,db:30+4*Math.sin(i)}));
  const same=compare(a,a,summarize(a),summarize(a),true);
  check(same.candidate&&!same.referenceVerified&&!same.geometryVerified,"identity ambiguity");
  check(!compare(a,a,summarize(a),summarize(a),false).candidate,"clock gate");
  check(!compare(a,a.map(()=>null),summarize(a),null,true).candidate,"missing");
  return {seed,sessions_per_mode:S,tiles_per_session:T,iq_blocks:iqBlocks,radar_tensors:tensors,assertions,results};
}
console.log(JSON.stringify(experiment(),null,2));
