/*
Bounded SDR evidence retraction snapshots — 2026-12-11.
Main 0e0b8c44c825c907d722a314da9c2ce59f094e4b: README, HANDOVER, docs/research.md,
docs/acquisition-calibration.md, docs/experiment-log.md, experiments/sdr-reference.mjs.
Starting SDR head a3382ad8f174301767dc8740ba47b1c5d601c274: track README,
long-run-stability and calibration-lifetime.mjs reviewed. Primary firmware gain
source re-read: https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md
(blob 3e600265c989de6dd4b04b3ee8d67d9780632bfa). This is a downstream protocol
experiment, not a new paper claim or an implementation of tracker rollback.

Proposed diagnostic-only bridge: send complete authoritative active-set snapshots
(including empty), monotonic sequence, fault revision, absolute short lease.
Bounded publisher per five immutable scope IDs; bind IDs externally to the six-
part scope in calibration-lifetime.mjs. Inputs must pass that gate with complete
ledger; local cutoff independently blocks delayed features. New boot, scope
rotation, poisoned capacity, or clock change requires an externally authenticated
new stream handshake and downstream reset; never accept arbitrary new streams.
One trusted producer, authenticated/validated messages, immutable unique feature IDs,
ordered local monotonic time, known common clock domain are assumptions. No actual
authentication, serialization, transport, restart persistence or clock alignment.
All timestamps are exact unsigned decimal nanoseconds; fixture units abstract.
Production lease must be chosen against measured delay and clock bounds. If clocks
are uncertain, use independently mapped conservative upper bound for expiry, and
validate issuance separately; prototype assumes exact shared host clock.
No packet-arrival TTL renewal. Lost revocation is NOT instantaneous: old evidence
may remain visible until absolute lease or individual expiry, whichever is earlier.
No hard bound from physical onset: only from producer knowledge, assuming immediate
fault application and trustworthy clock. Full replacement prevents omitted evidence
surviving a newer packet; late/reordered/duplicate packets cannot resurrect it.
Fault revision changes even for evicted evidence. Consumer reset_required is a
one-shot diagnostic barrier on revision/gap/lease loss/poison; caller must actually
discard derived state. A persistent tracker cannot merely remove input rows; it
must reset/replay from clean history (not implemented). Current view is memoryless,
only provenance IDs, not geometry; no integration with TouchDesigner yet.
Bounded active set, fixed cutoff array and high-water marks; no raw IQ or PII.
Transport queue in test harness is synthetic, not a production queue.
Overcapacity or active duplicate ID poisons whole stream until external restart;
IDs reused after expiry not detected (trusted immutable producer assumption).
Invalid message throws; integration must fail closed on exception and not keep
displaying stale data; no malicious packet security claimed. No physical
acceptance, no SDR geometric fusion, no experimental radio TX.
Reproduce: node research/sdr-sensing/evidence-retraction.mjs
Executed source functions twice in JS runtime, identical results. Independent
Node CLI not executed here. Seed 6121115. Random fixture uses 10-unit time grid,
200-unit feature TTL, 50-unit publication lease; not proposed real durations.
Naive comparator deliberately upserts forever with no revocation/expiry: illustrative
failure, not representative of a well-designed tracker. No measured throughput.
*/
function time(x){if(typeof x!=="string"||!/^(0|[1-9]\d{0,19})$/.test(x))throw Error("time");return BigInt(x)}

function ident(x){return typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x)}

function integer(x){return Number.isSafeInteger(x)&&x>=0}

function min(a,b){return a<b?a:b}

function publisher(stream,scopes,maxItems,ttl,lease){
  if(!ident(stream)||!Array.isArray(scopes)||scopes.length<1||scopes.length>5||!scopes.every(ident)||new Set(scopes).size!==scopes.length||!integer(maxItems)||maxItems<1||maxItems>1024)throw Error("config");
  ttl=time(ttl);lease=time(lease);if(!ttl||!lease)throw Error("duration");
  const cutoff=new Map(scopes.map(s=>[s,null])),active=new Map();
  let seq=0,revision=0,last=0n,poison=false;
  function tick(t){const n=time(t);if(n<last)throw Error("clock regression");last=n;for(const [id,f] of active)if(time(f.expires)<=n)active.delete(id);return n}
  return {
    add(f,t){
      const n=tick(t),lo=time(f.lo),hi=time(f.hi);
      if(!ident(f.id)||!cutoff.has(f.scope)||lo>=hi||hi>n||f.support_gate_pass!==true||f.physical_acceptance!==false||f.fusion_enabled!==false)throw Error("feature");
      if(poison||hi+ttl<=n||(cutoff.get(f.scope)!==null&&hi>cutoff.get(f.scope)))return false;
      // IDs must be unique within the authenticated stream; conflicts while active poison it.
      if(active.has(f.id)||active.size>=maxItems){active.clear();poison=true;revision++;return false}
      active.set(f.id,{id:f.id,scope:f.scope,lo:f.lo,hi:f.hi,expires:String(hi+ttl)});return true;
    },
    fault(scope,earliest,t){
      const n=tick(t),e=time(earliest);
      if(!cutoff.has(scope)||e>n)throw Error("fault");
      const old=cutoff.get(scope);if(old!==null&&old<=e)return;
      cutoff.set(scope,e);revision++;
      for(const [id,f] of active)if(f.scope===scope&&time(f.hi)>e)active.delete(id);
    },
    snapshot(t){
      const n=tick(t);if(seq>=Number.MAX_SAFE_INTEGER||!integer(revision))throw Error("rotate stream");
      return {stream,seq:++seq,revision,issued:String(n),expires:String(n+lease),poison,items:[...active.values()].map(f=>({...f}))};
    },
    size(){return active.size}
  };
}

