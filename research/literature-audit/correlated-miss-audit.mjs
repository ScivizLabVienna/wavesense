// Synthetic diagnostic; no physical radar observations. Run: node research/literature-audit/correlated-miss-audit.mjs
function audit(){
  const seed=2026121013; let state=seed, checks=0;
  const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296;};
  const check=(v,m)=>{if(!v)throw Error(m);checks++;};
  const layouts=[{name:"A",good:[.93,.89,.86,.83,.80],bad:[.08,.12,.10,.15,.12],fp:[.06,.08,.05,.07,.09]},
    {name:"B",good:[.88,.83,.91,.77,.85],bad:[.14,.08,.13,.10,.16],fp:[.10,.06,.09,.08,.07]}];
  const pop=x=>{let n=0;for(;x;x&=x-1)n++;return n;};
  function draw(layout,y,mode){
    let h=0;const fade=u()<(mode==="severe_fade"?.45:.20);
    const burst=u()<(mode==="clutter_shift"?.18:0);
    for(let i=0;i<5;i++){
      const bad=mode==="independent_fade"?u()<.20:fade;
      const p=y?(bad?layout.bad[i]:layout.good[i]):(burst?.65:layout.fp[i]);
      if(u()<p)h|=1<<i;
    }
    return h;
  }
  function fit(layout){
    const n=4096, joint=[], marginal=[];
    for(const y of [0,1]){
      const counts=Array(32).fill(1);
      for(let j=0;j<n;j++)counts[draw(layout,y,"nominal")]++;
      const probs=counts.map(c=>c/(n+32));
      joint[y]=probs;
      marginal[y]=Array.from({length:5},(_,i)=>probs.reduce((s,p,k)=>s+((k&(1<<i))?p:0),0));
      check(Math.abs(probs.reduce((a,b)=>a+b,0)-1)<1e-12,"joint normalization");
    }
    return {joint,marginal};
  }
  function likelihood(model,y,mask,hit,kind){
    if(kind==="joint")return model.joint[y].reduce((s,p,k)=>s+((k&mask)===hit?p:0),0);
    let p=1;
    for(let i=0;i<5;i++)if(mask&(1<<i))p*=hit&(1<<i)?model.marginal[y][i]:1-model.marginal[y][i];
    return p;
  }
  function predict(model,mask,hit,kind){
    check((hit&mask)===hit,"only valid hits");
    if(kind==="invalid_as_miss")mask=31;
    const a=likelihood(model,0,mask,hit,kind), b=likelihood(model,1,mask,hit,kind);
    const p=b/(a+b);check(Number.isFinite(p)&&p>0&&p<1,"valid posterior");return p;
  }
  const metrics=()=>({n:0,loss:0,brier:0,present:0,absent:0,false_absence:0,false_presence:0,all_valid_miss_present:0,all_valid_miss_false_absence:0,all_invalid:0,all_invalid_mean:0,confident:0,wrong_confident:0});
  function add(m,y,mask,hit,p){
    m.n++;m.loss-=Math.log(y?p:1-p);m.brier+=(p-y)**2;
    m.present+=y;m.absent+=1-y;
    if(y&&p<.1)m.false_absence++;
    if(!y&&p>.9)m.false_presence++;
    if(y&&mask===31&&hit===0){m.all_valid_miss_present++;if(p<.1)m.all_valid_miss_false_absence++;}
    if(mask===0){m.all_invalid++;m.all_invalid_mean+=p;}
    if(p<.1||p>.9){m.confident++;if((p>.9)!==Boolean(y))m.wrong_confident++;}
  }
  const kinds=["independent","joint","invalid_as_miss"], results=[], calibrations=[];
  for(const layout of layouts){
    const model=fit(layout);
    for(const y of [0,1])for(let mask=0;mask<32;mask++)for(const kind of ["joint","independent"]){
      let sum=0;for(let h=0;h<32;h++)if((h&mask)===h)sum+=likelihood(model,y,mask,h,kind);
      check(Math.abs(sum-1)<1e-12,"marginalized likelihood normalization");
    }
    for(const k of ["joint","independent"])check(Math.abs(predict(model,0,0,k)-.5)<1e-12,"no evidence preserves prior");
    calibrations.push({layout:layout.name,marginal:model.marginal,all_miss_posterior:Object.fromEntries(kinds.map(k=>[k,predict(model,31,0,k)])),no_packet_posterior:Object.fromEntries(kinds.map(k=>[k,predict(model,0,0,k)]))});
    for(const mode of ["nominal","independent_fade","severe_fade","clutter_shift"]){
      const accum=Object.fromEntries(kinds.map(k=>[k,metrics()]));let totalValid=0;
      for(const y of [0,1])for(let j=0;j<1024;j++){
        const full=draw(layout,y,mode);let mask=0;
        if(u()>=.05)for(let i=0;i<5;i++)if(u()>=.12)mask|=1<<i;
        const h=full&mask;totalValid+=pop(mask);
        for(const k of kinds)add(accum[k],y,mask,h,predict(model,mask,h,k));
      }
      const scores=Object.fromEntries(kinds.map(k=>{const m=accum[k];return [k,{...m,loss:m.loss/m.n,brier:m.brier/m.n,all_invalid_mean:m.all_invalid_mean/m.all_invalid}];}));
      check(kinds.every(k=>scores[k].n===2048&&scores[k].present===1024),"paired count");
      results.push({layout:layout.name,mode,valid_receiver_flags:totalValid,scores});
    }
  }
  return {seed,checks,calibration_windows:16384,test_windows:16384,description:"Synthetic known candidate existence only; two receiver response profiles, separate calibration per profile. No RD tensors, geometry, hardware or tracking.",calibrations,results};
}
console.log(JSON.stringify(audit(),null,2));
