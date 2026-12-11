// Synthetic paired-node calibration ablation. No physical data.
function run(){
  const seed=2026121132,S=8,T=20,N=256,amp=1.5,noise=.30;
  const nodes=[[0,0,1],[10,0,1],[10,10,1],[0,10,1],[5,0,2.7]],src=[[0,5,1.3],[10,5,2.1]],v=[.55,.25,0];
  const layouts={dispersed:[1,3,7,9],clustered:[1,2,3,4]},regimes=["nominal","smooth","alias","hidden_drift","flagged_drift"];
  const methods=["radar","uncorrected","nn","gp","gp_uncertain","guarded"];
  let checks=0,iqSamples=0,tensors=0,calibrationSessions=0,state=seed;
  const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296},n=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
  const check=(b,m)=>{checks++;if(!b)throw Error(m)};
  const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),sum=a=>a.reduce((s,x)=>s+x,0),sq=x=>x*x;
  const base=(p,j)=>10*Math.log10(.025+src.reduce((s,a)=>s+10**(-.8*Math.exp(-Math.max(0,dist(p,a)+dist(p,nodes[j])-dist(a,nodes[j]))/1.1)),0)/2);
  function residual(p,j,s,regime,live){
    if(regime==="nominal")return 0;
    const phase=.31*s+.65*j, smooth=1.7*Math.sin(p[0]*.39+phase)*Math.cos(p[1]*.32-.4*j)+.35*Math.cos(p[1]*.5+phase);
    if(regime==="alias")return smooth+2.8*Math.sin(Math.PI*p[0])*Math.sin(Math.PI*p[1])*(j%2?1:-1);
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
  const validation=[2,4,6,8].flatMap(x=>[2,8].map(y=>[x,y,1.2]));
  const score=(Y,fn,P)=>sum(P.map((p,i)=>sum(Y[i].map((y,j)=>sq(y-fn(p).mean[j])))))/(P.length*5);
  const results={};
  for(const [layout,xs] of Object.entries(layouts)){
    const P=xs.flatMap(x=>[1,5,9].map(y=>[x,y,1.2]));check(validation.every(p=>P.every(a=>dist(a,p)>0)),"disjoint validation");
    results[layout]={};
    for(const regime of regimes){
      const accum=Object.fromEntries(methods.map(m=>[m,{sq:0,worse:0,over2:0,farSq:0,nearSq:0,farN:0,nearN:0}]));
      let mapErr={uncorrected:0,nn:0,gp:0},valErr={uncorrected:0,nn:0,gp:0},coverage=0,accepted=0,sessionPass=0,far=0,lengths={},fallbacks=0;
      for(let s=0;s<S;s++){
        calibrationSessions++;state=seed+10000+s;
        const Y=P.map(p=>nodes.map((_,j)=>obs(p,j,s,regime,false)-base(p,j)));
        const V=validation.map(p=>nodes.map((_,j)=>obs(p,j,s,regime,false)-base(p,j)));
        const zero=()=>({mean:[0,0,0,0,0]}),nn=p=>({mean:Y[nearest(P,p)]});
        const candidates=[.75,1.5,3].map(l=>({l,fn:model(P,Y,l)}));for(let c of candidates)c.loss=score(V,c.fn,validation);
        candidates.sort((a,b)=>a.loss-b.loss);const {l,fn:gp,loss}=candidates[0];lengths[l]=(lengths[l]||0)+1;
        const nullLoss=score(V,zero,validation),nnLoss=score(V,nn,validation);valErr.uncorrected+=nullLoss;valErr.nn+=nnLoss;valErr.gp+=loss;
        // Validation set selects kernel and gate; it is NOT an independent certification set.
        const pass=loss<.8*nullLoss;sessionPass+=pass;
        const nnMap=grid.map(nn),gpMap=grid.map(gp),supportDistance=grid.map(p=>Math.min(...P.map(a=>dist(a,p))));
        state=seed+100000+s;
        for(let t=0;t<T;t++){
          let p=[.75+8.5*u(),.75+8.5*u(),1.2],rd=radar(p,t),y=nodes.map((_,j)=>obs(p,j,s,regime,true)),truth=nodes.map((_,j)=>residual(p,j,s,regime,true)),g=gp(p),near=Math.min(...P.map(a=>dist(a,p)))<=2.75;far+=!near;
          for(let j=0;j<5;j++){mapErr.uncorrected+=sq(truth[j]);mapErr.nn+=sq(truth[j]-nn(p).mean[j]);mapErr.gp+=sq(truth[j]-g.mean[j]);coverage+=Math.abs(truth[j]-g.mean[j])<=1.96*Math.sqrt(g.variance)}
          const rs=rb.map(row=>sum(row.map((a,j)=>rd[j] ? .5*(sq((rd[j][0]-a[0])/.95)+sq((rd[j][1]-a[1])/1.6)):0)));
          let r=rs.indexOf(Math.min(...rs)),support=rs.map((a,i)=>a<=rs[r]+4?i:-1).filter(i=>i>=0);
          function choose(map,uncertain){function cost(i){let variance=.35**2+(uncertain?map[i].variance:0);return rs[i]+.5*sum(y.map((z,j)=>sq(z-nominal[i][j]-(map?map[i].mean[j]:0))/variance+Math.log(variance)))}return support.reduce((a,b)=>cost(b)<cost(a)?b:a,r)}
          const plain=choose(null,false),nnI=choose(nnMap,false),gpI=choose(gpMap,false),gpU=choose(gpMap,true);
          const valid=pass&&regime!=="flagged_drift"&&support.every(i=>supportDistance[i]<=2.75&&gpMap[i].variance<=1);
          accepted+=valid;const indices=[r,plain,nnI,gpI,gpU,valid?gpU:r];if(!valid){check(indices[5]===r,"exact radar fallback");fallbacks++}
          const e0=dist(grid[r],p);
          for(let k=0;k<methods.length;k++){let i=indices[k],a=accum[methods[k]],e=dist(grid[i],p);check(support.includes(i)&&Number.isFinite(e),"support finite");a.sq+=sq(e);a.worse+=e>e0+1e-9;a.over2+=e>2;if(near){a.nearSq+=sq(e);a.nearN++}else{a.farSq+=sq(e);a.farN++}}
        }
      }
      const total=S*T;results[layout][regime]={validationRmse:Object.fromEntries(Object.entries(valErr).map(([m,z])=>[m,Math.sqrt(z/S)])),heldoutLatentMapRmse:Object.fromEntries(Object.entries(mapErr).map(([m,z])=>[m,Math.sqrt(z/(total*5))])),gpLatent95Coverage:coverage/(total*5),sessionPass,selectedLengths:lengths,accepted:accepted/total,far,exactFallbacks:fallbacks,methods:Object.fromEntries(methods.map(m=>{let a=accum[m];return[m,{rmse:Math.sqrt(a.sq/total),worse:a.worse/total,over2:a.over2/total,nearRmse:a.nearN?Math.sqrt(a.nearSq/a.nearN):null,farRmse:a.farN?Math.sqrt(a.farSq/a.farN):null}]}))};
    }
  }
  let radarRef=results.dispersed.nominal.methods.radar.rmse;for(let layout of Object.keys(layouts)){for(let regime of regimes){let a=results[layout][regime];check(a.methods.radar.rmse===radarRef,"paired radar");if(regime==="flagged_drift")check(a.accepted===0&&a.methods.guarded.rmse===radarRef,"flagged expiry");}check(JSON.stringify(results[layout].smooth.validationRmse)===JSON.stringify(results[layout].alias.validationRmse),"alias calibration indistinguishable");check(JSON.stringify(results[layout].smooth.validationRmse)===JSON.stringify(results[layout].hidden_drift.validationRmse),"drift calibration indistinguishable")}
  return {seed,sessionsPerLayoutRegime:S,targetsPerSession:T,calibrationSessions,tensors,iqSamples,checks,gridCells:grid.length,results};
}
console.log(JSON.stringify(run(),null,2));
