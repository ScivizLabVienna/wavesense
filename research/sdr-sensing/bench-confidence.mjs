/*
Calibration confidence planning, 2026-12-11. Host-only; no radio commands.
Main reviewed: 0e0b8c44c825c907d722a314da9c2ce59f094e4b (README, HANDOVER SDR section,
docs/research.md, acquisition-calibration.md, experiment-log.md, experiments/sdr-reference.mjs).
SDR starting head 36089ac8b8461260852162b6d1166423fc07feae; reviewed branch README,
bench-acceptance.mjs, reference-timing-gate-audit.md, fixed-gain-challenge-audit.md.
Upstream gain caveat rechecked:
https://github.com/cyber-murmel/zsdr/blob/25f7c167bd8878c2453559e6fe7dffbefbfb4339/doc/radio/gain.md#lost-forced-gain
Prior gain loss was observed under link traffic, not this RX-only system.
Primary statistical source: Clopper & Pearson, Biometrika 26(4), 404-413 (1934),
https://doi.org/10.1093/biomet/26.4.404 ; inspected original p.406 binomial-tail construction
via https://dornsife.usc.edu/sergey-lototsky/wp-content/uploads/sites/211/2025/06/Clopper-Pearson-Original.pdf
One-sided exact binomial upper limit solves P_p(X <= k)=alpha; zero failures
gives 1-alpha^(1/n). Bonferroni union bound (30 predeclared endpoints) does not
require independence across endpoints, but each endpoint requires independent
identically distributed episode outcomes (or separately justified sampling model).
Grid tests check selected probabilities, not proof; tail inversion gives the
theoretical conservative bound under its assumptions.

Plan two episode-level endpoints in each of 5 board x 3 truth-condition cells:
(1) any incorrect definitive tile, (2) any incorrect definitive tile OR <80%
correct tiles including unknown/missing in denominator. Second endpoint matches
the earlier illustrative numerical session gate. These are episode event rates,
NOT per-tile or per-second failure rates. Predeclare episode duration, truth,
sampling population, randomization, independence justification, target rates
and total sample count before holdout. Never infer independence from a gap
alone or estimate it by treating overlapping windows as independent. Group
repetitions sharing a persistent gain state, source sequence, restart, clock
calibration, day or batch into a single independent unit if needed; if independent
units cannot be established, report descriptive results only. Cross-board
shared illumination may correlate endpoints; Bonferroni still applies if each
cell's episode assumptions hold. No pooling boards or conditions to increase n.
Do not reset away slow gain faults: supplement independently randomized trials
with long uninterrupted runs spanning operating temperatures, gain refresh,
USB loads and relevant durations. These need a separately declared endpoint;
the present 2 s example cannot certify long-run reliability. No repeated-peeking
or optional stopping with these fixed-n bounds. Multiple operating configurations
or added endpoints require a new multiplicity budget. Missing whole episodes
must not disappear: count as quality failure, and report unknown truth separately;
if wrong status is not independently observable, do not claim a wrong-rate bound.

Reproduce: node research/sdr-sensing/bench-confidence.mjs
Seed 6121112; exact probability and Monte Carlo counterexample. Executed exact
experiment function twice in JS runtime, identical output. Node CLI not tested
independently in this run. Output is a design calculation, not physical evidence.
The planning table assumes zero events for EACH endpoint; observed failures
require general tail inversion and may require redesign, not post-hoc extra trials.
Targets and 80% quality, 2 s capture/10 s guard are proposed planning examples,
not validated requirements. Parallel timing assumes all five boards can share
valid independently randomized episodes; no throughput measurement.
No hardware connected, no raw recordings, no experimental TX, no fusion,
no radar protocol change, no main or other branch edits.
*/
function experiment(){
  const alpha=.05/30; // 5 receivers x 3 conditions x 2 one-sided endpoints
  let checks=0;
  const assert=(b)=>{checks++;if(!b)throw Error("check "+checks)};
  const round=x=>+x.toFixed(9);
  // Binomial lower tail via log probabilities, no factorial overflow.
  function cdf(k,n,p){
    if(k<0)return 0;if(k>=n||p===0)return 1;if(p===1)return 0;
    let logp=n*Math.log1p(-p), sum=Math.exp(logp);
    for(let i=1;i<=k;i++){
      logp+=Math.log(n-i+1)-Math.log(i)+Math.log(p)-Math.log1p(-p);
      sum+=Math.exp(logp);
    }
    return Math.min(1,sum);
  }
  function upper(k,n,a=alpha){
    if(!Number.isInteger(n)||n<1||n>10000||!Number.isInteger(k)||k<0||k>n||!(a>0&&a<1))throw Error("invalid binomial arguments");
    if(k===n)return 1;
    if(k===0)return -Math.expm1(Math.log(a)/n);
    let lo=0,hi=1;
    for(let i=0;i<60;i++){
      const p=(lo+hi)/2;
      if(cdf(k,n,p)>a)lo=p;else hi=p;
    }
    return hi;
  }
  function zeroN(target){
    let n=Math.ceil(Math.log(alpha)/Math.log1p(-target));
    while(upper(0,n)>target)n++;
    assert(upper(0,n)<=target&&upper(0,n-1)>target);
    return n;
  }
  // Exact grid coverage of individual upper bounds, including endpoints.
  let worst=0;
  for(let n=1;n<=40;n++){
    const u=Array.from({length:n+1},(_,k)=>upper(k,n));
    for(let k=1;k<=n;k++)assert(u[k]>=u[k-1]);
    for(let j=0;j<=100;j++){
      const p=j/100;let k=-1;
      while(k+1<=n&&u[k+1]<p)k++;
      const miss=cdf(k,n,p);
      worst=Math.max(worst,miss);
      assert(miss<=alpha+1e-12);
    }
  }
  const planning=[.10,.05,.02,.01,.005].map(target=>{
    const n=zeroN(target);
    return {target,episodes_per_receiver_condition:n,upper_zero:round(upper(0,n)),receiver_episodes:15*n,serial_hours:round(15*n*12/3600),parallel_five_hours_conditional:round(3*n*12/3600)};
  });
  const n=7, tiles=100, p=.05, seed=6121112, trials=100000;
  let state=seed, allClear=0;
  for(let j=0;j<trials;j++){
    let bad=false;
    for(let i=0;i<n;i++){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      if((state+.5)/4294967296<p)bad=true;
    }
    if(!bad)allClear++;
  }
  const trueProbability=(1-p)**n;
  assert(Math.abs(allClear/trials-trueProbability)<.006);
  assert(upper(0,n*tiles)<.01&&upper(0,n)>.01);
  const oldFixture={sessions_per_cell:2,tiles_per_cell:200,zero_wrong_episode_upper:round(upper(0,2)),invalid_iid_tile_upper:round(upper(0,200))};
  // Separate endpoints: wrong episode, or episode fails quality (wrong OR <80% correct).
  // Unknown/missing tiles count against the quality endpoint.
  const examples=[{correct:85,wrong:0,expected:100},{correct:79,wrong:0,expected:100},{correct:99,wrong:1,expected:100},{correct:0,wrong:0,expected:100}].map(x=>({...x,wrong_episode:x.wrong>0,quality_failure:x.wrong>0||x.correct*5<x.expected*4}));
  assert(!examples[0].quality_failure&&examples.slice(1).every(x=>x.quality_failure));
  return {checks,alpha_per_endpoint:alpha,familywise_confidence:.95,coverage_grid:{n_max:40,p_step:.01,max_miss:round(worst)},planning,old_fixture:oldFixture,correlated_counterexample:{seed,trials,episodes:n,tiles_per_episode:tiles,true_bad_episode_probability:p,zero_bad_trials:allClear,observed_zero_fraction:round(allClear/trials),exact_zero_fraction:round(trueProbability),invalid_tile_upper:round(upper(0,n*tiles)),episode_upper:round(upper(0,n)),valid_episode_upper_with_one_bad:round(upper(1,n))},examples,notes:"Synthetic independent episodes with perfectly correlated tiles within each episode. No physical independence established. Duration assumes 2 s observation + 10 s guard per episode, excludes setup, fit, retuning and verification; guard is illustrative, not sufficient proof of independence. Fusion disabled."};
}
console.log(JSON.stringify(experiment(),null,2));
