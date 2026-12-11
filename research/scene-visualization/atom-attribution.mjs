// Selected-atom attribution and leave-one-sensor-out diagnostic; synthetic only.
function experiment(source,fixture){
 const need=(x,m)=>{if(!x)throw Error(m)};
 let checks=0;const check=(x,m)=>{need(x,m);checks++};
 // Add diagnostics only. Delta energy per sensor for the selected atom at its actual iteration.
 const old="for(let j=0;j<best.idx.length;j++)residual[best.idx[j]]-=amp*best.val[j];";
 const replacement=`const delta=Array(5).fill(0), touched=Array(5).fill(false);
   for(let j=0;j<best.idx.length;j++){
    const index=best.idx[j], sensor=Math.floor(index/(R*D)), r0=residual[index], change=amp*best.val[j];
    touched[sensor]=true;
    delta[sensor]+=2*r0*change-change*change;
    residual[index]-=change;
   }`;
 const tail="score:Math.sqrt(gain)/.05});";
 const cut=source.indexOf("function experiment(){");
 check(cut>0,"source boundary");
 let code=source.slice(0,cut);
 check(code.split(old).length===2&&code.split(tail).length===2,"unique instrumentation");
 code=code.replace(old,replacement).replace(tail,"score:Math.sqrt(gain)/.05,diagnostic:{delta,touched,gain}});");
 const {makeRoom}=new Function(code+"\nreturn {makeRoom};")();
 const room=makeRoom(561577),u=room.rand;
 const cx=4.5+u(),cy=3+u(),speed=.65+.35*u(),offset=.45+.3*u(),x3=2+5*u(),y3=7+.8*u(),heights=[.85+.45*u(),.85+.45*u(),.85+.45*u()];
 const rows=[],ablation=[], selectedFrames=new Set([0,2,6,10,14]);let time=0;
 const calc=maps=>room.pursuit(maps,room.bg,room.reconstruct(maps,true,room.bg).scored,10);
 for(let f=0;f<16;f++){
  if(f)time+=.15+.1*u();
  const truth=[{id:0,p:[cx-1.6+speed*time,cy,heights[0]],v:[speed,0,0]},
    {id:1,p:[cx+1.6-speed*time,cy+2.6,heights[1]],v:[-speed,0,0]},
    {id:2,p:[x3,y3-.45*time,heights[2]],v:[0,-.45,0]}];
  const maps=room.simulate(truth,f>=7&&f<=9?-2:f%5);
  const mask=maps.reduce((m,x,i)=>m|(x?1<<i:0),0);
  const candidates=calc(maps), ref=fixture[f];
  check(ref.seq===f&&ref.time_us===Math.round(time*1e6)&&ref.available_radar_mask===mask&&candidates.length===ref.candidates.length,"fixture parity");
  for(const [j,c] of candidates.entries()){
   const d=c.diagnostic;
   check(c.p.every((x,k)=>Math.abs(x-ref.candidates[j].p[k])<1e-10)&&Math.abs(c.score-ref.candidates[j].pursuit_score)<1e-10,"unmodified candidate");
   check(Math.abs(d.delta.reduce((a,b)=>a+b,0)-d.gain)<1e-6,"energy decomposition");
   check(d.touched.every((x,i)=>!x?d.delta[i]===0:Boolean(mask&(1<<i))),"unavailable sensor exclusion");
   rows.push({seq:f,candidate:j,p:c.p,score:c.score,available_mask:mask,selection_possible_input_mask:mask,atom_touched_mask:d.touched.reduce((m,x,i)=>m|(x?1<<i:0),0),atom_delta_energy:d.delta,atom_total_energy_reduction:d.gain});
  }
  if(selectedFrames.has(f)){
   for(let sensor=0;sensor<5;sensor++)if(maps[sensor]){
    const subset=maps.map((m,i)=>i===sensor?null:m);
    const reduced=calc(subset);
    // Compare position set with nearest neighbor; diagnostic only, not identity association.
    for(const [j,c] of candidates.entries()){
     const distances=reduced.map(q=>Math.hypot(...q.p.map((x,k)=>x-c.p[k])));
     const nearest=distances.length?Math.min(...distances):null;
     ablation.push({seq:f,candidate:j,omitted_sensor:sensor,direct_delta:c.diagnostic.delta[sensor],atom_touched:c.diagnostic.touched[sensor],nearest_3d_m:nearest,within_0_75m:nearest!==null&&nearest<=.75,reduced_candidates:reduced.length});
    }
   }
  }
 }
 check(rows.length===39,"39 candidates");
 check(ablation.length>0,"ablation nonempty");
 const negative=rows.flatMap(r=>r.atom_delta_energy).filter(x=>x< -1e-10).length;
 const notTouched=ablation.filter(r=>!r.atom_touched);
 const changed=ablation.filter(r=>!r.within_0_75m);
 const negativeRemoved=ablation.filter(r=>r.direct_delta< -1e-10);
 return {scope:"synthetic only; signed selected-atom residual energy reduction, not sensor independence or calibrated probability",seed:561577,source_blob:"e593aebc6a5dc6c43706bbbe85ce9c852f98cc65",fixture_blob:"8a03bd6b014538c235569bf6def768bba82a9123",checks,frames:16,candidates:rows.length,negative_sensor_terms:negative,candidates_with_negative_term:rows.filter(r=>r.atom_delta_energy.some(x=>x< -1e-10)).length,candidates_with_touched_subset:rows.filter(r=>r.atom_touched_mask!==r.available_mask).length,ablation_summary:{frames:[...selectedFrames],comparisons:ablation.length,omission_runs:new Set(ablation.map(r=>r.seq+':'+r.omitted_sensor)).size,without_nearby_candidate:changed.length,untouched_omissions:notTouched.length,untouched_without_nearby_candidate:notTouched.filter(r=>!r.within_0_75m).length,negative_term_omissions:negativeRemoved.length,negative_term_without_nearby_candidate:negativeRemoved.filter(r=>!r.within_0_75m).length,tolerance_m:.75},rows,ablation};
}

import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const pinned=(path,sha)=>{const b=readFileSync(path);if(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')!==sha)throw Error('pinned Git blob required');return b.toString('utf8')};
const source=pinned(process.argv[2]||'upstream-temporal.mjs','e593aebc6a5dc6c43706bbbe85ce9c852f98cc65');
const fixture=pinned(new URL('./provenance-replay.ndjson',import.meta.url),'8a03bd6b014538c235569bf6def768bba82a9123').trim().split('\n').map(JSON.parse);
console.log(JSON.stringify(experiment(source,fixture),null,2));
