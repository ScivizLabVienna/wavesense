// Iteration 18: synthetic overlap of stationary anchors and moving distractors.
// Peak extraction reused from stationary-reference-calibration.mjs blob dcc7be3af8a604e522e5061bdc011fcddad2b9dd
// Reproduce with Node: node research/temporal-fusion/reference-overlap-consensus.mjs
function experiment(){
const R=16,D=20,dr=.7,dv=.2,zero=9.5,refs=[2,5,8],F=32,reps=12,dt=.25,noise=.025,rTol=.14,vTol=.045,threshold=.075;
let assertions=0,tensors=0;
function ok(x,m){assertions++;if(!x)throw Error(m)}
function rng(seed){let s=seed;const u=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)+.5)/4294967296;return{u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}}
  function add(a,r,d,amp){for(let j=Math.max(0,Math.floor(r)-3);j<=Math.min(R-1,Math.ceil(r)+3);j++)for(let k=Math.max(0,Math.floor(d)-3);k<=Math.min(D-1,Math.ceil(d)+3);k++)a[j*D+k]+=amp*Math.exp(-.5*((j-r)**2/.58**2+(k-d)**2/.78**2))}
  function peak(a,lo,hi){
    if(!a)return null;
    let r=0,d=0,best=-Infinity;
    for(let j=lo;j<=hi;j++)for(let k=1;k<D-1;k++)if(a[j*D+k]>best){best=a[j*D+k];r=j;d=k}
    if(best<.19||r===lo||r===hi||d===1||d===D-2)return null;
    function interp(l,c,h){if(Math.min(l,c,h)<=0)return null;let x=Math.log(l),y=Math.log(c),z=Math.log(h),den=x-2*y+z;if(den>=-.15)return null;let off=.5*(x-z)/den;return Math.abs(off)<=.5?off:null}
    let ro=interp(a[(r-1)*D+d],best,a[(r+1)*D+d]),vo=interp(a[r*D+d-1],best,a[r*D+d+1]);
    return ro===null||vo===null?null:{r:(r+ro+.5)*dr,v:(d+vo-zero)*dv};
  }
  function reference(a,idx){let p=peak(a,idx-1,idx+1);return p&&{r:p.r-(idx+.5)*dr,v:p.v}}

