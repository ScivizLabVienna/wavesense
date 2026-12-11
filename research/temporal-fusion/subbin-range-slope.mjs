// Iteration 16: synthetic causal sub-bin range slope; run with Node.js.
// Independent diagnostic, not a production tracker. Prior source ee8056cbde183d28661ff5d2df3acf058ca122b7.
function experiment(){
const R=16,D=20,dr=.7,dv=.2,noise=.05,dt=.25,F=40,W=[4,12,24],driftBound=.05;
const layouts=[[[.2,.3,1],[9.8,.4,1.3],[9.7,9.6,1],[.3,9.7,1.4],[5.3,.2,2.6]],[[.3,1.1,1.3],[9.6,.6,1.1],[9.1,9.7,1.4],[.4,8.9,1],[9.8,5.6,2.4]]];
const modes=["still","slow01","slow025","walk","stop","crossing","dropout","offset","drift-offset","changed-clutter","empty","weak"];
let assertions=0;function ok(x,msg){assertions++;if(!x)throw Error(msg)}
function rng(seed){let s=seed;const u=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)+.5)/4294967296;return{u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}}
const dot=(a,b)=>a.reduce((z,x,i)=>z+x*b[i],0),sq=a=>dot(a,a),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const gauss=(n,c,w)=>Array.from({length:n},(_,i)=>Math.exp(-.5*((i-c)/w)**2));
function geom(s,p){const x=p[0]-s[0],y=p[1]-s[1],z=1.1-s[2],r=Math.hypot(x,y,z),az=Math.atan2(y,x)-Math.atan2(5-s[1],5-s[0]),el=Math.asin(z/r)-Math.atan2(1.1-s[2],Math.hypot(5-s[0],5-s[1]));return{r,u:[x/r,y/r],visible:r<10&&Math.abs(Math.atan2(Math.sin(az),Math.cos(az)))<=Math.PI/4&&Math.abs(el)<=Math.PI/4,gain:Math.cos(az)**2*Math.cos(el)**2*(5/Math.max(2,r))**2}}
const rt=(r,w=.68)=>gauss(R,r/dr-.5,w);
const grids=layouts.map(s=>{let a=[];for(let x=.35;x<10;x+=.7)for(let y=.35;y<10;y+=.7){let p=[x,y],g=s.map(z=>geom(z,p)),t=g.map(z=>rt(z.r));a.push({p,g,t,n:t.map(sq)})}return a});
const fine=[[0,0],...[.1,.25,.5,1].flatMap(a=>Array.from({length:16},(_,i)=>[a*Math.cos(i*Math.PI/8),a*Math.sin(i*Math.PI/8)]))];
const subbin=Array.from({length:320},(_,i)=>{let r=(i+.5)*.035,a=rt(r);return{r,a,n:sq(a)}});
function render(s,targets,random,rb,db){let Y=s.map(()=>Array.from({length:R*D},()=>noise*random.n()));for(const t of targets)for(let i=0;i<5;i++){let g=geom(s[i],t.p);if(!g.visible)continue;let a=rt(g.r+rb[i],.55),b=gauss(D,9.5+(dot(g.u,t.v)+db[i])/dv,.75);for(let r=0;r<R;r++)for(let d=0;d<D;d++)Y[i][r*D+d]+=t.a*g.gain*a[r]*b[d]}return Y}
function profiles(Y){return Y.map(a=>a&&Array.from({length:R},(_,r)=>a.slice(r*D,(r+1)*D).reduce((s,x)=>s+x,0)))}
function locate(P,grid,train){let best=null,high=25;for(const q of grid){let s=0,n=0;for(const i of train){if(!P[i]||!q.g[i].visible)continue;let z=Math.max(0,dot(q.t[i],P[i]))**2/(q.n[i]*D*noise**2);s+=z;n+=+(z>=4)}if(n>=2&&s>high){high=s;best=q}}return best}
function infer(q,Y,train){if(!q)return{positive:false,v:[0,0]};let P=Y.map((a,i)=>a&&q.g[i].visible?Array.from({length:D},(_,d)=>{let s=0;for(let r=0;r<R;r++)s+=q.t[i][r]*a[r*D+d];return s/Math.sqrt(q.n[i])/noise}):null);
function score(i,v){if(!P[i])return 0;let b=gauss(D,9.5+dot(q.g[i].u,v)/dv,.85);return Math.max(0,dot(P[i],b))**2/sq(b)}
let zero=train.map(i=>score(i,[0,0])),high=0,v=[0,0],parts=[];for(const u of fine){let a=train.map((i,j)=>score(i,u)-zero[j]),z=a.reduce((s,x)=>s+x,0);if(z>high){high=z;v=u;parts=a}}
return{positive:high>=18&&parts.filter(z=>z>=9).length>=2,v}}
function center(P,g){if(!P||!g.visible)return null;let best=null,high=12;for(const q of subbin){if(Math.abs(q.r-g.r)>1.4)continue;let z=Math.max(0,dot(q.a,P))**2/(q.n*D*noise**2);if(z>high){high=z;best=q.r}}return best}
function slope(t,y){let mt=t.reduce((a,b)=>a+b,0)/t.length,my=y.reduce((a,b)=>a+b,0)/y.length,den=t.reduce((a,x)=>a+(x-mt)**2,0),b=t.reduce((a,x,i)=>a+(x-mt)*(y[i]-my),0)/den;let e=y.reduce((a,x,i)=>a+(x-my-b*(t[i]-mt))**2,0);return{b,se:Math.max(.12,Math.sqrt(e/(t.length-2)))/Math.sqrt(den)}}
function confirm(q,v,h,hold,s,w){if(!q||h.length<w)return null;let a=h.slice(-w),last=a.at(-1),pairs=[];for(const i of hold){if(last.c[i]===null)return null;let b=a.filter(e=>e.c[i]!==null);if(b.length<Math.ceil(.75*w))return null;let t=b.map(e=>(e.f-last.f)*dt),z=slope(t,b.map(e=>e.c[i])),pred=slope(t,t.map(t=>geom(s[i],[q.p[0]+v[0]*t,q.p[1]+v[1]*t]).r)).b;pairs.push({b:z.b,se:z.se,pred})}
function cmp(bound){const cost=(x,m)=>((Math.max(0,Math.abs(x.b-m)-bound))/x.se)**2;let n=pairs.reduce((a,x)=>a+cost(x,0),0),m=pairs.reduce((a,x)=>a+cost(x,x.pred),0);return{positive:n-m>=9&&m<=9,delta:n-m}}
return{zero:cmp(0),bounded:cmp(driftBound),pairs}}
function targets(mode,t,ang,off){let speed=mode==="slow01"?.1:mode==="slow025"||mode==="weak"||mode==="dropout"?.25:mode==="walk"||mode==="stop"||mode==="crossing"?.5:0,tt=mode==="stop"?Math.min(t,3):t,dir=[Math.cos(ang),Math.sin(ang)],v=dir.map(x=>x*(mode==="stop"&&t>=3?0:speed)),p=[5+off+speed*(tt-4.875)*dir[0],5+speed*(tt-4.875)*dir[1]];if(mode==="empty"||mode==="changed-clutter")return[];let a=[{p,v,a:mode==="weak"?.35:1}];if(mode==="crossing")a.push({p:[5-off-speed*(t-4.875)*dir[0]+.3,5-speed*(t-4.875)*dir[1]],v:dir.map(x=>-speed*x),a:.85});return a}
function metric(){return{frames:0,eligible:0,moving:0,stationary:0,matchedMoving:0,matchedStationary:0,occupancyTP:0,occupancyFP:0,occupancyFN:0,policies:Object.fromEntries(["doppler","zero","bounded"].map(k=>[k,{tp:0,fp:0,fn:0,stationaryPositive:0,unmatchedPositive:0}]))}}
const results=Object.fromEntries(W.map(w=>[w,Object.fromEntries(modes.map(m=>[m,metric()]))])),seeds=[];let tensors=0,masked=0;
for(let l=0;l<2;l++)for(let k=0;k<2;k++)for(let mi=0;mi<modes.length;mi++){
let mode=modes[mi],seed=7160393+10007*l+101*k+37*mi,random=rng(seed),ang=2*Math.PI*random.u(),off=(random.u()-.5)*.8,s=layouts[l],hold=[(k+l)%5,(k+l+2)%5],train=[0,1,2,3,4].filter(i=>!hold.includes(i)),bias=s.map(()=>.08*random.n()),drift=s.map(()=>.07*(random.u()-.5)),h=[],last=null;
seeds.push({l,k,mode,seed,hold});
for(let f=0;f<F;f++){let t=f*dt,truth=targets(mode,t,ang,off),scatter=truth.slice();if(mode==="changed-clutter"&&f>=12)scatter.push({p:[5.2,5.3],v:[0,0],a:1});
let db=s.map(z=>mode==="offset"||mode==="drift-offset"?dot(geom(z,truth[0].p).u,[mode==="offset"?.25:.1,0]):0);
let rb=s.map((z,i)=>bias[i]+drift[i]*t+(mode==="drift-offset"?geom(z,[truth[0].p[0]+.1*t,truth[0].p[1]]).r-geom(z,truth[0].p).r:0));
let Y=render(s,scatter,random,rb,db);tensors+=5;
if(mode==="dropout"&&((f>=12&&f<17)||(f>=27&&f<30))){Y[hold[0]]=null;masked++}
let P=profiles(Y),q=locate(P,grids[l],train),a=infer(q,Y,train);
if(!q||!last||dist(q.p,last)>1.15)h=[];last=q?q.p:null;
let c=s.map((_,i)=>q&&hold.includes(i)?center(P[i],q.g[i]):null);h.push({f,c});if(h.length>24)h.shift();
let nearest=q?truth.map(z=>({z,d:dist(z.p,q.p)})).sort((a,b)=>a.d-b.d)[0]:null,match=!!(nearest&&nearest.d<=.75),moving=match&&Math.hypot(...nearest.z.v)>.001,nm=truth.filter(z=>Math.hypot(...z.v)>.001).length;
for(const w of W){let z=confirm(q,a.v,h,hold,s,w),m=results[w][mode];m.frames++;m.occupancyTP+=+match;m.occupancyFP+=+(!!q&&!match);m.occupancyFN+=truth.length-+match;
if(f<w-1)ok(!z,"no future samples");if(!Y[hold[0]])ok(!z,"missing current hold abstains");if(!z)continue;
m.eligible++;m.moving+=nm;m.stationary+=truth.length-nm;m.matchedMoving+=+moving;m.matchedStationary+=+(match&&!moving);
for(const [key,yes] of [["doppler",a.positive],["zero",a.positive&&z.zero.positive],["bounded",a.positive&&z.bounded.positive]]){let p=m.policies[key],tp=!!(yes&&moving);p.tp+=+tp;p.fp+=+(yes&&!tp);p.fn+=nm-+tp;p.stationaryPositive+=+(yes&&match&&!moving);p.unmatchedPositive+=+(yes&&!match);ok(!yes||!!q,"no output without candidate")}
}
}
}
const ss=slope([0,1,2,3],[2,2.1,2.2,2.3]);ok(Math.abs(ss.b-.1)<1e-12,"sub-bin slope");ok(Math.abs(slope([0,1,2,3],[12,12.1,12.2,12.3]).b-ss.b)<1e-12,"intercept invariance");
const s=layouts[0],p=[5,5],v=[.25,0],hold=[2,4],train=[0,1,3],q={p},hist=Array.from({length:24},(_,f)=>({f,c:s.map(z=>geom(z,[p[0]+v[0]*(f-23)*dt,p[1]]).r)})),still=hist.map(e=>({...e,c:s.map(z=>geom(z,p).r)}));let moving=confirm(q,v,hist,hold,s,24),stationary=confirm(q,v,still,hold,s,24);ok(moving.zero.positive&&moving.bounded.positive,"ideal .25 motion");ok(!stationary.zero.positive&&!stationary.bounded.positive,"ideal stationary");ok(!confirm(q,v,hist.slice(1),hold,s,24),"warmup");let miss=hist.map((e,j)=>j===23?{...e,c:e.c.map((x,i)=>i===2?null:x)}:e);ok(!confirm(q,v,miss,hold,s,24),"latest missing");
const slow=[.1,0],sh=hist.map(e=>({...e,c:s.map(z=>geom(z,[p[0]+slow[0]*(e.f-23)*dt,p[1]]).r)}));let slowControl=confirm(q,slow,sh,hold,s,24);ok(slowControl.zero.positive&&!slowControl.bounded.positive,"ideal slow motion tradeoff");
// Same tensor at a fixed point when receiver Doppler offsets are free.
let A=render(s,[{p,v,a:1}],rng(12),s.map(()=>0),s.map(()=>0)),B=render(s,[{p,v:[0,0],a:1}],rng(12),s.map(()=>0),s.map(z=>dot(geom(z,p).u,v)));ok(JSON.stringify(A)===JSON.stringify(B),"instantaneous Doppler ambiguity");
let P=profiles(A),qa=locate(P,grids[0],train),C=A.map((a,i)=>hold.includes(i)?a.map(x=>x+5):a),qc=locate(profiles(C),grids[0],train);ok(qa&&qa===qc,"held location disjoint");ok(JSON.stringify(infer(qa,A,train))===JSON.stringify(infer(qc,C,train)),"held velocity disjoint");
for(const w of W)for(const m of Object.values(results[w]))for(const a of Object.values(m.policies)){ok(a.tp+a.fn===m.moving,"count");ok(a.fp===a.stationaryPositive+a.unmatchedPositive,"false positives partition")}
return{scope:"synthetic single-candidate causal sub-bin range-slope diagnostic; no physical or identity claims",parameters:{R,D,dr,dv,noise,dt,F,W,layouts,driftBound,rangeCenterStep:.035,rangeFitWidth:.68,rangeRenderWidth:.55,rangeSearchRadius:1.4,rangeScore:12,slopeNoiseFloor:.12,deltaThreshold:9,maxMovingCost:9,minFraction:.75,matchRadius:.75,seedRule:"7160393+10007*l+101*k+37*mi",tensors,masked},assertions,scenes:seeds.length,seeds,results,controls:{moving,stationary,slowControl}};
}
console.log(JSON.stringify(experiment(),null,2));
