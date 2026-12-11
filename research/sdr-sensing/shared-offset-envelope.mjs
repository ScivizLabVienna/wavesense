/*
Shared-offset differential response envelope, 2026-12-11. Synthetic only.
Main README, docs/unified-sensing.md, docs/research.md, research/radar-sdr-fusion README and noncoherent-fusion.mjs, SDR README and parent 84f63b8381e5a5fee3025f32843b56361b642a46 frequency-support-envelope.mjs read. Issue #3 and hardware PR #1 (head 7ac3018f6c530c7a40ba7816f737bf7574bdbf8d): USB diagnostics only, no verified radar UART or concurrent RX.
Primary firmware sources rechecked at pinned 25f7c167bd8878c2453559e6fe7dffbefbfb4339:
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/filters.md (blob 4c53935b55df54153a0c6e8e6e10b5d8f40df903)
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/_crystal-calibration/02-model-storage-use.md (blob 12e9e61da763ec394654e8617c5dac1795f048f1).
Running streams retain initial correction. These sources do NOT establish common residual offsets or response curves on Wavesense hardware. No new paper performance claims.
Math: xA=fA+d+eA, xB=fB+d+eB, common d in [lo,hi] and |eA|<=ra, |eB|<=rb. Partition d into closed cells at <=0.25 kHz. Within each cell use previous certified response envelope for each tone expanded by its residual; subtract envelopes and take hull over cells. Every admissible pair belongs to some cell, so this is a conservative outer bound, intersected with the full marginal bound. Reject missing support/epoch/certificate, nonfinite or invalid arguments, weak tone, >512 cells. No confidence probability or independence across nodes. Known dependence is an external certificate, not inferred from agreement. Unknown dependence falls back to marginals; hidden differential offsets can make coupled intervals wrong even if both marginals remain honest. Actual shared LO error does not by itself establish shared total error: source drift, sample-clock scaling and bin estimator errors may differ. No extrapolation. Numeric floating point tests use tolerance, not formal interval arithmetic.
Fixtures reuse prior DFT, radar scoring and warmup code. 128 complex samples at 128 kS/s, two resolved bin-centered artificial tones, bounded noise and CS16 quantization, no aliasing/leakage/multipath. Analog calibration coordinate perturbation is injected, not actual observed oscillator frequency estimation. Curves, 6 kHz offset, 0.5 kHz residual, knot errors, curvature and margin illustrative; same-slope and opposite-slope examples deliberately contrast cancellation vs reinforcement. Hidden differential stress changes sign with latent rank; engineered counterexample, not incidence estimate. Seed 6121124, 16 sessions x 20 frames per mode, five paired nodes. Radar uses 2D two-target synthetic 16x20/.7m hypothesis, score diagnostic only; not validated production reconstruction. Exact unchanged by construction. No physical geometry, throughput, RF coherence, payload, identifier or TX. Hardware request: independently test simultaneous two-tone residual offset covariance and worst-case differential bounds across frequencies, sample rate/filter/gain/boot/temp and concurrent RX/UART load; only authorized RX or conducted/shielded calibration. No source identity or geometry inferred.
Run from root: node research/sdr-sensing/shared-offset-envelope.mjs
Executed twice in V8, identical JSON; Node CLI not independently run.
Results:
{
  "seed": 6121124,
  "fs": 128000,
  "N": 128,
  "oracle": 16000,
  "checks": 1698092,
  "iqBlocks": 12480,
  "radarTensors": 12800,
  "frames_per_session": 20,
  "sessions_per_mode": 16,
  "results": {
    "same_slope_common": {
      "frames": 320,
      "links": 1600,
      "intervals": 1600,
      "withheld": 0,
      "methods": {
        "independent": {
          "ready": 0,
          "wrong": 0,
          "misses": 0,
          "width": 10.436633214005576
        },
        "coupled": {
          "ready": 256,
          "wrong": 0,
          "misses": 0,
          "width": 1.266990205117285
        }
      },
      "radarFallback": 320
    },
    "same_slope_residual": {
      "frames": 320,
      "links": 1600,
      "intervals": 1600,
      "withheld": 0,
      "methods": {
        "independent": {
          "ready": 0,
          "wrong": 0,
          "misses": 0,
          "width": 11.251135741172472
        },
        "coupled": {
          "ready": 212,
          "wrong": 0,
          "misses": 0,
          "width": 2.0523649177797054
        }
      },
      "radarFallback": 320
    },
    "opposite_slopes": {
      "frames": 320,
      "links": 1600,
      "intervals": 1600,
      "withheld": 0,
      "methods": {
        "independent": {
          "ready": 0,
          "wrong": 0,
          "misses": 0,
          "width": 12.25086659222869
        },
        "coupled": {
          "ready": 0,
          "wrong": 0,
          "misses": 0,
          "width": 12.25086659222869
        }
      },
      "radarFallback": 320
    },
    "unknown_coupling": {
      "frames": 320,
      "links": 1600,
      "intervals": 1600,
      "withheld": 0,
      "methods": {
        "independent": {
          "ready": 0,
          "wrong": 0,
          "misses": 0,
          "width": 10.435954704961082
        },
        "coupled": {
          "ready": 0,
          "wrong": 0,
          "misses": 0,
          "width": 10.435954704961082
        }
      },
      "radarFallback": 320
    },
    "hidden_differential": {
      "frames": 320,
      "links": 1600,
      "intervals": 1600,
      "withheld": 0,
      "methods": {
        "independent": {
          "ready": 0,
          "wrong": 0,
          "misses": 0,
          "width": 10.442458543952826
        },
        "coupled": {
          "ready": 249,
          "wrong": 249,
          "misses": 1600,
          "width": 1.270149759177377
        }
      },
      "radarFallback": 320
    },
    "stale_epoch": {
      "frames": 320,
      "links": 1600,
      "intervals": 800,
      "withheld": 800,
      "methods": {
        "independent": {
          "ready": 0,
          "wrong": 0,
          "misses": 0,
          "width": 10.360293730828465
        },
        "coupled": {
          "ready": 112,
          "wrong": 0,
          "misses": 0,
          "width": 1.2144594180580202
        }
      },
      "radarFallback": 320
    },
    "edge_support": {
      "frames": 320,
      "links": 1600,
      "intervals": 0,
      "withheld": 1600,
      "methods": {
        "independent": {
          "ready": 0,
          "wrong": 0,
          "misses": 0,
          "width": 0
        },
        "coupled": {
          "ready": 0,
          "wrong": 0,
          "misses": 0,
          "width": 0
        }
      },
      "radarFallback": 320
    },
    "rotating_dropout": {
      "frames": 320,
      "links": 1280,
      "intervals": 1280,
      "withheld": 0,
      "methods": {
        "independent": {
          "ready": 0,
          "wrong": 0,
          "misses": 0,
          "width": 10.427312082381663
        },
        "coupled": {
          "ready": 256,
          "wrong": 0,
          "misses": 0,
          "width": 1.266963837137736
        }
      },
      "radarFallback": 320
    }
  }
}
*/

