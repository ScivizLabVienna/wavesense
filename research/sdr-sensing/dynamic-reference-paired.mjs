/*
Dynamic passive reference selection with paired radar tensors — 2026-12-11.
Synthetic-only experiment. Main 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8:
README, docs/unified-sensing.md, docs/acquisition-calibration.md, docs/research.md,
experiments/room10m.mjs, experiments/sdr-reference.mjs, radar-sdr-fusion README/code.
SDR head 5e1f7bd9072f3badbe3c13621f44712d9d274fe7: track README, burst-reference,
clock interval, CS16 replay and evidence-retraction reviewed. Coordination issue #3
and hardware PR #1: USB heartbeat observed on standalone bridge, no UART bytes
in two 60-second captures; concurrent SDR+UART remains unverified.
Primary firmware sources rechecked at 25f7c167bd8878c2453559e6fe7dffbefbfb4339:
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/apps/osmosdr/README.rst
(settings restart stream, index gaps, uncalibrated gain indices; blob f9f49badb9b813956564f1f9c8598629a0c79600)
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md
(AGC and forced gain limitations; blob 3e600265c989de6dd4b04b3ee8d67d9780632bfa).
No new paper claim. No copied upstream firmware, RF control, payloads, identifiers, private data.

Method: one paired receiver at each of five radar sites, two anonymous synthetic
fixed sources, one 64-pair quantized CS16 block with four orthogonal complex tones
per receiver per frame. Project onto known integer bins 5/9/13/17 and ratio powers.
Known separation and source-specific 0/7 dB baselines are synthetic assumptions,
NOT demonstrated source discovery or a reference extraction mechanism on real RF.
One moving target, fixed known height and velocity, 400-cell XY grid, 10x10m;
three of five synthetic 16x20 radar tensors available per frame; ideal Gaussian
response and independent noise, .7m gates and .2m/s Doppler bins unverified.
No clutter, beam pattern, multipath, real ADC bandwidth, multi-target or empty
scene detection. Each frame has independently generated I/Q, not contiguous
sample timing; the 100-ms frame schedule is abstract and not hardware cadence.
No RF coherence. Model attenuation is exponential excess-path proxy, not
bistatic delay. Geometry and reference quality flags are synthetic independent
monitor inputs, not an implemented physical estimator. Score uses no target
power to select a source. One global selected source; all link costs averaged
and clipped as one correlation group, not independent log likelihoods.
The score and selection thresholds are heuristic; no calibrated probabilities.
Geometry only enabled INSIDE this test; production SDR geometric fusion disabled.

Reference selector requires externally verified geometry, reference, gain and
conservative clock/lease bounds across full support; availability, stability,
quality, bandwidth and coverage gates; two-frame hysteresis and two-frame
warmup after any switch, gap or config-key change; reset barrier signaled.
No stale source carryover. Same-band synthetic candidates; actual retunes
require loss/index boundary and new session/key; independent time alignment
needed even if UART and SDR share MCU. No actual source discovery, online
clock mapping, raw transport, configuration authentication or persistent tracker
rollback; caller must discard contaminated derived state on reset. Fixed
candidate set and trusted numeric metadata in this prototype; not a wire parser.
No cross-source independence claimed; one source group used at a time.
Compare radar only, deliberately wrong fixed baseline, correctly keyed but
ungated reference, and guarded selection; paired identical fixture per method.
Different scenarios have separate deterministic draws. All metrics conditional
on one target already present; no claim about detection, 3D resolution, or real
throughput. Unflagged mismatch is intentional negative control.

Reproduce: node research/sdr-sensing/dynamic-reference-paired.mjs
Exact functions executed twice in JS runtime before commit; outputs identical.
Independent Node CLI not executed during this run. Seed and aggregate results:
{
  "seed": 6121116,
  "sessions_per_scenario": 24,
  "frames_per_session": 24,
  "grid_cells": 400,
  "synthetic_iq_blocks": 14400,
  "synthetic_rd_tensors": 8640,
  "exact_radar_fallbacks": 1152,
  "assertions": 8079,
  "scenarios": {
    "matched_switch": {
      "eligible": 408,
      "warmup": 144,
      "unavailable": 24,
      "resets": 96,
      "eligibleA": 168,
      "eligibleB": 240,
      "radar": {
        "rmse_m": 0.3802584833152685,
        "p90_m": 0.5157579303504725,
        "worse_than_radar": 0
      },
      "stale_baseline": {
        "rmse_m": 0.37787752813440545,
        "p90_m": 0.5039495892812134,
        "worse_than_radar": 6
      },
      "keyed_ungated": {
        "rmse_m": 0.34461099942478757,
        "p90_m": 0.48832224924044176,
        "worse_than_radar": 16
      },
      "guarded": {
        "rmse_m": 0.3446176761555208,
        "p90_m": 0.48832224924044176,
        "worse_than_radar": 14
      }
    },
    "flagged_instability": {
      "eligible": 336,
      "warmup": 48,
      "unavailable": 192,
      "resets": 48,
      "eligibleA": 336,
      "eligibleB": 0,
      "radar": {
        "rmse_m": 0.34093437238596963,
        "p90_m": 0.47902995274823107,
        "worse_than_radar": 0
      },
      "stale_baseline": {
        "rmse_m": 0.3332487722336522,
        "p90_m": 0.46909448104884127,
        "worse_than_radar": 3
      },
      "keyed_ungated": {
        "rmse_m": 0.3332487722336522,
        "p90_m": 0.46909448104884127,
        "worse_than_radar": 3
      },
      "guarded": {
        "rmse_m": 0.3341446946906069,
        "p90_m": 0.4666204522545844,
        "worse_than_radar": 7
      }
    },
    "unknown_geometry": {
      "eligible": 336,
      "warmup": 48,
      "unavailable": 192,
      "resets": 48,
      "eligibleA": 336,
      "eligibleB": 0,
      "radar": {
        "rmse_m": 0.3317680782846576,
        "p90_m": 0.4698548026698033,
        "worse_than_radar": 0
      },
      "stale_baseline": {
        "rmse_m": 0.32862239230402257,
        "p90_m": 0.46872153012619944,
        "worse_than_radar": 4
      },
      "keyed_ungated": {
        "rmse_m": 0.3238599144554174,
        "p90_m": 0.4655353375130303,
        "worse_than_radar": 7
      },
      "guarded": {
        "rmse_m": 0.32902228474538997,
        "p90_m": 0.4655353375130303,
        "worse_than_radar": 4
      }
    },
    "expired_reference": {
      "eligible": 240,
      "warmup": 144,
      "unavailable": 192,
      "resets": 96,
      "eligibleA": 168,
      "eligibleB": 72,
      "radar": {
        "rmse_m": 0.360351115885905,
        "p90_m": 0.5557552224515547,
        "worse_than_radar": 0
      },
      "stale_baseline": {
        "rmse_m": 0.3575656826698294,
        "p90_m": 0.5498658911332341,
        "worse_than_radar": 2
      },
      "keyed_ungated": {
        "rmse_m": 0.3518967264243267,
        "p90_m": 0.5454002142667953,
        "worse_than_radar": 7
      },
      "guarded": {
        "rmse_m": 0.3556570516729126,
        "p90_m": 0.5498658911332341,
        "worse_than_radar": 1
      }
    },
    "unflagged_mismatch": {
      "eligible": 408,
      "warmup": 144,
      "unavailable": 24,
      "resets": 96,
      "eligibleA": 168,
      "eligibleB": 240,
      "radar": {
        "rmse_m": 0.37277371022077427,
        "p90_m": 0.6070172354884942,
        "worse_than_radar": 0
      },
      "stale_baseline": {
        "rmse_m": 0.3632644638271622,
        "p90_m": 0.5805828399023694,
        "worse_than_radar": 4
      },
      "keyed_ungated": {
        "rmse_m": 0.3632644638271622,
        "p90_m": 0.5805828399023694,
        "worse_than_radar": 4
      },
      "guarded": {
        "rmse_m": 0.36328532564268173,
        "p90_m": 0.5805828399023694,
        "worse_than_radar": 4
      }
    }
  }
}
*/
function selectReference(){
  let current=null,pending=null,streak=0,warm=0,last=null,epoch=0;
  return function step(frame,candidates){
    const {lo,hi,now}=frame;
    if(![lo,hi,now].every(Number.isSafeInteger)||lo>=hi||hi>now||(last!==null&&hi<=last))throw Error("timeline");
    const gap=last!==null&&lo!==last;last=hi;
    const eligible=c=>c.available===true&&c.referenceVerified===true&&c.geometryVerified===true&&c.gainValid===true&&c.clockError>=0&&c.clockError<=4&&c.validFrom<=lo-c.clockError&&c.validUntil>now+c.clockError&&c.bandwidth>=1000&&c.stability>=.7&&c.quality>=.7&&c.coverage>=.8&&typeof c.key==="string"&&typeof c.group==="string";
    const rank=c=>.4*c.quality+.35*c.stability+.25*c.coverage;
    const list=candidates.filter(eligible).sort((a,b)=>rank(b)-rank(a)||a.key.localeCompare(b.key));
    if(new Set(candidates.map(c=>c.key)).size!==candidates.length)throw Error("duplicate key");
    const best=list[0],old=list.find(c=>c.key===current);
    let next=current,transition=false;
    if(gap||!old){next=best?.key??null;pending=null;streak=0;transition=gap||next!==current;}
    else if(best&&best.key!==current&&rank(best)>rank(old)+.08){
      if(pending===best.key)streak++;else{pending=best.key;streak=1;}
      if(streak>=2){next=best.key;pending=null;streak=0;transition=true;}
    }else{pending=null;streak=0;}
    if(transition){current=next;warm=0;epoch++;}
    if(current===null)return {key:null,status:"unavailable",epoch,reset:transition};
    if(warm<2){warm++;return {key:null,status:"warmup",epoch,reset:transition};}
    return {key:current,status:"eligible",epoch,reset:transition};
  };
}

