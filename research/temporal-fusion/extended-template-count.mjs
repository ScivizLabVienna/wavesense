// Iteration 12: fixed extended-scatterer template vs point count diagnostic, synthetic only.
// Derived from receiver-heldout-count.mjs blob ace28725713b68ba46e16f9628f21f56c426f4e9.
// Run: node research/temporal-fusion/extended-template-count.mjs
console.log(JSON.stringify((function experiment(){
 const R=16,D=20,B=R*D,N=5,dr=.7,dv=.2,sigma=.05,threshold=25;
 let checks=0; const ok=(p,msg)=>{checks++;if(!p)throw Error(msg)};
 const layouts=[[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],[[.4,.3,1],[9.6,.4,1.3],[9.8,9.5,1],[.4,9.6,1.3],[9.7,5.1,2.5]]];
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 function atom(sensors,p,v,wr=.68,wd=.85){
  return sensors.map(s=>{
   const dx=p[0]-s[0],dy=p[1]-s[1],dz=p[2]-s[2],rr=Math.hypot(dx,dy,dz),az=Math.atan2(dy,dx)-Math.atan2(5-s[1],5-s[0]),de=Math.asin(dz/rr)-Math.atan2(1.1-s[2],Math.hypot(5-s[0],5-s[1]));
   if(rr>10||rr<.15||Math.abs(Math.atan2(Math.sin(az),Math.cos(az)))>Math.PI/4||Math.abs(de)>Math.PI/4)return {idx:[],w:[],n:0};
   const a=rr/dr-.5,b=(dx*v[0]+dy*v[1])/rr/dv+9.5,g=Math.cos(az)**2*Math.cos(de)**2*(5/Math.max(2,rr))**2,idx=[],w=[];let n=0;
   for(let j=Math.max(0,Math.floor(a)-2);j<=Math.min(R-1,Math.ceil(a)+2);j++)for(let k=Math.max(0,Math.floor(b)-2);k<=Math.min(D-1,Math.ceil(b)+2);k++){
    const q=g*Math.exp(-.5*((j-a)**2/wr**2+(k-b)**2/wd**2));if(q<.001)continue;idx.push(j*D+k);w.push(q);n+=q*q;
   }
   return {idx,w,n};
  });
 }
 function add(y,a,x){for(let i=0;i<N;i++)for(let j=0;j<a[i].idx.length;j++)y[i][a[i].idx[j]]+=x*a[i].w[j]}
 function dot(a,y,i){let z=0;for(let j=0;j<a[i].idx.length;j++)z+=a[i].w[j]*y[i][a[i].idx[j]];return z}
 const zeros=()=>Array.from({length:N},()=>new Float64Array(B));
 const vel=[[0,0]];for(let a=0;a<8;a++)vel.push([Math.cos(a*Math.PI/4),Math.sin(a*Math.PI/4)]);
 const dicts=layouts.map(s=>{const out=[];for(let x=.35;x<10;x+=.7)for(let y=.35;y<10;y+=.7)for(const z of [.8,1.5])for(const v of vel){const p=[x,y,z],a=atom(s,p,v);if(a.filter(q=>q.n>0).length>=3)out.push({p,v,a})}return out});
 // Fixed shared-velocity template; offsets differ from the generator. Not an anatomical shape.
 const templateOffsets=[[0,0,0,.4],[.25,0,.3,.15],[-.25,0,.3,.15],[0,.2,-.4,.15],[0,-.2,-.4,.15]];
 function extended(s,p,v){
  const y=zeros();
  for(const [dx,dy,dz,w] of templateOffsets)add(y,atom(s,[p[0]+dx,p[1]+dy,p[2]+dz],v),w);
  return y.map(a=>{const idx=[],w=[];let n=0;for(let j=0;j<B;j++)if(a[j]>0){idx.push(j);w.push(a[j]);n+=a[j]**2}return {idx,w,n}});
 }
 const edicts=dicts.map((d,l)=>d.map(q=>({...q,a:extended(layouts[l],q.p,q.v)})));
 function fit(dict,Y,train,hold,suppress){
  const norms=dict.map(q=>train.reduce((s,i)=>s+q.a[i].n,0)),cors=dict.map(q=>train.reduce((s,i)=>s+dot(q.a,Y,i),0));
  let j=-1,best=0;for(let k=0;k<dict.length;k++){const a=cors[k]/norms[k],g=a*cors[k];if(norms[k]>0&&a>=.15&&g>best){best=g;j=k}}
  if(j<0)return {one:null,two:null,trainGain:[0,0],heldGain:[0,0]};
  const a=cors[j]/norms[j],p=dict[j],res=Y.map(x=>Float64Array.from(x));add(res,p.a,-a);
  let kbest=-1,best2=0,aa=a,bb=0;
  // Search every second atom, fitting both amplitudes by two-variable NNLS.
  for(let k=0;k<dict.length;k++){
   if(k===j||norms[k]<=0||suppress&&dist(p.p,dict[k].p)<=1.3)continue;
   const q=dict[k],c= (cors[k]-train.reduce((s,i)=>s+dot(q.a,res,i),0))/a,det=norms[j]*norms[k]-c*c;
   if(det<=1e-8*norms[j]*norms[k])continue;
   const x=(cors[j]*norms[k]-cors[k]*c)/det,y=(cors[k]*norms[j]-cors[j]*c)/det;
   if(x<.15||y<.15)continue;
   const g=x*cors[j]+y*cors[k]-best;
   if(g>best2){best2=g;kbest=k;aa=x;bb=y}
  }
  function heldGain(atoms){const pred=zeros();for(const [q,x] of atoms)add(pred,q.a,x);let g=0;for(let b=0;b<B;b++)g+=2*Y[hold][b]*pred[hold][b]-pred[hold][b]**2;return g}
  const h1=heldGain([[p,a]]),two=kbest<0?null:[[p,aa],[dict[kbest],bb]],h2=two?heldGain(two):h1;
  ok(best>=0&&best2>=0&&Number.isFinite(h1)&&Number.isFinite(h2),"fit invariant");
  if(two){const rr=Y.map(x=>Float64Array.from(x));for(const [q,x] of two)add(rr,q.a,-x);
   const actual=train.reduce((z,i)=>z+Y[i].reduce((z,x,j)=>z+x*x-rr[i][j]*rr[i][j],0),0);
   ok(Math.abs(actual-best-best2)<1e-8*Math.max(1,actual),"two-atom SSE identity");
  }
  return {one:[[p,a]],two,trainGain:[best,best2],heldGain:[h1,h2-h1]};
 }
 function choose(f,validated){const g=validated?f.heldGain:f.trainGain; if(!f.one||g[0]/sigma**2<threshold)return [];return f.two&&g[1]/sigma**2>=threshold?f.two:f.one}
 function rng(seed){let s=seed;const u=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)+.5)/4294967296;return {u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}}
 const modes=["single","stationary","crossing","parallel","weak-crossing","departure","dropout","changed-clutter","empty","broad-single"];
 function targets(mode,t,offset){
  const x=5+(t-.9),y=4.8+offset;
  const a={p:[x,y,1.05],v:[1,0],strength:1},b={p:[10-x,y+.35,1.15],v:[-1,0],strength:1};
  if(mode==="single"||mode==="broad-single")return [a];
  if(mode==="stationary")return [{...a,p:[4.6,y,1.05],v:[0,0]}];
  if(mode==="crossing"||mode==="dropout")return [a,b];
  if(mode==="parallel")return [a,{...b,p:[x+.2,y+.65,1.15],v:[1,0]}];
  if(mode==="weak-crossing")return [a,{...b,strength:.3}];
  if(mode==="departure")return t<.9?[a,b]:[a];
  if(mode==="changed-clutter"||mode==="empty")return [];
 }
 const metrics=()=>({frames:0,truth:0,exact:0,over:0,under:0,tp:0,fp:0,fn:0,twoCalls:0,trueTwo:0,correctTwo:0,closeTwo:0,closeCorrect:0,absent:0,falsePresence:0,heldNegativeSecond:0});
 function evaluate(m,selected,truth,f){
  const n=selected.length,k=truth.length;m.frames++;m.truth+=k;m.exact+=+(n===k);m.over+=+(n>k);m.under+=+(n<k);m.twoCalls+=+(n===2);m.trueTwo+=+(k===2);m.correctTwo+=+(k===2&&n===2);m.absent+=+(k===0);m.falsePresence+=+(k===0&&n>0);m.heldNegativeSecond+=+(f.two!==null&&f.heldGain[1]<0);
  if(k===2&&dist(truth[0].p,truth[1].p)<=1.3){m.closeTwo++;m.closeCorrect+=+(n===2)}
  let best=0;function walk(i,used,matched){if(i===k){best=Math.max(best,matched);return}walk(i+1,used,matched);for(let j=0;j<n;j++)if(!(used&(1<<j))&&Math.hypot(...truth[i].p.map((x,h)=>x-selected[j][0].p[h]))<=.75)walk(i+1,used|(1<<j),matched+1)}walk(0,0,0);m.tp+=best;m.fp+=n-best;m.fn+=k-best;
 }
 // Exact atom recovery and held-out invariance: changing held-out array cannot alter train-fitted atoms/amplitudes.
 const d=dicts[0],Y=zeros(),known=d.find(q=>q.a.every(a=>a.n>0));ok(!!known,"visible atom");add(Y,known.a,1);
 const f=fit(d,Y,[0,1,2,3],4,false);ok(f.one[0][0]===known&&Math.abs(f.one[0][1]-1)<1e-9,"exact single recovery");ok(choose(f,true).length===1,"exact single selected");Y[4].fill(42);
 const g=fit(d,Y,[0,1,2,3],4,false);ok(g.one[0][0]===f.one[0][0]&&g.one[0][1]===f.one[0][1]&&g.trainGain.every((x,i)=>x===f.trainGain[i]),"holdout leakage");
 const Z=zeros();const known2=d.find(q=>q.a.every(a=>a.n>0)&&dist(q.p,known.p)>4);ok(!!known2,"second visible atom");add(Z,known.a,.65);add(Z,known2.a,.45);
 const f2=fit([known,known2],Z,[0,1,2,3],4,false);ok(f2.two!==null&&f2.trainGain[1]>0&&f2.two.every(([q,x])=>Math.abs(x-(q===known?.65:.45))<1e-8),"two-atom coefficients with nonunit first amplitude");
 // Check template representation and held-out invariance, including two-source SSE checks in fit.
 const e=edicts[0].find(q=>q.a.every(a=>a.n>0)), E=zeros();add(E,e.a,.8);
 const ef=fit([e],E,[0,1,2,3],4,false);
 ok(ef.one[0][0]===e&&Math.abs(ef.one[0][1]-.8)<1e-10,"extended exact amplitude");
 E[4].fill(42);const ef2=fit([e],E,[0,1,2,3],4,false);
 ok(ef2.one[0][1]===ef.one[0][1]&&ef2.trainGain[0]===ef.trainGain[0],"extended holdout leakage");
 const names=["point_train","extended_train","point_holdout","extended_holdout"],tot=Object.fromEntries(names.map(n=>[n,metrics()])),scenes=[];
 for(let l=0;l<2;l++)for(let mi=0;mi<modes.length;mi++){
  const mode=modes[mi],seed=1704301+1009*l+37*mi,random=rng(seed),offset=(random.u()-.5)*.8,scene=Object.fromEntries(names.map(n=>[n,metrics()]));
  for(let frame=0;frame<8;frame++){
   const t=frame*.25,truth=targets(mode,t,offset),hold=(frame+mi+l)%5,drop=mode==="dropout"?(hold+1)%5:-1,train=[0,1,2,3,4].filter(i=>i!==hold&&i!==drop),Y=zeros();
   // Signed background-subtracted synthetic powers. No physical ADC or noise calibration.
   for(const a of Y)for(let i=0;i<B;i++)a[i]=sigma*random.n();
   for(const q of truth){
    const shape=[[0,0,0,.5],[.18,0,.35,.17],[-.18,0,.35,.17],[0,.12,-.45,.16]],weights=shape.map(a=>a[3]*(.5+random.u())),sum=weights.reduce((a,b)=>a+b,0),angle=2*Math.PI*random.u(),spread=mode==="broad-single"?2.4:1;
    for(let j=0;j<shape.length;j++){const [dx,dy,dz]=shape[j],xx=spread*(dx*Math.cos(angle)-dy*Math.sin(angle)),yy=spread*(dx*Math.sin(angle)+dy*Math.cos(angle));add(Y,atom(layouts[l],[q.p[0]+xx,q.p[1]+yy,q.p[2]+dz],q.v,.55,.75),weights[j]/sum*q.strength);}
    if(random.u()<.45)add(Y,atom(layouts[l],[q.p[0]+1.1,q.p[1]-.65,q.p[2]],q.v,.55,.75),.18*q.strength);
   }
   if(mode==="changed-clutter")add(Y,atom(layouts[l],[5.3,4.7,1.05],[0,0],.55,.75),.8);
   const fits=[fit(dicts[l],Y,train,hold,false),fit(edicts[l],Y,train,hold,false)];
   for(let i=0;i<names.length;i++){const f=fits[i%2],sel=choose(f,i>=2);evaluate(scene[names[i]],sel,truth,f);evaluate(tot[names[i]],sel,truth,f)}
  }
  scenes.push({layout:l,mode,seed,metrics:scene});
 }
 for(const m of Object.values(tot)){ok(m.frames===160,"frame accounting");ok(m.tp+m.fn===m.truth,"truth accounting");ok(m.exact+m.over+m.under===m.frames,"count accounting")}
 return {scope:"Synthetic same-frame point vs extended-template count diagnostic, not tracker or measured hardware. Receiver held out from fitting, used to select count, not independent predictive test. No truth used by inference.",parameters:{R,D,dr,dv,sigma,threshold,dictSizes:dicts.map(d=>d.length),matchingRadius:.75,framesPerScene:8,layouts,velocityGrid:vel,seedRule:"1704301+1009*layout+37*modeIndex",suppression:false,templateOffsets,randomizedGenerator:"per-frame independent scattering weights and rotation; broad-single horizontal spread 2.4x"},assertions:checks,totals:tot,scenes};
})(),null,2));
