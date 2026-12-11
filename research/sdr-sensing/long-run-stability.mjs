/*
Long-run stability screening, 2026-12-11. Host-only; no radio commands.
Main reviewed at 0e0b8c44c825c907d722a314da9c2ce59f094e4b: README, HANDOVER,
all three docs, experiments/sdr-reference.mjs. SDR starting head
9d54f7d36e28402330d26ad8a3593d9c01b88ba6: branch README, bench confidence
source/results, bench acceptance source, fixed-gain and timing gate audits.
Primary source re-read: https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md#lost-forced-gain
blob 3e600265c989de6dd4b04b3ee8d67d9780632bfa. Upstream observed gain loss
after minutes of link traffic; register readback insufficient; refresh may
introduce sample gaps. This is not a measured RX-only failure rate.

Proposed long-run screen complements independent short-episode tests.
Freeze per-receiver planned start/end, tile duration, configuration and
reference calibration before capture. Test all five receivers individually
in uninterrupted conducted/shielded authorized RX-only bench runs, including
warm-up, relevant temperatures, refresh behavior and simultaneous USB loads.
No experimental TX. Independent monitor must retain traceable timing, power,
floor, settling, gain validity and gap bounds across the run; an expired
calibration or unverified interval is unknown. A restart/configuration change
invalidates the planned uninterrupted run; do not concatenate runs to pass.
An external source must be independently characterized; no assumed waveform
in room deployment. Raw/private inputs remain local.

Input contract: iterable ordered nonoverlapping [start_tile,length,status]
spans, zero-based on the predeclared full tile grid. Omitted tiles are unknown,
including leading/trailing gaps. Reject overlaps, duplicates, malformed spans.
Caller must map sample-index/timestamp uncertainty onto this grid; this is
not a packet decoder. Only independently bounded tile decisions may be
labeled pass/fault; uncertain intervals must stay unknown. Run lengths are
exact on the discrete grid, not a continuous instantaneous gain certificate.
Longest consecutive fault tiles is a lower bound on longest contiguous
fault-labeled-or-actually-faulty tile sequence; longest consecutive nonpass
tiles is the upper bound if unknown labels could be either pass or fault
and definitive labels are valid. A fault separated by unknowns is not
confirmed continuous. First-limit tile is the earliest zero-based endpoint
of a run reaching the threshold, not the physical onset or wall-clock
detection latency. Single pass breaks a possible run. Aggregate pass fraction
alone hides short faults. Constant scalar state in span reducer, O(spans)
time, no raw capture arrays; no target or host throughput measurement.
Illustrative policy: 1 ms tiles, 6 h planned duration, 100 consecutive
nonpass tiles triggers unresolved (or confirmed if all fault), >=99% pass.
Any smaller faults still reported; numeric_screen_pass is not hardware
acceptance, does not waive short-episode tests or prove instantaneous gain.
Require all five individual screens and independent review, no pooling.
Thresholds and duration are proposals, not validated requirements; select
using sensing utility and reference error budget, not after holdout.
Persistent onset counterexample assumes 120 s since reset; independent
short 2 s episodes reset state and cannot exercise it. Not an ESP model.
No binomial/Poisson extrapolation from a single long run; a zero-event
run only establishes observed bounded-tile behavior under tested conditions.
No geometric SDR fusion, no radar protocol change, no firmware modifications.

Reproduce from repository root:
node research/sdr-sensing/long-run-stability.mjs
Seed 6121113. Executed exact functions twice in JS runtime; equal serialized
output. Independent Node CLI not executed this iteration. Results embedded
below for reproduction; no hardware data.
*/
function stability(total, spans, limit=100, minPassBp=9900) {
  const valid=(n)=>Number.isSafeInteger(n);
  if(!valid(total)||total<1||total>1e9||!valid(limit)||limit<1||limit>total||!valid(minPassBp)||minPassBp<0||minPassBp>10000)throw Error("policy");
  const count={pass:0,fault:0,unknown:0}, max={fault:0,unknown:0,nonpass:0}, run={fault:0,unknown:0,nonpass:0}, first={fault:null,unknown:null,nonpass:null};
  let pos=0, implicit=0, faultRuns=0, firstFault=null;
  function consume(status,n) {
    if(!n)return;
    count[status]+=n;
    if(status==="fault"&&run.fault===0){faultRuns++;if(firstFault===null)firstFault=pos}
    for(const k of ["fault","unknown","nonpass"]){
      if(k===status||(k==="nonpass"&&status!=="pass")){
        run[k]+=n;max[k]=Math.max(max[k],run[k]);
        if(first[k]===null&&run[k]>=limit)first[k]=pos+n-run[k]+limit-1;
      }else run[k]=0;
    }
    pos+=n;
  }
  for(const s of spans){
    if(!Array.isArray(s)||s.length!==3)throw Error("span");
    const [start,n,status]=s;
    if(!valid(start)||!valid(n)||start<pos||n<1||start>total||n>total-start||!["pass","fault","unknown"].includes(status))throw Error("span");
    implicit+=start-pos;consume("unknown",start-pos);consume(status,n);
  }
  implicit+=total-pos;consume("unknown",total-pos);
  const lowCoverage=count.pass*10000<total*minPassBp;
  return {total,count,implicit,max,first_limit_tile:first,faultRuns,firstFault,lowCoverage,
    decision:max.fault>=limit?"confirmed_tile_run":max.nonpass>=limit||lowCoverage?"unresolved":"numeric_screen_pass",fusion_enabled:false};
}

