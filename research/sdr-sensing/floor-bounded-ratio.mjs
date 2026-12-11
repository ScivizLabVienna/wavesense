// Synthetic diagnostic only. No RF control or hardware acquisition.
function experiment(){
 const seed=6121018,N=64,W=240, floorLo=.002,floorHi=.008,err=.0005,nominal=.005,S0=1,R0=.025,cut=10**(-3/10);
 let state=seed,assertions=0;
 const rnd=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296};
 const assert=(x,m)=>{assertions++;if(!x)throw Error(m)};
 const median=a=>{const b=[...a].sort((a,b)=>a-b),n=b.length;return n%2?b[n>>1]:(b[n/2-1]+b[n/2])/2};
 function bounds(y,lo,hi){
  if(!Number.isFinite(y)||y+err<lo)return null;
  return [Math.max(0,y-err-hi),Math.max(0,y+err-lo)];
 }
 function extract(tiles){
  const lows=[],highs=[],points=[];let complete=0,contradictions=0,oldSignal=0,oldRef=0;
  for(const t of tiles){
   if(!t.complete||!t.guard||!Number.isFinite(t.s)||!Number.isFinite(t.r))continue;
   complete++;
   const s=t.s-nominal,r=t.r-nominal;
   if(s>=.08)oldSignal++;
   if(r>=.012)oldRef++;
   if(s>=.08&&r>=.012)points.push(s/r/(S0/R0));
   const a=bounds(t.s,floorLo,floorHi),b=bounds(t.r,floorLo,floorHi);
   if(!a||!b){contradictions++;continue;}
   if(b[0]<.012)continue;
   lows.push(a[0]/b[1]/(S0/R0));highs.push(a[1]/b[0]/(S0/R0));
  }
  const old=complete>=16&&points.length>=8&&points.length/(oldSignal+oldRef-points.length)>=.7?median(points):null;
  // A contradictory observed floor invalidates this entire window. Missing or guard-rejected tiles are not observations.
  if(complete<16||contradictions||lows.length<8)return {old,interval:null,reason:contradictions?"floor_contradiction":complete<16?"insufficient_complete":"insufficient_reference",referenceTiles:lows.length};
  // Median is coordinatewise monotone. These endpoints bound the median latent *observed-tile* ratio,
  // conditional on correct floor/noise bounds and reference identity; not the median over missing tiles.
  return {old,interval:[median(lows),median(highs)],reason:"conditional_band_ratio_interval",referenceTiles:lows.length};
 }
 const cases=["matched_floor","weak_reference","deep_fade","signal_source_off","relative_source_change","high_unmodeled_floor","low_unmodeled_floor","selective_loss"];
 const results=[];
 for(const kind of cases){
  let rows=[];
  for(let k=0;k<W;k++){
   const active=k%2===1, truthDb=active?(kind==="deep_fade"?-27:-6):0, h=10**(truthDb/10);
   let tiles=[];
   for(let j=0;j<N;j++){
    const u=rnd(),g=10**((6*rnd()-3)/10),fs0=rnd(),fr0=rnd(),es=(rnd()*2-1)*err,er=(rnd()*2-1)*err,drop=rnd();
    let a=u<.45,b=a,src=1,refScale=1,fs=floorLo+(floorHi-floorLo)*fs0,fr=floorLo+(floorHi-floorLo)*fr0;
    if(kind==="weak_reference")refScale=.2;
    if(kind==="signal_source_off"&&active)a=false;
    if(kind==="relative_source_change"&&!active)src=.25;
    if(kind==="high_unmodeled_floor"){fs+=.02;fr+=.02;}
    if(kind==="low_unmodeled_floor"){fs=fr=.0001;}
    let complete=drop>.06;
    if(kind==="selective_loss"&&active&&b)complete=drop>.8;
    tiles.push({s:fs+g*S0*h*src*+a+es,r:fr+g*R0*refScale*+b+er,complete,guard:true});
   }
   const e=extract(tiles);
   // Target attenuation is a separate scoring quantity; latent band ratio is only equal to it
   // under the matched source and baseline assumptions. Score both explicitly.
   const latent=kind==="weak_reference"?h/.2:kind==="signal_source_off"&&active?0:kind==="relative_source_change"&&!active?h*.25:h;
   rows.push({...e,active,h,latent});
  }
  function metrics(mode){
   const valid=rows.filter(r=>r[mode]!==null),quiet=valid.filter(r=>!r.active),active=valid.filter(r=>r.active);
   const alarm=r=>mode==="old"?r.old<=cut:r.interval[1]<=cut;
   return {accepted:valid.length,quiet_accepted:quiet.length,active_accepted:active.length,quiet_attenuation_flags:quiet.filter(alarm).length,active_attenuation_flags:active.filter(alarm).length,
    target_factor_covered:mode==="interval"?valid.filter(r=>r.interval[0]<=r.h+1e-12&&r.interval[1]>=r.h-1e-12).length:null,
    latent_ratio_covered:mode==="interval"?valid.filter(r=>r.interval[0]<=r.latent+1e-12&&r.interval[1]>=r.latent-1e-12).length:null,
    zero_lower:mode==="interval"?valid.filter(r=>r.interval[0]===0).length:null,
    median_width_linear:mode==="interval"&&valid.length?median(valid.map(r=>r.interval[1]-r.interval[0])):null};
  }
  let statuses={};for(const r of rows)statuses[r.reason]=(statuses[r.reason]||0)+1;
  results.push({case:kind,old:metrics("old"),bounded:metrics("interval"),statuses});
 }
 const get=k=>results.find(r=>r.case===k);
 for(const k of ["matched_floor","deep_fade","selective_loss"])assert(get(k).bounded.latent_ratio_covered===get(k).bounded.accepted,k+" matched bounds");
 assert(get("deep_fade").old.active_accepted===0,"old deep fade censored");
 assert(get("deep_fade").bounded.active_attenuation_flags>100,"deep fade bounded conditional observation");
 assert(get("weak_reference").bounded.accepted===0,"weak reference abstention");
 assert(get("relative_source_change").bounded.quiet_attenuation_flags>100,"source confound remains");
 assert(get("signal_source_off").bounded.active_attenuation_flags>100,"source off indistinguishable");
 assert(get("signal_source_off").bounded.target_factor_covered<get("signal_source_off").bounded.accepted,"source off not target inference");
 assert(get("high_unmodeled_floor").bounded.latent_ratio_covered<get("high_unmodeled_floor").bounded.accepted,"hidden floor drift breaks coverage");
 assert(get("low_unmodeled_floor").bounded.accepted===0,"floor contradiction");
 assert(extract(Array(N).fill({complete:false,guard:true,s:1,r:.025})).interval===null,"missing not zero");
 assert(extract(Array(N).fill({complete:true,guard:false,s:1,r:.025})).interval===null,"guard failure");
 assert(bounds(.005,.002,.008)[0]===0,"left censored lower");
 assert(bounds(-.001,.002,.008)===null,"impossible negative corrected upper");
 return {seed,windows_per_condition:W,tiles_per_window:N,assertions,parameters:{floorLo,floorHi,err,nominal,S0,R0,cut,referenceLowerThreshold:.012},notes:"Synthetic feature-level power, no actual samples, RF control, hardware or throughput. Interval refers to conditional band ratio over retained reference-active tiles, not target attenuation unless source identity and baseline validated. Thresholds illustrative.",results};
}
console.log(JSON.stringify(experiment(),null,2));
