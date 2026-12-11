// Synthetic reference-assisted fixed-gain falsification. No hardware control.
function experiment(){
 const seed=6121110, trials=64, windows=40, tiles=20, micro=10;
 let s=seed, checks=0; const rand=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)+.5)/4294967296;
 const assert=(b)=>{checks++;if(!b)throw Error("assertion "+checks)};
 const db=p=>10*Math.log10(p), lin=d=>10**(d/10), tolerance=.5, oracleLimit=1;
 const kinds=["stable","constant_offset","compression","single_tile_loss","subtile_loss","balanced_subtile"];
 const results={};
 for(const kind of kinds){
  const row={windows:0,oracle_bad:0,slope_session_pass:0,guards:{}};
  for(const name of ["command_readback","window_mean","all_tiles"])row.guards[name]={false_accept:0,false_reject:0,accepted:0};
  for(let trial=0;trial<trials;trial++){
   const schedule=Array.from({length:windows},(_,i)=>[-12,-8,-4,0][i%4]);
   for(let i=windows-1;i>0;i--){const j=Math.floor(rand()*(i+1));[schedule[i],schedule[j]]=[schedule[j],schedule[i]]}
   let xs=[],ys=[];
   for(let w=0;w<windows;w++){
    const x=schedule[w], badWindow=w%4===0, selected=Math.floor(rand()*tiles), selectedMicro=Math.floor(rand()*(micro-1));
    let residuals=[], idealMax=0;
    for(let t=0;t<tiles;t++){
     let sum=0;
     for(let m=0;m<micro;m++){
      let g=0;
      if(kind==="constant_offset")g=2;
      if(kind==="compression")g=-.25*(x+12);
      if(kind==="single_tile_loss"&&badWindow&&t===selected)g=-3;
      if(kind==="subtile_loss"&&badWindow&&t===selected&&m===selectedMicro)g=-3;
      if(kind==="balanced_subtile"&&badWindow&&t===selected){
       if(m===selectedMicro)g=-3;
       if(m===selectedMicro+1)g=db(2-lin(-3));
      }
      idealMax=Math.max(idealMax,Math.abs(g)); sum+=lin(g);
     }
     // Assumed independent bounded error of the reference-to-output tile power ratio.
     residuals.push(db(sum/micro)+.08*(2*rand()-1));
    }
    const mean=db(residuals.reduce((a,b)=>a+lin(b),0)/tiles);
    const bad=idealMax>oracleLimit; row.windows++;row.oracle_bad+=+bad;
    xs.push(x);ys.push(x+mean);
    const pass={command_readback:true,window_mean:Math.abs(mean)<=tolerance,all_tiles:residuals.every(r=>Math.abs(r)<=tolerance)};
    for(const [name,ok] of Object.entries(pass)){
     const q=row.guards[name];q.accepted+=+ok;q.false_accept+=+(bad&&ok);q.false_reject+=+(!bad&&!ok);
    }
    assert(residuals.length===tiles);
    if(kind==="stable")assert(pass.all_tiles&&pass.window_mean&&!bad);
    if(kind==="constant_offset")assert(!pass.all_tiles&&!pass.window_mean&&bad);
    if(kind==="single_tile_loss"&&badWindow)assert(!pass.all_tiles&&pass.window_mean&&bad);
    if((kind==="subtile_loss"||kind==="balanced_subtile")&&badWindow)assert(pass.all_tiles&&pass.window_mean&&bad);
   }
   const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
   const mx=mean(xs),my=mean(ys);
   const slope=xs.reduce((a,x,i)=>a+(x-mx)*(ys[i]-my),0)/xs.reduce((a,x)=>a+(x-mx)**2,0);
   const slopePass=Math.abs(slope-1)<=.1;
   row.slope_session_pass+=+slopePass;
   if(kind==="compression")assert(!slopePass); else assert(slopePass);
  }
  for(const q of Object.values(row.guards))assert(q.accepted===row.windows-row.oracle_bad-q.false_reject+q.false_accept);
  results[kind]=row;
 }
 return {seed,trials_per_condition:trials,windows_per_trial:windows,window_ms:20,tile_ms:1,microstep_ms:.1,synthetic_microsteps:kinds.length*trials*windows*tiles*micro,guard_tolerance_db:tolerance,oracle_limit_db:oracleLimit,assumed_tile_ratio_error_bound_db:.08,slope_tolerance:.1,checks,results,notes:"Synthetic scalar power transfer model; no actual I/Q, AGC dynamics, hardware or physical gain calibration. Command readback deliberately unchanged. No guard is a continuous gain certificate."};
}
console.log(JSON.stringify(experiment(), null, 2));
