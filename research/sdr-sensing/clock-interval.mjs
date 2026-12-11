// Original host-only affine interval calibration. No RF or USB control.
function fitClock(rows, opts) {
 const {nominalRate, minDelayMs, maxDelayMs, maxPpm=200}=opts;
 if(!Number.isFinite(nominalRate)||nominalRate<=0||!Number.isFinite(minDelayMs)||minDelayMs<0||!Number.isFinite(maxDelayMs)||maxDelayMs<minDelayMs||!Number.isFinite(maxPpm)||maxPpm<0||maxPpm>=1e6||rows.length<2||rows.length>2048)throw Error("invalid calibration settings");
 const parse=s=>{if(typeof s!=="string"||!/^\d+$/.test(s))throw Error("unsigned decimal string required");return BigInt(s);};
 const index0=parse(rows[0].endSample),host0=parse(rows[0].arrivalNs), session=rows[0].session;
 if(typeof session!=="string"||!session)throw Error("session required");
 function delta(a,b){const v=a-b;if(v>9007199254740991n||v< -9007199254740991n)throw Error("relative span exceeds exact integer conversion");return Number(v);}
 const x=[],y=[];
 for(const r of rows){
  if(r.session!==session||r.segmentBoundary)throw Error("split clock segment first");
  const a=delta(parse(r.endSample),index0)/nominalRate,b=delta(parse(r.arrivalNs),host0)/1e9;
  if(x.length&&(a<=x.at(-1)||b<y.at(-1)))throw Error("nonmonotone timeline");
  x.push(a);y.push(b);
 }
 const dlo=minDelayMs/1000,dhi=maxDelayMs/1000,span=dhi-dlo, eps=1e-8;
 let lo=1-maxPpm/1e6,hi=1+maxPpm/1e6;
 for(let j=1;j<x.length;j++)for(let i=0;i<j;i++){
  const dx=x[j]-x[i],dy=y[j]-y[i];
  lo=Math.max(lo,(dy-span-eps)/dx);hi=Math.min(hi,(dy+span+eps)/dx);
 }
 if(lo>hi)return {valid:false,reason:"inconsistent affine clock or delay bounds"};
 function interval(endSample){
  const q=delta(parse(endSample),index0)/nominalRate;let lower=-Infinity,upper=Infinity;
  for(let i=0;i<x.length;i++){
   const d=q-x[i],a=lo*d,b=hi*d;
   lower=Math.max(lower,y[i]-dhi+Math.min(a,b)-eps);
   upper=Math.min(upper,y[i]-dlo+Math.max(a,b)+eps);
  }
  if(lower>upper)throw Error("inconsistent interval");
  const ns=t=>{if(!Number.isSafeInteger(t))throw Error("interval exceeds safe relative nanoseconds");return t;};
  return {lowerNs:(host0+BigInt(ns(Math.floor(lower*1e9)))).toString(),upperNs:(host0+BigInt(ns(Math.ceil(upper*1e9)))).toString()};
 }
 return {valid:true,periodScale:[lo,hi],periodPpm:[(lo-1)*1e6,(hi-1)*1e6],interval,session};
}
function experiment(){
 const seed=6121013, rate=250000, nodes=5, origin=9007199254740993000n, sampleOrigin=9007199254740993000n;
 let state=seed, checks=0;
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296;};
 const assert=(v,msg)=>{checks++;if(!v)throw Error(msg);};
 const reject=(f,msg)=>{let b=false;try{f();}catch{b=true;}assert(b,msg);};
 const ns=s=>origin+BigInt(Math.round(s*1e9));
 const diff=(a,b)=>Number(BigInt(a)-BigInt(b))/1e6;
 const options={nominalRate:rate,minDelayMs:2,maxDelayMs:22,maxPpm:200};
 function make(node,mode){
  const ppm=[-75,-30,0,45,95][node], scale=1+ppm/1e6, start=.033*node;
  const rows=[],truth=[];
  for(let k=0;k<240;k++){
   const sample=sampleOrigin+BigInt(k*62500),time=start+k*.25*scale;
   let delay=.002+.020*rand();
   if(mode==="ramp")delay+=k*.001;
   if(mode==="hidden")delay+=.030;
   rows.push({endSample:sample.toString(),arrivalNs:ns(time+delay).toString(),session:"node-"+node});
   truth.push(ns(time).toString());
  }
  return {rows,truth,ppm};
 }
 const cases=[];
 for(const mode of ["bounded","ramp","hidden"]){
  const widths=[],errs=[],naive=[],rateWidths=[],rateErrs=[],models=[],midpoints=[],truths=[];let rejected=0,covered=0,total=0;
  for(let n=0;n<nodes;n++){
   const {rows,truth,ppm}=make(n,mode);const train=rows.slice(0,160);
   const fit=fitClock(train,options);
   if(!fit.valid){rejected++;continue;}
   rateWidths.push(fit.periodPpm[1]-fit.periodPpm[0]);rateErrs.push(Math.abs((fit.periodPpm[0]+fit.periodPpm[1])/2-ppm));
   models.push(fit);midpoints.push([]);truths.push([]);
   for(let k=160;k<240;k++){
    const {lowerNs,upperNs}=fit.interval(rows[k].endSample);
    const mid=(BigInt(lowerNs)+BigInt(upperNs))/2n;
    const c=BigInt(lowerNs)<=BigInt(truth[k])&&BigInt(truth[k])<=BigInt(upperNs);
    covered+=Number(c);total++;widths.push(diff(upperNs,lowerNs));errs.push(Math.abs(diff(mid,truth[k])));naive.push(Math.abs(diff(rows[k].arrivalNs,truth[k])));midpoints.at(-1).push(mid);truths.at(-1).push(truth[k]);
   }
  }
  const stat=a=>a.length?{median:[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)],max:Math.max(...a)}:null;
  const pairs=[];
  if(models.length===nodes)for(let k=0;k<80;k++)for(let a=0;a<nodes;a++)for(let b=a+1;b<nodes;b++)pairs.push(Math.abs(diff(midpoints[a][k]-midpoints[b][k],BigInt(truths[a][k])-BigInt(truths[b][k]))));
  cases.push({mode,rejected_nodes:rejected,heldout_predictions:total,covered,interval_width_ms:stat(widths),midpoint_abs_error_ms:stat(errs),arrival_abs_error_ms:stat(naive),period_interval_width_ppm:stat(rateWidths),period_midpoint_abs_error_ppm:stat(rateErrs),pairwise_relative_time_abs_error_ms:stat(pairs)});
  if(mode==="bounded")assert(rejected===0&&covered===400,"bounded assumptions coverage");
  if(mode==="ramp")assert(rejected===5,"excess queue trend rejected");
  if(mode==="hidden")assert(rejected===0&&covered===0,"constant extra latency is undetectable from arrival alone");
 }
 const {rows}=make(0,"bounded");
 reject(()=>fitClock([rows[1],rows[0]],options),"reorder");
 reject(()=>fitClock([rows[0],{...rows[1],session:"reset"}],options),"mixed session");
 reject(()=>fitClock([rows[0],{...rows[1],segmentBoundary:true}],options),"boundary");
 reject(()=>fitClock([rows[0],{...rows[1],arrivalNs:"0"}],options),"backward host time");
 const a=fitClock(rows.slice(0,160),options), b=fitClock(rows.slice(0,160).map(r=>({...r,arrivalNs:(BigInt(r.arrivalNs)+30000000n).toString()})),options);
 const q=rows[200].endSample;
 assert(diff(b.interval(q).lowerNs,a.interval(q).lowerNs)===30,"constant delay/offset ambiguity");
 return {seed,synthetic_only:true,nodes,nominal_rate_hz:rate,calibration_observations_per_node:160,heldout_per_node:80,observation_spacing_s:.25,delay_bounds_ms:[2,22],period_prior_ppm:200,checks,cases,notes:"Independent synthetic affine sample clocks. Predictions use only first 160 arrivals and held-out sample indices, not held-out arrivals or ground truth. Delay bounds and clock prior are assumed, not measured. Hidden extra latency invalidates coverage without making fit inconsistent. No hardware, RF, or USB timing test."};
}
export {fitClock,experiment};
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(experiment(),null,2));
