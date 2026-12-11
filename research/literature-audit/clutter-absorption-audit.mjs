// Synthetic zero-Doppler projected power feature audit; not physical measurements.
function audit(){
const seed=2026121014, layouts=[[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],[[0,2,1.2],[8,0,1],[10,8,1.4],[2,10,1.1],[10,4,2.5]]], cases=["stationary","gain_drift","empty_gain_drift","persistent_clutter","contaminated_reference"], methods=["frozen","ema","gated_ema","median_gain_frozen"];
let checks=0;function ok(x){if(!x)throw Error("assertion "+checks);checks++}
const median=x=>{let s=[...x].sort((a,b)=>a-b);return(s[7]+s[8])/2};
ok(median(Array.from({length:16},(_,i)=>i))===7.5);
let rows=[], pairs=0;
for(let l=0;l<layouts.length;l++){
let totals=Object.fromEntries(cases.map(c=>[c,Object.fromEntries(methods.map(m=>[m,{tp:0,fp:0,fn:0,tn:0,lateTp:0,lateFn:0,lateFp:0,lateTn:0}]))]));
for(let rep=0;rep<24;rep++){
let signature;
for(const c of cases){
let state=(seed+1009*l+7919*rep)>>>0;
const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
const noise=()=>.035*Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
const pts=Array.from({length:2},()=>[2+6*rand(),2+6*rand(),.5+1.5*rand()]);
const base=Array.from({length:80},()=>.5+rand());
const signal=Array(80).fill(0);
for(let s=0;s<5;s++)for(const p of pts){let d=Math.hypot(...p.map((x,j)=>x-layouts[l][s][j]));let b=Math.floor(d/.7);if(d<=10&&b<16)signal[s*16+b]+=.32+.25*rand()}
const live=new Array(80).fill(0);let bg=Array(80).fill(0);
for(let t=0;t<32;t++)for(let j=0;j<80;j++)bg[j]+=(base[j]+noise()+(c==="contaminated_reference"?signal[j]:0))/32;
const models=Object.fromEntries(methods.map(m=>[m,bg.slice()]));
let trace=[];
for(let t=0;t<60;t++){
let step=t>=10&&t<50;
for(let j=0;j<80;j++){
let gain=(c==="gain_drift"||c==="empty_gain_drift")?1+.55*Math.min(1,t/40)*(1+.12*Math.sin(j/16|0)):1;
let echo=(c!=="empty_gain_drift"&&step)?signal[j]:0;
live[j]=gain*(base[j]+echo)+noise();
}
let ratio=Array.from({length:5},(_,s)=>median(live.slice(s*16,s*16+16).map((v,b)=>v/bg[s*16+b])));
ok(ratio.every(v=>Number.isFinite(v)&&v>0));
for(const m of methods){
let b=models[m], out=totals[c][m];
for(let j=0;j<80;j++){
let residual=m==="median_gain_frozen"?live[j]/ratio[j/16|0]-b[j]:live[j]-b[j];
let pred=residual>.18, truth=step&&c!=="persistent_clutter"&&c!=="empty_gain_drift"&&signal[j]>0;
let key=pred?(truth?"tp":"fp"):(truth?"fn":"tn");out[key]++;
if(t>=35&&t<50)out["late"+key[0].toUpperCase()+key.slice(1)]++;
if(m==="ema"||(m==="gated_ema"&&Math.abs(residual)<.18))b[j]+=.12*(live[j]-b[j]);
if(c==="stationary"||c==="persistent_clutter")trace.push(pred?1:0);
}
}
}
if(c==="stationary")signature=trace;
if(c==="persistent_clutter"){ok(signature.length===trace.length&&signature.every((v,i)=>v===trace[i]));pairs++}
}
}
for(const c of cases)for(const m of methods){
let v=totals[c][m];ok(v.tp+v.fp+v.fn+v.tn===24*60*80);ok(v.lateTp+v.lateFp+v.lateFn+v.lateTn===24*15*80);
rows.push({layout:l===0?"A":"B",condition:c,method:m,...v});
}
}
return {seed,layout_count:2,scenes_per_layout_per_condition:24,conditions:cases,frames_per_scene:60,calibration_frames:32,projected_bins_per_frame:80,threshold:.18,ema_alpha:.12,paired_identical_target_clutter_traces:pairs,assertions:checks,rows};
}
console.log(JSON.stringify(audit(),null,2));
