/*
Calibration lifetime and delayed revocation gate — 2026-12-11.
Main 0e0b8c44c825c907d722a314da9c2ce59f094e4b reviewed: README, HANDOVER,
docs/research.md, docs/acquisition-calibration.md, docs/experiment-log.md,
experiments/sdr-reference.mjs. Starting SDR head e04c7f76034113fa9a03a0b26e4048f146224b61:
reviewed track README, long-run-stability, bench-acceptance, spectral-gap-guard.
Primary firmware docs rechecked at 25f7c167bd8878c2453559e6fe7dffbefbfb4339:
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md#lost-forced-gain
(blob 3e600265c989de6dd4b04b3ee8d67d9780632bfa). Forced gain can be lost
under upstream traffic conditions; readback alone cannot establish physical gain.
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/include/zsdr/zsdr_proto.h
(blob be2cad59edd1b75a5c44fbe17231503075523d8a). Local sample-index protocol
does not establish synchronized time. No source waveform or coherence assumed.

Policy prototype: bind every reference-assisted feature to four explicitly named
certificates (RX conditions, clock, power, reference), all sharing receiver,
boot, configuration, calibration epoch, common clock domain and reference ID.
Require the entire conservative acquisition/support interval, including filter
history and clock error, inside each half-open validity interval. Caller must
construct this outer interval from verified bounds; never substitute packet
arrival time or nominal midpoint. Certificate issuance must precede support.
Exact decimal nanosecond strings avoid Number rounding above 2^53.
Any observed fault/reset/configuration/reference loss with earliest possible
onset invalidates that epoch from onset onward, not just from notification.
Use earliest plausible onset, possibly epoch start if unknown. All times must
already share a verified monotonic domain; no timestamp mapping in this code.
Revocation persists even if same epoch receives a replacement certificate.
New epoch requires independent revalidation, not just changing an ID.
An event applies to its exact scope: caller must fan out changes affecting
multiple scopes. A complete immutable event ledger and trusted scope assignment
are assumptions, not guaranteed by this prototype. It is not a signature verifier,
does not validate hashes/artifacts or RX-only hardware, and cannot detect omitted
events, wrong clock bounds, stale arrival timestamps or hidden gain changes.
Historical support validity is separate from present freshness: a feature acquired
before expiry can remain historically valid, but this gate is NOT a live TTL gate.
Re-evaluate stored feature dependencies on late fault notification, send explicit
retractions downstream; do not silently rewrite history or count revoked evidence
as fresh. Retraction transport, tracker rollback, bounded streaming indexes,
independent verification and real hardware remain unimplemented.
No physical acceptance or SDR fusion enabled even for physical_declared inputs.
No radio commands or raw personal data. No main/other-track changes.

Reproduce: node research/sdr-sensing/calibration-lifetime.mjs
Seed 6121114. Exact source functions executed twice in JS runtime; equal serialized
output. Independent Node CLI blocked by GitHub DNS in local container; not measured
target/host throughput. Midpoint comparator deliberately ignores interval support;
counts are constructed synthetic stress cases, not expected deployment rates.
*/
function checkFeature(feature, certificates, events, asOf) {
  // All times are unsigned decimal nanoseconds in one independently aligned
  // monotonic clock domain. Outer support [lo,hi) includes all FIR/FFT inputs.
  const time = x => {
    if (typeof x !== "string" || !/^(0|[1-9]\d{0,19})$/.test(x)) throw Error("time");
    return BigInt(x);
  };
  const id = x => typeof x === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(x);
  const scope = x => {
    // Receiver, boot, configuration digest, calibration epoch, clock, reference.
    if (!Array.isArray(x) || x.length !== 6 || !x.every(id) || !/^[a-f0-9]{64}$/.test(x[2])) throw Error("scope");
    return JSON.stringify(x);
  };
  const kinds = ["rx","clock","power","reference"];
  const now=time(asOf), key=scope(feature.scope), lo=time(feature.lo), hi=time(feature.hi), arrived=time(feature.arrived);
  if (!(lo<hi && hi<=arrived)) throw Error("feature interval");
  if (!Array.isArray(feature.certificates) || feature.certificates.length!==kinds.length || !feature.certificates.every(id) || new Set(feature.certificates).size!==kinds.length) throw Error("feature dependencies");
  if (!Array.isArray(certificates) || !Array.isArray(events)) throw Error("ledger");
  const map=new Map();
  for (const c of certificates) {
    if (!id(c.id)||map.has(c.id)||!kinds.includes(c.kind)||!["synthetic","physical_declared"].includes(c.origin)) throw Error("certificate");
    const s=scope(c.scope), issued=time(c.issued), start=time(c.start), end=time(c.end);
    if (!(start<end && issued<end)) throw Error("certificate interval");
    map.set(c.id,{...c,s,issued,start,end});
  }
  let cutoff=null;
  for (const e of events) {
    const s=scope(e.scope), seen=time(e.seen), onset=time(e.earliest);
    if (onset>seen || !["reset","configuration","gain","clock","reference","unknown"].includes(e.reason)) throw Error("event");
    if (s===key && seen<=now && (cutoff===null||onset<cutoff)) cutoff=onset;
  }
  const reasons=[], selected=new Set();
  if (arrived>now) reasons.push("not_arrived");
  for (const name of feature.certificates) {
    const c=map.get(name);
    if (!c){reasons.push("missing_certificate");continue}
    if(selected.has(c.kind))reasons.push("duplicate_kind");
    selected.add(c.kind);
    if(c.s!==key)reasons.push("scope_mismatch");
    if(c.issued>lo||c.issued>now)reasons.push("not_issued_before_support");
    if(c.start>lo||c.end<hi)reasons.push("outside_certificate");
  }
  if(kinds.some(k=>!selected.has(k)))reasons.push("missing_kind");
  if(cutoff!==null&&hi>cutoff)reasons.push("revoked_scope");
  return {support_gate_pass:reasons.length===0,reasons:[...new Set(reasons)],cutoff:cutoff===null?null:String(cutoff),physical_acceptance:false,fusion_enabled:false};
}

