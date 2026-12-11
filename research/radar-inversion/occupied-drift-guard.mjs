// Synthetic occupied-session drift diagnostic. No physical data.
import {readFileSync} from 'node:fs';
function makeGuard(fits,reference){
 const S=fits.length,W=4;
 const valid=(x,i)=>x!=null&&x.length===fits[i].mean.length&&Array.from(x).every(Number.isFinite);
 function energy(r,i){
  let q=0;for(const x of r)q+=x*x;
  for(const u of fits[i].basis){let c=0;for(let j=0;j<r.length;j++)c+=u[j]*r[j];q-=c*c;}
  return Math.max(0,q);
 }
 if(reference.length!==19||reference.some(w=>w.length!==W||w.some(f=>f.length!==S||f.some((x,i)=>!valid(x,i)))))throw Error('invalid reference');
 const residual=(x,i)=>Array.from(x,(v,j)=>v-fits[i].mean[j]);
 const scale=fits.map((_,i)=>Math.max(1e-12,reference.reduce((a,w)=>a+w.reduce((b,f)=>b+energy(residual(f[i],i),i),0),0)/76));
 const threshold=Math.max(...reference.flatMap(w=>w.map(f=>Math.max(...f.map((x,i)=>energy(residual(x,i),i)/scale[i])))));
 let consecutive=0,latched=false;
 return function update(r,present){
  if(r.length!==S||present.length!==S||present.some((p,i)=>p&&!valid(r[i],i)))throw Error('invalid residual');
  const scores=Array.from({length:S},(_,i)=>present[i]?energy(r[i],i)/scale[i]:null);
  const score=Math.max(0,...scores.filter(x=>x!==null));
  const complete=present.every(Boolean);
  consecutive=complete&&score>threshold?consecutive+1:0;
  if(consecutive>=2)latched=true;
  return {score,threshold,consecutive,latched,complete,receiver_scores:scores,enabled:complete&&!latched};
 };
}
function experiment(parent,calibration,previous,transfer){
 let checks=0;const ok=(b,m)=>{if(!b)throw Error(m);checks++};
 const f=[{mean:[0,0],basis:[[1,0]]}],refs=Array.from({length:19},()=>Array.from({length:4},()=>[[0,1]]));
 const test=makeGuard(f,refs);
 ok(test([[10,1]],[true]).enabled,'inside basis not detected');
 ok(test([[0,2]],[true]).consecutive===1,'first excess');
 ok(test([[0,2]],[true]).latched,'persistent excess');
 ok(!test([[0,0]],[true]).enabled,'latch');
 const missing=makeGuard(f,refs);
 missing([[0,2]],[true]);ok(!missing([null],[false]).enabled,'missing');
 ok(!missing([[0,2]],[true]).latched,'reset streak on missing');
 let code=previous.slice(previous.indexOf('function experiment('),previous.indexOf('const read=name=>'));
 const unique=(s,a,b)=>{if(s.split(a).length!==2)throw Error('marker '+a);return s.replace(a,b)};
 const edits=[
 [" const n=nuisance(seed,i,condition,calibrated,index);"," const actual=condition==='shifted_nuisance'&&index>=130&&i===2?'shifted_nuisance':'stable_nuisance';const n=nuisance(seed,i,actual,calibrated,index);"],
 [" calibrated=true;"," const reference=Array.from({length:19},()=>Array.from({length:4},()=>simulate([],-1)));\n calibrated=true;"],
 [" const initial=[];"," const transfer=Array.from({length:4},()=>simulate([],-1));\n const gate=gateTransfer(samples,fits,reference,transfer),guard=makeGuard(fits,reference);\n const initial=[];"],
 [" for(let frame=0;frame<1;frame++){"," for(let frame=0;frame<4;frame++){"],
 ["  return out;","  out.residual=Array.from({length:5},(_,i)=>Array.from(residual.slice(i*R*D,(i+1)*R*D)));\n  return out;"],
 ["  const extra=[];","  const diagnostic=guard(p.residual,maps.map(Boolean));\n  const extra=[];"],
 ["  for(const [method,peaks] of [...extra,['raw',a.peaks]","  extra.push(['empty_gate_3',gate.enabled?extra.find(x=>x[0]==='profile_0.5_3')[1]:p.filter(q=>q.support>=3)],['online_guard_3',gate.enabled&&diagnostic.enabled?extra.find(x=>x[0]==='profile_0.5_3')[1]:p.filter(q=>q.support>=3)]);\n  for(const [method,peaks] of [...extra,['raw',a.peaks]"],
 ["rows.push({seed,regime,condition,frame,method,radius,weights,","rows.push({seed,regime,condition,frame,method,radius,weights,gate,diagnostic,"]
 ];
 const patch=edits.map(([a,b])=>' rep('+JSON.stringify(a)+','+JSON.stringify(b)+');').join('\n')+'\n';
 code=unique(code,' const run=Function(',patch+' const run=Function(');
 code=unique(code,'"atomInfo",body+','"atomInfo","gateTransfer","makeGuard",body+');
 code=unique(code,')(nuisance,learn,profile,atomInfo);',')(nuisance,learn,profile,atomInfo,gateTransfer,makeGuard);');
 code=unique(code,'["nominal","stable_nuisance","shifted_nuisance"]','["stable_nuisance","shifted_nuisance"]');
 code=unique(code,'["mixed","stationary","empty_drift","dropout"]','["mixed","stationary","dropout"]');
 code=unique(code,'26121401+ri*180+layout*43','26121801+ri*180+layout*43');
 code=unique(code,'26121401+180*regime_index+43*layout','26121801+180*regime_index+43*layout');
 code=unique(code,'rows.length===480','rows.length===1152');
 code=unique(code,'v.tp+v.fn===18&&v.stat_total===10','v.tp+v.fn===72&&v.stat_total===40');
 code=unique(code,'scene_frames:24','scene_frames:48');
 const gateTransfer=Function(transfer.slice(transfer.indexOf('export function gateTransfer'),transfer.indexOf('export function experiment')).replace('export function','function')+'\nreturn gateTransfer;')();
 const run=Function('gateTransfer','makeGuard',code+'\nreturn experiment;')(gateTransfer,makeGuard);
 const result=run(parent,calibration);
 const rows=result.scene_rows.filter(r=>r.method==='online_guard_3'&&r.radius===1.25);
 const summary={};
 for(const r of rows){
  const k=[r.condition,r.regime,r.frame<2?'pre':'post'].join('|'),a=summary[k]??={frames:0,initially_enabled:0,latched:0,enabled:0,excess:0};
  a.frames++;a.initially_enabled+=+r.gate.enabled;a.latched+=+r.diagnostic.latched;a.enabled+=+(r.gate.enabled&&r.diagnostic.enabled);a.excess+=+(r.diagnostic.score>r.diagnostic.threshold);
 }
 for(const r of result.scene_rows.filter(r=>r.method==='online_guard_3')){
  const method=r.gate.enabled&&r.diagnostic.enabled?'profile_0.5_3':'consistency_3';
  const base=result.scene_rows.find(x=>x.seed===r.seed&&x.condition===r.condition&&x.frame===r.frame&&x.method===method&&x.radius===r.radius);
  ok(base&&['tp','fp','fn','stat_tp','err','zerr'].every(k=>base[k]===r[k]),'fallback identity');
 }
 return {...result,guard_assertions:checks,summary};
}
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
console.log(JSON.stringify(experiment(read('./cross-receiver-consistency.mjs'),read('./calibration-subspace.mjs'),read('./joint-nuisance-profile.mjs'),read('./empty-session-transfer.mjs')),null,2));