function experiment(){
 const seed=6121124,N=128,fs=128000,T=20,S=16,noise=.00025,eps=Math.SQRT2*(noise+.5/32767)+1e-10,margin=1;
 let state=seed,checks=0,iqBlocks=0,radarTensors=0,oracle=0;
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

 // Partition a shared offset interval, expanding each cell by independent
 // per-tone residual bounds. Union contains all admissible frequency pairs.
 // The independence baseline is the identical full marginal envelope.
 function coupled(a,b,cal,fa,fb,lo,hi,ra,rb,epoch,step=.25){
  if(![a,b,fa,fb,lo,hi,ra,rb,step].every(finite)||a<=eps||b<=eps||hi<lo||ra<0||rb<0||step<=0)return null;
  const n=Math.max(1,Math.ceil((hi-lo)/step));if(n>512)return null;
  const ind=bounds(a,b,cal,[fa+lo-ra,fa+hi+ra],[fb+lo-rb,fb+hi+rb],epoch);
  if(!ind)return null;
  let lower=Infinity,upper=-Infinity;
  for(let i=0;i<n;i++){
   const l=lo+(hi-lo)*i/n,h=lo+(hi-lo)*(i+1)/n;
   const q=bounds(a,b,cal,[fa+l-ra,fa+h+ra],[fb+l-rb,fb+h+rb],epoch);
   if(!q)return null;
   lower=Math.min(lower,q[0]);upper=Math.max(upper,q[1]);
  }
  return [Math.max(lower,ind[0]),Math.min(upper,ind[1])];
 }
 for(let i=0;i<800;i++){
  const q=(2*u()-1)*.025,p=(2*u()-1)*.8,c=2*u()-1,f=x=>q*x*x+p*x+c;
  const cal={epoch:"q",knots:[-40,-27,-12,0,9,23,40].map(x=>({x,y:f(x)+.1*(2*u()-1),e:.1})),segments:Array.from({length:6},()=>({valid:true,M:2*Math.abs(q)}))};
  const fa=8+8*u(),fb=-18+26*u(),lo=-5,hi=5,ra=.1+u(),rb=.1+u();
  for(let j=0;j<20;j++){
   const d=lo+(hi-lo)*u(),da=ra*(2*u()-1),dbb=rb*(2*u()-1),truth=6*u()-3;
   const a=.04*10**((truth+f(fa+d+da))/20),b=.04*10**(f(fb+d+dbb)/20);
   const ma=a+eps*(2*u()-1),mb=b+eps*(2*u()-1);
   if(ma<=eps||mb<=eps)continue;
   const z=coupled(ma,mb,cal,fa,fb,lo,hi,ra,rb,"q"),ind=bounds(ma,mb,cal,[fa+lo-ra,fa+hi+ra],[fb+lo-rb,fb+hi+rb],"q");
   check(z&&truth>=z[0]-1e-8&&truth<=z[1]+1e-8,"coupled oracle coverage");oracle++;
   check(z[0]>=ind[0]-1e-9&&z[1]<=ind[1]+1e-9,"subset of marginal bound");
  }
 }
 const ex={epoch:"e",knots:[{x:0,y:0,e:0},{x:10,y:3,e:0},{x:20,y:6,e:0}],segments:[{valid:true,M:0},{valid:true,M:0}]};
 const exact=coupled(.1,.1,ex,12,8,-2,2,0,0,"e",.01);
 check(exact&&exact[1]-exact[0]<.15,"linear cancellation");
 check(coupled(.1,.1,ex,12,8,-9,2,0,0,"e")===null,"outside support");
 check(coupled(.1,.1,ex,12,8,-2,2,0,0,"bad")===null,"stale epoch");
 check(coupled(.1,.1,ex,12,8,-2,2,-1,0,"e")===null,"negative residual");
 check(coupled(.1,.1,ex,12,8,-2,2,0,0,"e",.001)===null,"partition bound");
 check(coupled(.1,.1,{...ex,segments:[ex.segments[0],{valid:false,M:0}]},12,8,-2,2,0,0,"e")===null,"missing certificate");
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

 const modes=["same_slope_common","same_slope_residual","opposite_slopes","unknown_coupling","hidden_differential","stale_epoch","edge_support","rotating_dropout"],methods=["independent","coupled"],results={};
 for(const mode of modes){
  const out={frames:0,links:0,intervals:0,withheld:0,methods:Object.fromEntries(methods.map(m=>[m,{ready:0,wrong:0,misses:0,width:0}])),radarFallback:0};
  for(let s=0;s<S;s++){
   const pol=Object.fromEntries(methods.map(m=>[m,policy()]));
   const models=sites.map((_,j)=>{
    const f=mode==="opposite_slopes"?x=>.012*x*x+.04*x:x=>.001*x*x+(.38+.008*(j-2))*x;
    const knots=[-30,-20,-10,0,10,20,30].map(x=>({x,y:f(x)+.1*(2*u()-1),e:.1}));
    return {f,cal:{epoch:"e0",knots,segments:Array.from({length:6},()=>({M:mode==="opposite_slopes"?.024:.002,valid:true}))}}
   });
   for(let t=0;t<T;t++){
    const truth=t<10?0:1,rows=Object.fromEntries(methods.map(m=>[m,[]]));
    for(let j=0;j<5;j++){
     if(mode==="rotating_dropout"&&j===t%5){for(const m of methods)rows[m].push(null);continue}
     const {f,cal}=models[j],latent=(truth===0?1:-1)*2.5+.2*(2*u()-1);
     const fa=mode==="edge_support"?29:15+Math.floor(t/5),fb=mode==="opposite_slopes"?-20:5;
     const radius=6,residual=mode==="same_slope_residual"?.5:0;
     const shift=5.5*(2*u()-1);
     // Hidden scenario has both offsets inside the declared marginal range,
     // but they are NOT shared. The independent policy stays honest.
     const da=mode==="hidden_differential"?(truth===0?-5.8:5.8):shift+residual*(2*u()-1);
     const dbb=mode==="hidden_differential"?-da:shift+residual*(2*u()-1);
     const epoch=mode==="stale_epoch"&&t>=10?"e1":"e0",common=.025*(.8+.4*u());
     const amps=[common*10**((latent+f(fa+da))/20),common*10**(f(fb+dbb)/20)];
     const z=measure(amps,[fa,fb]);out.links++;
     for(let k=0;k<2;k++)check(Math.abs(z[k]-amps[k])<=eps,"DFT amplitude bound");
     const h=bounds(...z,cal,[fa-radius-residual,fa+radius+residual],[fb-radius-residual,fb+radius+residual],epoch);
     const g=mode==="unknown_coupling"?h:coupled(...z,cal,fa,fb,-radius,radius,residual,residual,epoch);
     check((h===null)===(g===null),"equal validity");
     if(h){out.intervals++;check(g[0]>=h[0]-1e-9&&g[1]<=h[1]+1e-9,"subset");
      for(const [m,b] of [["independent",h],["coupled",g]]){
       const miss=latent<b[0]-1e-8||latent>b[1]+1e-8;if(miss)out.methods[m].misses++;
       if(m==="independent"||mode!=="hidden_differential")check(!miss,"conditional coverage");
       out.methods[m].width+=b[1]-b[0];
      }
     }else out.withheld++;
     rows.independent.push({epoch,b:h});rows.coupled.push({epoch,b:g});
    }
    const picks={};for(const m of methods){const v=pol[m](rows[m],t);picks[m]=v;if(v!==null){out.methods[m].ready++;if(v!==truth)out.methods[m].wrong++}}
    const maps=radar([[2+.12*t,3+.02*s],[8-.12*t,7-.02*s]]);
    const diagnostic={choice:picks.coupled,referenceVerified:false,geometryVerified:false,correlationGroup:"unverified-common-offset"};
    check(JSON.stringify(rank(maps,null))===JSON.stringify(rank(maps,diagnostic)),"radar unchanged");out.radarFallback++;out.frames++;
   }
  }
  if(out.intervals)for(const m of methods)out.methods[m].width/=out.intervals;
  results[mode]=out;
 }
 check(results.same_slope_common.methods.coupled.ready>results.same_slope_common.methods.independent.ready,"useful tightening");
 check(results.hidden_differential.methods.coupled.wrong>0,"hidden dependence failure");
 check(results.hidden_differential.methods.independent.misses===0,"marginals still honest");
 check(JSON.stringify(results.unknown_coupling.methods.independent)===JSON.stringify(results.unknown_coupling.methods.coupled),"unknown dependence no tightening");
 check(results.edge_support.withheld===S*T*5,"coverage edge");
 check(results.stale_epoch.withheld===S*10*5,"stale");
 return {seed,fs,N,oracle,checks,iqBlocks,radarTensors,frames_per_session:T,sessions_per_mode:S,results};
}
console.log(JSON.stringify(experiment(),null,2));