function agree(a,b){return !!(a&&b&&Math.abs(a.r-b.r)<=rTol&&Math.abs(a.v-b.v)<=vTol)}
function mean(a){return {r:a.reduce((s,x)=>s+x.r,0)/a.length,v:a.reduce((s,x)=>s+x.v,0)/a.length,n:a.length}}
function consensus(a){if(a.every(Boolean)&&agree(a[0],a[1])&&agree(a[0],a[2])&&agree(a[1],a[2]))return mean(a);
 const pairs=[[0,1],[0,2],[1,2]].filter(([i,j])=>agree(a[i],a[j]));
 return pairs.length===1?mean(pairs[0].map(i=>a[i])):null;
}
const p={r:0,v:0},q={r:0,v:.03},z={r:0,v:.06};
ok(consensus([p,p,p]).n===3,"three agree");
ok(consensus([p,p,z]).n===2,"unique pair");
ok(consensus([p,q,z])===null,"ambiguous chain rejected");
ok(consensus([p,null,p]).n===2,"one missing");
ok(consensus([p,null,null])===null,"no singleton");
ok(consensus([z,z,z]).v===.06,"common offset indistinguishable");
const modes=["clean","weakOverlap","equalOverlap","strongOverlap","twoOverlap","allOverlap","missingFirst","weakThird","rangeDependent","allMissing"];
const methods=["raw","dual","unanimous","consensus"];
function metric(){return {total:0,available:0,positive:0,negative:0,tp:0,fp:0,fn:0,tn:0,unknownNegative:0,unknownPositive:0,calAvailable:0,badCal:0,calSE:0,velSE:0,rangeSE:0,twoRef:0,threeRef:0}}
const results={},seeds=[];
for(let mi=0;mi<modes.length;mi++){
const mode=modes[mi],out=Object.fromEntries(methods.map(k=>[k,{control:metric(),affected:metric()}]));results[mode]=out;
for(let rep=0;rep<reps;rep++){
const seed=9318001+1009*mi+37*rep,rand=rng(seed),phase=2*Math.PI*rand.u(),moving=rep%2===1;seeds.push({mode,rep,seed,moving});
const offsets=Array.from({length:5},()=>({r:.05*rand.n(),v:.025*rand.n(),rate:(rand.u()-.5)*.02}));
for(let f=0;f<F;f++)for(let i=0;i<5;i++){
const t=f*dt,o=offsets[i],affected=f>=10&&f<22,group=affected?"affected":"control";
const rb=o.r+o.rate*t+.06*Math.sin(.4*t+i),db=o.v+.12*Math.cos(phase+i*2*Math.PI/5)+.01*Math.sin(t);
const v=moving?.18*Math.cos(phase+i*2*Math.PI/5):0,truthR=8.75+v*(t-(F-1)*dt/2);
const a=Array.from({length:R*D},()=>noise*rand.n());tensors++;
const overlapV=.24*Math.cos(phase+i*.17)+.30; // shared positive radial distractor offset .06..54 m/s
for(let j=0;j<3;j++){
const missing=affected&&(mode==="allMissing"||mode==="missingFirst"&&j===0);
const weak=affected&&mode==="weakThird"&&j===2;
const diff=affected&&mode==="rangeDependent"?.025*(j-1):0;
if(!missing)add(a,refs[j]+rb/dr,zero+(db+diff)/dv,(weak?.10:1)*(.8+.4*rand.u()));
const amp=mode==="weakOverlap"?.4:mode==="equalOverlap"?1:2.5;
const overlap=affected&&((["weakOverlap","equalOverlap","strongOverlap"].includes(mode)&&j===0)||(mode==="twoOverlap"&&j<2)||mode==="allOverlap");
// Add competing power, never replace the static anchor. Same distractor on all affected gates
// is an engineered stress control, not a physical trajectory.
if(overlap)add(a,refs[j]+rb/dr+.55*Math.sin((f-10)*.65+i*.2),zero+(db+overlapV)/dv,amp*(.8+.4*rand.u()));
}
add(a,truthR/dr-.5+rb/dr,zero+(v+db)/dv,.8+.2*rand.u());
const r=refs.map(idx=>reference(a,idx)),target=peak(a,10,14),all=r.every(Boolean)&&agree(r[0],r[1])&&agree(r[0],r[2])&&agree(r[1],r[2]);
const c={raw:{r:0,v:0,n:0},dual:agree(r[0],r[1])?mean(r.slice(0,2)):null,unanimous:all?mean(r):null,consensus:consensus(r)};
ok(!c.unanimous||c.consensus&&c.consensus.n===3,"unanimity implies consensus");
ok(!c.consensus||c.consensus.n>=2,"no singleton correction");
for(const k of methods){const m=out[k][group],x=c[k],positive=Math.abs(v)>=threshold;m.total++;m.positive+=+positive;m.negative+=+!positive;
if(x){m.calAvailable++;m.badCal+=+(Math.abs(x.v-db)>vTol);m.calSE+=(x.v-db)**2;m.twoRef+=+(x.n===2);m.threeRef+=+(x.n===3)}
if(!target||!x){if(positive){m.fn++;m.unknownPositive++;}else m.unknownNegative++;continue;}
m.available++;const est=target.v-x.v,yes=Math.abs(est)>=threshold;m.velSE+=(est-v)**2;m.rangeSE+=(target.r-x.r-truthR)**2;
if(positive){if(yes)m.tp++;else m.fn++;}else if(yes)m.fp++;else m.tn++;
}
}
}
}
for(const byMethod of Object.values(results))for(const byGroup of Object.values(byMethod))for(const m of Object.values(byGroup)){
ok(m.tp+m.fn===m.positive,"positive accounting");ok(m.tn+m.fp+m.unknownNegative===m.negative,"negative accounting");ok(m.available===m.total-m.unknownNegative-m.unknownPositive,"availability accounting");ok(m.available-m.tp-m.fp-m.tn>=0&&m.available-m.tp-m.fp-m.tn<=m.fn,"available false negatives");ok(m.available<=m.calAvailable&&m.calAvailable<=m.total,"availability");ok(m.total===m.positive+m.negative,"total");
m.velocityRMSE=m.available?Math.sqrt(m.velSE/m.available):null;m.rangeRMSE=m.available?Math.sqrt(m.rangeSE/m.available):null;m.calibrationRMSE=m.calAvailable?Math.sqrt(m.calSE/m.calAvailable):null;m.recall=m.positive?m.tp/m.positive:null;m.precision=m.tp+m.fp?m.tp/(m.tp+m.fp):null;
}
return {scope:"synthetic scalar receiver reference overlap; not physical measurements or tracker",parentBlob:"dcc7be3af8a604e522e5061bdc011fcddad2b9dd",parameters:{R,D,dr,dv,zero,refs,F,reps,dt,noise,rTol,vTol,threshold,affectedFrames:[10,21],seedRule:"9318001+1009*modeIndex+37*rep"},scenes:seeds.length,tensors,assertions,seeds,results};
}
console.log(JSON.stringify(experiment(),null,2));
