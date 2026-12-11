// Empty-session transfer gate for synthetic radar nuisance profiling.
// No hardware data. Never use occupied frames as empty validation.
import {readFileSync} from 'node:fs';
export function gateTransfer(samples,fits,reference,test){
 const N=19,W=4,S=fits.length;
 const invalid=reason=>({enabled:false,reason,p:null,score:null,threshold:null});
 if(!S||samples.length!==S||reference.length!==N||test.length!==W||
    reference.some(w=>w.length!==W))return invalid('missing_complete_empty_windows');
 const valid=(x,i)=>x&&x.length===fits[i].mean.length&&Array.from(x).every(Number.isFinite);
 if(fits.some((f,i)=>!f.mean.length||!Array.from(f.mean).every(Number.isFinite)||
    !samples[i].length||samples[i].some(x=>!valid(x,i))||
    f.basis.some(u=>!valid(u,i))))return invalid('invalid_training');
 function energy(x,i){
  const fit=fits[i],r=Array.from(x,(v,j)=>v-fit.mean[j]);
  const all=r.reduce((s,v)=>s+v*v,0);
  const inside=fit.basis.reduce((s,u)=>s+u.reduce((t,v,j)=>t+v*r[j],0)**2,0);
  return [Math.max(0,all-inside),all];
 }
 const scale=samples.map((a,i)=>Math.max(1e-12,a.reduce((s,x)=>s+energy(x,i)[0],0)/a.length));
 function score(w){
  if(w.some(frame=>!frame||frame.length!==S||frame.some((x,i)=>!valid(x,i))))return null;
  let max=0,outside=0,total=0;
  for(let i=0;i<S;i++){
   let o=0,t=0;
   for(const frame of w){const [a,b]=energy(frame[i],i);o+=a;t+=b;}
   max=Math.max(max,o/(W*scale[i]));outside+=o/scale[i];total+=t/scale[i];
  }
  return {score:max,capture:total>0?Math.max(0,1-outside/total):0};
 }
 const ref=reference.map(score),now=score(test);
 if(!now||ref.some(x=>!x))return invalid('missing_or_invalid_receiver');
 const threshold=Math.max(...ref.map(x=>x.score));
 const p=(1+ref.filter(x=>x.score>=now.score).length)/(N+1);
 const refCapture=ref.map(x=>x.capture).sort((a,b)=>a-b)[9];
 const enabled=p>.05&&refCapture>=.25&&now.capture>=.25;
 return {enabled,reason:p<=.05?'transfer_rejected':refCapture<.25||now.capture<.25?'low_nuisance_capture':'accepted',
   p,score:now.score,threshold,reference_capture_median:refCapture,transfer_capture:now.capture};
}
export function experiment(parent,calibration,previous){
 let checks=0;const ok=(x,m)=>{if(!x)throw Error(m);checks++};
 const fits=[{mean:[0,0],basis:[[1,0]]}],samples=[[[2,1],[-2,-1]]];
 const win=(a,b)=>Array.from({length:4},()=>[[a,b]]);
 const ref=Array.from({length:19},(_,i)=>win(2,.8+i*.02));
 const stable=gateTransfer(samples,fits,ref,win(2,1));
 ok(stable.enabled&&stable.p===.5,'stable rank');
 const shifted=gateTransfer(samples,fits,ref,win(2,2));
 ok(!shifted.enabled&&shifted.p===.05,'shift rejection');
 ok(gateTransfer(samples,fits,ref,win(0,1)).reason==='low_nuisance_capture','low utility');
 ok(gateTransfer(samples,fits,ref,ref[18]).p===.1,'ties conservative');
 ok(!gateTransfer(samples,fits,ref,[]).enabled,'missing empty session');
 ok(!gateTransfer(samples,fits,ref,Array.from({length:4},()=>[null])).enabled,'missing receiver');
 ok(!gateTransfer(samples,fits,ref,win(NaN,1)).enabled,'invalid observation');
 // Independent Monte Carlo sessions with a frozen orthonormal synthetic basis.
 // Includes a shift inside the basis, which an outside-energy gate cannot detect.
 let state=26121601;const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
 const g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const F=Array.from({length:5},()=>({mean:[0,0,0,0],basis:[[1,0,0,0]]}));
 function window(kind){return Array.from({length:4},()=>F.map((_,i)=>[
  (kind==='inside_shift'?8:2)*g(),g()+(kind==='one_receiver_shift'&&i===2?3:0),g(),g()]));}
 const fixture={};
 for(let k=0;k<200;k++){
  const train=Array.from({length:12},()=>window('stable')).flat();
  const by=F.map((_,i)=>train.map(x=>x[i]));
  const rr=Array.from({length:19},()=>window('stable'));
  for(const kind of ['stable','one_receiver_shift','inside_shift']){
   const z=gateTransfer(by,F,rr,window(kind)),a=fixture[kind]??={n:0,enabled:0,rank_rejected:0,low_capture:0};
   a.n++;a.enabled+=+z.enabled;a.rank_rejected+=+(z.reason==='transfer_rejected');a.low_capture+=+(z.reason==='low_nuisance_capture');
   ok(z.p>=.05&&z.p<=1,'rank bounds');
  }
 }
 // Reuse pinned prior profile and all baselines. Only add empty transfer windows and a gate.
 const unique=(s,a,b)=>{if(s.split(a).length!==2)throw Error('marker '+a);return s.replace(a,b)};
 let code=previous.slice(previous.indexOf('function experiment('),previous.indexOf('const read=name=>'));
 const extra= [
  [' calibrated=true;', ' const reference=Array.from({length:19},()=>Array.from({length:4},()=>simulate([],-1)));\n calibrated=true;'],
  [' const initial=[];', ' const transfer=Array.from({length:4},()=>simulate([],-1));\n const gate=gateTransfer(samples,fits,reference,transfer);\n const initial=[];'],
  ["  for(const [method,peaks] of [...extra,['raw',a.peaks]", "  extra.push(['gated_profile_3',gate.enabled?extra.find(x=>x[0]==='profile_0.5_3')[1]:p.filter(q=>q.support>=3)]);\n  for(const [method,peaks] of [...extra,['raw',a.peaks]"],
  [' return rows;\n}\nfunction suite()', ' return rows.map(row=>({...row,gate}));\n}\nfunction suite()']
 ];
 const patch=extra.map(([a,b])=>' rep('+JSON.stringify(a)+','+JSON.stringify(b)+');').join('\n')+'\n';
 code=unique(code,' const run=Function(',patch+' const run=Function(');
 code=unique(code,'"atomInfo",body+','"atomInfo","gateTransfer",body+');
 code=unique(code,')(nuisance,learn,profile,atomInfo);',')(nuisance,learn,profile,atomInfo,gateTransfer);');
 code=unique(code,'run(26121401+','run(26121631+');
 code=unique(code,'26121401+180*regime_index+43*layout','26121631+180*regime_index+43*layout');
 code=unique(code,'rows.length===480','rows.length===528');
 const run=Function('gateTransfer',code+'\nreturn experiment;')(gateTransfer);
 const result=run(parent,calibration);
 const gates={};
 for(const r of result.scene_rows.filter(r=>r.method==='gated_profile_3'&&r.radius===1.25)){
  const a=gates[r.condition]??={n:0,enabled:0,rank_rejected:0,low_capture:0,windows:[]};
  a.n++;a.enabled+=+r.gate.enabled;a.rank_rejected+=+(r.gate.reason==='transfer_rejected');a.low_capture+=+(r.gate.reason==='low_nuisance_capture');
  a.windows.push({seed:r.seed,regime:r.regime,...r.gate});
 }
 for(const r of result.scene_rows.filter(r=>r.method==='gated_profile_3')){
  const baseline=result.scene_rows.find(x=>x.seed===r.seed&&x.condition===r.condition&&x.regime===r.regime&&x.radius===r.radius&&x.method===(r.gate.enabled?'profile_0.5_3':'consistency_3'));
  ok(baseline&&['tp','fp','fn','stat_tp','err','zerr'].every(k=>baseline[k]===r[k]),'gate fallback identity');
 }
 return {...result,gate_assertions:checks,fixture_seed:26121601,fixture,gates};
}
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
console.log(JSON.stringify(experiment(read('./cross-receiver-consistency.mjs'),read('./calibration-subspace.mjs'),read('./joint-nuisance-profile.mjs')),null,2));
