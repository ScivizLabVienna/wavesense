/*
Frequency-selective receiver response bounds for diagnostic reference ranking, 2026-12-11.
Synthetic only. Main 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8 README, unified/acquisition/research docs, research index, SDR reference and noncoherent fusion code reviewed; SDR parent 9656197aca1a5b8215af2a3af4f569b68be4f13d README, adaptive-reference-support, floor-bounded-ratio and gain-snapshot audits reviewed. Issue #3 and draft PR #1: USB-only diagnostics; concurrent RX/UART still unverified.
Primary sources verified at pinned upstream 25f7c167bd8878c2453559e6fe7dffbefbfb4339:
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/filters.md (blob 4c53935b55df54153a0c6e8e6e10b5d8f40df903): analog filter depends on settings; not a calibrated narrowband response for our configuration.
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md (blob 3e600265c989de6dd4b04b3ee8d67d9780632bfa): gain/floor/clipping limitations.
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/apps/osmosdr/README.rst (blob f9f49badb9b813956564f1f9c8598629a0c79600): gain indices uncalibrated. No new paper performance claim; triangle inequality and monotonic ratio bounds.
Model: two independently phase-randomized resolved complex tones exactly on known DFT bins, 512 pairs at illustrative 125kS/s. Association is a prerequisite supplied by fixture; this is not an end-to-end blind detector. Bounded complex sample noise plus CS16 rounding gives DFT amplitude error <= sqrt(2)*(noise+0.5/32767); orthogonal bins and no clipping required. Real FFT leakage, unknown frequency, multipath, modulation, filter memory, aliasing and floor errors need additional measured bounds. Latent per-node amplitude contrast is 20log10(A/B) in dB. Common scalar gain cancels ideally; differential gain does not. Subtract calibrated differential gain nominal with honest radius, and form monotonic ratio bounds only if both amplitudes have positive lower bound. If either frequency outside calibration domain, abstain. Radius covers a common residual and node-specific residual together, never shrinks with receiver count. Unanimity across current valid observations with >=2 warmed nodes, three-frame local warmup and two consecutive decisions; same 1dB margin for raw, point-corrected and bounded comparators. Raw ignores spectral calibration; point ignores error radius. Contrast is not source identity, geometry, motion or actual quality. Frame counts correlated; no statistical confidence. Unknown calibration / invalid domain are assumed metadata, not a drift detector. Hidden +8dB common tilt deliberately violates assumed bounds and is not detected. Identical received waveform can represent opposite latent ranks under different gain responses, so no guarantee from spectral consensus. Synthetic weak signals use bounded uniform noise, not measured receiver noise. Calibrate response at both frequencies and across tuning, gain, filter/decimation, temperature, boot and time, using authorized RX-only source or shielded conducted setup; repeat independently and record interval/epoch/clip/gap support. Reject calibration extrapolation; no TX or payloads. Radar fixture reuses prior two-target 16x20/.7m model; exact fallback by construction, no improvement claimed. No physical measurements or live throughput.
Run: node research/sdr-sensing/spectral-response-rank.mjs
Executed core twice in V8 with identical JSON; independent Node CLI not verified in this run.
Results:
{
  "seed": 6121122,
  "fs_hz": 125000,
  "N": 512,
  "frames_per_session": 20,
  "sessions_per_mode": 16,
  "iq_blocks": 15680,
  "radar_tensors": 16000,
  "checks": 8074374,
  "amplitude_error_bound": 0.0007286867261887312,
  "margin_db": 1,
  "results": {
    "nominal": {
      "frames": 320,
      "links": 1600,
      "intervals": 1600,
      "intervalMisses": 0,
      "methods": {
        "raw": {
          "ready": 256,
          "wrong": 0
        },
        "point": {
          "ready": 256,
          "wrong": 0
        },
        "bounded": {
          "ready": 256,
          "wrong": 0
        }
      },
      "radarFallback": 320
    },
    "known_shared_tilt": {
      "frames": 320,
      "links": 1600,
      "intervals": 1600,
      "intervalMisses": 0,
      "methods": {
        "raw": {
          "ready": 272,
          "wrong": 160
        },
        "point": {
          "ready": 256,
          "wrong": 0
        },
        "bounded": {
          "ready": 256,
          "wrong": 0
        }
      },
      "radarFallback": 320
    },
    "unknown_shared_tilt": {
      "frames": 320,
      "links": 1600,
      "intervals": 0,
      "intervalMisses": 0,
      "methods": {
        "raw": {
          "ready": 272,
          "wrong": 160
        },
        "point": {
          "ready": 0,
          "wrong": 0
        },
        "bounded": {
          "ready": 0,
          "wrong": 0
        }
      },
      "radarFallback": 320
    },
    "honest_wide_shared_bound": {
      "frames": 320,
      "links": 1600,
      "intervals": 1600,
      "intervalMisses": 0,
      "methods": {
        "raw": {
          "ready": 133,
          "wrong": 21
        },
        "point": {
          "ready": 133,
          "wrong": 21
        },
        "bounded": {
          "ready": 112,
          "wrong": 0
        }
      },
      "radarFallback": 320
    },
    "hidden_shared_drift": {
      "frames": 320,
      "links": 1600,
      "intervals": 1600,
      "intervalMisses": 800,
      "methods": {
        "raw": {
          "ready": 272,
          "wrong": 160
        },
        "point": {
          "ready": 272,
          "wrong": 160
        },
        "bounded": {
          "ready": 272,
          "wrong": 160
        }
      },
      "radarFallback": 320
    },
    "opposed_node_tilt": {
      "frames": 320,
      "links": 1600,
      "intervals": 1600,
      "intervalMisses": 0,
      "methods": {
        "raw": {
          "ready": 0,
          "wrong": 0
        },
        "point": {
          "ready": 256,
          "wrong": 0
        },
        "bounded": {
          "ready": 256,
          "wrong": 0
        }
      },
      "radarFallback": 320
    },
    "near_tie": {
      "frames": 320,
      "links": 1600,
      "intervals": 1600,
      "intervalMisses": 0,
      "methods": {
        "raw": {
          "ready": 0,
          "wrong": 0
        },
        "point": {
          "ready": 0,
          "wrong": 0
        },
        "bounded": {
          "ready": 0,
          "wrong": 0
        }
      },
      "radarFallback": 320
    },
    "weak_signal": {
      "frames": 320,
      "links": 1600,
      "intervals": 1567,
      "intervalMisses": 0,
      "methods": {
        "raw": {
          "ready": 256,
          "wrong": 0
        },
        "point": {
          "ready": 256,
          "wrong": 0
        },
        "bounded": {
          "ready": 0,
          "wrong": 0
        }
      },
      "radarFallback": 320
    },
    "outside_calibration": {
      "frames": 320,
      "links": 1600,
      "intervals": 800,
      "intervalMisses": 0,
      "methods": {
        "raw": {
          "ready": 272,
          "wrong": 160
        },
        "point": {
          "ready": 112,
          "wrong": 0
        },
        "bounded": {
          "ready": 112,
          "wrong": 0
        }
      },
      "radarFallback": 320
    },
    "rotating_dropout": {
      "frames": 320,
      "links": 1280,
      "intervals": 1280,
      "intervalMisses": 0,
      "methods": {
        "raw": {
          "ready": 272,
          "wrong": 160
        },
        "point": {
          "ready": 256,
          "wrong": 0
        },
        "bounded": {
          "ready": 256,
          "wrong": 0
        }
      },
      "radarFallback": 320
    }
  }
}
*/
function experiment(){
 const seed=6121122,N=512,fs=125000,T=20,S=16,noise=.0005,err=Math.SQRT2*(noise+.5/32767)+1e-10,margin=1;
 let state=seed,checks=0,iq=0,rdCount=0;
 const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
 const check=(a,m)=>{checks++;if(!a)throw Error(m)};
 const db=(a,b)=>20*Math.log10(a/b);
 // Inputs are two already-associated, resolved bin-centered tones; not a new blind detector.
 const wave=Array.from({length:3},(_,k)=>[Array.from({length:N},(_,i)=>Math.cos(2*Math.PI*(70+24*k)*i/N)),Array.from({length:N},(_,i)=>Math.sin(2*Math.PI*(70+24*k)*i/N))]);
 function raw(amps,bins,ph){
  const x=new Int16Array(2*N);
  for(let i=0;i<N;i++){let a=noise*(2*u()-1),b=noise*(2*u()-1);
   for(let k=0;k<2;k++){const [c,s]=wave[bins[k]],p=ph[k];a+=amps[k]*(c[i]*Math.cos(p)-s[i]*Math.sin(p));b+=amps[k]*(s[i]*Math.cos(p)+c[i]*Math.sin(p))}
   check(Math.max(Math.abs(a),Math.abs(b))<1,"no fixture clipping");
   x[2*i]=Math.round(32767*a);x[2*i+1]=Math.round(32767*b);
  }iq++;return x;
 }
 function measure(x,bins){return bins.map(k=>{let re=0,im=0;const [c,s]=wave[k];for(let i=0;i<N;i++){re+=x[2*i]*c[i]+x[2*i+1]*s[i];im+=x[2*i+1]*c[i]-x[2*i]*s[i]}return Math.hypot(re,im)/(32767*N)})}
 function interval(a,b,m){
  if(!m||!m.valid||!m.covered||!Number.isFinite(m.nom)||!Number.isFinite(m.radius)||m.radius<0||!Number.isFinite(a)||!Number.isFinite(b)||a<=err||b<=err)return null;
  return [db(a-err,b+err)-m.nom-m.radius,db(a+err,b-err)-m.nom+m.radius];
 }
 function select(rows,kind){
  const hist=Array(5).fill(null);let choice=null,streak=0;
  return (data,t)=>{
   const all=[];
   for(let j=0;j<5;j++){
    const d=data[j];if(!d||!d.m.valid||(kind!=="raw"&&!d.m.covered)){hist[j]=null;continue}
    const h=hist[j],count=h&&h.t===t-1&&h.key===d.m.key?Math.min(3,h.count+1):1;
    hist[j]={key:d.m.key,t,count};
    const p=db(...d.a)-(kind==="raw"?0:d.m.nom),bounds=kind==="bounded"?interval(...d.a,d.m):[p,p];
    all.push({bounds,count});
   }
   const ready=all.filter(x=>x.count>=3);
   const v=all.length>=2&&all.every(x=>x.bounds&&x.bounds[0]>margin)?0:all.length>=2&&all.every(x=>x.bounds&&x.bounds[1]<-margin)?1:null;
   if(ready.length<2||v===null){choice=null;streak=0;return null}
   streak=choice===v?Math.min(2,streak+1):1;choice=v;return streak===2?v:null;
  }
 }
 const sites=[[0,0],[10,0],[10,10],[0,10],[5,0]],grid=[];
 for(let x=.25;x<10;x+=.5)for(let y=.25;y<10;y+=.5)grid.push([x,y]);
 const rd=(p,j)=>{const dx=p[0]-sites[j][0],dy=p[1]-sites[j][1],r=Math.hypot(dx,dy);return [r/.7-.5,9.5+3*dx/Math.max(.1,r)]};
 const pre=grid.map(p=>sites.map((_,j)=>{let [r,d]=rd(p,j);r=Math.round(r);d=Math.round(d);return r>=0&&r<16&&d>=0&&d<20?r*20+d:-1}));
 function radar(truth){return sites.map((_,j)=>{const v=truth.map(p=>rd(p,j));rdCount++;return Array.from({length:320},(_,k)=>.08+.08*u()+v.reduce((s,[r,d])=>s+.6*Math.exp(-.5*((Math.floor(k/20)-r)**2/.75**2+(k%20-d)**2/.85**2)),0))})}
 function rank(maps,diagnostic){if(diagnostic?.referenceVerified||diagnostic?.geometryVerified)throw Error("unverified geometry");const scores=pre.map((p,id)=>({id,s:p.reduce((s,k,j)=>s+(k<0?0:maps[j][k]),0)})).sort((a,b)=>b.s-a.s||a.id-b.id);const a=scores[0],b=scores.find(x=>Math.hypot(grid[x.id][0]-grid[a.id][0],grid[x.id][1]-grid[a.id][1])>=1.5);return [a,b]}
 const modes=["nominal","known_shared_tilt","unknown_shared_tilt","honest_wide_shared_bound","hidden_shared_drift","opposed_node_tilt","near_tie","weak_signal","outside_calibration","rotating_dropout"],kinds=["raw","point","bounded"],results={};
 for(const mode of modes){
  const q={frames:0,links:0,intervals:0,intervalMisses:0,methods:Object.fromEntries(kinds.map(k=>[k,{ready:0,wrong:0}])),radarFallback:0};
  for(let s=0;s<S;s++){
   const policies=Object.fromEntries(kinds.map(k=>[k,select([],k)]));
   const sharedResidual=.3*(2*u()-1),nodeResidual=sites.map(()=>.15*(2*u()-1));
   for(let t=0;t<T;t++){
    const truth=t<10?0:1,rows=[];
    for(let j=0;j<5;j++){
     if(mode==="rotating_dropout"&&j===t%5){rows.push(null);continue}
     const latent=(truth===0?1:-1)*(mode==="near_tie"?.5:4)+.2*(2*u()-1);
     let nom=0,radius=.5,tilt=0,covered=true,valid=true;
     if(mode==="known_shared_tilt"||mode==="rotating_dropout")nom=tilt=6;
     if(mode==="unknown_shared_tilt"){tilt=6;covered=false}
     if(mode==="honest_wide_shared_bound"){tilt=5;radius=6}
     if(mode==="hidden_shared_drift")tilt=t<10?0:8;
     if(mode==="opposed_node_tilt")nom=tilt=(j-2)*3.5;
     if(mode==="outside_calibration"){nom=tilt=6;covered=t<10}
     const bins=mode==="outside_calibration"&&t>=10?[0,2]:[0,1];
     const common=.08*(.7+.6*u())*(mode==="weak_signal"?.02:1);
     const received=[common*10**((latent+tilt+sharedResidual+nodeResidual[j])/20),common];
     const m={nom,radius,covered,valid,key:"boot0-config0-gain0"};
     const a=measure(raw(received,bins,[2*Math.PI*u(),2*Math.PI*u()]),bins);
     q.links++;
     for(let k=0;k<2;k++)check(Math.abs(a[k]-received[k])<=err,"DFT amplitude bound");
     const h=interval(...a,m);
     if(h){q.intervals++;const miss=latent<h[0]-1e-9||latent>h[1]+1e-9;if(miss)q.intervalMisses++;if(mode!=="hidden_shared_drift")check(!miss,"conditional contrast coverage")}
     rows.push({a,m});
    }
    const picks={};for(const k of kinds){const v=policies[k](rows,t);picks[k]=v;if(v!==null){q.methods[k].ready++;if(v!==truth)q.methods[k].wrong++}}
    const maps=radar([[2+.12*t,3+.02*s],[8-.12*t,7-.02*s]]);
    const diagnostic={choice:picks.bounded,referenceVerified:false,geometryVerified:false,correlationGroup:"unverified-spectral-contrast"};
    check(JSON.stringify(rank(maps,null))===JSON.stringify(rank(maps,diagnostic)),"radar unchanged");q.radarFallback++;q.frames++;
   }
  }results[mode]=q;
 }
 check(results.nominal.methods.bounded.ready>0,"nominal useful");
 check(results.known_shared_tilt.methods.raw.wrong>0&&results.known_shared_tilt.methods.bounded.wrong===0,"correct known tilt");
 check(results.unknown_shared_tilt.methods.bounded.ready===0,"no independent response calibration");
 check(results.honest_wide_shared_bound.methods.bounded.wrong===0&&results.honest_wide_shared_bound.methods.point.wrong>0,"do not average away shared uncertainty");
 check(results.hidden_shared_drift.methods.bounded.wrong>0&&results.hidden_shared_drift.intervalMisses>0,"hidden violation remains");
 check(results.near_tie.methods.bounded.ready===0,"near tie");
 // Same observed waveform, opposite latent rank; no spectral-only rule can distinguish these cases.
 const v1=.07*10**(4/20),v2=.07*10**((-4+8)/20);
 check(v1===v2,"identical received amplitudes");
 return {seed,fs_hz:fs,N,frames_per_session:T,sessions_per_mode:S,iq_blocks:iq,radar_tensors:rdCount,checks,amplitude_error_bound:err,margin_db:margin,results};
}
console.log(JSON.stringify(experiment(),null,2));
