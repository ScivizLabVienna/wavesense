// Bench manifest acceptance gate, host-only. Original research code; no hardware control.
// Run: node research/sdr-sensing/bench-acceptance.mjs --self-test
// Private manifest: node research/sdr-sensing/bench-acceptance.mjs /private/manifest.json
// Synthetic fixtures and placeholder digests only. Never publish private input or unsanitized output.
// See accompanying audit in this source's trailing comment.
function benchAcceptance(m) {
  const fail=(why)=>{throw new Error(why)};
  const exact=(o,keys)=>{if(!o||typeof o!=="object"||Array.isArray(o)||Object.keys(o).sort().join(",")!==keys.slice().sort().join(","))fail("schema keys")};
  const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  const digest=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x)&&!/^0+$/.test(x);
  const label=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,32}$/.test(x);
  const need=(v,why)=>{if(!v)fail(why)};
  exact(m,["version","origin","frozen_ms","policy","receivers","sessions"]);
  need(m.version===1&&["synthetic","physical_declared"].includes(m.origin),"version/origin");
  need(integer(m.frozen_ms,1,Number.MAX_SAFE_INTEGER),"freeze time");
  const p=m.policy;
  exact(p,["min_tiles","min_sessions_per_condition","min_correct_bp"]);
  need(integer(p.min_tiles,1,1000000)&&integer(p.min_sessions_per_condition,1,100)&&integer(p.min_correct_bp,1,10000),"policy");
  need(Array.isArray(m.receivers)&&m.receivers.length===5,"five receivers");
  const boards=new Map();
  for(const r of m.receivers){
    exact(r,["id","config_sha256","fit_sha256","timing_sha256","power_sha256","rx_only_sha256"]);
    need(label(r.id)&&!boards.has(r.id),"receiver identity");
    for(const k of ["config_sha256","fit_sha256","timing_sha256","power_sha256","rx_only_sha256"])need(digest(r[k]),"evidence digest");
    boards.set(r.id,{config:r.config_sha256,fit:0,conditions:{stable:0,source_change:0,fault:0},intervals:[]});
  }
  need(Array.isArray(m.sessions)&&m.sessions.length<=10000,"sessions");
  const conditions=["stable","source_change","fault"];
  const used=new Set(), ids=new Set(), failures=[];
  const total={sessions:0,expected:0,pass:0,fault:0,unknown:0,missing:0,correct:0,wrong:0};
  const byCondition=Object.fromEntries(conditions.map(c=>[c,{...total}]));
  for(let i=0;i<m.sessions.length;i++){
    const s=m.sessions[i];
    exact(s,["id","receiver","config_sha256","capture_sha256","truth_sha256","split","condition","start_ms","end_ms","expected_tiles","tiles"]);
    need(label(s.id)&&!ids.has(s.id),"session identity");ids.add(s.id);
    const b=boards.get(s.receiver);need(b&&s.config_sha256===b.config,"configuration mismatch");
    need(digest(s.capture_sha256)&&digest(s.truth_sha256)&&s.capture_sha256!==s.truth_sha256&&!used.has(s.capture_sha256),"capture or truth digest");used.add(s.capture_sha256);
    need(["fit","heldout"].includes(s.split)&&conditions.includes(s.condition),"split/condition");
    need(integer(s.start_ms,1,Number.MAX_SAFE_INTEGER)&&integer(s.end_ms,s.start_ms+1,Number.MAX_SAFE_INTEGER),"session times");
    need(s.split==="fit"?s.end_ms<=m.frozen_ms:s.start_ms>=m.frozen_ms,"freeze order");
    b.intervals.push([s.start_ms,s.end_ms]);
    need(integer(s.expected_tiles,1,1000000)&&Array.isArray(s.tiles)&&s.tiles.length<=s.expected_tiles,"tile count");
    const seen=new Set(), row={sessions:1,expected:s.expected_tiles,pass:0,fault:0,unknown:0,missing:s.expected_tiles-s.tiles.length,correct:0,wrong:0};
    for(const t of s.tiles){
      exact(t,["index","status"]);
      need(integer(t.index,0,s.expected_tiles-1)&&!seen.has(t.index),"tile index");seen.add(t.index);
      need(["pass","fault","unknown"].includes(t.status),"tile status");row[t.status]++;
    }
    row.unknown+=row.missing;
    row.correct=s.condition==="fault"?row.fault:row.pass;
    row.wrong=s.condition==="fault"?row.pass:row.fault;
    if(s.split==="fit"){b.fit++;continue}
    b.conditions[s.condition]++;
    for(const k of Object.keys(total)){total[k]+=row[k];byCondition[s.condition][k]+=row[k]}
    if(row.expected<p.min_tiles||row.wrong!==0||row.correct*10000<row.expected*p.min_correct_bp)
      failures.push({session_index:i,condition:s.condition,too_short:row.expected<p.min_tiles,wrong:row.wrong,correct:row.correct,expected:row.expected});
  }
  let incomplete=0;
  for(const b of boards.values()){
    b.intervals.sort((a,c)=>a[0]-c[0]);
    for(let i=1;i<b.intervals.length;i++)need(b.intervals[i][0]>=b.intervals[i-1][1],"overlapping same-receiver sessions");
    if(b.fit===0||conditions.some(c=>b.conditions[c]<p.min_sessions_per_condition))incomplete++;
  }
  const numeric_pass=failures.length===0&&incomplete===0;
  return {version:1,origin:m.origin,numeric_pass,decision: m.origin==="synthetic"?"synthetic_only":numeric_pass?"numeric_pass_review_required":"numeric_fail",fusion_enabled:false,receiver_count:boards.size,incomplete_receivers:incomplete,total,by_condition:byCondition,failures};
}

