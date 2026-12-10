// Iteration 13: causal motion-supported scattering labels; not person classification.
// Derived from extended-template-count.mjs blob ef8d1b829b60335357f40745eb246e0bb58bb063.
// Run: node research/temporal-fusion/motion-evidence-confirmation.mjs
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

 // Use fitted candidates only; per-receiver amplitude is a nuisance parameter.
 // Compare moving template to same-position stationary template on residual after subtracting other atoms.
 function motionVote(selected,Y,train,sensors){
  return selected.map(([q,a],j)=>{
   const res=Y.map(x=>Float64Array.from(x));
   for(let k=0;k<selected.length;k++)if(k!==j)add(res,selected[k][0].a,-selected[k][1]);
   const stationary=atom(sensors,q.p,[0,0]);
   const gain=(x,i)=>x[i].n>0?Math.max(0,dot(x,res,i))**2/x[i].n:0;
   const votes=train.map(i=>(gain(q.a,i)-gain(stationary,i))/sigma**2);
   return votes.filter(x=>x>=9).length>=2;
  });
 }
 // One-to-one nearest-position association; no extrapolated outputs. Track histories reset after two missed frames.
 // Missing frames contribute no votes. A positive label is evidence for motion, not human identity.
 function tracker(){
  let tracks=[],next=0,last=-1;
  return (selected,votes,frame)=>{
   ok(frame>last,"strict causal order");last=frame;
   tracks=tracks.filter(t=>frame-t.last<=2);
   const pairs=[];
   for(let i=0;i<tracks.length;i++)for(let j=0;j<selected.length;j++){
    const d=dist(tracks[i].p,selected[j][0].p);if(d<=1.15)pairs.push({i,j,d});
   }
   pairs.sort((a,b)=>a.d-b.d||a.i-b.i||a.j-b.j);
   const used=new Set(),assigned=new Map();
   for(const {i,j} of pairs)if(!used.has(i)&&!assigned.has(j)){used.add(i);assigned.set(j,tracks[i])}
   return selected.map((a,j)=>{
    let t=assigned.get(j);if(!t){t={id:next++,p:a[0].p,last:frame,history:[],ever:false};tracks.push(t)}
    t.history=t.history.filter(f=>frame-f<=2);
    if(votes[j])t.history.push(frame);
    const recent=t.history.length>=2;t.ever||=recent;t.p=a[0].p;t.last=frame;
    return {id:t.id,atom:a,immediate:votes[j],recent,ever:t.ever};
   });
  }
 }
 const modes=["moving-person","stationary-person","stationary-object","moving-object","stop","crossing","weak-crossing","parallel","dropout","changed-clutter","empty","slow-person"];
 const names=["all_scatterers","instant_motion","recent_motion","historical_motion"];
 const label=(mode,frame,off)=>{
  const t=frame*.25,x=4+t,y=4.8+off,a={p:[x,y,1.05],v:[1,0],strength:1},b={p:[6-t,y+.35,1.15],v:[-1,0],strength:1};
  if(mode==="stationary-person"||mode==="stationary-object")return [{...a,p:[4.6,y,1.05],v:[0,0]}];
  if(mode==="moving-person"||mode==="moving-object")return [a];
  if(mode==="stop")return [{...a,p:[4+Math.min(t,.75),y,1.05],v:t<.75?[1,0]:[0,0]}];
  if(mode==="crossing"||mode==="dropout")return [a,b];
  if(mode==="weak-crossing")return [a,{...b,strength:.3}];
  if(mode==="parallel")return [a,{...b,p:[x+.2,y+.65,1.15],v:[1,0]}];
  if(mode==="slow-person")return [{...a,p:[4+.25*t,y,1.05],v:[.25,0]}];
  return [];
 };
 function metric(){return {frames:0,truth:0,tp:0,fp:0,fn:0,stationary:0,stationary_tp:0,drop_truth:0,drop_tp:0,empty_frames:0,empty_fp:0,crossing_truth:0,crossing_tp:0}}
 function evaluate(m,selected,truth,mode,missing){
  let best={n:-1,error:Infinity,indices:[]};
  function walk(i,used,matched,error,indices){
   if(i===truth.length){if(matched>best.n||matched===best.n&&error<best.error)best={n:matched,error,indices:[...indices]};return}
   walk(i+1,used,matched,error,indices);
   for(let j=0;j<selected.length;j++)if(!(used&(1<<j))){
    const d=Math.hypot(...truth[i].p.map((x,h)=>x-selected[j][0].p[h]));
    if(d<=.75)walk(i+1,used|(1<<j),matched+1,error+d,[...indices,i]);
   }
  }walk(0,0,0,0,[]);
  m.frames++;m.truth+=truth.length;m.tp+=best.n;m.fp+=selected.length-best.n;m.fn+=truth.length-best.n;
  m.stationary+=truth.filter(q=>Math.hypot(...q.v)<.01).length;m.stationary_tp+=best.indices.filter(i=>Math.hypot(...truth[i].v)<.01).length;
  if(missing){m.drop_truth+=truth.length;m.drop_tp+=best.n}
  if(!truth.length){m.empty_frames++;m.empty_fp+=selected.length}
  if(mode.includes("crossing")){m.crossing_truth+=truth.length;m.crossing_tp+=best.n}
 }
 const known=dicts[0].find(q=>q.a.every(x=>x.n>0)&&Math.hypot(...q.v)>.9);
 ok(!!known,"visible moving atom");
 const Y=zeros();add(Y,known.a,1);
 ok(motionVote([[known,1]],Y,[0,1,2,3],layouts[0])[0],"exact moving evidence");
 const still={...known,v:[0,0],a:atom(layouts[0],known.p,[0,0])},Z=zeros();add(Z,still.a,1);
 ok(!motionVote([[still,1]],Z,[0,1,2,3],layouts[0])[0],"stationary null");
 const probe=tracker();ok(!probe([[known,1]],[true],0)[0].recent,"first vote tentative");
 ok(probe([[known,1]],[true],1)[0].recent,"second vote confirms");probe([],[],2);
 const p=probe([[known,1]],[false],3)[0];ok(!p.recent&&p.ever,"history versus fresh vote");
 probe([],[],4);probe([],[],5);ok(!probe([[known,1]],[false],6)[0].ever,"expiry resets identity");
 const totals=Object.fromEntries(names.map(n=>[n,metric()])),scenes=[];
 for(let l=0;l<2;l++)for(let mi=0;mi<modes.length;mi++){
  const mode=modes[mi],pairIndex=mode==="stationary-object"?1:mode==="moving-object"?0:mi;
  const seed=1807301+1009*l+37*pairIndex,random=rng(seed),off=(random.u()-.5)*.8,update=tracker(),scene=Object.fromEntries(names.map(n=>[n,metric()])),signature=[];
  for(let frame=0;frame<8;frame++){
   const scatter=label(mode,frame,off),truth=mode.endsWith("object")?[]:scatter,hold=(frame+pairIndex+l)%5,missing=mode==="dropout"&&(frame===3||frame===4),train=[0,1,2,3,4].filter(i=>i!==hold),Y=zeros();
   for(const a of Y)for(let i=0;i<B;i++)a[i]=sigma*random.n();
   for(const q of scatter){
    const shape=[[0,0,0,.5],[.18,0,.35,.17],[-.18,0,.35,.17],[0,.12,-.45,.16]],weights=shape.map(a=>a[3]*(.5+random.u())),sum=weights.reduce((a,b)=>a+b,0),angle=2*Math.PI*random.u();
    for(let j=0;j<shape.length;j++){const [dx,dy,dz]=shape[j];add(Y,atom(layouts[l],[q.p[0]+dx*Math.cos(angle)-dy*Math.sin(angle),q.p[1]+dx*Math.sin(angle)+dy*Math.cos(angle),q.p[2]+dz],q.v,.55,.75),weights[j]/sum*q.strength)}
    if(random.u()<.45)add(Y,atom(layouts[l],[q.p[0]+1.1,q.p[1]-.65,q.p[2]],q.v,.55,.75),.18*q.strength);
   }
   if(mode==="changed-clutter")add(Y,atom(layouts[l],[5.3,4.7,1.05],[0,0],.55,.75),.8);
   const selected=missing?[]:choose(fit(dicts[l],Y,train,hold,false),false);
   const votes=motionVote(selected,Y,train,layouts[l]),rows=update(selected,votes,frame);
   const outputs=[selected,...["immediate","recent","ever"].map(k=>rows.filter(r=>r[k]).map(r=>r.atom))];
   signature.push({tensorSums:Y.map(a=>a.reduce((s,x)=>s+x,0)),rows:rows.map(r=>[r.id,r.atom[0].p,r.atom[0].v,r.immediate,r.recent,r.ever])});
   for(let i=0;i<names.length;i++){evaluate(scene[names[i]],outputs[i],truth,mode,missing);evaluate(totals[names[i]],outputs[i],truth,mode,missing)}
  }
  scenes.push({layout:l,mode,seed,metrics:scene,signature});
 }
 for(let l=0;l<2;l++)for(const type of ["stationary","moving"]){
  const a=scenes.find(s=>s.layout===l&&s.mode===type+"-person"),b=scenes.find(s=>s.layout===l&&s.mode===type+"-object");
  ok(JSON.stringify(a.signature)===JSON.stringify(b.signature),"observational equivalence control");
 }
 for(const s of scenes)delete s.signature;
 for(const m of Object.values(totals)){ok(m.frames===192,"frame accounting");ok(m.tp+m.fn===m.truth,"truth accounting");m.precision=m.tp/(m.tp+m.fp);m.recall=m.tp/m.truth;m.f1=2*m.tp/(2*m.tp+m.fp+m.fn)}
 return {scope:"Synthetic motion-evidence labeling, not human classification or full tracker. Identical person/object controls intentionally share simulated observations; no physical equivalence claim.",parameters:{R,D,dr,dv,sigma,threshold,layouts,velocityGrid:vel,seedRule:"1807301+1009*layout+37*modeIndex; object pair uses corresponding person index",motionVotes:"two training receivers each moving vs stationary profiled amplitude gain difference >=9 sigma^2",confirmation:"two positive votes in last three frame indices; historical retained until association expires; no coasting",matchingRadius:.75,framesPerScene:8,generatedTensors:960,maskedTensors:20},assertions:checks,totals,scenes};
})(),null,2));
