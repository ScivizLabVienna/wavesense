// Original synthetic snapshot schedule diagnostic; no hardware I/O.
function experiment() {
  const seed=6121109, fs=16000000, W=1404, P=Math.round(W/(204000/fs));
  const L=1176, D=64, repeats=100, trials=10000;
  let state=seed, checks=0;
  function check(ok){if(!ok)throw Error("assertion "+checks); checks++;}
  function pick(n){state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state*n/4294967296);}
  function overlap(a,b,c,d){return a<d&&c<b;}
  function periodicHit(phase,e){return phase<W||phase+e>P;}
  const rows=[];
  for(const us of [10,100,1000,5000,20000]){
    const e=us*fs/1e6;
    let hits=0;
    for(let phase=0;phase<P;phase++){
      const expected=overlap(phase,phase+e,0,W)||overlap(phase,phase+e,P,P+W);
      check(periodicHit(phase,e)===expected);hits+=expected;
    }
    const p=Math.min(1,(W+e-1)/P);
    check(Math.abs(hits/P-p)<1e-12);
    const row={duration_us:us,periodic_hit_probability:p,periodic_miss_all_100_phase_locked:1-p,
      independent_uniform_phase_miss_all_100:(1-p)**repeats};
    if(e<P-2*W-10000){
      const start=10000;
      let jitterHits=0;
      for(let s=0;s<=P-W;s++)jitterHits+=overlap(start,start+e,s,s+W);
      const q=jitterHits/(P-W+1);
      check(jitterHits===W+e-1);
      let missedPeriodic=0,missedJitter=0;
      for(let t=0;t<trials;t++){
        const phase=pick(P);
        missedPeriodic+=!periodicHit(phase,e);
        let hit=false;
        for(let r=0;r<repeats;r++){
          const s=pick(P-W+1);
          hit=overlap(start,start+e,s,s+W)||hit;
        }
        missedJitter+=!hit;
      }
      const expectedMiss=(1-q)**repeats;
      check(Math.abs(missedPeriodic/trials-(1-p))<0.025);
      check(Math.abs(missedJitter/trials-expectedMiss)<0.025);
      Object.assign(row,{jitter_single_hit_probability:q,jitter_miss_all_100_exact:expectedMiss,
        periodic_miss_all_100_mc:missedPeriodic/trials,jitter_miss_all_100_mc:missedJitter/trials});
    }
    rows.push(row);
  }
  // Hypothetical transfer of previous FIR support to separately captured raw words.
  // End-exclusive output index, arbitrary alignment of snapshot start on D grid.
  let nsum=0,nmin=Infinity,nmax=0;
  for(let phase=0;phase<D;phase++){
    let count=0, brute=0;
    for(let end=0;end<=W;end++){
      if((phase+end)%D===0&&end>=L)count++;
      if((phase+end)%D===0){
        let contained=true;
        for(let k=end-L;k<end;k++)if(k<0||k>=W){contained=false;break;}
        brute+=contained;
      }
    }
    check(count===brute);
    check(count===Math.floor((phase+W)/D)-Math.floor((phase+L-1)/D));
    nsum+=count;nmin=Math.min(nmin,count);nmax=Math.max(nmax,count);
  }
  check(nmin===3&&nmax===4);
  return {seed,fs_hz:fs,snapshot_words:W,period_words:P,snapshot_us:W/fs*1e6,
    period_ms:P/fs*1000,sample_time_coverage:W/P,repeats,trials_per_short_duration:trials,
    rows, hypothetical_fir:{support_words:L,decimation:D,min_outputs:nmin,max_outputs:nmax,
      mean_outputs:nsum/D,output_grid_coverage:(nsum/D)*D/P},
    assertions:checks,notes:"Synthetic schedule; upstream example average rate only. No actual periodicity, randomized firmware scheduling, gain observability, simultaneous ring/snapshot operation, or event detection capability established. Perfect event recognition conditional on any overlap is optimistic."};
}
console.log(JSON.stringify(experiment(),null,2));
