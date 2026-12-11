// Host-only conservative metadata gate for CS16 replay output. No RF control.
function guard(window, context, certificates) {
  // A certificate asserts independently validated calibration applicability
  // throughout a sample-index interval; it is NOT a polled gain register.
  const index=x=>typeof x==="string"&&/^(0|[1-9]\d*)$/.test(x);
  const fields=["sessionId","clockId","firmwareId","configId","calibrationId"];
  const reject=reason=>({status:reason,interval:null,diagnosticInterval:window?.interval??null,geometryEnabled:false});
  if(window?.type!=="window"||window.status!=="conditional_band_ratio_interval"||!Array.isArray(window.interval)||window.interval.length!==2||!window.interval.every(Number.isFinite)||window.interval[0]<0||window.interval[1]<window.interval[0])return reject("feature_unavailable");
  if(!context||fields.some(k=>typeof context[k]!=="string"||!context[k])||!index(window.firstSample)||!index(window.endExclusive)||BigInt(window.firstSample)>=BigInt(window.endExclusive))return reject("metadata_invalid");
  if(!Array.isArray(certificates)||certificates.length>4096)return reject("certificate_invalid");
  const a=BigInt(window.firstSample),b=BigInt(window.endExclusive);
  let covering=0;
  for(const c of certificates){
    if(!c||!index(c.from)||!index(c.to)||BigInt(c.from)>=BigInt(c.to)||fields.some(k=>typeof c[k]!=="string"||!c[k]))return reject("certificate_invalid");
    if(c.sessionId!==context.sessionId||c.clockId!==context.clockId)continue;
    const l=BigInt(c.from),r=BigInt(c.to);
    if(l>=b||r<=a)continue;
    if(c.independentlyValidated!==true||fields.some(k=>c[k]!==context[k]))return reject("calibration_conflict_or_unverified");
    if(l<=a&&r>=b)covering++;
  }
  if(covering!==1)return reject("no_unique_full_window_certificate");
  return {status:"conditional_calibration_covered",interval:[...window.interval],diagnosticInterval:[...window.interval],geometryEnabled:false,sourceIdentityVerified:false,clockCalibrated:false};
}
function experiment(){
  const seed=6121020, base=9007199254740993000n, W=2048n;
  let state=seed, assertions=0; const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};
  const check=(v,m)=>{assertions++;if(!v)throw Error(m)};
  const ctx={sessionId:"synthetic-A",clockId:"sample-A",firmwareId:"fixture",configId:"nominal",calibrationId:"floor-A"};
  const cert=(a,b,extra={})=>({...ctx,from:a.toString(),to:b.toString(),independentlyValidated:true,...extra});
  const med=a=>{a.sort((x,y)=>x-y);return (a[3]+a[4])/2};
  const cases=["stable","known_transition","hidden_return","unknown_agc","missing_certificate","wrong_config","false_certificate","transition_outside"];
  const rows=[];
  for(const kind of cases){
    state=seed;
    const out={kind,windows:240,rawAccepted:0,rawCovered:0,endpointAccepted:0,endpointCovered:0,guardAccepted:0,guardCovered:0,guardReasons:{}};
    for(let k=0;k<240;k++){
      const a=base+BigInt(k)*W,b=a+W,truth=k%2?.5:1;
      const lo=[],hi=[];
      for(let j=0;j<8;j++){
        // Feature-level synthetic complete tiles; no FFT, RF waveform or physical AGC model.
        const bad=(kind==="known_transition"&&j>=2)||(["hidden_return","unknown_agc","false_certificate"].includes(kind)&&j>=1&&j<=6);
        const g=bad?.04:1, floor=bad?.001:.0001;
        const s=g*.09*truth+floor+(rand()-.5)*.00004;
        const r=g*.01+floor+(rand()-.5)*.00004;
        const sl=Math.max(0,s-.0001-.0001),sh=Math.max(0,s+.0001-.0001);
        const rl=Math.max(0,r-.0001-.0001),rh=Math.max(0,r+.0001-.0001);
        lo.push(sl/rh/9);hi.push(sh/rl/9);
      }
      const win={type:"window",status:"conditional_band_ratio_interval",firstSample:a.toString(),endExclusive:b.toString(),interval:[med(lo),med(hi)]};
      const cover=iv=>iv&&iv[0]<=truth&&truth<=iv[1];
      out.rawAccepted++;if(cover(win.interval))out.rawCovered++;
      // A deliberately weak comparator: matching polled state at both boundaries.
      if(kind!=="known_transition"&&kind!=="missing_certificate"&&kind!=="wrong_config"){
        out.endpointAccepted++;if(cover(win.interval))out.endpointCovered++;
      }
      let cs;
      if(["stable","false_certificate"].includes(kind))cs=[cert(a,b)];
      else if(kind==="known_transition")cs=[cert(a,a+384n),cert(a+640n,b,{configId:"alternate",calibrationId:"floor-B"})];
      else if(kind==="hidden_return")cs=[cert(a,a+256n),cert(b-256n,b)];
      else if(kind==="unknown_agc")cs=[cert(a,b,{independentlyValidated:false})];
      else if(kind==="wrong_config")cs=[cert(a,b,{configId:"stale"})];
      else if(kind==="transition_outside")cs=[cert(a,b),cert(b,b+256n,{configId:"alternate"})];
      else cs=[];
      const got=guard(win,ctx,cs);
      out.guardReasons[got.status]=(out.guardReasons[got.status]||0)+1;
      check(got.geometryEnabled===false,"no geometry");
      check(JSON.stringify(got.diagnosticInterval)===JSON.stringify(win.interval),"diagnostic preserved");
      if(got.interval){out.guardAccepted++;if(cover(got.interval))out.guardCovered++;}
    }
    rows.push(out);
  }
  const row=k=>rows.find(r=>r.kind===k);
  for(const k of ["stable","transition_outside"])check(row(k).guardCovered===240,k);
  for(const k of ["known_transition","hidden_return","unknown_agc","missing_certificate","wrong_config"])check(row(k).guardAccepted===0,k);
  check(row("hidden_return").endpointAccepted===240&&row("hidden_return").endpointCovered===0,"endpoint polling failure");
  check(row("false_certificate").guardAccepted===240&&row("false_certificate").guardCovered===0,"false external certificate failure");
  const a=base,b=a+W,win={type:"window",status:"conditional_band_ratio_interval",firstSample:a.toString(),endExclusive:b.toString(),interval:[.5,1.5]};
  check(guard(win,ctx,[cert(a,b)]).interval!==null,"exact boundary");
  check(guard(win,ctx,[cert(a+1n,b)]).interval===null,"one sample short");
  check(guard(win,ctx,[cert(a,b-1n)]).interval===null,"last sample uncovered");
  check(guard(win,ctx,[cert(a,b),cert(a,b)]).interval===null,"duplicate certificate");
  check(guard(win,ctx,[cert(a,b),cert(a+1n,b,{calibrationId:"other"})]).interval===null,"overlap conflict");
  check(guard(win,ctx,[cert(a,b,{sessionId:"old"})]).interval===null,"old session");
  check(guard(win,ctx,[cert(a,b,{clockId:"old"})]).interval===null,"old clock");
  check(guard({...win,firstSample:"1e4"},ctx,[cert(a,b)]).interval===null,"noninteger syntax");
  check(guard({...win,interval:[2,1]},ctx,[cert(a,b)]).interval===null,"invalid interval");
  check(guard({...win,status:"partial_tail"},ctx,[cert(a,b)]).interval===null,"unavailable replay");
  check(guard(win,ctx,[cert(a,b),cert(b,b+1n,{configId:"other"})]).interval!==null,"half-open adjacent");
  return {synthetic_only:true,seed,assertions,window_samples:2048,tiles_per_window:8,windows:1920,rows,notes:"Feature-level synthetic fixture, no real gain metadata, no RF control, no physical accuracy or throughput; exact calibration certificate is an external assumption."};
}
export {guard,experiment};
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(experiment(),null,2));