function experiment(){
  const seed=6121116;let state=seed,assertions=0;
  const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
  const n=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
  const check=(v,m)=>{assertions++;if(!v)throw Error(m)};
  const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
  const rx=[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],tx=[[0,5,1.3],[10,5,2.1]];
  const base=[0,7],N=64,R=16,D=20;
  const tones=[5,9,13,17].map(k=>Array.from({length:N},(_,i)=>[Math.cos(2*Math.PI*k*i/N),Math.sin(2*Math.PI*k*i/N)]));
  const map=(p,s,j)=>-3*Math.exp(-Math.max(0,dist(p,tx[s])+dist(p,rx[j])-dist(tx[s],rx[j]))/.7);
  const coords=(p,j)=>{let r=dist(p,rx[j]);return [r/.7-.5,((p[0]-rx[j][0])*.6/r)/.2+9.5]};
  const grid=[];for(let x=.25;x<10;x+=.5)for(let y=.25;y<10;y+=.5){let p=[x,y,1.1];grid.push({p,r:rx.map((_,j)=>coords(p,j)),f:tx.map((_,s)=>rx.map((_,j)=>map(p,s,j)))});}
  function tensor(p,j){
    const [r,d]=coords(p,j),a=new Float64Array(R*D);
    for(let i=0;i<R;i++)for(let k=0;k<D;k++)a[i*D+k]=Math.max(0,.15+.09*n())+.6*Math.exp(-.5*((i-r)**2/.75**2+(k-d)**2/.85**2));
    return a;
  }
  function sample(a,r,d){
    const i=Math.floor(r),k=Math.floor(d),x=r-i,y=d-k;
    if(i<0||i>=R-1||k<0||k>=D-1)return 0;
    return (1-x)*((1-y)*a[i*D+k]+y*a[i*D+k+1])+x*((1-y)*a[(i+1)*D+k]+y*a[(i+1)*D+k+1]);
  }
  function iq(p,j,available,shift){
    const amp=[],phase=[];
    for(let s=0;s<2;s++){
      const delta=map(p,s,j)+shift[s]+.30*n();
      const a=available[s]?.07:0;
      amp.push(a*10**((base[s]+delta)/20),a);
      phase.push(2*Math.PI*u(),2*Math.PI*u());
    }
    const cs=phase.map(Math.cos),sn=phase.map(Math.sin);
    const raw=new Int16Array(2*N);
    for(let k=0;k<N;k++){
      let i=.008*n(),q=.008*n();
      for(let b=0;b<4;b++){
        const [c,s]=tones[b][k];i+=amp[b]*(c*cs[b]-s*sn[b]);q+=amp[b]*(s*cs[b]+c*sn[b]);
      }
      raw[2*k]=Math.max(-32768,Math.min(32767,Math.round(i*32767)));
      raw[2*k+1]=Math.max(-32768,Math.min(32767,Math.round(q*32767)));
    }
    const power=tones.map(t=>{let i=0,q=0;for(let k=0;k<N;k++){
      const [c,s]=t[k];i+=raw[2*k]*c+raw[2*k+1]*s;q+=raw[2*k+1]*c-raw[2*k]*s;
    }return (i*i+q*q)/(N*32767)**2;});
    return [0,1].map(s=>power[2*s+1]>.001?10*Math.log10(Math.max(1e-12,power[2*s])/power[2*s+1]):null);
  }
  function estimate(maps,ratios,s,baseline){
    let best=-Infinity,idx=-1;
    for(let i=0;i<grid.length;i++){
      const g=grid[i];let val=0,count=0;
      for(let j=0;j<5;j++)if(maps[j]){val+=sample(maps[j],...g.r[j]);count++;}
      val/=count;
      if(s!==null){
        let cost=0,m=0;
        for(let j=0;j<5;j++)if(ratios[j][s]!==null){cost+=Math.min(4,((ratios[j][s]-baseline-g.f[s][j])/.65)**2);m++;}
        // One source correlation group: bounded mean penalty, never count links as independent likelihoods.
        if(m>=3)val-=.04*cost/m;
      }
      if(val>best){idx=i;best=val;}
    }
    return idx;
  }
  const scenarios=["matched_switch","flagged_instability","unknown_geometry","expired_reference","unflagged_mismatch"];
  const methods=["radar","stale_baseline","keyed_ungated","guarded"];
  const out={};
  const sessions=24,frames=24;
  let fallback=0,totalIQ=0,totalTensors=0;
  for(const scenario of scenarios){
    const stats=Object.fromEntries(methods.map(m=>[m,[]]));let eligible=0,warmup=0,unavailable=0,resets=0,eligibleA=0,eligibleB=0;
    for(let episode=0;episode<sessions;episode++){
      const select=selectReference(),start=[1.0+7.5*u(),.5+9*u(),1.1];
      for(let f=0;f<frames;f++){
        const now=(f+1)*100,frame={lo:f*100,hi:now,now};
        const p=[start[0]+f*.06,start[1],1.1];
        const available=[f<16,f>=8];
        if(f===20)available[1]=false;
        const mismatch=scenario==="flagged_instability"||scenario==="unflagged_mismatch";
        const shift=[0,mismatch?4:0];
        const candidates=[0,1].map(s=>({key:`s${s}:cfg1`,group:`source${s}`,available:available[s],referenceVerified:true,geometryVerified:!(scenario==="unknown_geometry"&&s===1),gainValid:true,clockError:2,validFrom:-10,validUntil:scenario==="expired_reference"&&s===1?1500:9999,bandwidth:2000,stability:scenario==="flagged_instability"&&s===1?.4:.9,quality:s===0?.78:.99,coverage:.98}));
        const maps=rx.map((_,j)=>j===(episode+f)%5||j===(episode+f+2)%5?null:tensor(p,j));totalTensors+=maps.filter(Boolean).length;
        const ratios=rx.map((_,j)=>iq(p,j,available,shift));totalIQ+=5;
        const d=select(frame,candidates);
        if(d.reset)resets++;
        const chosen=d.key===null?null:Number(d.key[1]);
        if(chosen===null){if(d.status==="warmup")warmup++;else unavailable++;}
        else{eligible++;if(chosen===0)eligibleA++;else eligibleB++;check(available[chosen],"unavailable selection");check(candidates[chosen].geometryVerified,"unknown geometry selected");check(candidates[chosen].validUntil>now+2,"expired");check(candidates[chosen].stability>=.7,"unstable selected");}
        const strongest=available[1]?1:available[0]?0:null;
        const ids={radar:estimate(maps,ratios,null,0),stale_baseline:estimate(maps,ratios,strongest,0),keyed_ungated:estimate(maps,ratios,strongest,strongest===null?0:base[strongest]),guarded:estimate(maps,ratios,chosen,chosen===null?0:base[chosen])};
        if(chosen===null){fallback++;check(ids.guarded===ids.radar,"fallback differs");}
        for(const m of methods)stats[m].push(dist(grid[ids[m]].p,p));
      }
    }
    const summary={eligible,warmup,unavailable,resets,eligibleA,eligibleB};
    for(const m of methods){const v=stats[m],a=[...v].sort((a,b)=>a-b);summary[m]={rmse_m:Math.sqrt(v.reduce((s,x)=>s+x*x,0)/v.length),p90_m:a[Math.ceil(.9*a.length)-1],worse_than_radar:v.filter((x,i)=>x>stats.radar[i]+1e-9).length};}
    check(eligible+warmup+unavailable===sessions*frames,"coverage count");
    out[scenario]=summary;
  }
  // Focused state machine tests: gap, source epoch change, expiry, boundary and hysteresis.
  const s=selectReference(),c=(key,quality)=>({key,group:key,available:true,referenceVerified:true,geometryVerified:true,gainValid:true,clockError:1,validFrom:-1,validUntil:10000,bandwidth:2000,stability:.95,quality,coverage:1});
  const a=c("a:1",.75),b=c("b:1",1),f=k=>({lo:k*10,hi:(k+1)*10,now:(k+1)*10});
  check(s(f(0),[a]).status==="warmup","first warmup");
  check(s(f(1),[a]).status==="warmup","second warmup");
  check(s(f(2),[a,b]).key==="a:1","hysteresis");
  check(s(f(3),[a,b]).reset,"switch barrier");
  check(s(f(4),[a,b]).status==="warmup","switch warmup");
  check(s(f(5),[a,b]).key==="b:1","switch accepted");
  check(s(f(7),[a,b]).reset,"gap reset");
  check(s(f(8),[a,{...b,key:"b:2"}]).reset,"epoch reset");
  check(s(f(9),[{...b,key:"b:2",validUntil:101}]).status==="unavailable","expiry equality");
  let threw=false;try{s(f(9),[a])}catch{threw=true;}check(threw,"time regression");
  return {seed,sessions_per_scenario:sessions,frames_per_session:frames,grid_cells:grid.length,synthetic_iq_blocks:totalIQ,synthetic_rd_tensors:totalTensors,exact_radar_fallbacks:fallback,assertions,scenarios:out};
}

console.log(JSON.stringify(experiment(),null,2));