function selfTest(){
 const d=n=>n.toString(16).padStart(64,"0");let checks=0;
 const assert=(x)=>{checks++;if(!x)throw Error("test "+checks)};
 const fixture=()=>{
   const m={version:1,origin:"synthetic",frozen_ms:1000,policy:{min_tiles:100,min_sessions_per_condition:2,min_correct_bp:8000},receivers:[],sessions:[]};
   for(let b=0;b<5;b++){
     const config=d(100+b);
     m.receivers.push({id:"r"+b,config_sha256:config,fit_sha256:d(200+b),timing_sha256:d(300+b),power_sha256:d(400+b),rx_only_sha256:d(500+b)});
     for(let j=0;j<7;j++){
       const i=b*7+j,condition=j===0?"stable":["stable","source_change","fault"][Math.floor((j-1)/2)],start=j===0?100:1000+j*100;
       m.sessions.push({id:"s"+i,receiver:"r"+b,config_sha256:config,capture_sha256:d(1000+i),truth_sha256:d(2000+i),split:j===0?"fit":"heldout",condition,start_ms:start,end_ms:start+50,expected_tiles:100,tiles:Array.from({length:90},(_,index)=>({index,status:index<85?(condition==="fault"?"fault":"pass"):"unknown"}))});
     }
   }return m;
 };
 const run=(change)=>{const m=fixture();change(m);return benchAcceptance(m)};
 const reject=(change,reason)=>{let actual="";try{run(change)}catch(e){actual=e.message}assert(actual===reason)};
 const baseline=run(()=>{});assert(baseline.numeric_pass&&baseline.decision==="synthetic_only"&&!baseline.fusion_enabled);assert(baseline.total.expected===3000&&baseline.total.correct===2550&&baseline.total.missing===300&&baseline.total.unknown===450);
 const hidden=run(m=>{m.sessions[1].tiles.splice(70);});assert(!hidden.numeric_pass&&hidden.failures.length===1&&hidden.total.correct===2535&&hidden.total.correct/hidden.total.expected>.8);
 const wrong=run(m=>{m.sessions[5].tiles[0].status="pass"});assert(!wrong.numeric_pass&&wrong.total.wrong===1&&wrong.by_condition.fault.wrong===1);
 const missing=run(m=>{m.sessions.splice(1,1)});assert(!missing.numeric_pass&&missing.incomplete_receivers===1);
 const declared=run(m=>{m.origin="physical_declared"});assert(declared.numeric_pass&&declared.decision==="numeric_pass_review_required"&&!declared.fusion_enabled);
 const fit=run(m=>{m.sessions[0].tiles=[]});assert(fit.numeric_pass&&fit.total.expected===3000);
 reject(m=>{m.sessions[1].capture_sha256=m.sessions[0].capture_sha256},"capture or truth digest");
 reject(m=>{m.sessions[1].truth_sha256=m.sessions[1].capture_sha256},"capture or truth digest");
 reject(m=>{m.sessions[1].start_ms=999},"freeze order");
 reject(m=>{m.sessions[0].end_ms=1001},"freeze order");
 reject(m=>{m.sessions[2].start_ms=m.sessions[1].start_ms},"overlapping same-receiver sessions");
 reject(m=>{m.sessions[1].config_sha256=d(999)},"configuration mismatch");
 reject(m=>{m.sessions[1].tiles[0].index=1},"tile index");
 reject(m=>{m.sessions[1].tiles[0].index=100},"tile index");
 reject(m=>{m.sessions[1].tiles[0].status="valid"},"tile status");
 reject(m=>{m.sessions[1].raw_path="private"},"schema keys");
 reject(m=>{m.receivers[0].rx_only_sha256="0".repeat(64)},"evidence digest");
 reject(m=>{m.receivers.pop()},"five receivers");
 reject(m=>{m.policy.min_correct_bp=0},"policy");
 reject(m=>{m.sessions[1].expected_tiles=0},"tile count");
 return {checks,baseline:baseline.total,missing_tile_attack:{total:hidden.total,failures:hidden.failures},wrong_fault_decision:{wrong:wrong.total.wrong,numeric_pass:wrong.numeric_pass},missing_session:{incomplete_receivers:missing.incomplete_receivers,numeric_pass:missing.numeric_pass},declared_physical_decision:declared.decision,notes:"Deterministic constructed fixture; no random seed, raw captures, hardware data or physical truth. Digests are placeholders."};
}

