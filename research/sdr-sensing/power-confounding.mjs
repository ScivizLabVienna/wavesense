// Original host-only feature-level confounding experiment. No radio control.
function experiment() {
 const seed=6121014, nodes=5, calibrationN=1000, heldoutN=2400;
 const methods=["raw","spatial_median","band_ratio","ratio_then_median"];
 let checks=0;
 const assert=(x,m)=>{checks++;if(!x)throw Error(m)};
 const db=x=>10*Math.log10(x), lin=x=>10**(x/10);
 const median=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
 const scores=(row,base)=>{
   if(row.length!==nodes||row.some(x=>!x.valid||!Number.isFinite(x.s)||!Number.isFinite(x.r)||x.s<=0||x.r<=0))return null;
   const s=row.map((x,i)=>db(x.s)-base.s[i]), r=row.map((x,i)=>db(x.r)-base.r[i]);
   const q=s.map((x,i)=>x-r[i]), ms=median(s),mq=median(q);
   const max=x=>Math.max(...x.map(Math.abs));
   return [max(s),max(s.map(x=>x-ms)),max(q),max(q.map(x=>x-mq))];
 };
 function rng(seed){let state=seed;const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};return {u,normal:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())};}
 // Hypothetical simultaneously measured bands, not an actual capture or RF waveform.
 const configs=[
   {name:"clean"},{name:"shared_illumination",tx:3},{name:"independent_gain",gain:3},
   {name:"both_ideal_proxy",tx:3,gain:3},
   {name:"both_post_gain_floor",tx:3,gain:3,floor:.02},
   {name:"both_proxy_contaminated",tx:3,gain:3,contam:3},
   {name:"common_target_change",tx:3,gain:3,global:true}
 ];
 function make(cfg,seed,n,cal=false){
   const {u,normal}=rng(seed), out=[];
   for(let k=0;k<n;k++){
     const active=!cal&&k%2===1, link=Math.floor(u()*nodes), sign=u()<.5?-1:1, strength=2+2*u();
     const tx=(cfg.tx||0)*normal(), contamination=(cfg.contam||0)*normal();
     const row=[];
     for(let i=0;i<nodes;i++){
       const g=(cfg.gain||0)*normal(), a=active&&(cfg.global||i===link)?sign*strength:0;
       const floor=cfg.floor||0, s0=lin((i-2)*1.5),r0=.02*lin((i-2)*.5);
       const s=lin(g)*s0*lin(tx+a)+floor, r=lin(g)*r0*lin(contamination)+floor;
       row.push({s:s*lin(.20*normal()),r:r*lin(.20*normal()),valid:true});
     }
     out.push({row,active});
   }
   return out;
 }
 const rows=[];
 for(const cfg of configs){
   // Per-condition quiet, fixed gain, no-motion baseline with same static receiver floor.
   // Calibration has no gain/illumination fluctuations; identical thresholds procedure.
   const cal=make({floor:cfg.floor},seed,calibrationN,true);
   const base={s:Array.from({length:nodes},(_,i)=>median(cal.slice(0,500).map(x=>db(x.row[i].s)))),
      r:Array.from({length:nodes},(_,i)=>median(cal.slice(0,500).map(x=>db(x.row[i].r))))};
   const cv=cal.slice(500).map(x=>scores(x.row,base));
   const th=methods.map((_,j)=>cv.map(x=>x[j]).sort((a,b)=>a-b)[Math.ceil(.99*cv.length)-1]);
   const test=make(cfg,seed+1,heldoutN);
   const c=methods.map((name,j)=>({name,threshold_db:th[j],tp:0,fp:0,tn:0,fn:0}));
   for(const x of test){
     const score=scores(x.row,base);
     for(let j=0;j<c.length;j++){
       const pred=score[j]>th[j];c[j][x.active?(pred?"tp":"fn"):(pred?"fp":"tn")]++;
     }
   }
   for(const m of c){m.recall=m.tp/(m.tp+m.fn);m.false_alarm=m.fp/(m.fp+m.tn);m.precision=m.tp/(m.tp+m.fp);m.f1=2*m.tp/(2*m.tp+m.fp+m.fn);}
   rows.push({case:cfg.name,assumptions:cfg,methods:c});
 }
 const zero={s:[0,0,0,0,0],r:[0,0,0,0,0]};
 const example=Array.from({length:nodes},(_,i)=>({s:lin(i-2),r:lin((i-2)*.2),valid:true}));
 const scaled=example.map((x,i)=>({s:x.s*lin(i*3),r:x.r*lin(i*3),valid:true}));
 assert(Math.abs(scores(example,zero)[2]-scores(scaled,zero)[2])<1e-12,"ratio invariant to receiver scalar");
 assert(Math.abs(scores(example,zero)[3]-scores(scaled,zero)[3])<1e-12,"ratio median invariant to gain");
 const shared=example.map(x=>({...x,s:x.s*lin(5)}));
 assert(Math.abs(scores(example,zero)[3]-scores(shared,zero)[3])<1e-12,"ratio median removes shared signal change");
 assert(scores(example.map((x,i)=>({...x,valid:i!==2})),zero)===null,"invalid node abstention");
 assert(scores(example.map((x,i)=>({...x,r:i===2?0:x.r})),zero)===null,"zero reference abstention");
 assert(rows.every(x=>x.methods.every(m=>m.tp+m.fp+m.tn+m.fn===heldoutN)),"heldout count");
 const find=(k,m)=>rows.find(x=>x.case===k).methods.find(x=>x.name===m);
 assert(find("both_ideal_proxy","ratio_then_median").false_alarm<.04,"matched proxy negative control");
 assert(find("both_ideal_proxy","ratio_then_median").recall>.9,"matched proxy positive control");
 assert(find("both_post_gain_floor","ratio_then_median").false_alarm>.25,"post gain floor falsification");
 assert(find("common_target_change","ratio_then_median").recall<.05,"common motion erased");
 return {seed,synthetic_only:true,nodes,calibration_frames:calibrationN,heldout_frames_per_case:heldoutN,checks,rows,notes:"Independent hypothetical band-power observations; no physical SDR, no raw I/Q DSP benchmark, no target geometry, no radar fusion. Calibration separate from heldout and thresholds fixed at quiet 99th percentile. All methods evaluated on same frames. All nodes valid in simulated scoring; missing-node abstention tested separately."};
}
export {experiment};
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(experiment(),null,2));