function experiment(){
  let checks=0; const ok=x=>{checks++;if(!x)throw Error("check "+checks)};
  const states=["pass","fault","unknown"];
  function oracle(a,k){
    const max={},first={};
    for(const name of ["fault","unknown","nonpass"]){
      let r=0,m=0,f=null;
      for(let i=0;i<a.length;i++){r=(a[i]===name||(name==="nonpass"&&a[i]!=="pass"))?r+1:0;m=Math.max(m,r);if(r>=k&&f===null)f=i}
      max[name]=m;first[name]=f;
    }
    return {max,first};
  }
  const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  let seed=6121113,state=seed;
  function rnd(n){state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state/4294967296*n)}
  // Exhaustive dense sequences and alternative representations, with omitted unknowns.
  for(let code=0;code<3**8;code++){
    let q=code,a=[];
    for(let i=0;i<8;i++){a.push(states[q%3]);q=Math.floor(q/3)}
    for(let k=1;k<=8;k++){
      const expected=oracle(a,k);
      for(const omit of [false,true]){
        const spans=a.flatMap((s,i)=>omit&&s==="unknown"?[]:[[i,1,s]]);
        const r=stability(8,spans,k,0);
        ok(eq(r.max,expected.max));ok(eq(r.first_limit_tile,expected.first));
        ok(r.count.pass+r.count.fault+r.count.unknown===8);
        ok(r.implicit===(omit?a.filter(x=>x==="unknown").length:0));
        ok(r.decision===(expected.max.fault>=k?"confirmed_tile_run":expected.max.nonpass>=k?"unresolved":"numeric_screen_pass"));
        ok(r.faultRuns===a.filter((s,i)=>s==="fault"&&a[i-1]!=="fault").length);
      }
    }
  }
  // Random grouping of identical statuses, omit some unknown spans.
  for(let t=0;t<1000;t++){
    const a=Array.from({length:1+rnd(256)},()=>states[rnd(3)]),k=1+rnd(a.length),spans=[];
    for(let i=0;i<a.length;){
      let n=1;while(i+n<a.length&&a[i+n]===a[i]&&rnd(2))n++;
      if(a[i]!=="unknown"||rnd(2))spans.push([i,n,a[i]]);i+=n;
    }
    const r=stability(a.length,spans,k,9900),o=oracle(a,k);
    ok(eq(r.max,o.max));ok(eq(r.first_limit_tile,o.first));
    ok(r.count.unknown===a.filter(x=>x==="unknown").length);
    ok(r.count.fault===a.filter(x=>x==="fault").length);
    ok(r.count.pass===a.filter(x=>x==="pass").length);
  }
  const N=6*3600*1000,k=100,at=120000;
  const cases=[
    ["stable",[[0,N,"pass"]]],
    ["delayed_persistent_fault",[[0,at,"pass"],[at,N-at,"fault"]]],
    ["brief_fault_hidden_by_mean",[[0,at,"pass"],[at,100,"fault"],[at+100,N-at-100,"pass"]]],
    ["split_fault_unknown",[[0,at,"pass"],[at,60,"fault"],[at+90,60,"fault"],[at+150,N-at-150,"pass"]]],
    ["missing_tail",[[0,N-100,"pass"]]],
    ["missing_middle",[[0,at,"pass"],[at+100,N-at-100,"pass"]]],
    ["all_missing",[]],
    ["dispersed_unknowns",Array.from({length:100},(_,i)=>[i*216000,215999,"pass"])]
  ].map(([name,s])=>({name,...stability(N,s,k)}));
  ok(cases[0].decision==="numeric_screen_pass");
  ok(cases[1].max.fault===N-at&&cases[1].first_limit_tile.fault===at+99);
  ok(cases[2].decision==="confirmed_tile_run"&&cases[2].count.pass/N>.99999);
  ok(cases[3].max.fault===60&&cases[3].max.nonpass===150&&cases[3].decision==="unresolved");
  ok(cases[4].implicit===100&&cases[5].implicit===100);
  ok(cases[6].decision==="unresolved"&&cases[6].max.unknown===N);
  ok(cases[7].decision==="numeric_screen_pass"&&cases[7].max.unknown===1);
  // Identical 2 s runs with a reset-dependent 120 s onset never exercise the delayed fault.
  const short=stability(2000,[[0,2000,"pass"]],k);ok(short.decision==="numeric_screen_pass");
  const malformed=[[[0,0,"pass"]],[[0,2,"pass"],[1,1,"fault"]],[[9,2,"pass"]],[[0,1,"valid"]],[[0,1.2,"pass"]],[[-1,1,"pass"]],[[0,1,"pass"],[0,1,"pass"]]];
  for(const s of malformed){let rejected=false;try{stability(10,s,1)}catch(e){rejected=e.message==="span"}ok(rejected)}
  return {seed,checks,exhaustive_sequences:3**8,thresholds_per_sequence:8,representations_per_threshold:2,random_sequences:1000,planned_tile_ms:1,planned_run_hours:6,limit_tiles:k,min_pass_bp:9900,cases,reset_counterexample:{short_trials:125,short_duration_s:2,modeled_fault_onset_s:120,short_trials_pass:true,long_run_decision:cases[1].decision},notes:"Synthetic status labels, not RF data. Confirmed tile run means consecutive definitive interval-level fault decisions conditional on valid reference bounds; not proof of instantaneous continuous gain fault. Nonpass run is a worst-case possible fault run. No statistical reliability claim."};
}