import { readFileSync } from "node:fs";
const args=process.argv.slice(2);
if(args.length!==1)throw Error("expected --self-test or private manifest path");
console.log(JSON.stringify(args[0]==="--self-test"?selfTest():benchAcceptance(JSON.parse(readFileSync(args[0],"utf8"))),null,2));

/*
Audit 2026-12-11. Starting SDR head 59619aef5410d8db8ec36b78ca5a615a97803143.
Read main README, HANDOVER (through calibration overview), docs/research.md,
docs/acquisition-calibration.md, docs/experiment-log.md, experiments/sdr-reference.mjs,
and prior SDR README, reference-timing-gate source/audit, fixed-gain challenge audit.
No main or other-track changes, no merge/rebase.
Primary sources re-read at 25f7c167bd8878c2453559e6fe7dffbefbfb4339:
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md#lost-forced-gain
(blob 3e600265c989de6dd4b04b3ee8d67d9780632bfa): force register cannot verify gain;
upstream observed loss during link traffic, not our receive-only configuration.
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/include/zsdr/zsdr_proto.h
(blob be2cad59edd1b75a5c44fbe17231503075523d8a): block index is local stream time;
gap/overflow flags are available. No synchronized clock asserted.

Manifest contract: see fixture and exact-key validator. One configuration per receiver.
Hash fields are declared SHA-256 commitments to private capture, independent truth,
fit, power, timing, receive-only verification and configuration artifacts; these
artifacts MUST be checked separately by the bench reviewer. This gate does not hash,
authenticate or read artifacts, derive truth, prove RX-only safety, prove time order,
verify policy freeze, verify sample continuity or prevent differently encoded duplicates.
Freeze time/order are declared UTC integer milliseconds; intervals half-open.
Each session is a planned set of equal-support tiles with one independently determined
truth class: stable and source_change have stable receiver gain, fault has independently
verified gain excursion. For source_change use an independently monitored source;
for fault use only independently validated receive-side disturbances, no experimental TX.
Fit may use any condition, but must precede freeze; heldout must follow freeze and be
distinct in capture digest. Missing tile indices count unknown, never silently excluded.
The statuses are outputs of the prior reference timing/gain gate or equivalent checked
implementation, not truth. Fit scores excluded; at least one fit session per board.
Every board must have every heldout condition; every heldout session independently
meets predeclared count and correct fraction and zero wrong definitive decisions.
Unknown never counted correct, even if a fault is not detected. No pooled rescue.
The fixture policy (100 tiles, 2 sessions per condition per board, 80% correct)
is illustrative only. It is not a calibrated threshold or statistically sufficient
sample size; set actual requirements prospectively. No automatic physical acceptance:
even a declared physical numeric pass requires external review; fusion always false.
No confidence interval, instantaneous gain certificate, hardware performance,
independent timing check, physical reference availability or geometric inference.
No novel paper claim; this is bookkeeping and adversarial unit testing.
No hardware connected. Keep manifest, raw traces and evidence hashes private;
share only reviewed aggregate statistics, not IDs, time stamps or capture digests.
Output contains session indices and condition for local debugging, not publication.
CLI file load is whole-file, intended for bounded trusted local manifests, not hostile input.
Schema limits constrain counts but not JSON file size. Nonidentical digest overlap,
cross-board repeated source exposures, truth/policy fraud and dependence remain untested.

Reproduce: node research/sdr-sensing/bench-acceptance.mjs --self-test
The same two function bodies were executed twice in a JS runtime, identical results.
Node CLI wrapper not independently executed in this iteration.
Expected output:
{
  "checks": 21,
  "baseline": {
    "sessions": 30,
    "expected": 3000,
    "pass": 1700,
    "fault": 850,
    "unknown": 450,
    "missing": 300,
    "correct": 2550,
    "wrong": 0
  },
  "missing_tile_attack": {
    "total": {
      "sessions": 30,
      "expected": 3000,
      "pass": 1685,
      "fault": 850,
      "unknown": 465,
      "missing": 320,
      "correct": 2535,
      "wrong": 0
    },
    "failures": [
      {
        "session_index": 1,
        "condition": "stable",
        "too_short": false,
        "wrong": 0,
        "correct": 70,
        "expected": 100
      }
    ]
  },
  "wrong_fault_decision": {
    "wrong": 1,
    "numeric_pass": false
  },
  "missing_session": {
    "incomplete_receivers": 1,
    "numeric_pass": false
  },
  "declared_physical_decision": "numeric_pass_review_required",
  "notes": "Deterministic constructed fixture; no random seed, raw captures, hardware data or physical truth. Digests are placeholders."
}
*/
