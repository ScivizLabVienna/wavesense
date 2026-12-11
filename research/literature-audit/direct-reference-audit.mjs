// Direct reference vs spatial target response, derived from temporal-sentinel-audit.mjs at 2bf625260d468fbaf317fe8d53261ea6dba9e98e.
function run(){
  const seed=2026121154,S=32,T=48,N=128,amp=1.5,noise=.30;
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

  const cases=["stable","gain_step","target_only","reference_only","target_local","shared_transient","missing_reference","missing_probe"];
  const policies=["radar","initial_only","reference","survey","dual"];
  const sites=[[1,1,1.2],[9,9,1.2],[1,9,1.2],[9,1,1.2],[5,1,1.2],[5,9,1.2],[1,5,1.2],[9,5,1.2]];
  const period=6,threshold=1.35;
  let windows=0,referenceBlocks=0,probeBlocks=0,referenceMissing=0,probeMissing=0;
  const outcomes={};
  function power(db){
    const scale=Math.sqrt(10**(db/10)/2);let z=0;
    for(let k=0;k<N;k++){const I=scale*n(),Q=scale*n();z+=I*I+Q*Q}
    iqSamples+=N;return 10*Math.log10(z/N);
  }
  function directShift(j,t,onset,kind){
    if(t<onset)return 0;
    if(kind==="gain_step"||kind==="reference_only"||(kind==="shared_transient"&&t<onset+4))return 2.5*(j%2?1:-1);
    return 0;
  }
  function targetShift(p,j,t,onset,kind,center){
    if(t<onset)return 0;
    if(kind==="target_only"||kind==="gain_step"||(kind==="shared_transient"&&t<onset+4))return 2.5*(j%2?1:-1);
    if(kind==="target_local")return 4*Math.exp(-sq(dist(p,center))/3)*(j%2?1:-1);
    return 0;
  }
  const stat=()=>({sq:0,ready:0,unsafe:0,unsafeReady:0,unsafeWorse:0,worse:0,firstTrueReject:[],preOnsetReject:0});
  for(const kind of cases){
    const totals=Object.fromEntries(policies.map(m=>[m,stat()]));
    let eligible=0,refRevoked=0,surveyRevoked=0,refStableFalse=0,surveyStableFalse=0;
    for(let s=0;s<S;s++){
      state=seed+20000+s;
      const jitter=P=>P.map(p=>[p[0]+(u()-.5)*1.5,p[1]+(u()-.5)*1.5,p[2]]);
      const P=jitter(fit0),V=jitter(select0),C=[];
      while(C.length<8){const used=[...P,...V,...C];const score=p=>Math.min(...used.map(q=>dist(p,q)));C.push(grid.reduce((a,b)=>score(b)>score(a)?b:a));}
      const onset=8+Math.floor(u()*13),offset=Math.floor(u()*4),center=[1+8*u(),1+8*u(),1.2];
      state=seed+10000+s;
      const sample=A=>A.map(p=>nodes.map((_,j)=>obs(p,j,s,"smooth",false)-base(p,j)));
      const Y=sample(P),YV=sample(V),YC=sample(C);
      const nn=p=>({mean:Y[nearest(P,p)],variance:0});
      const ranked=[{name:"nominal",fn:zero},{name:"nn",fn:nn},...[.75,1.5,3].map(l=>({name:"gp"+l,fn:model(P,Y,l)}))].map(c=>({...c,loss:loss(V,YV,c.fn).rmse})).sort((a,b)=>a.loss-b.loss);
      const chosen=ranked[0].fn,cert=loss(C,YC,chosen);
      const ok=cert.rmse<=.65&&cert.max<=.9&&Math.max(...C.flatMap((p,i)=>YC[i].map((z,j)=>Math.abs(z-chosen(p).mean[j]))))<=1.65;
      eligible+=ok;calibrationSessions++;
      const map=grid.map(chosen),supportDistance=grid.map(p=>Math.min(...P.map(a=>dist(a,p))));
      state=seed+30000+s;
      const init=sites.map(p=>nodes.map((_,j)=>{probeBlocks+=2;return (obs(p,j,s,"smooth",false)+obs(p,j,s,"smooth",false))/2}));
      const ref0=nodes.map(()=>{referenceBlocks+=2;return (power(0)+power(0))/2});
      const ref={dead:false,last:-Infinity,first:null},survey={dead:false,last:-Infinity,first:null};
      function update(q,bad,missing,t){if(bad&&!q.dead){q.dead=true;q.first=t;}if(!q.dead&&!missing&&!bad)q.last=t;}
      for(let t=0;t<T;t++){
        // Optimistic, separately accessible direct-path proxy, not available on current hardware.
        // No target truth enters either monitor.
        const rm=kind==="missing_reference"&&t===24;
        state=seed+1000000+s*10000+t*100+80;
        const ry=rm?null:nodes.map((_,j)=>{referenceBlocks++;return power(directShift(j,t,onset,kind));});
        referenceMissing+=rm;
        update(ref,ry!==null&&ry.some((y,j)=>Math.abs(y-ref0[j])>threshold),rm,t);
        if(t%period===0){
          const pm=kind==="missing_probe"&&t===24;
          let bad=false;const rotation=(Math.floor(t/period)+offset)%4;
          for(const i of [2*rotation,2*rotation+1]){
            if(pm){probeMissing++;continue;}
            state=seed+1000000+s*10000+t*100+i;
            const y=nodes.map((_,j)=>{probeBlocks++;return obs(sites[i],j,s,"smooth",false)+targetShift(sites[i],j,t,onset,kind,center)});
            bad ||= y.some((z,j)=>Math.abs(z-init[i][j])>threshold);
          }
          update(survey,bad,pm,t);
        }
        state=seed+2000000+s*10000+t;
        const p=[.75+8.5*u(),.75+8.5*u(),1.2],rd=radar(p,t);
        const y=nodes.map((_,j)=>obs(p,j,s,"smooth",false)+targetShift(p,j,t,onset,kind,center));
        const rs=rb.map(row=>sum(row.map((a,j)=>rd[j]?.length?.5*(sq((rd[j][0]-a[0])/.95)+sq((rd[j][1]-a[1])/1.6)):0)));
        const rid=rs.indexOf(Math.min(...rs)),support=rs.map((a,i)=>a<=rs[rid]+4?i:-1).filter(i=>i>=0);
        const cost=i=>rs[i]+.5*sum(y.map((z,j)=>sq(z-nominal[i][j]-map[i].mean[j])/.45**2));
        const fused=support.reduce((a,b)=>cost(b)<cost(a)?b:a,rid),e0=dist(grid[rid],p);
        const unsafe=nodes.some((_,j)=>Math.abs(targetShift(p,j,t,onset,kind,center))>1);
        const spatial=ok&&support.every(i=>supportDistance[i]<=2.75);
        const rfresh=!ref.dead&&t===ref.last,sfresh=!survey.dead&&t-survey.last<period;
        const ready={radar:false,initial_only:spatial,reference:spatial&&rfresh,survey:spatial&&sfresh,dual:spatial&&rfresh&&sfresh};
        check(!ready.dual||(ready.reference&&ready.survey),"dual requires both independent leases");
        if(ref.dead||rm)check(!ready.reference&&!ready.dual,"reference revoked or missing");
        if(survey.dead||(kind==="missing_probe"&&t>=24&&t<30))check(!ready.survey&&!ready.dual,"survey revoked or expired");
        for(const m of policies){
          const a=totals[m],id=ready[m]?fused:rid,e=dist(grid[id],p);
          check(Number.isFinite(e)&&support.includes(id),"finite radar support");
          if(!ready[m])check(id===rid,"exact radar fallback");
          a.ready+=!!ready[m];a.sq+=sq(e);a.worse+=e>e0+1e-9;a.unsafe+=unsafe;
          if(unsafe){a.unsafeReady+=!!ready[m];a.unsafeWorse+=e>e0+1e-9;}
        }
        windows++;
      }
      refRevoked+=ref.dead;surveyRevoked+=survey.dead;
      refStableFalse+=ref.dead&&(kind==="stable"||ref.first<onset);
      surveyStableFalse+=survey.dead&&(kind==="stable"||survey.first<onset);
    }
    outcomes[kind]={eligible,refRevoked,surveyRevoked,refStableFalse,surveyStableFalse,methods:Object.fromEntries(policies.map(m=>{const a=totals[m];check(a.unsafeReady<=a.unsafe&&a.unsafeWorse<=a.unsafeReady,"unsafe accounting");return[m,{rmse:Math.sqrt(a.sq/(S*T)),ready:a.ready,worse:a.worse,unsafe:a.unsafe,unsafeReady:a.unsafeReady,unsafeWorse:a.unsafeWorse}]}))};
  }
  for(const kind of cases)check(outcomes[kind].methods.radar.rmse===outcomes.stable.methods.radar.rmse,"paired radar");
  // Constructive impossibility: same direct observation law, distinct target response.
  for(let t=0;t<T;t++)for(let j=0;j<5;j++)check(directShift(j,t,12,"stable")===directShift(j,t,12,"target_only"),"direct reference observational equivalence");
  check(targetShift([5,5,1.2],0,12,12,"target_only",[5,5,1.2])!==0,"target law differs");
  return {seed,S,T,N,period,threshold,windows,tensors,iqSamples,calibrationSessions,referenceBlocks,probeBlocks,referenceMissing,probeMissing,checks,outcomes,notes:"Synthetic independent direct reference proxy and target-sensitive aggregate Gaussian IQ power, no actual reference extraction. Each paired policy shares generated observations; direct per-window uses more blocks than rotating surveys, not equal costs. Fixed height, known velocity, two dropped radar measurements per target, hypothetical calibrated power map. Temporal shift in dB is equivalent to scaling block. Window is not seconds. Revocation permanent for model epoch, missing reference expires immediately, missing survey after six windows. No RF coherence, hardware or physical accuracy."};
}
console.log(JSON.stringify(run(),null,2));
