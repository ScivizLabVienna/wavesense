// Matched-budget validation design and local distortion falsification. No physical data.
// Derived from nonlattice-certification.mjs at dc54b132d9f700868e170e3c86f712258f9dd06c.
function run(){
  const seed=2026121141,S=32,T=32,N=128,amp=1.5,noise=.30;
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
  const results={};
  for(const layout of layouts){
    results[layout]={};
    for(const regime of regimes){
      const accum=Object.fromEntries(methods.map(m=>[m,{sq:0,worse:0,over2:0,errors:[]}]));
      let selection={},pass=0,maxPass=0,accepted=0,maxAccepted=0,certRMSE=0,mapErr=0,coverage=0,localN=0,localWorse=0,maxLocalWorse=0,exactFallbacks=0,maxFallbacks=0,coverRadius=0,certNearest=0;
      for(let s=0;s<S;s++){
        calibrationSessions++;
        state=seed+20000+s;
        const jitter=P=>P.map(p=>{const dx=(u()-.5)*1.5,dy=(u()-.5)*1.5;return [p[0]+dx,p[1]+dy,p[2]]});
        const P=jitter(fit0),V=jitter(select0),C=jitter(cert0);
        // Preplanned validation locations only: maximize distance from all previously selected probes.
        // No RF values, target truth, bump center or live radar used in selection.
        if(layout==="spacefill"){C.length=0;while(C.length<8){const used=[...P,...V,...C];const score=p=>Math.min(...used.map(q=>dist(p,q)));C.push(grid.reduce((a,b)=>score(b)>score(a)?b:a));}}
        coverRadius+=Math.max(...grid.map(p=>Math.min(...[...P,...V,...C].map(q=>dist(p,q)))));
        certNearest+=Math.min(...C.map(p=>dist(p,bump(s))));
        const all=[...P,...V,...C];
        check(all.every((p,i)=>all.every((q,j)=>i===j||dist(p,q)>0)),"disjoint positions");
        state=seed+10000+s;
        const sample=A=>A.map(p=>nodes.map((_,j)=>obs(p,j,s,regime,false)-base(p,j)));
        const Y=sample(P),YV=sample(V),YC=sample(C);
        const nn=p=>({mean:Y[nearest(P,p)],variance:0});
        const gpCandidates=[.75,1.5,3].map(l=>({name:"gp"+l,fn:model(P,Y,l)}));
        const ranked=[{name:"nominal",fn:zero},{name:"nn",fn:nn},...gpCandidates].map(c=>({...c,loss:loss(V,YV,c.fn).rmse})).sort((a,b)=>a.loss-b.loss);
        const chosen=ranked[0],gp=ranked.find(c=>c.name.startsWith("gp")).fn;
        selection[chosen.name]=(selection[chosen.name]||0)+1;
        const cert=loss(C,YC,chosen.fn);certRMSE+=cert.rmse;
        // Frozen illustrative engineering thresholds; certification never changes the chosen model.
        const ok=cert.rmse<=.65&&cert.max<=.9;
        pass+=ok;
        const maxResidual=Math.max(...C.flatMap((p,i)=>YC[i].map((z,j)=>Math.abs(z-chosen.fn(p).mean[j]))));
        const okMax=ok&&maxResidual<=1.65;maxPass+=okMax;
        const maps=[null,null,grid.map(nn),grid.map(gp),grid.map(chosen.fn)];
        const supportDistance=grid.map(p=>Math.min(...P.map(a=>dist(a,p))));
        state=seed+100000+s;
        for(let t=0;t<T;t++){
          const p=[.75+8.5*u(),.75+8.5*u(),1.2],rd=radar(p,t),y=nodes.map((_,j)=>obs(p,j,s,regime,true)),truth=nodes.map((_,j)=>residual(p,j,s,regime,true)),g=gp(p),chosenAt=chosen.fn(p);
          for(let j=0;j<5;j++){mapErr+=sq(truth[j]-chosenAt.mean[j]);coverage+=Math.abs(truth[j]-g.mean[j])<=1.96*Math.sqrt(g.variance)}
          const rs=rb.map(row=>sum(row.map((a,j)=>rd[j] ? .5*(sq((rd[j][0]-a[0])/.95)+sq((rd[j][1]-a[1])/1.6)):0)));
          const r=rs.indexOf(Math.min(...rs)),support=rs.map((a,i)=>a<=rs[r]+4?i:-1).filter(i=>i>=0);
          function choose(map){const cost=i=>rs[i]+.5*sum(y.map((z,j)=>sq(z-nominal[i][j]-(map?map[i].mean[j]:0))/.45**2));return support.reduce((a,b)=>cost(b)<cost(a)?b:a,r)}
          const ids=[r,...maps.slice(1).map(choose)];
          const valid=ok&&regime!=="flagged_drift"&&support.every(i=>supportDistance[i]<=2.75);
          accepted+=valid;ids.push(valid?ids[4]:r);
          const validMax=valid&&okMax;maxAccepted+=validMax;ids.push(validMax?ids[4]:r);
          if(!validMax){check(ids[6]===r,"max gate exact fallback");maxFallbacks++}
          if(!valid){check(ids[5]===r,"exact radar fallback");exactFallbacks++}
          const e0=dist(grid[r],p);
          for(let k=0;k<methods.length;k++){
            const i=ids[k],a=accum[methods[k]],e=dist(grid[i],p);check(support.includes(i)&&Number.isFinite(e),"finite in support");
            a.sq+=sq(e);a.worse+=e>e0+1e-9;a.over2+=e>2;a.errors.push(e);
          }
          if(dist(p,bump(s))<1.25){localN++;localWorse+=dist(grid[ids[5]],p)>e0+1e-9;maxLocalWorse+=dist(grid[ids[6]],p)>e0+1e-9}
        }
      }
      const total=S*T;
      results[layout][regime]={selection,certPass:pass/S,maxPass:maxPass/S,maxAccepted:maxAccepted/total,maxFallbacks,meanCoverRadius:coverRadius/S,meanCertNearestHiddenBump:certNearest/S,meanCertRmse:certRMSE/S,accepted:accepted/total,exactFallbacks,selectedLatentMapRmse:Math.sqrt(mapErr/(total*5)),gpLatent95Coverage:coverage/(total*5),localN,localFractionWorse:localN?localWorse/localN:null,maxLocalFractionWorse:localN?maxLocalWorse/localN:null,methods:Object.fromEntries(methods.map(m=>{const a=accum[m];return[m,{rmse:Math.sqrt(a.sq/total),p90:a.errors.sort((a,b)=>a-b)[Math.ceil(.9*total)-1],worse:a.worse/total,over2:a.over2/total}]}))};
    }
  }
  const radarRef=results.jitter.nominal.methods.radar.rmse;
  for(const layout of layouts)for(const regime of regimes){
    const a=results[layout][regime];check(a.methods.radar.rmse===radarRef,"paired radar");check(a.exactFallbacks+Math.round(a.accepted*S*T)===S*T,"accounted windows");
    check(a.maxFallbacks+Math.round(a.maxAccepted*S*T)===S*T,"max gate accounted");check(a.maxAccepted<=a.accepted,"monotone guard");
    if(regime==="flagged_drift")check(a.accepted===0&&a.maxAccepted===0&&a.methods.guarded.rmse===radarRef&&a.methods.maxprobe.rmse===radarRef,"flagged expiry");
  }
  check(results.spacefill.nominal.meanCoverRadius<results.jitter.nominal.meanCoverRadius,"spacefill geometric coverage");
  return {seed,sessionsPerLayoutRegime:S,targetsPerSession:T,calibrationSessions,tensors,iqSamples,checks,gridCells:grid.length,results};
}
console.log(JSON.stringify(run(),null,2));
