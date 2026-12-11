// Iteration 15: causal receiver-disjoint range-history consistency.
// Derived from slow-motion-validation.mjs blob ad71a7d64f21999690b5d284ee1471d7b98b6dca.
// Run node research/temporal-fusion/range-history-validation.mjs
function experiment(){
 const R=16,D=20,dr=.7,dv=.2,sigma=.05,dt=.25;
 const layouts=[[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],[[.4,.3,1],[9.6,.4,1.3],[9.8,9.5,1],[.4,9.6,1.3],[9.7,5.1,2.5]]];
 let assertions=0;function ok(x,msg){assertions++;if(!x)throw Error(msg)}
 function rng(seed){let s=seed;const u=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)+.5)/4294967296;return {u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}}
 const modes=["still","slow01","slow025","walk","stop","crossing","weak","independent-offset","coherent-offset","dropout","empty","moving-object"];
 const policies=["coarse_train","fine_train","fine_disjoint","fine_persistent","range_short","range_long"];
 const vel=speeds=>[[0,0],...speeds.flatMap(s=>Array.from({length:16},(_,i)=>[s*Math.cos(i*Math.PI/8),s*Math.sin(i*Math.PI/8)]))];
 const coarse=vel([1]),fine=vel([.1,.25,.5,1]);
 const norm=a=>a.reduce((s,x)=>s+x*x,0),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 function geom(s,p){const dx=p[0]-s[0],dy=p[1]-s[1],dz=p[2]-s[2],r=Math.hypot(dx,dy,dz),az=Math.atan2(dy,dx)-Math.atan2(5-s[1],5-s[0]),de=Math.asin(dz/r)-Math.atan2(1.1-s[2],Math.hypot(5-s[0],5-s[1]));return {r,u:[dx/r,dy/r],visible:r<10&&Math.abs(Math.atan2(Math.sin(az),Math.cos(az)))<=Math.PI/4&&Math.abs(de)<=Math.PI/4,gain:Math.cos(az)**2*Math.cos(de)**2*(5/Math.max(2,r))**2}}
 function gauss(n,center,width){return Array.from({length:n},(_,i)=>Math.exp(-.5*((i-center)/width)**2))}
 function range(g,w=.68){return gauss(R,g.r/dr-.5,w)}
 const grids=layouts.map(s=>{const out=[];for(let x=.35;x<10;x+=.7)for(let y=.35;y<10;y+=.7){const p=[x,y,1.1],g=s.map(s=>geom(s,p)),a=g.map(g=>range(g));out.push({p,g,a,n:a.map(norm)})}return out});
 function render(s,targets,random,offsets){const y=s.map(()=>Array.from({length:R*D},()=>sigma*random.n()));for(const t of targets)for(let i=0;i<5;i++){const g=geom(s[i],t.p);if(!g.visible)continue;const a=range(g,.55),b=gauss(D,9.5+(dot(g.u,t.v)+offsets[i])/dv,.75);for(let r=0;r<R;r++)for(let d=0;d<D;d++)y[i][r*D+d]+=t.a*g.gain*a[r]*b[d]}return y}
 function locate(Y,grid,train){const profiles=Y.map(a=>a&&Array.from({length:R},(_,r)=>a.slice(r*D,(r+1)*D).reduce((s,x)=>s+x,0)));let best=null,score=0;for(const q of grid){const vis=train.filter(i=>q.g[i].visible&&Y[i]);if(vis.length<2)continue;const gains=vis.map(i=>Math.max(0,dot(q.a[i],profiles[i]))**2/q.n[i]/(D*sigma*sigma));if(gains.filter(x=>x>=4).length<2)continue;const z=gains.reduce((s,x)=>s+x,0);if(z>score){score=z;best=q}}return score>=25?best:null}
 function profiles(q,Y){return Y.map((a,i)=>{if(!a||!q.g[i].visible)return null;return Array.from({length:D},(_,d)=>{let z=0;for(let r=0;r<R;r++)z+=q.a[i][r]*a[r*D+d];return z/Math.sqrt(q.n[i])/sigma})})}
 function gain(p,g,v){if(!p)return 0;const b=gauss(D,9.5+dot(g.u,v)/dv,.85);return Math.max(0,dot(p,b))**2/norm(b)}
 function infer(q,P,train,hold,V){if(!q)return {train:false,held:false,available:false,v:[0,0]};const diff=(v,i)=>gain(P[i],q.g[i],v)-gain(P[i],q.g[i],[0,0]);let best=0,v=[0,0];for(const u of V){const z=train.reduce((s,i)=>s+diff(u,i),0);if(z>best){best=z;v=u}}const yes=best>=18&&train.filter(i=>P[i]&&diff(v,i)>=9).length>=2;const available=hold.every(i=>P[i]);return {train:yes,available,held:yes&&available&&hold.every(i=>diff(v,i)>=9),v}}
 // Range-integrated measurements from held receivers only. Fixed present endpoint
 // nuisance search for both hypotheses; constant velocity frozen by training.
 function rangeProfiles(Y){return Y.map(a=>a&&Array.from({length:R},(_,r)=>a.slice(r*D,(r+1)*D).reduce((s,x)=>s+x,0)))}
 function rangeHistory(q,v,hist,hold,s,W){
  const h=hist.slice(-W);
  if(!q||h.length<W||!hold.every(i=>h[h.length-1].P[i])||!hold.every(i=>h.filter(e=>e.P[i]).length>=Math.ceil(.75*W)))return {available:false,positive:false,delta:null};
  const end=h[h.length-1].f;
  function fit(u){
   let best=-Infinity,endpoint=null;
   for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){
    const p=[q.p[0]+dx*.35,q.p[1]+dy*.35,q.p[2]];
    let score=0;
    for(const e of h)for(const i of hold){if(!e.P[i])continue;
     const t=(end-e.f)*dt,g=geom(s[i],[p[0]-u[0]*t,p[1]-u[1]*t,p[2]]);
     if(!g.visible)continue;
     const a=range(g);score+=Math.max(0,dot(a,e.P[i]))**2/(norm(a)*D*sigma*sigma);
    }
    if(score>best){best=score;endpoint=p}
   }
   return {score:best,endpoint};
  }
  const moving=fit(v),still=fit([0,0]),delta=moving.score-still.score;
  return {available:true,positive:delta>=18,delta};
 }
 function target(mode,f,randomOffset,angle){const speed=mode==="slow01"?.1:mode==="slow025"?.25:mode==="still"||mode.includes("offset")?0:mode==="stop"&&f>=3?0:mode==="weak"?.25:1;const t=mode==="stop"?Math.min(f,3)*dt:f*dt,base=mode==="stop"?1:speed;const v=[speed*Math.cos(angle),speed*Math.sin(angle)],p=[4.6+base*t*Math.cos(angle),4.8+randomOffset+base*t*Math.sin(angle),1.1];if(mode==="empty")return [];const a={p,v,a:mode==="weak"?.35:1};if(mode==="crossing")return [a,{p:[6.5-f*dt,5.1+randomOffset,1.1],v:[-1,0],a:.8}];return [a]}
 function metric(){return {frames:0,located:0,matched:0,moving:0,moving_matched:0,stationary_matched:0,tp:0,fp:0,fn:0,stationary_positive:0,unmatched_positive:0,unavailable:0}}
 function count(m,q,truth,positive,available){m.frames++;if(!available)m.unavailable++;if(q)m.located++;const nearest=q?truth.map(t=>({t,d:dist(q.p,t.p)})).sort((a,b)=>a.d-b.d)[0]:null;const matched=nearest&&nearest.d<=.75;const moving=truth.filter(t=>Math.hypot(...t.v)>.001);m.moving+=moving.length;if(matched){m.matched++;if(Math.hypot(...nearest.t.v)>.001)m.moving_matched++;else m.stationary_matched++}const tp=!!(positive&&matched&&Math.hypot(...nearest.t.v)>.001);m.tp+=+tp;m.fp+=+(positive&&!tp);m.fn+=moving.length-+tp;if(positive&&matched&&!tp)m.stationary_positive++;if(positive&&!matched)m.unmatched_positive++;ok(!positive||!!q,"no output without candidate")}
 const totals=Object.fromEntries(policies.map(p=>[p,metric()])), byMode=Object.fromEntries(modes.map(m=>[m,Object.fromEntries(policies.map(p=>[p,metric()]))]));
 const eligible=Object.fromEntries([4,12].map(W=>[W,Object.fromEntries(modes.map(m=>[m,{frames:0,deltaSum:0,train:metric(),doppler:metric(),range:metric()}]))]));
 const seeds=[];let tensors=0,masked=0;
 for(let l=0;l<2;l++)for(let k=0;k<2;k++)for(let mi=0;mi<modes.length;mi++){
  const mode=modes[mi],seed=3917317+10007*l+101*k+37*mi;seeds.push({l,k,mode,seed});const random=rng(seed),off=(random.u()-.5)*.8,angle=2*Math.PI*random.u(),bias=Array.from({length:5},()=>.18*random.n());
  let history=[],last=null,rangeHist=[];
  for(let f=0;f<12;f++){
   const truth=target(mode,f,off,angle),s=layouts[l],offsets=mode==="independent-offset"?bias:mode==="coherent-offset"?s.map(s=>dot(geom(s,truth[0].p).u,[.25,0])):[0,0,0,0,0];
   const Y=render(s,truth,random,offsets);tensors+=5;
   const hold=[(k+l)%5,(k+l+2)%5],train=[0,1,2,3,4].filter(i=>!hold.includes(i));if(mode==="dropout"&&(f===3||f===4)){Y[hold[0]]=null;masked++}
   const q=locate(Y,grids[l],train),P=q?profiles(q,Y):[],a=infer(q,P,train,hold,coarse),b=infer(q,P,train,hold,fine);
   if(!q||!last||dist(last,q.p)>1.15)history=[];history=history.filter(t=>f-t<=2);if(b.held)history.push(f);const persistent=b.held&&history.length>=2;last=q?q.p:null;
   rangeHist.push({f,P:rangeProfiles(Y)});if(rangeHist.length>12)rangeHist.shift();
   const short=rangeHistory(q,b.v,rangeHist,hold,s,4),long=rangeHistory(q,b.v,rangeHist,hold,s,12);
   const values=[a.train,b.train,b.held,persistent,b.train&&short.positive,b.train&&long.positive];
   ok(!values[4]||short.available,"short availability");ok(!values[5]||long.available,"long availability");
   if(f<3)ok(!short.available,"short warmup");if(f<11)ok(!long.available,"long warmup");
   ok(!b.held||b.train&&b.available,"held gate");ok(!persistent||b.held,"fresh gate");
   if(mode==="dropout"&&(f===3||f===4))ok(!b.held&&!persistent,"dropout abstain");
   for(let j=0;j<policies.length;j++){const available=j<2?!!q:j<4?b.available:j===4?short.available:long.available;count(totals[policies[j]],q,truth,values[j],available);count(byMode[mode][policies[j]],q,truth,values[j],available)}
   // Compare on common eligible frames, with all methods evaluated on same truth.
   for(const [W,h] of [[4,short],[12,long]])if(h.available){const m=eligible[W][mode];m.frames++;for(const [name,positive] of [["train",b.train],["doppler",b.held],["range",b.train&&h.positive]])count(m[name],q,truth,positive,true);m.deltaSum+=h.delta;}
  }
 }
 // Exact offset/motion equivalence at fixed position, same seed; not an entire trajectory equivalence.
 const s=layouts[0],p=[5,5,1.1],v=[.25,0],one=[{p,v,a:1}],zero=[{p,v:[0,0],a:1}];
 const A=render(s,one,rng(13),[0,0,0,0,0]),B=render(s,zero,rng(13),s.map(s=>dot(geom(s,p).u,v)));
 ok(JSON.stringify(A)===JSON.stringify(B),"offset equivalence");
 // Alter held observations: training candidate and velocity must be unchanged.
 const train=[0,1,3],hold=[2,4],q=locate(A,grids[0],train),P=q?profiles(q,A):[],changed=A.map((x,i)=>hold.includes(i)?x.map(z=>z+3):x);
 const q2=locate(changed,grids[0],train),P2=q2?profiles(q2,changed):[];
 ok(q&&q===q2,"held location independence");ok(JSON.stringify(infer(q,P,train,hold,fine).v)===JSON.stringify(infer(q2,P2,train,hold,fine).v),"held velocity independence");
 // Direct noiseless control: held range profiles distinguish a translating
 // point from a stationary Doppler-offset point; absent observations abstain.
 const testHist=(moving)=>Array.from({length:12},(_,f)=>({f,P:rangeProfiles(render(s,[{p:[5-(moving?(11-f)*dt*.5:0),5,1.1],v:[.5,0],a:2}],{n:()=>0},[0,0,0,0,0]))}));
 const tq={p:[5,5,1.1]},mh=testHist(true),sh=testHist(false);
 const mr=rangeHistory(tq,[.5,0],mh,hold,s,12),sr=rangeHistory(tq,[.5,0],sh,hold,s,12);
 ok(mr.positive&&sr.delta<0,"range history separates ideal controls");
 ok(!rangeHistory(tq,[.5,0],mh.slice(0,11),hold,s,12).available,"no future samples");
 ok(!rangeHistory(tq,[.5,0],mh.map((e,j)=>j===11?{...e,P:e.P.map((a,i)=>i===hold[0]?null:a)}:e),hold,s,12).available,"missing latest held receiver");
 for(const m of Object.values(totals)){ok(m.tp+m.fn===m.moving,"count");ok(m.matched===m.moving_matched+m.stationary_matched,"match count")}
 return {scope:"Synthetic causal single-candidate range-history consistency; no identity tracking or semantic classification.",parameters:{R,D,dr,dv,sigma,dt,layouts,coarse,fine,seedRule:"3917317+10007*layout+101*replicate+37*modeIndex",scenes:seeds.length,framesPerScene:12,tensors,masked,rangeGrid:.7,assumedHeight:1.1,rangeThreshold:25,rangeSupport:4,trainThreshold:18,receiverThreshold:9,matchRadius:.75,history:"two of last three, current held evidence required",hold:"fixed two receivers per scene, no refit velocity on hold",rangeHistory:{windows:[4,12],endOffsets:[-0.7,-0.35,0,0.35,0.7],threshold:18,minFraction:.75,noiseModel:"independent integrated signed Gaussian bins",motion:"current train velocity constant backward over past observations"}},assertions,totals,byMode,eligible,controls:{moving:mr,still:sr},seeds};
}
console.log(JSON.stringify(experiment(),null,2));