function experiment(){
  const seed=6121114;let state=seed, checks=0;
  const rand=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state/4294967296*n)};
  const ok=x=>{checks++;if(!x)throw Error("assertion "+checks)};
  const base=9007199254740993000n,t=n=>String(base+BigInt(n));
  const scope=["S1","boot1","a".repeat(64),"epoch1","hostclock1","ref1"];
  const certs=()=>["rx","clock","power","reference"].map((kind,i)=>({id:"c"+i,kind,scope:[...scope],issued:t(0),start:t(10),end:t(100),origin:"synthetic"}));
  const feat=(lo=20,hi=30,arrived=35)=>({scope:[...scope],lo:t(lo),hi:t(hi),arrived:t(arrived),certificates:["c0","c1","c2","c3"]});
  const event=(earliest=25,seen=60)=>({scope:[...scope],earliest:t(earliest),seen:t(seen),reason:"gain"});
  const pass=(f,c,e,n)=>checkFeature(f,c,e,t(n)).support_gate_pass;
  const cases={};
  function record(name,f,c,e,n,expected){const a=checkFeature(f,c,e,t(n));ok(a.support_gate_pass===expected);ok(!a.physical_acceptance&&!a.fusion_enabled);cases[name]=a;}
  record("nominal",feat(),certs(),[],40,true);
  record("not_arrived",feat(),certs(),[],34,false);
  record("exact_expiry_boundary",feat(90,100,105),certs(),[],110,true);
  record("one_ns_past_expiry",feat(90,101,105),certs(),[],110,false);
  record("support_before_validity",feat(9,20,25),certs(),[],40,false);
  let c=certs();c[1].issued=t(21);
  record("certificate_issued_during_support",feat(),c,[],40,false);
  c=certs();c[2].scope[2]="b".repeat(64);
  record("configuration_mismatch",feat(),c,[],40,false);
  c=certs();c[1].scope[1]="boot2";
  record("boot_mismatch",feat(),c,[],40,false);
  c=certs();c[1].scope[4]="hostclock2";
  record("clock_mismatch",feat(),c,[],40,false);
  c=certs();c[3].scope[5]="ref2";
  record("reference_mismatch",feat(),c,[],40,false);
  record("missing_dependency",feat(),certs().slice(0,3),[],40,false);
  c=certs();c[3].kind="power";
  record("duplicated_dependency_kind",feat(),c,[],40,false);
  record("late_fault_before_notification",feat(),certs(),[event()],59,true);
  record("late_fault_after_notification",feat(),certs(),[event()],60,false);
  record("support_ends_at_fault_boundary",feat(20,25,30),certs(),[event()],60,true);
  record("fault_on_last_ns_of_support",feat(20,26,30),certs(),[event()],60,false);
  let e=event();e.scope[0]="S2";
  record("unrelated_receiver",feat(),certs(),[e],60,true);
  c=certs();for(const x of c)x.origin="physical_declared";
  record("physical_declared_still_not_accepted",feat(),c,[],40,true);
  c=certs();for(const x of c){x.issued=t(65);x.start=t(65);x.end=t(150)}
  record("same_epoch_reissue_after_revocation",feat(70,80,85),c,[event()],90,false);
  const f=feat(70,80,85);f.scope[3]="epoch2";for(const x of c)x.scope[3]="epoch2";
  record("new_epoch_independently_declared",f,c,[event()],90,true);
  // Random bounded support, interval validity, issuance, delayed notifications.
  // Independent oracle enumerates every discrete nanosecond in the small fixture.
  let accepted=0,naive=0,naiveFalse=0,lateRetractions=0;
  for(let i=0;i<20000;i++){
    const l=rand(110),h=l+1+rand(20),a=h+rand(10),n=a+rand(30);
    const f=feat(l,h,a),c=certs(),windows=[];
    for(const x of c){
      const start=rand(25),end=70+rand(70),issued=rand(30);
      x.start=t(start);x.end=t(end);x.issued=t(issued);windows.push({start,end,issued});
    }
    const es=Array.from({length:rand(4)},()=>{const onset=rand(120);return {onset,seen:onset+rand(50)}});
    const ev=es.map(x=>event(x.onset,x.seen));
    const validAt=(q,when)=>windows.every(w=>q>=w.start&&q<w.end&&l>=w.issued)&&es.every(x=>x.seen>when||q<x.onset);
    const expected=Array.from({length:h-l},(_,j)=>l+j).every(q=>validAt(q,n));
    const actual=pass(f,c,ev,n);ok(actual===expected);
    const reversed=pass(f,c,[...ev].reverse(),n);ok(reversed===actual);
    const later=pass(f,c,ev,200);ok(!later||actual);
    if(actual)accepted++;
    if(actual&&!later)lateRetractions++;
    const center=Math.floor((l+h)/2);
    const midpoint=windows.every(w=>center>=w.start&&center<w.end&&center>=w.issued)&&es.every(x=>x.seen>n||center<x.onset);
    if(midpoint){naive++;if(!actual)naiveFalse++}
  }
  for(const mutate of [
    (f,c)=>{f.lo="9007199254740993000.0"},
    (f,c)=>{f.lo=f.hi},
    (f,c)=>{f.certificates[1]=f.certificates[0]},
    (f,c)=>{c[1].id=c[0].id},
    (f,c)=>{c[0].end=c[0].start},
    (f,c,e)=>{e.push(event(80,60))},
  ]){
    const f=feat(),c=certs(),e=[];mutate(f,c,e);let rejected=false;try{pass(f,c,e,90)}catch{rejected=true}ok(rejected);
  }
  return {seed,checks,random_windows:20000,accepted,midpoint_accepted:naive,midpoint_false_accepts:naiveFalse,late_retractions:lateRetractions,cases,notes:"Synthetic interval ledger and independent discrete oracle. No physical calibration, timing measurement or throughput."};
}

