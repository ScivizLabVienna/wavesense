// Fresh-subset reconstruction, synthetic display provenance diagnostic.
const SOURCE='e593aebc6a5dc6c43706bbbe85ce9c852f98cc65';
function run(source){
 let checks=0;const check=(x,m)=>{if(!x)throw Error(m);checks++};
 const cut=source.indexOf('function experiment(){');check(cut>0,'source boundary');
 const {makeRoom}=new Function(source.slice(0,cut)+'\nreturn {makeRoom};')();
 const seeds=[917201,917239,917283,917327,917369,917413,917459,917503];
 const masks=[31,30,29,25,7,3,0,31]; // independently assigned freshness, not detector outputs
 const count=m=>[0,1,2,3,4].filter(i=>m&(1<<i)).length;
 const stats={};const frames=[];
 function score(key,truth,det,r){
  const k=key+':'+r,a=stats[k]??={frames:0,truth:0,tp:0,fp:0,fn:0,empty_fp:0,matched_error_sum:0};
  let bestN=-1,bestE=Infinity;
  function search(i,used,n,e){
   if(i===truth.length){if(n>bestN||(n===bestN&&e<bestE)){bestN=n;bestE=e;}return;}
   search(i+1,used,n,e);
   for(let j=0;j<det.length;j++)if(!(used&(1<<j))){
    const d=Math.hypot(...truth[i].p.map((x,k)=>x-det[j].p[k]));
    if(d<=r)search(i+1,used|(1<<j),n+1,e+d);
   }
  }
  search(0,0,0,0);a.frames++;a.truth+=truth.length;a.tp+=bestN;a.fp+=det.length-bestN;a.fn+=truth.length-bestN;a.matched_error_sum+=bestE;if(!truth.length)a.empty_fp+=det.length;
 }
 for(let s=0;s<seeds.length;s++){
  const seed=seeds[s],room=makeRoom(seed),u=room.rand,regime=['moving','crossing','stationary','changed_empty'][s%4];
  const cx=4+u(),cy=3+u(),z=[.8+.6*u(),.8+.6*u()],v=.6+.3*u();
  for(let f=0;f<8;f++){
   const t=f*.25;
   if(regime==='changed_empty'&&f===2)room.moveFurniture();
   const truth=regime==='changed_empty'?[]:regime==='stationary'?[{p:[cx-1.1,cy,z[0]],v:[0,0,0]},{p:[cx+1.1,cy+2,z[1]],v:[0,0,0]}]:[{p:[cx-1.3+v*t,cy,z[0]],v:[v,0,0]},{p:[cx+1.3-v*t,cy+(regime==='crossing'?.6:2),z[1]],v:[-v,0,0]}];
   const maps=room.simulate(truth,-1); // simulate once; same arrays for paired policies
   const mask=masks[f],now=1000000+f*250000;
   const evidence=maps.map((_,i)=>({id:seed+':'+f+':'+i,sensor:i,oldest_us:mask&(1<<i)?now-50000:now-350000,newest_us:mask&(1<<i)?now-25000:now-325000}));
   const fresh=evidence.reduce((m,e)=>m|(e.oldest_us<=e.newest_us&&e.newest_us<=now&&now-e.oldest_us<=300000?1<<e.sensor:0),0);
   check(fresh===mask,'freshness mask');
   const calc=a=>room.pursuit(a,room.bg,room.reconstruct(a,true,room.bg).scored,10);
   const full=calc(maps);
   const withheld=fresh===31?full:[];
   const subset=count(fresh)<3?[]:fresh===31?full:calc(maps.map((a,i)=>fresh&(1<<i)?a:null));
   const status=count(fresh)<3?'unavailable_insufficient_fresh_nodes':subset.length?'inferred_candidates':'valid_reconstruction_no_candidates';
   const inputs=evidence.filter(e=>fresh&(1<<e.sensor)).map(e=>e.id);
   // Every selection dependency is the full supplied subset, not an atom's touched bins.
   const output=subset.map(c=>({p:c.p,pursuit_score:c.score,kind:'synthetic_inferred_candidate',possible_input_mask:fresh,evidence_ids:[...inputs]}));
   check(output.every(c=>c.evidence_ids.length===count(fresh)&&c.evidence_ids.every(id=>inputs.includes(id))),'no stale dependencies');
   check(count(fresh)>=3||!output.length,'insufficient coverage must abstain');
   if(fresh===31)check(JSON.stringify(full)===JSON.stringify(subset),'full parity');
   if(fresh!==31)check(withheld.length===0,'withhold full solution');
   const groups=['all',regime,'fresh_'+count(fresh)];
   for(const g of groups)for(const r of [.75,1.25])for(const [method,det] of [['ignore_age_reference',full],['withhold',withheld],['recompute',subset]])score(g+'/'+method,truth,det,r);
   frames.push({seed,regime,seq:f,simulation_time_us:now,available_mask:31,fresh_mask:fresh,source:'synthetic_radar_inference',acquisition_ns:null,calibration_id:null,sdr:'not_used',status,evidence,full_reference_count:full.length,withheld_count:withheld.length,candidates:output});
  }
 }
 for(const a of Object.values(stats)){check(a.tp+a.fn===a.truth,'truth conservation');a.precision=a.tp+a.fp?a.tp/(a.tp+a.fp):null;a.recall=a.truth?a.tp/a.truth:null;a.f1=a.truth+a.tp+a.fp?2*a.tp/(a.truth+a.tp+a.fp):null;a.matched_mean_error_m=a.tp?a.matched_error_sum/a.tp:null;}
 const partial=frames.filter(f=>[3,4].includes(count(f.fresh_mask)));
 check(partial.length===32,'partial frame count');
 return {scope:'synthetic only; injected age metadata; recomputed candidates are not calibrated positions or probabilities',source_blob:SOURCE,seeds,masks,checks,frames:frames.length,partial_frames:partial.length,partial_frames_with_candidates:partial.filter(f=>f.candidates.length>0).length,metrics:stats,scene_frames:frames};
}
function figure(result){
 const frames=result.scene_frames.filter(f=>f.seed===917201&&[0,1,3,4,5,6].includes(f.seq));
 const out=['<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="700" viewBox="0 0 1000 700"><rect width="1000" height="700" fill="#121c25"/><g fill="#e1e9ee" font-family="sans-serif"><text x="25" y="35" font-size="21">Fresh-subset reconstruction | synthetic replay</text><text x="25" y="60" font-size="14">Actual computed candidates; no anatomical shapes, no measured geometry.</text>'];
 for(const [i,f] of frames.entries()){
  const x=35+(i%3)*325,y=105+Math.floor(i/3)*280,s=20;
  out.push('<text x="'+x+'" y="'+(y-12)+'" font-size="14">Frame '+f.seq+' | fresh mask '+f.fresh_mask.toString(2).padStart(5,'0')+'</text><rect x="'+x+'" y="'+y+'" width="200" height="200" fill="#192b36" stroke="#718a98"/>');
  for(let j=1;j<10;j++)out.push('<path d="M'+(x+j*s)+' '+y+'v200 M'+x+' '+(y+j*s)+'h200" stroke="#344b57" stroke-width=".5"/>');
  for(const c of f.candidates)out.push('<circle cx="'+(x+c.p[0]*s)+'" cy="'+(y+(10-c.p[1])*s)+'" r="4" fill="#65d5df"/>');
  out.push('<text x="'+x+'" y="'+(y+218)+'" font-size="12">'+f.status.replaceAll('_',' ')+'</text><text x="'+x+'" y="'+(y+236)+'" font-size="13">'+f.candidates.length+' reissued / '+f.full_reference_count+' age-ignored reference</text>');
 }
 out.push('<text x="25" y="675" font-size="13">XY panels: 10 × 10 m. Unavailable is unknown, not empty. Dots are inferred positions.</text></g></svg>');
 return out.join('\n')+'\n';
}

import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const b=readFileSync(process.argv[2]||'upstream-temporal.mjs');
if(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')!==SOURCE)throw Error('pinned Git blob required');
const result=run(b.toString('utf8'));
if(process.argv.includes('--export'))writeFileSync(new URL('./fresh-subset.svg',import.meta.url),figure(result));
console.log(JSON.stringify(result,null,2));
