// Synthetic bench reference time-alignment gate; no hardware control.
function referenceTimingExperiment(){
 const seed=6121111, trials=64, tiles=100, width=1000, step=5000, origin=-10000, radius=600, error=.08, limit=.5;
 let state=seed, checks=0;
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)+.5)/4294967296;
 const assert=(ok)=>{checks++;if(!ok)throw Error("assertion "+checks)};
 const db=x=>10*Math.log10(x), lin=x=>10**(x/10);
 // Intervals are integer microseconds relative to a session origin.
 function average(ref,start,end){
  if(!(end>start)||start<origin||end>origin+step*ref.length)return null;
  let sum=0;
  for(let i=0;i<ref.length;i++){
   const n=Math.max(0,Math.min(end,origin+(i+1)*step)-Math.max(start,origin+i*step));
   if(n){if(ref[i]===null)return null;sum+=n*ref[i]}
  }
  return sum/(end-start);
 }
 function bounds(ref,start,end,r){
  // Reject missing reference anywhere in the possible measurement support.
  if(average(ref,start-r,end+r)===null)return null;
  const offsets=[-r,r];
  for(let i=0;i<=ref.length;i++){
   for(const t of [origin+i*step-start,origin+i*step-end])if(t>=-r&&t<=r)offsets.push(t);
  }
  const p=offsets.map(d=>average(ref,start+d,end+d));
  return [Math.min(...p),Math.max(...p)];
 }
 function classify(lo,hi){return lo>limit||hi< -limit?"fault":lo>=-limit&&hi<=limit?"pass":"unknown"}
 const results={};
 for(const scenario of ["stable","gain_fault","hidden_clock_offset","monitor_gap","wrong_monitor_scale"]){
  const row={tiles:0,truth_fault:0,bounds_available:0,bounds_cover_truth:0,naive:{pass:0,fault:0,unknown:0,false_fault:0,false_pass:0},bounded:{pass:0,fault:0,unknown:0,false_fault:0,false_pass:0},max_interval_db:0};
  for(let k=0;k<trials;k++){
   const ref=Array.from({length:25},()=>lin([-12,-8,-4,0][Math.floor(rand()*4)]));
   const observed=ref.map((p,i)=>scenario==="monitor_gap"&&i%7===3?null:scenario==="wrong_monitor_scale"?p*lin(1.5):p);
   const shift=scenario==="hidden_clock_offset"?2000+Math.floor(rand()*1201)-600:Math.floor(rand()*1201)-600;
   for(let j=0;j<tiles;j++){
    const start=j*width,end=start+width, gain=scenario==="gain_fault"&&j%4===0?-2:0;
    const source=average(ref,start+shift,end+shift);
    const y=source*lin(gain+error*(2*rand()-1));
    const nominal=average(observed,start,end), span=bounds(observed,start,end,radius);
    row.tiles++;row.truth_fault+=+(gain!==0);
    const naive=nominal===null?"unknown":Math.abs(db(y/nominal))<=limit?"pass":"fault";
    let bounded="unknown";
    if(span){
     const lo=db(y/span[1])-error, hi=db(y/span[0])+error;
     bounded=classify(lo,hi);row.bounds_available++;row.bounds_cover_truth+=+(gain>=lo-1e-10&&gain<=hi+1e-10);
     row.max_interval_db=Math.max(row.max_interval_db,hi-lo);
     assert(lo<=hi);
     if(scenario!=="hidden_clock_offset"&&scenario!=="wrong_monitor_scale"){
      assert(gain>=lo-1e-10&&gain<=hi+1e-10);
      assert(!(bounded==="pass"&&gain!==0));
      assert(!(bounded==="fault"&&gain===0));
     }
     // Independent dense enumeration over all allowed integer shifts for selected tiles.
     if(k===0&&j%5===0){
      let mn=Infinity,mx=-Infinity;
      for(let d=-radius;d<=radius;d++){const p=average(observed,start+d,end+d);mn=Math.min(mn,p);mx=Math.max(mx,p)}
      assert(Math.abs(span[0]-mn)<1e-12&&Math.abs(span[1]-mx)<1e-12);
     }
    }
    for(const [name,status] of [["naive",naive],["bounded",bounded]]){
     const a=row[name];a[status]++;a.false_fault+=+(status==="fault"&&gain===0);a.false_pass+=+(status==="pass"&&gain!==0);
    }
   }
  }
  for(const a of [row.naive,row.bounded])assert(a.pass+a.fault+a.unknown===row.tiles);
  row.max_interval_db=+row.max_interval_db.toFixed(6);
  results[scenario]=row;
 }
 assert(results.stable.naive.false_fault>0&&results.stable.bounded.false_fault===0);
 assert(results.gain_fault.bounded.fault>0&&results.gain_fault.bounded.false_pass===0);
 assert(results.hidden_clock_offset.bounded.false_fault>0);
 assert(results.monitor_gap.bounds_available<results.monitor_gap.tiles);
 assert(results.wrong_monitor_scale.bounded.false_fault>0);
 return {seed,trials_per_scenario:trials,tiles_per_trial:tiles,tile_us:width,source_step_us:step,assumed_offset_bound_us:radius,assumed_ratio_error_db:error,tolerance_db:limit,checks,results,notes:"Synthetic scalar piecewise-constant independently monitored source; exact source levels and step times except deliberate gap/scale mismatches. Constant true offset per trial; no actual RF, FIR, settling, gain dynamics, calibration or throughput. Gain is constant within each tile. Bounds conditional on independently established timing, power and noise models."};
}
console.log(JSON.stringify(referenceTimingExperiment(),null,2));