console.log(JSON.stringify(experiment(),null,2));

/* Expected result:
{
  "seed": 6121114,
  "checks": 60046,
  "random_windows": 20000,
  "accepted": 4850,
  "midpoint_accepted": 5949,
  "midpoint_false_accepts": 1099,
  "late_retractions": 569,
  "cases": {
    "nominal": {
      "support_gate_pass": true,
      "reasons": [],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "not_arrived": {
      "support_gate_pass": false,
      "reasons": [
        "not_arrived"
      ],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "exact_expiry_boundary": {
      "support_gate_pass": true,
      "reasons": [],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "one_ns_past_expiry": {
      "support_gate_pass": false,
      "reasons": [
        "outside_certificate"
      ],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "support_before_validity": {
      "support_gate_pass": false,
      "reasons": [
        "outside_certificate"
      ],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "certificate_issued_during_support": {
      "support_gate_pass": false,
      "reasons": [
        "not_issued_before_support"
      ],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "configuration_mismatch": {
      "support_gate_pass": false,
      "reasons": [
        "scope_mismatch"
      ],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "boot_mismatch": {
      "support_gate_pass": false,
      "reasons": [
        "scope_mismatch"
      ],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "clock_mismatch": {
      "support_gate_pass": false,
      "reasons": [
        "scope_mismatch"
      ],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "reference_mismatch": {
      "support_gate_pass": false,
      "reasons": [
        "scope_mismatch"
      ],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "missing_dependency": {
      "support_gate_pass": false,
      "reasons": [
        "missing_certificate",
        "missing_kind"
      ],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "duplicated_dependency_kind": {
      "support_gate_pass": false,
      "reasons": [
        "duplicate_kind",
        "missing_kind"
      ],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "late_fault_before_notification": {
      "support_gate_pass": true,
      "reasons": [],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "late_fault_after_notification": {
      "support_gate_pass": false,
      "reasons": [
        "revoked_scope"
      ],
      "cutoff": "9007199254740993025",
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "support_ends_at_fault_boundary": {
      "support_gate_pass": true,
      "reasons": [],
      "cutoff": "9007199254740993025",
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "fault_on_last_ns_of_support": {
      "support_gate_pass": false,
      "reasons": [
        "revoked_scope"
      ],
      "cutoff": "9007199254740993025",
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "unrelated_receiver": {
      "support_gate_pass": true,
      "reasons": [],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "physical_declared_still_not_accepted": {
      "support_gate_pass": true,
      "reasons": [],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "same_epoch_reissue_after_revocation": {
      "support_gate_pass": false,
      "reasons": [
        "revoked_scope"
      ],
      "cutoff": "9007199254740993025",
      "physical_acceptance": false,
      "fusion_enabled": false
    },
    "new_epoch_independently_declared": {
      "support_gate_pass": true,
      "reasons": [],
      "cutoff": null,
      "physical_acceptance": false,
      "fusion_enabled": false
    }
  },
  "notes": "Synthetic interval ledger and independent discrete oracle. No physical calibration, timing measurement or throughput."
}
*/
