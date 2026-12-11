// Synthetic candidate-level signed power residuals; not measured radar data.
function experiment() {
  const seed=2026121101, K=8, Q=64, sigma=.30, N=400;
  let state=seed, checks=0;
  const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296};
  const normal=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
  const check=(v,m)=>{if(!v)throw Error(m);checks++};
  const lse=a=>{const m=Math.max(...a);return m+Math.log(a.reduce((s,x)=>s+Math.exp(x-m),0))};
  const lme=a=>lse(a)-Math.log(a.length);
  const phase=()=>2*Math.PI*rand();
  const profiles=[
    {b:[.7,.9,1.1,1.2,.8],a:[.5,.65,.6,.75,.55]},
    {b:[1.2,.8,1.0,.7,1.1],a:[.75,.45,.55,.65,.6]}
  ];
  const methods=['positive_mean','absolute_mean','iid_phase','locked_phase','mixture_phase'];
  const cases=['empty','iid','locked','block','weak_locked','clutter_removal','hidden_null'];
  function gen(p,mode) {
    return p.b.map((b,i)=>{
      const a=p.a[i]*(mode==='weak_locked'?.35:1);
      const fixed=phase(), second=phase();
      return Array.from({length:K},(_,t)=>{
        let phi=mode==='iid'?phase():mode==='block'&&t>=K/2?second:fixed;
        if(mode==='hidden_null')phi=Math.acos(-a/(2*b));
        const mu=mode==='empty'?0:mode==='clutter_removal'?-.75*b*b:a*a+2*a*b*Math.cos(phi);
        return mu+sigma*normal();
      });
    });
  }
  function score(p,obs,q=Q) {
    let pos=0,abs=0,iid=0,locked=0,mix=0;
    for(let i=0;i<obs.length;i++){
      const y=obs[i],b=p.b[i],a=p.a[i],mean=y.reduce((s,x)=>s+x,0)/K;
      const means=Array.from({length:q},(_,j)=>a*a+2*a*b*Math.cos(2*Math.PI*(j+.5)/q));
      const ll=y.map(x=>means.map(mu=>(2*x*mu-mu*mu)/(2*sigma*sigma)));
      const li=ll.reduce((s,row)=>s+lme(row),0);
      const lf=lme(means.map((_,j)=>ll.reduce((s,row)=>s+row[j],0)));
      const lm=lme([li,lf]);
      check(lm>=Math.min(li,lf)-1e-10&&lm<=Math.max(li,lf)+1e-10,'mixture bounds');
      pos+=mean;abs+=Math.abs(mean);iid+=li;locked+=lf;mix+=lm;
    }
    const out=[pos,abs,iid,locked,mix];
    check(out.every(Number.isFinite),'finite scores');return out;
  }
  const output=[];
  for(const p of profiles){
    const cal=Array.from({length:N},()=>score(p,gen(p,'empty')));
    const thresholds=methods.map((_,j)=>cal.map(x=>x[j]).sort((a,b)=>a-b)[Math.ceil(.95*N)-1]);
    const metrics={};
    for(const mode of cases){
      const truth=!['empty','clutter_removal'].includes(mode);
      const counts=methods.map(()=>({detections:0,logloss:0,brier:0,confident_wrong:0}));
      for(let n=0;n<N;n++){
        const s=score(p,gen(p,mode));
        s.forEach((v,j)=>{
          const c=counts[j];c.detections+=+(v>thresholds[j]);
          if(j>=2){
            const prob=1/(1+Math.exp(-v));
            c.logloss+=Math.max(v,0)+Math.log1p(Math.exp(-Math.abs(v)))-(truth?v:0);
            c.brier+=(prob-Number(truth))**2;
            c.confident_wrong+=+(truth?prob<.1:prob>.9);
          }
        });
      }
      metrics[mode]=Object.fromEntries(methods.map((m,j)=>[m,{detections:counts[j].detections,...(j>=2?{mean_logloss:counts[j].logloss/N,brier:counts[j].brier/N,confident_wrong:counts[j].confident_wrong}:{})}]));
    }
    // Same additive Gaussian observations for exact hidden-null and empty hypotheses.
    for(let i=0;i<5;i++)check(Math.abs(p.a[i]**2+2*p.a[i]*p.b[i]*Math.cos(Math.acos(-p.a[i]/(2*p.b[i]))))<1e-12,'null equivalence');
    const probe=gen(p,'locked'), coarse=score(p,probe), fine=score(p,probe,256);
    output.push({thresholds:Object.fromEntries(methods.map((m,j)=>[m,thresholds[j]])),metrics,quadrature_probe_abs_delta:coarse.map((v,j)=>Math.abs(v-fine[j]))});
  }
  return {seed,checks,frames_per_window:K,phase_quadrature:Q,noise_sd:sigma,calibration_windows:2*N,test_windows:2*N*cases.length,profiles:output};
}
console.log(JSON.stringify(experiment(),null,2));
