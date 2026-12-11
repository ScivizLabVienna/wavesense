// Synthetic finite-population design diagnostic; no radar measurements.
function run() {
  const seed = 2026121103, repetitions = 10000, S = 100, W = 40, budget = 100;
  let state = seed, assertions = 0;
  const check = (v, msg) => { if (!v) throw Error(msg); assertions++; };
  const rand = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return (state + .5) / 4294967296; };
  function choose(n,k) {
    if (k < 0 || k > n) return 0;
    k = Math.min(k,n-k); let c = 1;
    for (let i=1;i<=k;i++) c *= (n-k+i)/i;
    return c;
  }
  function zero(N,K,n) {
    if (n > N-K) return 0;
    let p=1;
    for (let i=0;i<n;i++) p *= (N-K-i)/(N-i);
    return p;
  }
  // K failing sessions, each containing exactly E erroneous windows.
  function clusterZero(K,E,m,n) {
    let p=0, sum=0; const q=zero(W,E,n);
    for (let j=0;j<=Math.min(K,m);j++) {
      const h=choose(K,j)*choose(S-K,m-j)/choose(S,m);
      p += h*q**j; sum += h;
    }
    check(Math.abs(sum-1)<1e-12,'hypergeometric normalization');
    return p;
  }
  // Sequential draws without replacement: only simulate whether a draw hits a defect.
  function hit(N,K,n) {
    for (let i=0;i<n;i++) if (rand()<K/(N-i)) return true;
    return false;
  }
  function clusterHit(K,E,m,n) {
    let remaining=K;
    for (let i=0;i<m;i++) {
      if(rand()<remaining/(S-i)) {
        remaining--;
        if(hit(W,E,n)) return true;
      }
    }
    return false;
  }
  const designs = [[10,10],[20,5],[50,2],[100,1]];
  const scenarios = [[1,40],[5,40],[10,40],[10,10],[25,4],[100,1]];
  const rows=[];
  for(const [K,E] of scenarios) {
    const exact=[zero(S*W,K*E,budget),...designs.map(([m,n])=>clusterZero(K,E,m,n))];
    const empirical=exact.map((p,j)=>{
      let misses=0;
      for(let r=0;r<repetitions;r++) {
        const h=j===0?hit(S*W,K*E,budget):clusterHit(K,E,...designs[j-1]);
        if(!h)misses++;
      }
      const v=misses/repetitions;
      check(Math.abs(v-p)<6*Math.sqrt(p*(1-p)/repetitions)+.002,'MC vs exact');
      return v;
    });
    check(Math.abs(clusterZero(K,E,S,1)-(1-E/W)**K)<1e-12,'all-session identity');
    if(E===W) for(const [m,n] of designs) check(Math.abs(clusterZero(K,E,m,n)-zero(S,K,m))<1e-12,'full-session identity');
    rows.push({failing_sessions:K,errors_each:E,total_errors:K*E,exact_no_error:exact,mc_no_error:empirical});
  }
  // Invert the exact fixed-size no-error test for a 95% upper count (not a future guarantee).
  function upper(N,n,alpha=.05) {
    let k=0;
    while(k<N && zero(N,k+1,n)>alpha) k++;
    check(zero(N,k,n)>alpha && zero(N,k+1,n)<=alpha,'bound inversion');
    return k;
  }
  const uniform_upper=upper(S*W,budget);
  const full_session_upper=[10,20,50].map(m=>({sessions:m,max_failed_sessions:upper(S,m)}));
  check(zero(S*W,0,budget)===1,'zero defects');
  check(zero(S*W,S*W,budget)===0,'all defects');
  check(clusterZero(5,40,100,1)===0,'fully observed session frame');
  return {seed,repetitions,assertions,sessions:S,windows_per_session:W,budget,designs:['uniform windows',...designs.map(([m,n])=>`${m} sessions x ${n} windows`)],rows,uniform_zero_error_upper_count_95:uniform_upper,full_session_failure_upper_counts_95:full_session_upper,notes:'Finite fixed synthetic batch; equal session sizes, independent random sampling within selected sessions, no radar model or general deployment guarantee. Full-session bounds assume all windows fail in affected sessions.'};
}
console.log(JSON.stringify(run(),null,2));