function consumer(stream,scopes,maxItems,ttl,lease){
  ttl=time(ttl);lease=time(lease);
  let high=0,rev=-1,last=0n,current=null,reset=true;
  const clock=t=>{const n=time(t);if(n<last)throw Error("clock regression");last=n;return n};
  function expire(n){if(current&&time(current.expires)<=n){current=null;reset=true}}
  return {
    receive(p,t){
      const n=clock(t);expire(n);
      // A packet from a different stream cannot implicitly establish a new boot.
      if(p.stream!==stream)return false;
      if(!integer(p.seq)||p.seq===0||!integer(p.revision)||typeof p.poison!=="boolean")throw Error("header");
      if(p.seq<=high)return false;
      const a=time(p.issued),b=time(p.expires);
      if(a>n||b<=a||b-a>lease||p.revision<rev||!Array.isArray(p.items)||p.items.length>maxItems||(p.poison&&p.items.length))throw Error("snapshot");
      const ids=new Set();
      for(const f of p.items){
        const lo=time(f.lo),hi=time(f.hi),end=time(f.expires);
        if(!ident(f.id)||ids.has(f.id)||!scopes.includes(f.scope)||lo>=hi||hi>a||end!==hi+ttl||end<=a)throw Error("item");
        ids.add(f.id);
      }
      if(p.seq!==high+1||p.revision!==rev||p.poison)reset=true;
      high=p.seq;rev=p.revision;
      current=b>n?{...p,items:p.items.map(f=>({...f}))}:null;
      if(!current)reset=true;
      return true;
    },
    view(t){
      const n=clock(t);expire(n);
      const result={items:current?current.items.filter(f=>time(f.expires)>n).map(f=>({...f})):[],reset_required:reset,link_valid:!!current&&!current.poison,physical_acceptance:false,fusion_enabled:false};
      reset=false;return result;
    }
  };
}

