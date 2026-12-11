/*
Affine RF frequency calibration and identifiability audit, 2026-12-11.
Read main README, unified-sensing/research docs, research index, noncoherent-fusion,
SDR README and branch parent shared-offset-envelope.mjs (e542da285810a058530df4f9a9a47e55f25e2529).
Issue #3 and PR #1 rechecked: hardware head 7ac3018f6c530c7a40ba7816f737bf7574bdbf8d,
USB diagnostics only, no verified radar UART or concurrent acquisition.
Primary sources (pinned, re-read):
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/_crystal-calibration/02-model-storage-use.md
(blob 12e9e61da763ec394654e8617c5dac1795f048f1): running streams keep initial correction;
GET_CAL reports LO residual in whole kHz at PLL, not a certificate of actual LO or sample-clock accuracy.
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/filters.md
(blob 4c53935b55df54153a0c6e8e6e10b5d8f40df903): filter attenuation and aliasing depend on mode.
No new paper claims. Model x=l+(1+s*1e-6)y, x RF relative nominal tune, l actual LO offset,
s sample rate ppm error, y frequency using nominal sample rate. Analog offset from actual LO is
(1+s*1e-6)y; don't confuse absolute RF label correction with filter coordinate correction.
Actual filter center may itself shift, unmodeled. A common shift of x,l or scaling of
x-l and actual sample rate leaves anonymous digital observations unchanged (gauge ambiguity).
Independent known-frequency anchors with bounded error give two linear inequalities in (l,s)
each; clip prior rectangle; all vertices yield extrema for RF and analog frequency. Positive
scale makes interval endpoints sufficient. Two separated anchors constrain slope; one leaves
a wide uncertainty. These are outer bounds conditional on a true prior, valid anchors, correct
association, constant state, no alias, and valid observation intervals; numerical tolerance is
not certified interval arithmetic. Unknown identity never promoted. No two-clock/RF coherence.
Fixture: four isolated CS16 tone blocks per receiver, same latent clock state within each frame,
not simultaneous mixed source separation. Hypothetical effective 2 MS/s, 512 contiguous pairs,
lag128, known coarse ±6 kHz unwrap prior; bounded sample noise and quantization, conservative
phase-error envelope from observed minimum magnitude minus noise bound. Not a verified S3 mode;
no leakage/multipath/real waveform or alias. Anchors ±700 kHz, ±20 Hz certificate; illustrative
±4 kHz LO and ±200 ppm sample rate priors, ±300 Hz diagnostic deadband. Separate isolated anchor
blocks require independently validated clock stability across windows; simultaneous isolated
features would need their own leakage/estimator bound. Hidden common or differential reference
drift violates certificate, not an incidence estimate. One-anchor-available masks second anchor
from inference (fixture still generated). Stale both anchors withheld; no automatic reuse.
Radar two-target 16x20/.7m hypothesis reused, exact radar-only ranking by construction, no
physical reconstruction or throughput. No private data, identifiers, waveform decoding or TX.
Run from root: node research/sdr-sensing/affine-frequency-identifiability.mjs
Executed twice in V8; independent Node CLI not yet run.
Hardware request: independent authorized frequency anchors with known uncertainty and separation,
measure actual LO residual AND sample-index rate against external reference; record time overlap,
filter/gain/boot/temp/retune epochs and gaps under concurrent UART+RX. No experimental TX.
Results:
{
  "seed": 6121125,
  "fs_kHz": 2000,
  "N": 512,
  "lag": 128,
  "checks": 90636,
  "iqBlocks": 23040,
  "radarTensors": 5760,
  "sessions_per_mode": 12,
  "frames_per_session": 12,
  "results": {
    "stable": {
      "frames": 144,
      "links": 720,
      "radarFallback": 144,
      "methods": {
        "none": {
          "valid": 720,
          "withheld": 0,
          "stable": 0,
          "changed": 0,
          "unknown": 720,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 8.128604159496064,
          "analogWidth": 0.1286041594960684,
          "clockWidth": 400,
          "differentialWidth": 0.2975280148177046
        },
        "one": {
          "valid": 720,
          "withheld": 0,
          "stable": 720,
          "changed": 0,
          "unknown": 0,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 0.2774807036277614,
          "analogWidth": 0.1286041594960684,
          "clockWidth": 400,
          "differentialWidth": 0.2975280148177046
        },
        "two": {
          "valid": 720,
          "withheld": 0,
          "stable": 720,
          "changed": 0,
          "unknown": 0,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 0.09748398411973519,
          "analogWidth": 0.05322818029940315,
          "clockWidth": 98.31852995562824,
          "differentialWidth": 0.11651935098848994
        }
      }
    },
    "emitter_step": {
      "frames": 144,
      "links": 720,
      "radarFallback": 144,
      "methods": {
        "none": {
          "valid": 720,
          "withheld": 0,
          "stable": 0,
          "changed": 0,
          "unknown": 720,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 8.12860767018509,
          "analogWidth": 0.1286076701850889,
          "clockWidth": 400,
          "differentialWidth": 0.2973693345496847
        },
        "one": {
          "valid": 720,
          "withheld": 0,
          "stable": 360,
          "changed": 360,
          "unknown": 0,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 0.2779384000322486,
          "analogWidth": 0.1286076701850889,
          "clockWidth": 400,
          "differentialWidth": 0.2973693345496847
        },
        "two": {
          "valid": 720,
          "withheld": 0,
          "stable": 360,
          "changed": 360,
          "unknown": 0,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 0.09771236456945015,
          "analogWidth": 0.05338652800278361,
          "clockWidth": 98.38823664742101,
          "differentialWidth": 0.11658105657290226
        }
      }
    },
    "lo_step": {
      "frames": 144,
      "links": 720,
      "radarFallback": 144,
      "methods": {
        "none": {
          "valid": 720,
          "withheld": 0,
          "stable": 0,
          "changed": 0,
          "unknown": 720,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 8.129180389986846,
          "analogWidth": 0.12918038998684342,
          "clockWidth": 400,
          "differentialWidth": 0.297720771144529
        },
        "one": {
          "valid": 720,
          "withheld": 0,
          "stable": 720,
          "changed": 0,
          "unknown": 0,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 0.2776489491266333,
          "analogWidth": 0.12918038998684342,
          "clockWidth": 400,
          "differentialWidth": 0.297720771144529
        },
        "two": {
          "valid": 720,
          "withheld": 0,
          "stable": 720,
          "changed": 0,
          "unknown": 0,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 0.09764350381471476,
          "analogWidth": 0.053506603592460025,
          "clockWidth": 98.24385837842112,
          "differentialWidth": 0.11666838526181288
        }
      }
    },
    "sample_clock_step": {
      "frames": 144,
      "links": 720,
      "radarFallback": 144,
      "methods": {
        "none": {
          "valid": 720,
          "withheld": 0,
          "stable": 0,
          "changed": 0,
          "unknown": 720,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 8.128879607368908,
          "analogWidth": 0.12887960736890816,
          "clockWidth": 400,
          "differentialWidth": 0.29765892926788035
        },
        "one": {
          "valid": 720,
          "withheld": 0,
          "stable": 720,
          "changed": 0,
          "unknown": 0,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 0.27760009004024505,
          "analogWidth": 0.12887960736890816,
          "clockWidth": 400,
          "differentialWidth": 0.29765892926788035
        },
        "two": {
          "valid": 720,
          "withheld": 0,
          "stable": 720,
          "changed": 0,
          "unknown": 0,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 0.09767203289093776,
          "analogWidth": 0.05336025317157187,
          "clockWidth": 98.03574018657797,
          "differentialWidth": 0.11649179482025004
        }
      }
    },
    "hidden_common_anchor_drift": {
      "frames": 144,
      "links": 720,
      "radarFallback": 144,
      "methods": {
        "none": {
          "valid": 720,
          "withheld": 0,
          "stable": 0,
          "changed": 0,
          "unknown": 720,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 8.128693709316499,
          "analogWidth": 0.128693709316493,
          "clockWidth": 400,
          "differentialWidth": 0.2976132069732183
        },
        "one": {
          "valid": 720,
          "withheld": 0,
          "stable": 360,
          "changed": 360,
          "unknown": 0,
          "wrong": 360,
          "missRF": 360,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 0.27728870212963835,
          "analogWidth": 0.128693709316493,
          "clockWidth": 400,
          "differentialWidth": 0.2976132069732183
        },
        "two": {
          "valid": 720,
          "withheld": 0,
          "stable": 360,
          "changed": 360,
          "unknown": 0,
          "wrong": 360,
          "missRF": 360,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 0.09753097579175565,
          "analogWidth": 0.053318355816828485,
          "clockWidth": 98.19943650594671,
          "differentialWidth": 0.11653324918789075
        }
      }
    },
    "hidden_differential_anchor_drift": {
      "frames": 144,
      "links": 720,
      "radarFallback": 144,
      "methods": {
        "none": {
          "valid": 720,
          "withheld": 0,
          "stable": 0,
          "changed": 0,
          "unknown": 720,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 8.1288522434015,
          "analogWidth": 0.12885224340150525,
          "clockWidth": 400,
          "differentialWidth": 0.297600659312768
        },
        "one": {
          "valid": 720,
          "withheld": 0,
          "stable": 712,
          "changed": 0,
          "unknown": 8,
          "wrong": 0,
          "missRF": 77,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 0.2776381238400071,
          "analogWidth": 0.12885224340150525,
          "clockWidth": 400,
          "differentialWidth": 0.297600659312768
        },
        "two": {
          "valid": 718,
          "withheld": 2,
          "stable": 718,
          "changed": 0,
          "unknown": 0,
          "wrong": 0,
          "missRF": 105,
          "missAnalog": 358,
          "missDifferential": 358,
          "missClock": 358,
          "rfWidth": 0.09309911016535731,
          "analogWidth": 0.04999413730759534,
          "clockWidth": 84.69224290990837,
          "differentialWidth": 0.10841098909572162
        }
      }
    },
    "flagged_stale_anchor": {
      "frames": 144,
      "links": 720,
      "radarFallback": 144,
      "methods": {
        "none": {
          "valid": 720,
          "withheld": 0,
          "stable": 0,
          "changed": 0,
          "unknown": 720,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 8.128706849390106,
          "analogWidth": 0.1287068493901068,
          "clockWidth": 400,
          "differentialWidth": 0.2975900321301144
        },
        "one": {
          "valid": 360,
          "withheld": 360,
          "stable": 360,
          "changed": 0,
          "unknown": 0,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 0.277542767753679,
          "analogWidth": 0.1286643674329699,
          "clockWidth": 400,
          "differentialWidth": 0.2976264905154068
        },
        "two": {
          "valid": 360,
          "withheld": 360,
          "stable": 360,
          "changed": 0,
          "unknown": 0,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 0.09758066953056918,
          "analogWidth": 0.05331044002635813,
          "clockWidth": 98.3899709103351,
          "differentialWidth": 0.11666031843724972
        }
      }
    },
    "one_anchor_available": {
      "frames": 144,
      "links": 720,
      "radarFallback": 144,
      "methods": {
        "none": {
          "valid": 720,
          "withheld": 0,
          "stable": 0,
          "changed": 0,
          "unknown": 720,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 8.128861831576524,
          "analogWidth": 0.12886183157651152,
          "clockWidth": 400,
          "differentialWidth": 0.29759019650406565
        },
        "one": {
          "valid": 720,
          "withheld": 0,
          "stable": 720,
          "changed": 0,
          "unknown": 0,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 0.27755576920169617,
          "analogWidth": 0.12886183157651152,
          "clockWidth": 400,
          "differentialWidth": 0.29759019650406565
        },
        "two": {
          "valid": 720,
          "withheld": 0,
          "stable": 720,
          "changed": 0,
          "unknown": 0,
          "wrong": 0,
          "missRF": 0,
          "missAnalog": 0,
          "missDifferential": 0,
          "missClock": 0,
          "rfWidth": 0.27755576920169617,
          "analogWidth": 0.12886183157651152,
          "clockWidth": 400,
          "differentialWidth": 0.29759019650406565
        }
      }
    }
  }
}
*/
function experiment(){
 const seed=6121125,fs=2000,N=512,lag=128,noise=.00035,eps=Math.SQRT2*(noise+.5/32767),A=.18,T=12,S=12;
 let st=seed,checks=0,iqBlocks=0,radarTensors=0;
 const u=()=>{st=(Math.imul(st,1664525)+1013904223)>>>0;return(st+.5)/4294967296};
 const uni=a=>(2*u()-1)*a,check=(c,m)=>{checks++;if(!c)throw Error(m)};
 const prior=[[-4,-200],[4,-200],[4,200],[-4,200]],anchorNom=[-700,700],targetNom=[-250,350],r=.02;
 // l kHz relative to nominal tune; s ppm. Positive actual sample rate.
 // y is frequency on nominal digital axis. x is RF relative to nominal tune.
 // x = l + (1+s*1e-6)*y; actual analog offset from LO is x-l.
 function clip(poly,a,b,c){
  const out=[];if(!poly.length)return out;
  for(let i=0;i<poly.length;i++){
   const p=poly[i],q=poly[(i+1)%poly.length],v=a*p[0]+b*p[1]-c,w=a*q[0]+b*q[1]-c,inside=v<=1e-10,next=w<=1e-10;
   if(inside)out.push(p);
   if(inside!==next){const t=v/(v-w);out.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])])}
  }return out;
 }
 function solve(anchors,epoch){
  let p=prior.map(v=>v.slice());
  for(const a of anchors){
   if(!a||a.epoch!==epoch||!a.valid||!a.y||![a.nom,a.radius,...a.y].every(Number.isFinite)||a.radius<0||a.y[0]>a.y[1])return null;
   const [lo,hi]=a.y;
   p=clip(p,1,lo*1e-6,a.nom+a.radius-lo);
   p=clip(p,-1,-hi*1e-6,hi-a.nom+a.radius);
   if(!p.length)return null;
  }return p;
 }
 function extrema(p,f){if(!p?.length)return null;const v=p.flatMap(f);return[Math.min(...v),Math.max(...v)]}
 function interval(p,y,analog=false){return y?extrema(p,([l,s])=>y.map(v=>(analog?0:l)+(1+s*1e-6)*v)):null}
 function differential(p,ya,yb){return ya&&yb?extrema(p,([l,s])=>[ (1+s*1e-6)*(ya[0]-yb[1]),(1+s*1e-6)*(ya[1]-yb[0]) ]):null}
 const inRange=(b,v)=>!!b&&v>=b[0]-1e-7&&v<=b[1]+1e-7;
 // Isolated, bounded-noise single-tone blocks; no payload, gaps, alias or
 // mixed-waveform separation. A priori unwrap neighborhood is required.
 function measure(x,l,s,nom){
  const y=(x-l)/(1+s*1e-6),phase=2*Math.PI*u(),z=new Int16Array(2*N);
  const a=A*(.9+.2*u());let min=Infinity;
  for(let i=0;i<N;i++){
   const p=phase+2*Math.PI*y*i/fs, re=a*Math.cos(p)+uni(noise),im=a*Math.sin(p)+uni(noise);
   z[2*i]=Math.round(32767*re);z[2*i+1]=Math.round(32767*im);
   min=Math.min(min,Math.hypot(z[2*i],z[2*i+1])/32767);
  }iqBlocks++;
  let re=0,im=0;
  for(let i=lag;i<N;i++){const j=i-lag,a=z[2*i],b=z[2*i+1],c=z[2*j],d=z[2*j+1];re+=a*c+b*d;im+=b*c-a*d}
  const period=fs/lag,wrapped=Math.atan2(im,re)*period/(2*Math.PI),est=wrapped+period*Math.round((nom-wrapped)/period);
  const lower=min-eps;
  if(lower<=eps)return null;
  const e=2*Math.asin(eps/lower)*period/(2*Math.PI)+1e-9;
  // Valid only if independent prior places true frequency within the
  // chosen branch with margin. Fixture's nominal ±6 kHz is a declared prior.
  if(Math.abs(est-nom)+e>=period/2||Math.abs(est-nom)>6+e)return null;
  const b=[est-e,est+e];check(Math.abs(y-nom)<=6,"unwrap fixture");check(inRange(b,y),"bounded phase estimate");return b;
 }
 function classify(b,nom){if(!b)return null;if(b[0]>nom+.3||b[1]<nom-.3)return "changed";if(b[0]>=nom-.3&&b[1]<=nom+.3)return "stable";return null}
 const sites=[[0,0],[10,0],[10,10],[0,10],[5,0]],grid=[];
 for(let x=.5;x<10;x++)for(let y=.5;y<10;y++)grid.push([x,y]);
 function rd(p,j){let x=p[0]-sites[j][0],y=p[1]-sites[j][1],r=Math.hypot(x,y);return [r/.7-.5,9.5+3*x/Math.max(.1,r)]}
 const lookup=grid.map(p=>sites.map((_,j)=>{let [r,d]=rd(p,j);r=Math.round(r);d=Math.round(d);return r>=0&&r<16&&d>=0&&d<20?r*20+d:-1}));
 function radar(p){return sites.map((_,j)=>{const a=p.map(q=>rd(q,j));radarTensors++;return Array.from({length:320},(_,k)=>.08+.08*u()+a.reduce((s,[r,d])=>s+.6*Math.exp(-.5*((Math.floor(k/20)-r)**2/.75**2+(k%20-d)**2/.85**2)),0))})}
 function rank(maps,diagnostic){
  if(diagnostic?.referenceVerified||diagnostic?.geometryVerified)throw Error("unverified geometry");
  const a=lookup.map((l,id)=>({id,s:l.reduce((s,k,j)=>s+(k<0?0:maps[j][k]),0)})).sort((a,b)=>b.s-a.s||a.id-b.id);
  return [a[0],a.find(v=>Math.hypot(grid[v.id][0]-grid[a[0].id][0],grid[v.id][1]-grid[a[0].id][1])>=1.5)]
 }
 // Exact gauge: change RF frequencies and LO by the same shift, or scale
 // all offsets from LO and sample rate together, preserving digital y.
 const y=(x,l,s)=>(x-l)/(1+s*1e-6);
 for(let i=0;i<1000;i++){
  const l=uni(2),s=uni(100),x=uni(700),d=uni(1),k=1+uni(100)*1e-6;
  check(Math.abs(y(x,l,s)-y(x+d,l+d,s))<1e-10,"shift gauge");
  check(Math.abs(y(x,l,s)-y(l+k*(x-l),l,(k*(1+s*1e-6)-1)*1e6))<1e-10,"scale gauge");
 }
 check(solve([{nom:0,radius:0,y:[20,20],valid:true,epoch:"e"}],"e")===null,"contradiction");
 check(solve([{nom:0,radius:0,y:[0,0],valid:true,epoch:"old"}],"e")===null,"epoch mismatch");
 const modes=["stable","emitter_step","lo_step","sample_clock_step","hidden_common_anchor_drift","hidden_differential_anchor_drift","flagged_stale_anchor","one_anchor_available"],methods=["none","one","two"],results={};
 for(const mode of modes){
  const out={frames:0,links:0,radarFallback:0,methods:Object.fromEntries(methods.map(m=>[m,{valid:0,withheld:0,stable:0,changed:0,unknown:0,wrong:0,missRF:0,missAnalog:0,missDifferential:0,missClock:0,rfWidth:0,analogWidth:0,clockWidth:0,differentialWidth:0}]))};
  for(let session=0;session<S;session++){
   const los=sites.map(()=>uni(1.4)),scales=sites.map(()=>uni(70));
   for(let t=0;t<T;t++){
    const late=t>=T/2,change=mode==="emitter_step"&&late,truth=change?"changed":"stable";
    const choices=[];
    for(let j=0;j<5;j++){
     const l=los[j]+(mode==="lo_step"&&late?1.2:0)+uni(.05),s=scales[j]+(mode==="sample_clock_step"&&late?90:0)+uni(2);
     const anchors=anchorNom.map((nom,k)=>{
      const drift=late?(mode==="hidden_common_anchor_drift"?1.2:mode==="hidden_differential_anchor_drift"?(k===0?-.12:.12):0):0;
      const x=nom+uni(.01)+drift;
      const obs=measure(x,l,s,nom);
      return {nom,radius:r,y:obs,valid:true,epoch:mode==="flagged_stale_anchor"&&late?"old":"e"};
     });
     const x=targetNom.map((v,k)=>v+(k===0&&change?1.2:0)+uni(.02)),obs=x.map((v,k)=>measure(v,l,s,targetNom[k]));
     check(obs.every(Boolean),"valid target fixture");
     const ps={none:solve([],"e"),one:solve(anchors.slice(0,1),"e"),two:solve(mode==="one_anchor_available"?anchors.slice(0,1):anchors,"e")};
     for(const m of methods){
      const o=out.methods[m],p=ps[m];
      if(!p){o.withheld++;continue}
      const b=interval(p,obs[0]),a=interval(p,obs[0],true),d=differential(p,obs[0],obs[1]),clock=extrema(p,([l,s])=>[s]);
      o.valid++;o.rfWidth+=b[1]-b[0];o.analogWidth+=a[1]-a[0];o.clockWidth+=clock[1]-clock[0];o.differentialWidth+=d[1]-d[0];
      const misses=[!inRange(b,x[0]),!inRange(a,x[0]-l),!inRange(d,x[0]-x[1]),!inRange(clock,s)];
      ["missRF","missAnalog","missDifferential","missClock"].forEach((key,i)=>{if(misses[i])o[key]++});
      const cls=classify(b,targetNom[0]);o[cls??"unknown"]++;if(cls&&cls!==truth)o.wrong++;
      if(m==="two")choices.push(cls);
      const honest=m==="none"||!late||!mode.startsWith("hidden");
      if(honest){check(!misses.some(Boolean),"honest coverage");check(!cls||cls===truth,"honest classification")}
     }
     if(ps.two&&ps.one){const a=interval(ps.two,obs[0]),b=interval(ps.one,obs[0]);check(a[0]>=b[0]-1e-7&&a[1]<=b[1]+1e-7,"two subset")}
     out.links++;
    }
    const maps=radar([[2+.12*t,3+.02*session],[8-.12*t,7-.02*session]]);
    const diagnostic={choices,referenceVerified:false,geometryVerified:false,correlationGroup:"unverified-anchor"};
    check(JSON.stringify(rank(maps,null))===JSON.stringify(rank(maps,diagnostic)),"radar unchanged");out.radarFallback++;out.frames++;
   }
  }
  for(const o of Object.values(out.methods))for(const k of ["rfWidth","analogWidth","clockWidth","differentialWidth"])o[k]=o.valid?o[k]/o.valid:null;
  results[mode]=out;
 }
 check(results.emitter_step.methods.two.changed>results.emitter_step.methods.none.changed,"anchor improves emitter step");
 check(results.hidden_common_anchor_drift.methods.two.wrong>0,"hidden common drift counterexample");
 check(results.flagged_stale_anchor.methods.two.withheld===S*T/2*5,"stale withheld");
 check(JSON.stringify(results.one_anchor_available.methods.one)===JSON.stringify(results.one_anchor_available.methods.two),"one anchor fallback");
 return {seed,fs_kHz:fs,N,lag,checks,iqBlocks,radarTensors,sessions_per_mode:S,frames_per_session:T,results};
}
console.log(JSON.stringify(experiment(),null,2));
