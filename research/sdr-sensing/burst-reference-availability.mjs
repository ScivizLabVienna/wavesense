// Synthetic reference-availability diagnostic; no hardware control or I/Q recording.
function experiment(){
  const seed=6121017,N=64,W=200, floor=.002, signal0=1, ref0=.1, minJoint=8,minOverlap=.7;
  let state=seed, checks=0;
  const rng=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296};
  const db=x=>10*Math.log10(x), pow=x=>10**(x/10);
  const median=a=>{let b=[...a].sort((a,b)=>a-b),n=b.length;return n%2?b[n>>1]:(b[n/2-1]+b[n/2])/2};
  const assert=(v,msg)=>{checks++;if(!v)throw Error(msg)};
  function extract(tiles){
    let complete=0,sOn=0,rOn=0,joint=0,ratios=[],sumS=0,sumR=0;
    for(const t of tiles){
      if(!t.complete||!t.guard||!Number.isFinite(t.s)||!Number.isFinite(t.r)||t.s<0||t.r<0)continue;
      complete++;sumS+=t.s;sumR+=t.r;
      const s=t.s-floor,r=t.r-floor;
      const a=s>=.08,b=r>=.012;
      sOn+=+a;rOn+=+b;
      if(a&&b){joint++;ratios.push(db((s/r)/(signal0/ref0)))}
    }
    const union=sOn+rOn-joint, overlap=union?joint/union:0;
    // The naive baseline uses raw window sums including receiver floors, no occupancy gate.
    const naive=complete&&sumS>0&&sumR>0?db((sumS/sumR)/(signal0/ref0)):null;
    let status=complete<16?"insufficient_complete_tiles":rOn===0?"reference_not_observed":sOn===0?"signal_not_observed":joint<minJoint?"insufficient_joint_tiles":overlap<minOverlap?"occupancy_mismatch":"conditional_ratio";
    return {naive,ratio:status==="conditional_ratio"?median(ratios):null,status,complete,sOn,rOn,joint,overlap};
  }
  function fixture(kind,k){
    const active=k%2===1, truth=kind==="deep_fade"&&active?-17:active?-3:0;
    let tiles=[];
    for(let i=0;i<N;i++){
      const u=rng(),v=rng(),g=pow(6*(rng()-.5)),noiseS=(rng()-.5)*.001,noiseR=(rng()-.5)*.001,drop=rng();
      let a=true,b=true, contamination=1,srcS=1,srcR=1,complete=drop>.06;
      if(kind==="matched_bursts"||kind==="cochannel_proxy"||kind==="deep_fade"||kind==="bursty_power_mismatch"||kind==="selective_loss"){a=b=u<.3}
      if(kind==="independent_bursts"){a=u<.3;b=v<.3}
      if(kind==="disjoint_bursts"){a=u<.3;b=u>=.3&&u<.6}
      if(kind==="reference_absent"){a=u<.3;b=false}
      if(kind==="cochannel_proxy"){contamination=2}
      if(kind==="bursty_power_mismatch"){srcS=pow(3);srcR=1}
      if(kind==="selective_loss"&&a){complete=drop>.8}
      // A modeled common power gain, known additive floor and arbitrary independent noise.
      tiles.push({s:floor+g*signal0*pow(truth)*srcS*+a+noiseS,r:floor+g*ref0*srcR*contamination*+b+noiseR,complete,guard:true});
    }
    return {tiles,active,truth};
  }
  const cases=["continuous","matched_bursts","independent_bursts","disjoint_bursts","reference_absent","cochannel_proxy","bursty_power_mismatch","deep_fade","selective_loss"];
  let results=[];
  for(const kind of cases){
    let rows=[],statuses={};
    for(let k=0;k<W;k++){const f=fixture(kind,k),e=extract(f.tiles);rows.push({...e,truth:f.truth,active:f.active});statuses[e.status]=(statuses[e.status]||0)+1}
    function metric(key){
      const valid=rows.filter(r=>r[key]!==null),quiet=valid.filter(r=>!r.active),active=valid.filter(r=>r.active);
      return {accepted:valid.length,quiet_accepted:quiet.length,active_accepted:active.length,median_abs_error_db:valid.length?+median(valid.map(r=>Math.abs(r[key]-r.truth))).toFixed(4):null,quiet_abs_change_ge_2db:quiet.filter(r=>Math.abs(r[key])>=2).length,active_abs_change_ge_2db:active.filter(r=>Math.abs(r[key])>=2).length,active_unavailable:W/2-active.length};
    }
    results.push({case:kind,statuses,mean_joint_tiles:+(rows.reduce((s,r)=>s+r.joint,0)/W).toFixed(2),naive:metric("naive"),paired:metric("ratio")});
  }
  let get=k=>results.find(r=>r.case===k);
  assert(get("continuous").paired.accepted===W,"continuous coverage");
  assert(get("matched_bursts").paired.accepted>=190,"matched burst coverage");
  assert(get("matched_bursts").paired.median_abs_error_db<.1,"matched error");
  assert(get("disjoint_bursts").paired.accepted===0,"disjoint abstention");
  assert(get("reference_absent").paired.accepted===0,"absent reference");
  assert(get("independent_bursts").paired.accepted<5,"independent overlap");
  assert(get("cochannel_proxy").paired.quiet_abs_change_ge_2db>=95,"same band contamination undetectable");
  assert(get("deep_fade").paired.active_accepted===0,"deep fade censored");
  assert(get("selective_loss").paired.accepted<100,"selective loss low availability");
  assert(extract(Array(N).fill({complete:false,s:1,r:.1,guard:true})).status==="insufficient_complete_tiles","loss not zero");
  assert(extract(Array(N).fill({complete:true,s:1,r:.1,guard:false})).ratio===null,"guard rejection");
  // Two exactly identical observed powers can come from target attenuation or changed
  // relative source power. These are algebraic alternatives, not physically verified sources.
  const a=Array(N).fill({complete:true,guard:true,s:floor+.5,r:floor+.1});
  const b=Array(N).fill({complete:true,guard:true,s:floor+1*.5,r:floor+.1});
  assert(JSON.stringify(extract(a))===JSON.stringify(extract(b)),"target vs source nonidentifiability");
  return {seed,windows_per_condition:W,tiles_per_window:N,conditions:cases.length,assertions:checks,thresholds:{floor,signal_on:.08,reference_on:.012,min_complete:16,minJoint,minOverlap,diagnostic_abs_change_db:2},notes:"Synthetic feature-level powers only, one receiver per window, hypothetical known floor and baseline. No actual source identity, bandwidth, real samples, motion labels, geometry or fusion. Conditional ratio is not calibrated motion evidence. Abstentions are not negative observations.",results};
}
console.log(JSON.stringify(experiment(),null,2));