function experiment(){
  const seed=6121115;let rng=seed,checks=0;
  const rand=n=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return Math.floor(rng/4294967296*n)};
  const ok=x=>{checks++;if(!x)throw Error("assertion "+checks)};
  const base=9007199254740993000n,t=n=>String(base+BigInt(n)),scopes=["s1","s2","s3","s4","s5"],ttl="200",lease="50";
  const make=(cap=64)=>[publisher("boot1",scopes,cap,ttl,lease),consumer("boot1",scopes,cap,ttl,lease)];
  const f=(id,scope,l,h)=>({id,scope,lo:t(l),hi:t(h),support_gate_pass:true,physical_acceptance:false,fusion_enabled:false});
  let [p,c]=make();
  ok(p.add(f("a","s1",0,10),t(10)));ok(p.add(f("b","s1",0,11),t(11)));ok(p.add(f("c","s2",0,11),t(11)));
  const old=p.snapshot(t(12));ok(c.receive(old,t(12)));ok(c.view(t(12)).items.length===3);
  p.fault("s1",t(10),t(20));const newer=p.snapshot(t(20));ok(c.receive(newer,t(20)));
  let v=c.view(t(20));ok(v.reset_required&&v.items.map(x=>x.id).join()==="a,c");
  ok(!c.receive(old,t(21)));ok(c.view(t(21)).items.length===2);
  ok(!p.add(f("d","s1",0,11),t(21)));
  // A fault reaching beyond retained history still changes the revision.
  p.fault("s2",t(0),t(300));ok(c.receive(p.snapshot(t(300)),t(300)));ok(c.view(t(300)).reset_required);
  [p,c]=make();p.add(f("a","s1",0,10),t(10));const a=p.snapshot(t(10));p.fault("s1",t(0),t(11));const b=p.snapshot(t(11));
  // Lose revocation packet; absolute lease bounds stale visibility, not arrival TTL.
  ok(c.receive(a,t(55)));ok(c.view(t(59)).items.length===1);v=c.view(t(60));ok(v.items.length===0&&v.reset_required&&!v.link_valid);
  ok(c.receive(b,t(62)));ok(c.view(t(62)).items.length===0);ok(!c.receive(a,t(63)));
  [p,c]=make(1);ok(p.add(f("a","s1",0,10),t(10)));ok(!p.add(f("b","s2",0,11),t(11)));ok(p.size()===0);
  ok(c.receive(p.snapshot(t(11)),t(11)));v=c.view(t(11));ok(v.reset_required&&!v.link_valid&&v.items.length===0);
  ok(!p.add(f("c","s3",0,12),t(12)));
  [p,c]=make();p.add(f("a","s1",0,10),t(10));let s=p.snapshot(t(10));
  ok(!c.receive({...s,stream:"other"},t(10)));let threw=false;try{c.receive({...s,expires:t(1000)},t(10))}catch{threw=true}ok(threw);
  ok(c.receive(s,t(10)));s.items[0].id="mutated";ok(c.view(t(10)).items[0].id==="a");
  // Random network fixtures: complete replacement vs naive upsert with no expiry.
  let packets=0,dropped=0,duplicate=0,staleViews=0,naiveStaleViews=0,maxStaleAge=0,peak=0,views=0;
  for(let trial=0;trial<500;trial++){
    [p,c]=make();const ledger=[],faults=new Map(),queue=[],naive=new Map();
    let serial=0,firstFault=new Map();
    for(let n=0;n<1000;n+=10){
      if(n<800&&rand(3)!==0){const scope=scopes[rand(5)],hi=n,lo=n-1;if(lo>=0){
        const x=f("f"+(++serial),scope,lo,hi),old=faults.get(scope);
        const expected=old===undefined||hi<=old;
        ok(p.add(x,t(n))===expected);if(expected)ledger.push({...x,hiNum:hi});
      }}
      if(n>=100&&n<800&&rand(17)===0){
        const scope=scopes[rand(5)],e=n-rand(100),old=faults.get(scope);
        faults.set(scope,old===undefined?e:Math.min(old,e));p.fault(scope,t(e),t(n));
        if(!firstFault.has(scope))firstFault.set(scope,[]);
        firstFault.get(scope).push({e,n});
      }
      const snap=p.snapshot(t(n));
      const expected=ledger.filter(x=>x.hiNum+200>n&&(!faults.has(x.scope)||x.hiNum<=faults.get(x.scope))).map(x=>x.id).sort();
      ok(snap.items.map(x=>x.id).sort().join()===expected.join());peak=Math.max(peak,p.size());
      packets++;if(rand(4)===0)dropped++;else {queue.push({at:n+10*rand(10),snap});if(rand(5)===0){queue.push({at:n+10*rand(10),snap});duplicate++}}
      const due=queue.filter(q=>q.at===n);for(const q of due.reverse()){c.receive(q.snap,t(n));for(const x of q.snap.items)naive.set(x.id,x)}
      v=c.view(t(n));views++;
      const invalid=x=>faults.has(x.scope)&&time(x.hi)>time(t(faults.get(x.scope)));
      if(v.items.some(invalid))staleViews++;
      if([...naive.values()].some(invalid))naiveStaleViews++;
      for(const x of v.items){
        ok(time(x.expires)>time(t(n)));if(invalid(x)){
          const known=firstFault.get(x.scope).find(g=>time(x.hi)>time(t(g.e)));
          const age=n-known.n;ok(age<50);maxStaleAge=Math.max(maxStaleAge,age);
        }
      }
      ok(!v.physical_acceptance&&!v.fusion_enabled);ok(p.size()<=64);
    }
  }
  return {seed,checks,trials:500,views,packets,dropped,duplicate,peak_active_items:peak,views_with_revoked_evidence:staleViews,naive_upsert_views_with_revoked_evidence:naiveStaleViews,max_stale_age_fixture_units:maxStaleAge,lease_fixture_units:50,notes:"Synthetic common-clock network stress test; 10-unit observation grid; not measured latency or physical acceptance."};
}

console.log(JSON.stringify(experiment(),null,2));

/* Expected result:
{
  "seed": 6121115,
  "checks": 429923,
  "trials": 500,
  "views": 50000,
  "packets": 50000,
  "dropped": 12306,
  "duplicate": 7577,
  "peak_active_items": 19,
  "views_with_revoked_evidence": 854,
  "naive_upsert_views_with_revoked_evidence": 22967,
  "max_stale_age_fixture_units": 30,
  "lease_fixture_units": 50,
  "notes": "Synthetic common-clock network stress test; 10-unit observation grid; not measured latency or physical acceptance."
}
*/
