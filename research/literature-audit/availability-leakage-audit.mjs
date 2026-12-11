// Synthetic HMM availability audit; no physical radar data. See accompanying report.
function audit(){
 const seed=26121112,N=600,T=60,flip=.06,base=[.1,.75],modes={matched:base,independent:[.425,.425],reversed:[.75,.1]};
 let rng=seed,assertions=0;
 const u=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return(rng+.5)/4294967296};
 const check=(c)=>{if(!c)throw Error("invariant");assertions++};
 const likelihood=(row,s,mask,useValue=true)=>{let l=row.missing?mask[s]:1-mask[s];if(!row.missing&&useValue)for(const y of row.bits)l*=y===s?.65:.35;return l};
 const update=(p,l0,l1)=>p*l1/((1-p)*l0+p*l1);
 const predict=p=>flip+(1-2*flip)*p;
 function filter(rows,mask){let p=.5;return rows.map((r,t)=>{if(t)p=predict(p);p=update(p,likelihood(r,0,mask),likelihood(r,1,mask));return p})}
 // Retrospective mask-only smoothing: explicitly uses future masks, never future bit values.
 function futureMask(p,rows,t,mask){let a=1,b=1;for(let j=Math.min(t+3,rows.length-1);j>t;j--){const x=a*likelihood(rows[j],0,mask,false),y=b*likelihood(rows[j],1,mask,false);a=(1-flip)*x+flip*y;b=flip*x+(1-flip)*y}return update(p,a,b)}
 const init=()=>({n:0,loss:0,brier:0,wrong:0,conf:0,confWrong:0,gapN:0,gapWrong:0,gapConf:0,gapConfWrong:0});
 function score(a,p,s,gap){check(Number.isFinite(p)&&p>=0&&p<=1);const wrong=+(+(p>=.5)!==s),conf=+(p>=.9||p<=.1);a.n++;a.loss-=Math.log(Math.max(1e-12,s?p:1-p));a.brier+=(p-s)**2;a.wrong+=wrong;a.conf+=conf;a.confWrong+=wrong*conf;if(gap){a.gapN++;a.gapWrong+=wrong;a.gapConf+=conf;a.gapConfWrong+=wrong*conf}}
 const result={};let oraclePrefixChanges=0;
 for(const [name,actual] of Object.entries(modes)){
  const acc=Object.fromEntries(["ignore_mask","causal_mask","future_mask_oracle","true_mask_reference"].map(k=>[k,init()]));
  for(let n=0;n<N;n++){
   let s=+(u()<.5);const rows=[];
   for(let t=0;t<T;t++){if(t&&u()<flip)s=1-s;const missing=u()<actual[s];const bits=Array.from({length:5},()=>u()<.65?s:1-s);rows.push({s,missing,bits:missing?[]:bits})}
   const ig=filter(rows,modes.independent),ca=filter(rows,base),ref=filter(rows,actual);
   // Counterfactual suffix: same first 30 rows, flip only the next three availability bits.
   const cut=29,alt=rows.map((r,i)=>i>cut&&i<=cut+3?{...r,missing:!r.missing,bits:r.missing?[0,0,0,0,0]:[]}:r);
   const altCa=filter(alt,base),prefix=filter(rows.slice(0,cut+1),base);
   for(let i=0;i<=cut;i++)check(ca[i]===altCa[i]&&ca[i]===prefix[i]);
   if(Math.abs(futureMask(ca[cut],rows,cut,base)-futureMask(altCa[cut],alt,cut,base))>1e-12)oraclePrefixChanges++;
   for(let t=0;t<T;t++){const r=rows[t];score(acc.ignore_mask,ig[t],r.s,r.missing);score(acc.causal_mask,ca[t],r.s,r.missing);score(acc.future_mask_oracle,futureMask(ca[t],rows,t,base),r.s,r.missing);score(acc.true_mask_reference,ref[t],r.s,r.missing)}
  }
  result[name]=Object.fromEntries(Object.entries(acc).map(([k,a])=>[k,{...a,error:a.wrong/a.n,mean_log_loss:a.loss/a.n,mean_brier:a.brier/a.n,gap_error:a.gapWrong/a.gapN,gap_confident_wrong_all_gap_frames:a.gapConfWrong/a.gapN,gap_confident_coverage:a.gapConf/a.gapN}]));
 }
 check(oraclePrefixChanges>0);check(result.matched.causal_mask.mean_log_loss<result.matched.ignore_mask.mean_log_loss);check(result.reversed.causal_mask.mean_log_loss>result.reversed.ignore_mask.mean_log_loss);
 return {seed,sessions_per_regime:N,frames_per_session:T,transition_flip:flip,bit_accuracy:.65,assumed_missing_probability:base,actual_missing_probability:modes,oracle_lookahead_frames:3,oracle_prefix_changes:oraclePrefixChanges,prefix_tests:3*N,assertions,result};
}
console.log(JSON.stringify(audit(),null,2));
