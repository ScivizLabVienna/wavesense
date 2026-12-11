// Temporal sentinel calibration audit; derived from spacefill-validation.mjs at 3a8aa7b00b0ff7ee0327d10eee95dbace2a079d1.
function run(){
  const seed=2026121153,S=32,T=48,N=128,amp=1.5,noise=.30;
  const nodes=[[0,0,1],[10,0,1],[10,10,1],[0,10,1],[5,0,2.7]],src=[[0,5,1.3],[10,5,2.1]],v=[.55,.25,0];
  const layouts=["jitter","spacefill"],regimes=["nominal","smooth","local","broad_local","hidden_drift","flagged_drift"];
  const methods=["radar","uncorrected","nn","gp","selected","guarded","maxprobe"];
  let checks=0,iqSamples=0,tensors=0,calibrationSessions=0,state=seed;
  const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296},n=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
  const check=(b,m)=>{checks++;if(!b)throw Error(m)};
  const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),sum=a=>a.reduce((s,x)=>s+x,0),sq=x=>x*x;
  const base=(p,j)=>10*Math.log10(.025+src.reduce((s,a)=>s+10**(-.8*Math.exp(-Math.max(0,dist(p,a)+dist(p,nodes[j])-dist(a,nodes[j]))/1.1)),0)/2);
  // Hidden disturbance location varies independently of calibration design.
  const bump=s=>[1+8*((s*0.61803398875+.19)%1),1+8*((s*0.41421356237+.37)%1),1.2];
  function residual(p,j,s,regime,live){
    if(regime==="nominal")return 0;
    const phase=.31*s+.65*j, smooth=1.7*Math.sin(p[0]*.39+phase)*Math.cos(p[1]*.32-.4*j)+.35*Math.cos(p[1]*.5+phase);
    if(regime==="alias")return smooth+2.8*Math.sin(Math.PI*p[0])*Math.sin(Math.PI*p[1])*(j%2?1:-1);
    if(regime==="local"||regime==="broad_local")return smooth+4*Math.exp(-sq(dist(p,bump(s)))/(regime==="local"?.4:1.6))*(j%2?1:-1);
    if(live&&regime.endsWith("drift"))return -smooth;
    return smooth;
  }
  function obs(p,j,s,regime,live){const mean=10**((base(p,j)+residual(p,j,s,regime,live))/10);let z=0;for(let k=0;k<N;k++){let I=n()*Math.sqrt(mean/2),Q=n()*Math.sqrt(mean/2);z+=I*I+Q*Q}iqSamples+=N;return 10*Math.log10(z/N)}
  const grid=[];for(let x=.5;x<10;x+=.5)for(let y=.5;y<10;y+=.5)grid.push([x,y,1.2]);
  const rdPred=(p,a)=>{let r=dist(p,a);return[r/.7-.5,9.5+v.reduce((s,x,i)=>s+x*(p[i]-a[i]),0)/r/.2]};
  const rb=grid.map(p=>nodes.map(a=>rdPred(p,a))), nominal=grid.map(p=>nodes.map((_,j)=>base(p,j)));
  function radar(p,t){return nodes.map((a,j)=>{let [r,d]=rdPred(p,a);r+=.8*n();d+=1.3*n();let tensor=new Float64Array(320),best=-Infinity,idx=0;for(let k=0;k<320;k++){tensor[k]=.13*u()+Math.exp(-.5*(sq((k%16-r)/.75)+sq((Math.floor(k/16)-d)/.9)));if(tensor[k]>best){best=tensor[k];idx=k}}tensors++;return j===t%5||j===(t+2)%5?null:[idx%16,Math.floor(idx/16)]})}
  function chol(A){let L=A.map(row=>row.map(()=>0));for(let i=0;i<A.length;i++)for(let j=0;j<=i;j++){let z=A[i][j];for(let k=0;k<j;k++)z-=L[i][k]*L[j][k];if(i===j){check(z>0,"positive definite");L[i][j]=Math.sqrt(z)}else L[i][j]=z/L[j][j]}return L}
  function forward(L,b){let y=[];for(let i=0;i<b.length;i++){let z=b[i];for(let j=0;j<i;j++)z-=L[i][j]*y[j];y[i]=z/L[i][i]}return y}
  function backward(L,b){let y=Array(b.length).fill(0);for(let i=b.length-1;i>=0;i--){let z=b[i];for(let j=i+1;j<b.length;j++)z-=L[j][i]*y[j];y[i]=z/L[i][i]}return y}
  function model(P,Y,l){const kernel=(a,b)=>amp*amp*Math.exp(-sq(dist(a,b)/l)/2),L=chol(P.map((a,i)=>P.map((b,j)=>kernel(a,b)+(i===j?noise*noise:0)))),alpha=nodes.map((_,j)=>backward(L,forward(L,Y.map(y=>y[j]))));return p=>{let k=P.map(a=>kernel(a,p)),z=forward(L,k),variance=Math.max(0,amp*amp-sum(z.map(sq)));return {mean:alpha.map(a=>sum(a.map((x,i)=>x*k[i]))),variance}}}
  const nearest=(P,p)=>P.reduce((a,b,i)=>dist(b,p)<dist(P[a],p)?i:a,0);
  // Three equal-budget, disjoint position sets; independent final target windows.
  const fit0=[1,3,7,9].flatMap(x=>[1,5,9].map(y=>[x,y,1.2]));
  const select0=[2,4,6,8].flatMap(x=>[2,8].map(y=>[x,y,1.2]));
  const cert0=[1,3,7,9].flatMap(x=>[3,7].map(y=>[x,y,1.2]));
  const zero=()=>({mean:[0,0,0,0,0],variance:0});
  function loss(P,Y,fn){
    const byNode=nodes.map((_,j)=>Math.sqrt(sum(P.map((p,i)=>sq(Y[i][j]-fn(p).mean[j])))/P.length));
    return {rmse:Math.sqrt(sum(byNode.map(sq))/5),max:Math.max(...byNode)};
  }

  // Surveyed probe interventions; not ordinary live target frames.
  const cases=["stable","step","gradual","fixed_blind","transient","missing_probe"];
  const policies=["radar","initial_only","fixed","rotating"];
  const outcomes={};
  let probes=0, baselineProbes=0, monitoredWindows=0;
  // Eight independently surveyed sentinel positions. Fixed policy uses opposite corners.
  const sites=[[1,1,1.2],[9,9,1.2],[1,9,1.2],[9,1,1.2],[5,1,1.2],[5,9,1.2],[1,5,1.2],[9,5,1.2]];
  const period=6,ttl=6,threshold=1.35;
  function drift(p,j,t,onset,kind){
    if(t<onset||kind==="stable"||kind==="missing_probe")return 0;
    const sign=j%2?1:-1;
    if(kind==="step")return 2.5*sign;
    if(kind==="gradual")return Math.min(2.5,(t-onset)*.14)*sign;
    if(kind==="fixed_blind")return 4*Math.exp(-sq(dist(p,sites[2]))/3)*sign;
    if(kind==="transient")return t<onset+4?2.5*sign:0;
    throw Error("unknown regime");
  }
  // Scaling a Gaussian IQ block gives the requested additional power in dB.
  // Generate independent noise via deterministic streams; do not condition on live target truth.
  function sampleAt(p,s,t,onset,kind){return nodes.map((_,j)=>obs(p,j,s,"smooth",false)+drift(p,j,t,onset,kind))}
  function metric(){return {sq:0,worse:0,ready:0,unsafe:0,unsafeReady:0,unsafeWorse:0,missed:0,attempted:0,rejected:0,expiry:0,firstReject:[],falseRejectSessions:0}}
  for(const kind of cases){
    const totals=Object.fromEntries(policies.map(m=>[m,metric()]));
    for(let s=0;s<S;s++){
      state=seed+20000+s;
      const jitter=P=>P.map(p=>[p[0]+(u()-.5)*1.5,p[1]+(u()-.5)*1.5,p[2]]);
      const P=jitter(fit0),V=jitter(select0),C=[];
      while(C.length<8){const used=[...P,...V,...C];const score=p=>Math.min(...used.map(q=>dist(p,q)));C.push(grid.reduce((a,b)=>score(b)>score(a)?b:a));}
      const onset=8+Math.floor(u()*13), offset=Math.floor(u()*4);
      state=seed+10000+s;
      const sample=A=>A.map(p=>nodes.map((_,j)=>obs(p,j,s,"smooth",false)-base(p,j)));
      const Y=sample(P),YV=sample(V),YC=sample(C);
      const nn=p=>({mean:Y[nearest(P,p)],variance:0});
      const ranked=[{name:"nominal",fn:zero},{name:"nn",fn:nn},...[.75,1.5,3].map(l=>({name:"gp"+l,fn:model(P,Y,l)}))].map(c=>({...c,loss:loss(V,YV,c.fn).rmse})).sort((a,b)=>a.loss-b.loss);
      const chosen=ranked[0].fn, cert=loss(C,YC,chosen);
      const ok=cert.rmse<=.65&&cert.max<=.9&&Math.max(...C.flatMap((p,i)=>YC[i].map((z,j)=>Math.abs(z-chosen(p).mean[j]))))<=1.65;
      const map=grid.map(chosen),supportDistance=grid.map(p=>Math.min(...P.map(a=>dist(a,p))));
      calibrationSessions++;
      // Independent repeated survey at all sites, common budget for both policies.
      state=seed+30000+s;
      const initial=sites.map(p=>{baselineProbes++;const a=sampleAt(p,s,0,onset,"stable"),b=sampleAt(p,s,0,onset,"stable");baselineProbes++;return a.map((x,j)=>(x+b[j])/2)});
      const status={fixed:{dead:!ok,last:-Infinity,first:null},rotating:{dead:!ok,last:-Infinity,first:null}};
      for(let t=0;t<T;t++){
        if(t%period===0){
          const rotation=(Math.floor(t/period)+offset)%4;
          for(const method of ["fixed","rotating"]){
            const q=status[method],a=totals[method],indices=method==="fixed"?[0,1]:[2*rotation,2*rotation+1];
            // Independent random stream per site and time; identical draws for shared sites.
            // Missing reports are injected explicitly, not inferred from power.
            let bad=false,missing=kind==="missing_probe"&&t===24;
            for(const i of indices){
              a.attempted++;probes++;
              if(missing){a.missed++;continue}
              state=seed+1000000+s*10000+t*100+i;
              const y=sampleAt(sites[i],s,t,onset,kind);
              bad ||= y.some((z,j)=>Math.abs(z-initial[i][j])>threshold);
            }
            if(bad&&!q.dead){q.dead=true;q.first=t;a.rejected++}
            if(!missing&&!bad&&!q.dead)q.last=t;
            // A missed report expires the lease; a later pass may renew it only if never revoked.
          }
        }
        state=seed+2000000+s*10000+t;
        const p=[.75+8.5*u(),.75+8.5*u(),1.2],rd=radar(p,t),y=sampleAt(p,s,t,onset,kind);
        const rs=rb.map(row=>sum(row.map((a,j)=>rd[j]?.length ? .5*(sq((rd[j][0]-a[0])/.95)+sq((rd[j][1]-a[1])/1.6)):0)));
        const rid=rs.indexOf(Math.min(...rs)),support=rs.map((a,i)=>a<=rs[rid]+4?i:-1).filter(i=>i>=0);
        const cost=i=>rs[i]+.5*sum(y.map((z,j)=>sq(z-nominal[i][j]-map[i].mean[j])/.45**2));
        const fused=support.reduce((a,b)=>cost(b)<cost(a)?b:a,rid),e0=dist(grid[rid],p);
        const unsafe=nodes.some((_,j)=>Math.abs(drift(p,j,t,onset,kind))>1);
        const spatial=ok&&support.every(i=>supportDistance[i]<=2.75);
        for(const m of policies){
          const a=totals[m],q=status[m];
          const fresh=q&&!q.dead&&t-q.last<ttl;
          const ready=m!=="radar"&&spatial&&(m==="initial_only"||fresh);
          if(q&&spatial&&!q.dead&&!fresh)a.expiry++;
          if(q&&q.dead)check(!ready,'revoked model cannot renew');
          if(q&&kind==='missing_probe'&&t>=24&&t<30)check(!ready,'no future report used during missing interval');
          const id=ready?fused:rid,e=dist(grid[id],p);
          check(Number.isFinite(e)&&support.includes(id),"finite radar support");
          if(!ready)check(id===rid,"exact radar fallback");
          a.ready+=!!ready;a.sq+=sq(e);a.worse+=e>e0+1e-9;a.unsafe+=unsafe;
          if(unsafe){a.unsafeReady+=!!ready;a.unsafeWorse+=e>e0+1e-9}
        }
        monitoredWindows++;
      }
      for(const m of ["fixed","rotating"]){
        const q=status[m],a=totals[m];
        if(q.first!==null){a.firstReject.push(q.first-onset);if(kind==="stable"||kind==="missing_probe"||q.first<onset)a.falseRejectSessions++}
      }
    }
    const total=S*T;
    outcomes[kind]=Object.fromEntries(policies.map(m=>{const a=totals[m];return[m,{rmse:Math.sqrt(a.sq/total),ready:a.ready,worse:a.worse,unsafe:a.unsafe,unsafeReady:a.unsafeReady,unsafeWorse:a.unsafeWorse,attempted:a.attempted,missing:a.missed,rejectedSessions:a.rejected,falseRejectSessions:a.falseRejectSessions,expiryWindows:a.expiry,meanRejectOffset:a.firstReject.length?sum(a.firstReject)/a.firstReject.length:null}]}));
    check(totals.fixed.attempted===totals.rotating.attempted,"equal planned monitor budget");
    for(const m of policies)check(totals[m].unsafeReady<=totals[m].unsafe&&totals[m].unsafeWorse<=totals[m].unsafeReady,"unsafe accounting");
  }
  for(const kind of cases)check(outcomes[kind].radar.rmse===outcomes.stable.radar.rmse,"paired radar identical");
  return {seed,S,T,period,ttl,threshold,calibrationSessions,monitoredWindows,tensors,iqSamples,baselineProbes,probeAttempts:probes,checks,outcomes,notes:"Illustrative single-target fixed-height known-velocity peak RD and Gaussian IQ power, spatial drift added in dB (equivalent to scaling block), surveyed calibration interventions. Period/TTL in abstract windows, not seconds. Fixed and rotating policy share initial surveys; missing probe cannot renew lease; detected mismatch permanently revokes this model. No requalification after explicit mismatch; later valid report may renew expired-but-not-revoked lease. No physical data or throughput."};
}
console.log(JSON.stringify(run(),null,2));
