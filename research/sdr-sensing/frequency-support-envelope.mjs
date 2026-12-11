/*
Frequency-support-aware response interpolation, 2026-12-11. Synthetic only.
Main 1e5fa283c39feeabce64c2c5ec58ac41b2f42ff8 README, unified/acquisition/research docs, research index, SDR reference and noncoherent fusion experiments reviewed. Parent 0aa8ee62d01bb13e80fce6a669de71c5fbc2a3f7 spectral-response-rank, SDR README and gain-calibration-coverage audit reviewed. Issue #3 and PR #1: USB-only diagnostics, no verified concurrent RX/UART or radar frames.
Pinned primary firmware sources verified:
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/filters.md (blob 4c53935b55df54153a0c6e8e6e10b5d8f40df903): filter settings and approximate upstream bandwidth, not a local narrowband response calibration.
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/_crystal-calibration/02-model-storage-use.md (blob 12e9e61da763ec394654e8617c5dac1795f048f1): running streams keep initial correction; temperature model is board/enclosure dependent.
No new paper performance claims. Elementary linear interpolation remainder: if |g''|<=M on [a,b], then |g(x)-linear(g(a),g(b))|<=M/2*(x-a)*(b-x). Derive via the standard second-order interpolation remainder (or Rolle twice). Add interpolated endpoint absolute errors, then extrema of both quadratic envelopes over every intersected segment. Full closed frequency support must fit within independently validated domain and matching epoch, including drift, bandwidth and relevant filter support. Zero-width exact anchor uses its own error. No extrapolation; no fitting curvature from the same knots. Separate per-tone gain bounds yield conservative difference, never shrink common error by receiver count. Does not detect hidden model or frequency bound violations.
Fixture: two already-associated resolved bin-centered complex tones at 128kS/s, 128 samples; actual analog calibration coordinate differs from observed digital frequency by common synthetic residual offset (not a frequency estimator). Random phase, bounded component noise and CS16 rounding; DFT amplitude error <= sqrt(2)*(noise+0.5/32767). No clipping. Isolated narrowband tones, no actual leakage, multipath, filter memory, aliasing or broadband reference. Frequency support radius, curve curvature and endpoint errors are scenario-provided, not measured. Smooth response g=.012*x^2 + node-specific linear/constant terms; x in kHz, illustrative values, not ESP response. 10 kHz anchor grid and 0.1 dB endpoint error; M=.024 dB/kHz^2. Two hidden violations: 8 dB sin^2 ripple zero at all knots, and unreported 7 kHz offset. Wide uncertainty stress uses a common 5.5 kHz offset inside a 6 kHz bound, deliberately coherent across nodes (not independent random errors). Initial independent uniform offset fixture did not produce unanimous wrong center-only choices; this correlated stress replaces it, not a claim of held-out accuracy. Center baseline uses linear interpolation without full support or curvature bound, same epoch and same receiver warmup and consensus; it deliberately ignores segment certificates. Bounds ignore common-offset covariance (conservative). Full support absent -> abstain locally; >=2 warmed nodes and unanimity among valid available rows; same 1 dB margin and 3-frame local warmup/2 consecutive choices. Rank refers only to latent amplitude contrast, not true source identity/quality or geometry. Count frames, not independent samples. Two-target synthetic 16x20/.7m radar fixture and diagnostic-only interface preserve exact radar output by construction, no fusion gain claimed.
Hardware: authorized RX-only or shielded conducted calibration, independent inter-knot probes, temperature/boot/config/gain/filter/decimation epochs, drift residual and signal occupied support including uncertainty. Smoothness is not established by finite samples alone; withhold if no defensible bound. Do not enable TX, decode payloads or publish private data. No physical data or throughput.
Run: node research/sdr-sensing/frequency-support-envelope.mjs
Executed function twice in V8 with identical JSON; Node CLI not independently run.
Results:
{
  "seed": 6121123,
  "fs_hz": 128000,
  "N": 128,
  "frames_per_session": 20,
  "sessions_per_mode": 16,
  "iqBlocks": 12480,
  "radarTensors": 12800,
  "checks": 1708257,
  "analytic_oracle_points": 78000,
  "eps": 0.0003751333355954573,
  "margin_db": 1,
  "results": {
    "nominal": {
      "frames": 320,
      "links": 1600,
      "intervals": 1600,
      "intervalMisses": 0,
      "withheld": 0,
      "methods": {
        "center": {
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
    "wide_frequency_uncertainty": {
      "frames": 320,
      "links": 1600,
      "intervals": 1600,
      "intervalMisses": 0,
      "withheld": 0,
      "methods": {
        "center": {
          "ready": 272,
          "wrong": 160
        },
        "bounded": {
          "ready": 112,
          "wrong": 0
        }
      },
      "radarFallback": 320
    },
    "edge_support": {
      "frames": 320,
      "links": 1600,
      "intervals": 0,
      "intervalMisses": 0,
      "withheld": 1600,
      "methods": {
        "center": {
          "ready": 115,
          "wrong": 0
        },
        "bounded": {
          "ready": 0,
          "wrong": 0
        }
      },
      "radarFallback": 320
    },
    "missing_segment": {
      "frames": 320,
      "links": 1600,
      "intervals": 0,
      "intervalMisses": 0,
      "withheld": 1600,
      "methods": {
        "center": {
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
    "stale_epoch": {
      "frames": 320,
      "links": 1600,
      "intervals": 800,
      "intervalMisses": 0,
      "withheld": 800,
      "methods": {
        "center": {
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
    "hidden_curvature": {
      "frames": 320,
      "links": 1600,
      "intervals": 1600,
      "intervalMisses": 1600,
      "withheld": 0,
      "methods": {
        "center": {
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
    "hidden_frequency_offset": {
      "frames": 320,
      "links": 1600,
      "intervals": 1600,
      "intervalMisses": 1600,
      "withheld": 0,
      "methods": {
        "center": {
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
    "rotating_dropout": {
      "frames": 320,
      "links": 1280,
      "intervals": 1280,
      "intervalMisses": 0,
      "withheld": 0,
      "methods": {
        "center": {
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
 const seed=6121123,N=128,fs=128000,T=20,S=16,noise=.00025,eps=Math.SQRT2*(noise+.5/32767)+1e-10,margin=1;
 let state=seed,checks=0,iqBlocks=0,radarTensors=0;
 const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
 const check=(v,m)=>{checks++;if(!v)throw Error(m)};
 const finite=Number.isFinite,db=(a,b)=>20*Math.log10(a/b);
 // Closed frequency support in kHz on a calibrated frequency axis; external curvature certificate.
 function envelope(cal,lo,hi,epoch){
  if(!cal||cal.epoch!==epoch||!finite(lo)||!finite(hi)||lo>hi||!Array.isArray(cal.knots)||cal.knots.length<2||!Array.isArray(cal.segments)||cal.segments.length!==cal.knots.length-1)return null;
  const k=cal.knots;
  if(k.some((p,i)=>![p.x,p.y,p.e].every(finite)||p.e<0||(i>0&&p.x<=k[i-1].x))||lo<k[0].x||hi>k.at(-1).x)return null;
  if(lo===hi){const p=k.find(p=>p.x===lo);if(p)return[p.y-p.e,p.y+p.e]}
  let low=Infinity,high=-Infinity;
  for(let i=0;i<k.length-1;i++){
   const a=k[i],b=k[i+1],l=Math.max(lo,a.x),h=Math.min(hi,b.x);
   if(l>h||(l===h&&lo!==hi))continue;
   const c=cal.segments[i];if(!c||c.valid!==true||!finite(c.M)||c.M<0)return null;
   const d=b.x-a.x,K=c.M*d*d/2,v0=(l-a.x)/d,v1=(h-a.x)/d;
   for(const sign of [-1,1]){
    const A=a.y+sign*a.e,B=b.y+sign*b.e,delta=B-A;
    const f=t=>A+delta*t+sign*K*t*(1-t);
    let z=[f(v0),f(v1)];
    if(K>0){const t=(delta+sign*K)/(2*sign*K);if(t>v0&&t<v1)z.push(f(t))}
    if(sign===-1)low=Math.min(low,...z);else high=Math.max(high,...z);
   }
  }
  return finite(low)&&finite(high)?[low,high]:null;
 }
 function point(cal,x,epoch){
  if(!cal||cal.epoch!==epoch||x<cal.knots[0].x||x>cal.knots.at(-1).x)return null;
  for(let i=0;i<cal.knots.length-1;i++){const a=cal.knots[i],b=cal.knots[i+1];if(x>=a.x&&x<=b.x)return a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x)}
  return null;
 }
 function bounds(a,b,cal,fa,fb,epoch){
  if(!finite(a)||!finite(b)||a<=eps||b<=eps)return null;
  const A=envelope(cal,...fa,epoch),B=envelope(cal,...fb,epoch);if(!A||!B)return null;
  return [db(a-eps,b+eps)-A[1]+B[0],db(a+eps,b-eps)-A[0]+B[1]];
 }
 // Independent quadratic truth oracle with random signed curvature, nonuniform spacing and endpoint errors.
 for(let t=0;t<1200;t++){
  const a=-20+20*u(),b=a+.1+20*u(),q=(2*u()-1)*.08,p=(2*u()-1)*2,c=2*u()-1;
  const f=x=>q*x*x+p*x+c,e0=.01+u(),e1=.01+u(),A={x:a,y:f(a)+e0*(2*u()-1),e:e0},B={x:b,y:f(b)+e1*(2*u()-1),e:e1};
  const cal={epoch:"q",knots:[A,B],segments:[{valid:true,M:2*Math.abs(q)}]},x=a+(b-a)*u(),y=x+(b-x)*u(),z=envelope(cal,x,y,"q");
  for(let i=0;i<=64;i++){const v=f(x+(y-x)*i/64);check(v>=z[0]-1e-9&&v<=z[1]+1e-9,"oracle coverage")}
 }
 const example={epoch:"e",knots:[{x:0,y:0,e:0},{x:10,y:0,e:0},{x:20,y:0,e:0}],segments:[{valid:true,M:.08},{valid:false,M:.08}]};
 check(JSON.stringify(envelope(example,2,8,"e"))==="[-1,1]","interior extremum");
 check(envelope(example,9,11,"e")===null,"cross invalid segment");
 check(envelope(example,0,10,"e")!==null,"closed valid edge");
 check(envelope(example,-.01,2,"e")===null,"no extrapolation");
 check(envelope(example,1,2,"bad")===null,"stale epoch");
 check(envelope(example,3,2,"e")===null,"reversed support");
 check(envelope(example,NaN,2,"e")===null,"nonfinite support");
 check(envelope({...example,segments:[{valid:true,M:-1},example.segments[1]]},1,2,"e")===null,"invalid curvature");
 check(bounds(eps,.1,example,[1,2],[3,4],"e")===null,"weak tone");
 const wave=new Map();
 function w(k){if(!wave.has(k))wave.set(k,Array.from({length:N},(_,i)=>[Math.cos(2*Math.PI*k*i/N),Math.sin(2*Math.PI*k*i/N)]));return wave.get(k)}
 function measure(amps,bins){
  const W=bins.map(w),ph=amps.map(()=>2*Math.PI*u()),x=new Int16Array(2*N),c=ph.map(Math.cos),s=ph.map(Math.sin);
  for(let i=0;i<N;i++){let re=noise*(2*u()-1),im=noise*(2*u()-1);
   for(let j=0;j<2;j++){const [a,b]=W[j][i];re+=amps[j]*(a*c[j]-b*s[j]);im+=amps[j]*(b*c[j]+a*s[j])}
   check(Math.max(Math.abs(re),Math.abs(im))<1,"fixture no clipping");x[2*i]=Math.round(32767*re);x[2*i+1]=Math.round(32767*im);
  }iqBlocks++;
  return W.map(Wj=>{let re=0,im=0;for(let i=0;i<N;i++){const [a,b]=Wj[i];re+=x[2*i]*a+x[2*i+1]*b;im+=x[2*i+1]*a-x[2*i]*b}return Math.hypot(re,im)/(32767*N)})
 }
 const sites=[[0,0],[10,0],[10,10],[0,10],[5,0]],grid=[];
 for(let x=.5;x<10;x++)for(let y=.5;y<10;y++)grid.push([x,y]);
 function rd(p,j){const x=p[0]-sites[j][0],y=p[1]-sites[j][1],r=Math.hypot(x,y);return [r/.7-.5,9.5+3*x/Math.max(.1,r)]}
 const lookup=grid.map(p=>sites.map((_,j)=>{let [r,d]=rd(p,j);r=Math.round(r);d=Math.round(d);return r>=0&&r<16&&d>=0&&d<20?r*20+d:-1}));
 function radar(p){return sites.map((_,j)=>{const a=p.map(q=>rd(q,j));radarTensors++;return Array.from({length:320},(_,k)=>.08+.08*u()+a.reduce((s,[r,d])=>s+.6*Math.exp(-.5*((Math.floor(k/20)-r)**2/.75**2+(k%20-d)**2/.85**2)),0))})}
 function rank(maps,diagnostic){
  if(diagnostic?.referenceVerified||diagnostic?.geometryVerified)throw Error("unverified geometry");
  const a=lookup.map((l,id)=>({id,s:l.reduce((s,k,j)=>s+(k<0?0:maps[j][k]),0)})).sort((a,b)=>b.s-a.s||a.id-b.id);
  return [a[0],a.find(v=>Math.hypot(grid[v.id][0]-grid[a[0].id][0],grid[v.id][1]-grid[a[0].id][1])>=1.5)]
 }
 function policy(){let history=Array(5).fill(null),last=null,streak=0;
  return (rows,t)=>{const valid=[];for(let j=0;j<5;j++){const row=rows[j];if(!row||!row.b){history[j]=null;continue}
   const h=history[j],n=h&&h.t===t-1&&h.epoch===row.epoch?Math.min(3,h.n+1):1;history[j]={t,n,epoch:row.epoch};valid.push({n,b:row.b})}
   const v=valid.length>=2&&valid.every(r=>r.b[0]>margin)?0:valid.length>=2&&valid.every(r=>r.b[1]<-margin)?1:null;
   if(v===null||valid.filter(r=>r.n>=3).length<2){last=null;streak=0;return null}streak=last===v?Math.min(2,streak+1):1;last=v;return streak===2?v:null
  }
 }
 const modes=["nominal","wide_frequency_uncertainty","edge_support","missing_segment","stale_epoch","hidden_curvature","hidden_frequency_offset","rotating_dropout"],methods=["center","bounded"],results={};
 for(const mode of modes){
  const out={frames:0,links:0,intervals:0,intervalMisses:0,withheld:0,methods:Object.fromEntries(methods.map(m=>[m,{ready:0,wrong:0}])),radarFallback:0};
  for(let s=0;s<S;s++){
   const pol=Object.fromEntries(methods.map(m=>[m,policy()]));
   const models=sites.map((_,j)=>{
    const f=x=>.012*x*x+(.04+.008*(j-2))*x+.2*(2*j-4);
    const knots=[-30,-20,-10,0,10,20,30].map(x=>({x,y:f(x)+.1*(2*u()-1),e:.1}));
    return {f,cal:{epoch:"e0",knots,segments:Array.from({length:6},(_,i)=>({M:.024,valid:!(mode==="missing_segment"&&i===4)}))}}
   });
   for(let t=0;t<T;t++){
    const truth=t<10?0:1,rows=Object.fromEntries(methods.map(m=>[m,[]]));
    for(let j=0;j<5;j++){
     if(mode==="rotating_dropout"&&j===t%5){for(const m of methods)rows[m].push(null);continue}
     const {f,cal}=models[j],latent=(truth===0?1:-1)*3+.2*(2*u()-1),aBin=mode==="edge_support"?29:mode==="missing_segment"||mode==="hidden_curvature"?15:15+Math.floor(t/2),bBin=-20;
     const radius=mode==="wide_frequency_uncertainty"?6:mode==="edge_support"?2:mode==="hidden_curvature"?.1:.35;
     const shift=mode==="hidden_frequency_offset"?7:mode==="wide_frequency_uncertainty"?5.5:mode==="hidden_curvature"?0:radius*(2*u()-1);
     const epoch=mode==="stale_epoch"&&t>=10?"e1":"e0";
     const ripple=x=>mode==="hidden_curvature"?8*Math.sin(Math.PI*x/10)**2:0;
     const response=x=>f(x)+ripple(x),common=.035*(.8+.4*u());
     const amps=[common*10**((latent+response(aBin+shift))/20),common*10**(response(bBin+shift)/20)];
     const z=measure(amps,[aBin,bBin]);out.links++;
     for(let k=0;k<2;k++)check(Math.abs(z[k]-amps[k])<=eps,"DFT amplitude bound");
     const A=point(cal,aBin,epoch),B=point(cal,bBin,epoch),p=A===null||B===null?null:db(...z)-A+B;
     const h=bounds(...z,cal,[aBin-radius,aBin+radius],[bBin-radius,bBin+radius],epoch);
     if(h){out.intervals++;const miss=latent<h[0]-1e-9||latent>h[1]+1e-9;if(miss)out.intervalMisses++;if(!mode.startsWith("hidden_"))check(!miss,"conditional contrast coverage")}else out.withheld++;
     rows.center.push({epoch,b:p===null?null:[p,p]});rows.bounded.push({epoch,b:h});
    }
    const picks={};for(const m of methods){const v=pol[m](rows[m],t);picks[m]=v;if(v!==null){out.methods[m].ready++;if(v!==truth)out.methods[m].wrong++}}
    const maps=radar([[2+.12*t,3+.02*s],[8-.12*t,7-.02*s]]);
    const diagnostic={choice:picks.bounded,referenceVerified:false,geometryVerified:false,correlationGroup:"unverified-calibrated-spectral-contrast"};
    check(JSON.stringify(rank(maps,null))===JSON.stringify(rank(maps,diagnostic)),"radar unchanged");out.radarFallback++;out.frames++;
   }
  }results[mode]=out;
 }
 check(results.nominal.methods.bounded.ready>0,"nominal useful");
 check(results.wide_frequency_uncertainty.methods.center.wrong>0,"center-only bias");
 check(results.wide_frequency_uncertainty.methods.bounded.wrong===0,"wide honest bounds");
 for(const m of ["edge_support","missing_segment"])check(results[m].methods.bounded.ready===0,"invalid full support");
 check(results.stale_epoch.withheld===S*10*5,"epoch invalidation");
 for(const m of ["hidden_curvature","hidden_frequency_offset"])check(results[m].intervalMisses>0&&results[m].methods.bounded.wrong>0,"hidden assumption failure");
 return {seed,fs_hz:fs,N,frames_per_session:T,sessions_per_mode:S,iqBlocks,radarTensors,checks,analytic_oracle_points:1200*65,eps,margin_db:margin,results};
}
console.log(JSON.stringify(experiment(),null,2));
