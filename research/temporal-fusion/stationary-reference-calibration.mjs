// Iteration 17: causal stationary-reference calibration. Synthetic signed residual power; no physical data.
// Reproduce: node research/temporal-fusion/stationary-reference-calibration.mjs
function experiment(){
  const R=16,D=20,dr=.7,dv=.2,dt=.25,F=40,reps=8,noise=.025,refs=[2,5],zero=9.5, maxAge=4, rangeAgreement=.14, dopplerAgreement=.045, motionThreshold=.075;
  const modes=["still","slow01","slow025","offsetStill","driftSlow","oneContam","bothContam","missing","stepMissing","weakRef","empty","receiverDrop"];
  let assertions=0,tensors=0,masked=0;
  function ok(x,m){assertions++;if(!x)throw Error(m)}
  function rng(seed){let s=seed;const u=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)+.5)/4294967296;return{u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}}
  function add(a,r,d,amp){for(let j=Math.max(0,Math.floor(r)-3);j<=Math.min(R-1,Math.ceil(r)+3);j++)for(let k=Math.max(0,Math.floor(d)-3);k<=Math.min(D-1,Math.ceil(d)+3);k++)a[j*D+k]+=amp*Math.exp(-.5*((j-r)**2/.58**2+(k-d)**2/.78**2))}
  function peak(a,lo,hi){
    if(!a)return null;
    let r=0,d=0,best=-Infinity;
    for(let j=lo;j<=hi;j++)for(let k=1;k<D-1;k++)if(a[j*D+k]>best){best=a[j*D+k];r=j;d=k}
    if(best<.19||r===lo||r===hi||d===1||d===D-2)return null;
    function interp(l,c,h){if(Math.min(l,c,h)<=0)return null;let x=Math.log(l),y=Math.log(c),z=Math.log(h),den=x-2*y+z;if(den>=-.15)return null;let off=.5*(x-z)/den;return Math.abs(off)<=.5?off:null}
    let ro=interp(a[(r-1)*D+d],best,a[(r+1)*D+d]),vo=interp(a[r*D+d-1],best,a[r*D+d+1]);
    return ro===null||vo===null?null:{r:(r+ro+.5)*dr,v:(d+vo-zero)*dv};
  }
  function reference(a,idx){let p=peak(a,idx-1,idx+1);return p&&{r:p.r-(idx+.5)*dr,v:p.v}}
  function agree(a,b){return !!(a&&b&&Math.abs(a.r-b.r)<=rangeAgreement&&Math.abs(a.v-b.v)<=dopplerAgreement)}
  function average(a,b){return{r:(a.r+b.r)/2,v:(a.v+b.v)/2}}
  function update(a,b,old,f){
    if(agree(a,b))return{fresh:{...average(a,b),f},held:{...average(a,b),f}};
    // Any two present but disagreeing refs, or a surviving reference inconsistent
    // with the previous estimate, invalidate the held estimate immediately.
    if(a&&b||old&&[a,b].some(x=>x&&!agree(x,old)))return{fresh:null,held:null};
    return{fresh:null,held:old&&f-old.f<=maxAge?old:null};
  }
  const methods=["uncorrected","single","dualFresh","dualHeld"];
  function metric(){return{opportunities:0,available:0,moving:0,stationary:0,tp:0,fp:0,fn:0,tn:0,unavailableMoving:0,unavailableStationary:0,emptyFalsePresence:0,matched:0,rangeSE:0,velocitySE:0,biasSE:0,biasN:0}}
  const results=Object.fromEntries(modes.map(m=>[m,Object.fromEntries(methods.map(k=>[k,metric()]))])),seeds=[];
  for(let mi=0;mi<modes.length;mi++)for(let rep=0;rep<reps;rep++){
    const mode=modes[mi],seed=9317009+1009*mi+37*rep,rand=rng(seed),old=Array(5).fill(null),phase=rand.u()*2*Math.PI;
    const offsets=Array.from({length:5},()=>({r:.08*rand.n(),v:.025*rand.n(),s:(rand.u()-.5)*.035}));
    seeds.push({mode,rep,seed});
    for(let f=0;f<F;f++)for(let i=0;i<5;i++){
      const t=f*dt,o=offsets[i],moving=["slow01","slow025","driftSlow","missing","weakRef","receiverDrop"].includes(mode),speed=mode==="slow025"?.25:.1;
      const velocity=moving?speed*Math.cos(phase+i*2*Math.PI/5):0, truthR=7.65+velocity*(t-(F-1)*dt/2)+.18*Math.sin(i+phase);
      // Common range/Doppler offsets are deliberately engineered, not hardware statistics.
      let rb=o.r+o.s*t,db=o.v+.012*Math.sin(.4*t+i);
      if(["offsetStill","driftSlow","stepMissing"].includes(mode)){rb+=.12*Math.sin(.3*t+i);db+=.16*Math.cos(phase+i*2*Math.PI/5)}
      if(mode==="stepMissing"&&f>=18)db+=.19;
      const outage=f>=18&&f<24,missing=(mode==="missing"||mode==="stepMissing")&&outage;
      const a=Array.from({length:R*D},()=>noise*rand.n());tensors++;
      for(let j=0;j<2;j++){
        if(missing&&(mode==="stepMissing"||j===0))continue;
        let c=0;
        if(outage&&(mode==="bothContam"||mode==="oneContam"&&j===0))c=.20;
        // A wrong return replaces the reference in its gate (e.g. occlusion/moving clutter).
        add(a,refs[j]+rb/dr,zero+(db+c)/dv,(mode==="weakRef"&&j===1?.13:1.0)*(.8+.4*rand.u()));
      }
      if(mode!=="empty")add(a,truthR/dr-.5+rb/dr,zero+(velocity+db)/dv,.65+.35*rand.u());
      const packet=mode==="receiverDrop"&&outage&&i<2?null:a;if(!packet)masked++;
      const x=reference(packet,refs[0]),y=reference(packet,refs[1]),u=update(x,y,old[i],f);old[i]=u.held;
      const target=peak(packet,7,14), corrections={uncorrected:{r:0,v:0},single:x,dualFresh:u.fresh,dualHeld:u.held};
      ok(!u.fresh||agree(x,y),"fresh requires two agreeing references");
      ok(!u.held||f-u.held.f<=maxAge,"bounded age");
      ok(!u.held||u.held.f<=f,"causal");
      for(const k of methods){const m=results[mode][k],c=corrections[k],positiveTruth=mode!=="empty"&&Math.abs(velocity)>=motionThreshold;
        m.opportunities++;m.moving+=+positiveTruth;m.stationary+=+(mode!=="empty"&&!positiveTruth);
        if(c&&packet){m.biasSE+=(c.v-db)**2;m.biasN++}
        if(!c||!target){m.unavailableMoving+=+positiveTruth;m.unavailableStationary+=+(mode!=="empty"&&!positiveTruth);if(positiveTruth)m.fn++;continue}
        m.available++;if(mode==="empty"){m.emptyFalsePresence++;continue}
        const r=target.r-c.r,v=target.v-c.v,yes=Math.abs(v)>=motionThreshold;
        m.matched++;m.rangeSE+=(r-truthR)**2;m.velocitySE+=(v-velocity)**2;
        if(positiveTruth){if(yes)m.tp++;else m.fn++}else{if(yes)m.fp++;else m.tn++}
      }
    }
  }
  let ideal=Array(R*D).fill(0);add(ideal,2+.12/dr,zero+.09/dv,1);let p=reference(ideal,2);ok(p&&Math.abs(p.r-.12)<1e-10&&Math.abs(p.v-.09)<1e-10,"exact log Gaussian center");
  const aa={r:.1,v:.02},bb={r:.11,v:.03};let q=update(aa,bb,null,0);ok(q.fresh&&q.held.f===0,"agreement");ok(update(null,null,q.held,4).held,"bounded coast");ok(!update(null,null,q.held,5).held,"expiry");ok(!update(aa,{r:.1,v:.3},q.held,1).held,"disagreement invalidates");ok(!update({r:.1,v:.3},null,q.held,1).held,"single conflicting reference invalidates");ok(update({r:.1,v:.2},{r:.1,v:.2},null,0).fresh,"shared contamination indistinguishable");
  for(const m of Object.values(results))for(const x of Object.values(m)){ok(x.tp+x.fn===x.moving,"motion count");ok(x.fp+x.tn+x.unavailableStationary===x.stationary,"negative count");ok(x.matched+x.emptyFalsePresence===x.available,"available count");x.rangeRMSE=x.matched?Math.sqrt(x.rangeSE/x.matched):null;x.velocityRMSE=x.matched?Math.sqrt(x.velocitySE/x.matched):null;x.biasRMSE=x.biasN?Math.sqrt(x.biasSE/x.biasN):null;x.motionRecall=x.moving?x.tp/x.moving:null;x.motionPrecision=x.tp+x.fp?x.tp/(x.tp+x.fp):null;}
  return{scope:"synthetic per-receiver stationary-reference calibration, not tracker or human classification",parameters:{R,D,dr,dv,dt,F,reps,noise,refs,zero,maxAge,rangeAgreement,dopplerAgreement,motionThreshold,seedRule:"9317009+1009*modeIndex+37*rep",outage:"frames 18..23 inclusive",targetGate:[7,14]},scenes:seeds.length,tensors,masked,assertions,seeds,results};
}
console.log(JSON.stringify(experiment(),null,2));
