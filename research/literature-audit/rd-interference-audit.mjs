// Synthetic diagnostic; no physical radar or geometry inference.
function audit(){
const R=16,D=20,N=R*D, seed=2026121008;
const rng=(s)=>()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return(s+.5)/4294967296};
const sorted=a=>Array.from(a).sort((a,b)=>a-b);
const median=a=>{const z=sorted(a);return(z[N/2-1]+z[N/2])/2};
const quant=(a,p)=>sorted(a)[Math.ceil(p*a.length)-1];
const noise=(rand,scale=1)=>Float64Array.from({length:N},()=>-scale*Math.log(rand()));
function blob(a,r,d,amp){for(let i=0;i<R;i++)for(let j=0;j<D;j++)a[i*D+j]+=amp*Math.exp(-.5*((i-r)**2/.55**2+(j-d)**2/.75**2));}
function peaks(a,th){const out=[];for(let i=0;i<R;i++)for(let j=0;j<D;j++){const v=a[i*D+j];if(v<=th)continue;let ok=true;for(let x=Math.max(0,i-1);x<=Math.min(R-1,i+1);x++)for(let y=Math.max(0,j-1);y<=Math.min(D-1,j+1);y++)if(a[x*D+y]>v)ok=false;if(ok)out.push([i,j]);}return out;}
function match(p,t){let best=0;function walk(i,used,n){if(i===t.length){best=Math.max(best,n);return;}walk(i+1,used,n);for(let j=0;j<p.length;j++)if(!used.has(j)&&Math.abs(p[j][0]-t[i][0])<=1&&Math.abs(p[j][1]-t[i][1])<=1){used.add(j);walk(i+1,used,n+1);used.delete(j);}}walk(0,new Set(),0);return best;}
const randCal=rng(seed),cal=Array.from({length:600},()=>noise(randCal));
const baseMed=quant(cal.map(median),.5),fixed=quant(cal.map(a=>Math.max(...a)),.95),relative=quant(cal.map(a=>Math.max(...a)/median(a)),.95);
const modes=["fixed","relative","relative_guard"],cases=["clean","broad_x5","compact_artifact","broad_plus_compact","distributed_scene_power"];
const rand=rng(seed+1),results=[];let checks=0;
function assert(ok,msg){if(!ok)throw Error(msg);checks++;}
assert(fixed>0&&relative>0&&baseMed>0,"thresholds");
assert(peaks(new Float64Array(N),1).length===0,"empty map");
const twinA=noise(rng(1)),twinB=Float64Array.from(twinA);blob(twinA,4,9,20);blob(twinB,4,9,20);
assert(twinA.every((x,i)=>x===twinB[i]),"identical target/artifact map");
assert(match([[4,9]],[[4,9],[4,10]])===1,"one-to-one");
for(const scenario of cases){
const totals=Object.fromEntries(modes.map(m=>[m,{tp:0,fp:0,fn:0,stationary_matched:0,stationary_total:0,withheld:0,withheld_targets:0,empty_frames:0,empty_false_alarm_frames:0}]));
for(let f=0;f<400;f++){
const broad=scenario==="broad_x5"||scenario==="broad_plus_compact",compact=scenario==="compact_artifact"||scenario==="broad_plus_compact";
const a=noise(rand,broad?5:1);
const targets=[];const n=f%4===0?0:2;
if(n){const r1=2+Math.floor(rand()*5),r2=9+Math.floor(rand()*5),d1=f%2===0?10:2+Math.floor(rand()*6),d2=12+Math.floor(rand()*6);
targets.push([r1,d1],[r2,d2]);blob(a,r1,d1,12+12*rand());blob(a,r2,d2,5+8*rand());}
if(compact){blob(a,2+Math.floor(rand()*12),2+Math.floor(rand()*16),18+12*rand());}
// Diffuse legitimate scene response, not additional annotated point targets.
// Explicit stress fixture: spatially broad power cannot be classified by median alone.
if(scenario==="distributed_scene_power")for(let i=0;i<N;i++)a[i]+=3.8;
const med=median(a);
for(const mode of modes){const t=totals[mode],withheld=mode==="relative_guard"&&med>3*baseMed;
const p=withheld?[]:peaks(a,mode==="fixed"?fixed:relative*med);
const hit=match(p,targets);
t.tp+=hit;t.fp+=p.length-hit;t.fn+=targets.length-hit;
if(n&&f%2===0){t.stationary_total++;t.stationary_matched+=match(p,[targets[0]]);}
if(withheld){t.withheld++;t.withheld_targets+=targets.length;}
if(!n){t.empty_frames++;if(p.length)t.empty_false_alarm_frames++;}
}
}
for(const mode of modes){const t=totals[mode];assert(t.tp+t.fn===600,"count "+scenario+mode);assert(t.stationary_total===100,"stationary count");assert(t.withheld_targets<=t.fn,"withheld not detections");results.push({scenario,mode,...t,precision:t.tp/(t.tp+t.fp)||0,recall:t.tp/(t.tp+t.fn),f1:2*t.tp/(2*t.tp+t.fp+t.fn)});}
}
return{seed_calibration:seed,seed_test:seed+1,calibration_maps:cal.length,test_maps:cases.length*400,shape:[R,D],thresholds:{baseMed,fixed,relative,guard:3*baseMed},checks,results,notes:"Synthetic independent RD maps only; arbitrary dimensionless power, exponential noise, Gaussian blobs, no hardware or localization. Fixed and median-scaled thresholds calibrated on clean empty synthetic maps; withholding counted as missed point targets, not evidence of absence."};
}
const result=audit();
if(JSON.stringify(result)!==JSON.stringify(audit()))throw Error('nonreproducible');
console.log(JSON.stringify(result,null,2));