console.log(JSON.stringify(experiment(),null,2));

/* Expected deterministic result:
{
  "seed": 6121113,
  "checks": 634871,
  "exhaustive_sequences": 6561,
  "thresholds_per_sequence": 8,
  "representations_per_threshold": 2,
  "random_sequences": 1000,
  "planned_tile_ms": 1,
  "planned_run_hours": 6,
  "limit_tiles": 100,
  "min_pass_bp": 9900,
  "cases": [
    {
      "name": "stable",
      "total": 21600000,
      "count": {
        "pass": 21600000,
        "fault": 0,
        "unknown": 0
      },
      "implicit": 0,
      "max": {
        "fault": 0,
        "unknown": 0,
        "nonpass": 0
      },
      "first_limit_tile": {
        "fault": null,
        "unknown": null,
        "nonpass": null
      },
      "faultRuns": 0,
      "firstFault": null,
      "lowCoverage": false,
      "decision": "numeric_screen_pass",
      "fusion_enabled": false
    },
    {
      "name": "delayed_persistent_fault",
      "total": 21600000,
      "count": {
        "pass": 120000,
        "fault": 21480000,
        "unknown": 0
      },
      "implicit": 0,
      "max": {
        "fault": 21480000,
        "unknown": 0,
        "nonpass": 21480000
      },
      "first_limit_tile": {
        "fault": 120099,
        "unknown": null,
        "nonpass": 120099
      },
      "faultRuns": 1,
      "firstFault": 120000,
      "lowCoverage": true,
      "decision": "confirmed_tile_run",
      "fusion_enabled": false
    },
    {
      "name": "brief_fault_hidden_by_mean",
      "total": 21600000,
      "count": {
        "pass": 21599900,
        "fault": 100,
        "unknown": 0
      },
      "implicit": 0,
      "max": {
        "fault": 100,
        "unknown": 0,
        "nonpass": 100
      },
      "first_limit_tile": {
        "fault": 120099,
        "unknown": null,
        "nonpass": 120099
      },
      "faultRuns": 1,
      "firstFault": 120000,
      "lowCoverage": false,
      "decision": "confirmed_tile_run",
      "fusion_enabled": false
    },
    {
      "name": "split_fault_unknown",
      "total": 21600000,
      "count": {
        "pass": 21599850,
        "fault": 120,
        "unknown": 30
      },
      "implicit": 30,
      "max": {
        "fault": 60,
        "unknown": 30,
        "nonpass": 150
      },
      "first_limit_tile": {
        "fault": null,
        "unknown": null,
        "nonpass": 120099
      },
      "faultRuns": 2,
      "firstFault": 120000,
      "lowCoverage": false,
      "decision": "unresolved",
      "fusion_enabled": false
    },
    {
      "name": "missing_tail",
      "total": 21600000,
      "count": {
        "pass": 21599900,
        "fault": 0,
        "unknown": 100
      },
      "implicit": 100,
      "max": {
        "fault": 0,
        "unknown": 100,
        "nonpass": 100
      },
      "first_limit_tile": {
        "fault": null,
        "unknown": 21599999,
        "nonpass": 21599999
      },
      "faultRuns": 0,
      "firstFault": null,
      "lowCoverage": false,
      "decision": "unresolved",
      "fusion_enabled": false
    },
    {
      "name": "missing_middle",
      "total": 21600000,
      "count": {
        "pass": 21599900,
        "fault": 0,
        "unknown": 100
      },
      "implicit": 100,
      "max": {
        "fault": 0,
        "unknown": 100,
        "nonpass": 100
      },
      "first_limit_tile": {
        "fault": null,
        "unknown": 120099,
        "nonpass": 120099
      },
      "faultRuns": 0,
      "firstFault": null,
      "lowCoverage": false,
      "decision": "unresolved",
      "fusion_enabled": false
    },
    {
      "name": "all_missing",
      "total": 21600000,
      "count": {
        "pass": 0,
        "fault": 0,
        "unknown": 21600000
      },
      "implicit": 21600000,
      "max": {
        "fault": 0,
        "unknown": 21600000,
        "nonpass": 21600000
      },
      "first_limit_tile": {
        "fault": null,
        "unknown": 99,
        "nonpass": 99
      },
      "faultRuns": 0,
      "firstFault": null,
      "lowCoverage": true,
      "decision": "unresolved",
      "fusion_enabled": false
    },
    {
      "name": "dispersed_unknowns",
      "total": 21600000,
      "count": {
        "pass": 21599900,
        "fault": 0,
        "unknown": 100
      },
      "implicit": 100,
      "max": {
        "fault": 0,
        "unknown": 1,
        "nonpass": 1
      },
      "first_limit_tile": {
        "fault": null,
        "unknown": null,
        "nonpass": null
      },
      "faultRuns": 0,
      "firstFault": null,
      "lowCoverage": false,
      "decision": "numeric_screen_pass",
      "fusion_enabled": false
    }
  ],
  "reset_counterexample": {
    "short_trials": 125,
    "short_duration_s": 2,
    "modeled_fault_onset_s": 120,
    "short_trials_pass": true,
    "long_run_decision": "confirmed_tile_run"
  },
  "notes": "Synthetic status labels, not RF data. Confirmed tile run means consecutive definitive interval-level fault decisions conditional on valid reference bounds; not proof of instantaneous continuous gain fault. Nonpass run is a worst-case possible fault run. No statistical reliability claim."
}
*/
