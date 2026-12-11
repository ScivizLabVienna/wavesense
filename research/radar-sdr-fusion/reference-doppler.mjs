// Synthetic conditional velocity audit; no hardware.
function experiment(){
const seed=261211902,Fs=64,N=96,R=16,D=20,L=.125,rx=[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],tx=[[0,5,1.3],[10,5,2.1]];
const regimes=["nominal","two","stationary","empty","empty_disturbed","multipath","dropout","full_radar_outage","clock","expiry","revocation","switch","hidden_move","hidden_cfo","burst","common_gain","no_reference"];
const grid=[];for(let x=.5;x<10;x++)for(let y=.5;y<10;y++)for(let z=.5;z<3;z++)grid.push([x,y,z]);
const vs=[];for(let x=-.8;x<=.801;x+=.4)for(let y=-.8;y<=.801;y+=.4)vs.push([+x.toFixed(2),+y.toFixed(2),0]);
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),g=x=>Math.exp(-.5*x*x),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=(p,a)=>p.map((x,i)=>(x-a[i])/Math.max(.001,dist(p,a)));
const freq=(p,v,a,b)=>-(dot(unit(p,a),v)+dot(unit(p,b),v))/L;
function rng(seed){let s=seed>>>0;const u=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return(s+.5)/4294967296};return{u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}}
let checks=0,iqPairs=0,tensors=0,comparisons=0,fall=0;function check(x,m){checks++;if(!x)throw Error(m)}
const radial=grid.map(p=>rx.map(b=>unit(p,b)));
const range=grid.map(p=>rx.map(b=>Array.from({length:R},(_,r)=>g((r+.5-dist(p,b)/.7)/.8))));
const F=Array.from({length:49},(_,i)=>i-24), trig=F.map(f=>Array.from({length:N},(_,n)=>[Math.cos(-2*Math.PI*f*(n-(N-1)/2)/Fs),Math.sin(-2*Math.PI*f*(n-(N-1)/2)/Fs)]));
const win=Array.from({length:N},(_,n)=>.5-.5*Math.cos(2*Math.PI*n/(N-1)));
function spectrum(z,mask){let sr=0,si=0,w=0;for(let n=0;n<N;n++)if(mask[n]){sr+=win[n]*z[n][0];si+=win[n]*z[n][1];w+=win[n]}if(!w)return F.map(()=>0);sr/=w;si/=w;return trig.map(t=>{let a=0,b=0;for(let n=0;n<N;n++)if(mask[n]){const x=(z[n][0]-sr)*win[n],y=(z[n][1]-si)*win[n];a+=x*t[n][0]-y*t[n][1];b+=x*t[n][1]+y*t[n][0]}return (a*a+b*b)/(w*w)})}
function linkObs(s,k,j,people,reg,now,epoch){
 const b=rx[j],a=tx[k],actual=reg==="hidden_move"&&k===0?[2.5,3,1.3]:a;
 const drift=reg==="hidden_cfo"?3:0,delta=.45*s.n(),pilot=delta+.08*s.n(),cfo=5*s.n(),delay=reg==="clock"?.45:.03*s.n();
 const gain=reg==="common_gain"?2.4:1,phi=people.map(()=>2*Math.PI*s.u()),ghost=2*Math.PI*s.u();
 const avail=reg!=="no_reference"&&!(reg==="switch"&&(k===0?epoch>=2:epoch<1))&&!(reg==="dropout"&&(j+k+epoch)%3===0);
 const expires=reg==="expiry"?2000:100000,revoked=reg==="revocation"&&epoch>=2&&k===0;
 let clip=0,reference=0,observed=0,z=[],mask=[];
 function quant(x){let raw=Math.round(x*32767);clip+=+(raw>32767||raw< -32768);return Math.max(-32768,Math.min(32767,raw))/32767}
 for(let n=0;n<N;n++){
   const t=(n-(N-1)/2)/Fs, sym=Math.floor(s.u()*4)*Math.PI/2, ph=sym+2*Math.PI*cfo*t;
   let ar=.50,ai=0;
   for(let h=0;h<people.length;h++){
     const p=people[h].p,v=people[h].v,pt=p.map((x,i)=>x+v[i]*(t+delay));
     const dp=dist(pt,actual)+dist(pt,b)-dist(p,actual)-dist(p,b);
     const phase=phi[h]-2*Math.PI*dp/L,amp=.085;
     ar+=amp*Math.cos(phase);ai+=amp*Math.sin(phase);
   }
   if(reg==="multipath"||reg==="empty_disturbed"){const angle=ghost+2*Math.PI*(4.5+j*.35)*t;ar+=.13*Math.cos(angle);ai+=.13*Math.sin(angle)}
   const ph2=ph+2*Math.PI*(delta+drift)*t, c=Math.cos(ph2),d=Math.sin(ph2);
   const xr=quant((avail?.36:0)*Math.cos(ph)+.025*s.n()),xi=quant((avail?.36:0)*Math.sin(ph)+.025*s.n());
   const yr=quant(gain*(ar*c-ai*d)+.045*s.n()),yi=quant(gain*(ar*d+ai*c)+.045*s.n());
   iqPairs+=2;
   const good=avail&&!(reg==="burst"&&(n%24>=11));
   mask.push(good);observed+=+good;
   if(good)reference+=xr*xr+xi*xi;
   const norm=xr*xr+xi*xi+.025, u=(yr*xr+yi*xi)/norm,v=(yi*xr-yr*xi)/norm;
   const cp=Math.cos(-2*Math.PI*pilot*t),sp=Math.sin(-2*Math.PI*pilot*t);
   z.push([u*cp-v*sp,u*sp+v*cp]);
 }
 // pilot is an independently simulated residual-CFO estimate, not inferred from truth position or available on this hardware.
 const ageBound=reg==="clock"?450:35,quality=reference/Math.max(1,observed),coverage=observed/N;
 const valid=avail&&coverage>=.85&&quality>.065&&clip===0&&Math.abs(pilot)<1.5&&ageBound<=100&&now<expires&&!revoked;
 const spec=spectrum(z,mask);
 const floor=spec.slice().sort((x,y)=>x-y)[Math.floor(spec.length*.45)]+.0001;
 return {k,j,spec:spec.map(x=>Math.max(0,Math.log1p(x/floor))),valid,available:observed>0,quality,coverage,clip,pilot,ageBound,expires,revoked,now};
}
function session(id,reg){
 const r=rng(seed+id*1733),s=rng((seed+id*1733)^0x32bc),rows=[];
 const count=reg.startsWith("empty")?0:reg==="nominal"||reg==="stationary"?1:2;
 const people=Array.from({length:count},(_,i)=>({p:[(i?6:1.5)+2.5*r.u(),2+6*r.u(),.7+1.3*r.u()],v:reg==="stationary"?[0,0,0]:[.8*(r.u()-.5)*2,.8*(r.u()-.5)*2,0]}));
 const bg=rx.map(()=>Array.from({length:R*D},(_,i)=>.20+.12*r.u()+.3*g((Math.floor(i/R)-9.5)/1.4)));
 let chosen=null,warm=0;
 for(let epoch=0;epoch<4;epoch++){
  const now=1000+epoch*500,p=people.map(t=>({p:t.p.map((x,i)=>x+epoch*.5*t.v[i]),v:t.v}));
  const y=rx.map((b,j)=>{
    if(reg==="full_radar_outage"||reg==="dropout"&&(j+epoch)%3===0)return null;
    tensors++;return Float64Array.from(bg[j],(base,i)=>{
     let val=base+.065*r.n(),rr=i%R,dd=Math.floor(i/R);
     for(const t of p){const ran=dist(t.p,b),vel=dot(unit(t.p,b),t.v);
      val+=.85*g((rr+.5-ran/.7)/.8)*g((dd-9.5-vel/.2)/.8);
      if(reg==="multipath")val+=.45*g((rr+.5-ran/.7-2)/.9)*g((dd-9.5+vel/.2)/1.1);
     }
     if(reg==="empty_disturbed")val+=.18*g((rr-7-j%2)/1.2)*g((dd-11)/1.1);
     return Math.max(0,val)-base; // known synthetic background: deliberately optimistic, not measured.
    });
  });
  const links=tx.flatMap((_,k)=>rx.map((_,j)=>linkObs(s,k,j,p,reg,now,epoch)));
  const candidates=[0,1].map(k=>({k,ls:links.filter(l=>l.k===k&&l.valid)})).filter(a=>a.ls.length>=3).map(a=>({...a,q:a.ls.reduce((x,l)=>x+l.quality,0)/a.ls.length})).sort((a,b)=>b.q-a.q);
  const old=candidates.find(a=>a.k===chosen),best=candidates[0],next=old&&(!best||old.q>=best.q-.03)?chosen:best?.k??null;
  if(next!==chosen){chosen=next;warm=1}else if(warm)warm--;
  const valid=warm===0?(candidates.find(a=>a.k===chosen)?.ls??[]):[];
  check(valid.every(l=>l.now<l.expires&&!l.revoked),"absolute lease");
  if(reg==="expiry"&&now>=2000)check(valid.length===0,"expiry equality");
  if(reg==="revocation"&&epoch>=2)check(valid.every(l=>l.k!==0),"revocation");
  const nodes=y.flatMap((v,j)=>v?[j]:[]);
  const residual=y.map(t=>t&&Float64Array.from({length:R},(_,ri)=>{let z=0;for(let d=0;d<D;d++)z+=t[d*R+ri]/2;return z}));
  const ids=[];if(nodes.length>=3)for(let h=0;h<2;h++){
   let best=-Infinity,idx=-1;
   for(let i=0;i<grid.length;i++){if(ids.some(k=>dist(grid[k],grid[i])<1.4))continue;let a=0,b=0;for(const j of nodes)for(let ri=0;ri<R;ri++){const x=range[i][j][ri];a+=residual[j][ri]*x;b+=x*x}const score=a-.5*b;if(score>best){best=score;idx=i}}
   if(best<1.8||idx<0)break;ids.push(idx);for(const j of nodes)for(let ri=0;ri<R;ri++)residual[j][ri]-=range[idx][j][ri];
  }
  // Estimate velocities at fixed radar-derived positions. SDR cannot propose geometry.
  const rd=ids.map(i=>vs.map(v=>{let score=0;for(const j of nodes){const d0=9.5+dot(radial[i][j],v)/.2;for(let d=0;d<D;d++){const w=g((d-d0)/.8);for(let ri=0;ri<R;ri++)score+=y[j][d*R+ri]*range[i][j][ri]*w}}return score/Math.max(1,nodes.length)}));
  // Profile overlapping target templates jointly via radar cross term; all candidates fixed across methods.
  const cross=ids.length===2?vs.map(v=>vs.map(w=>{let sum=0;for(const j of nodes){let a=0,b=0;for(let ri=0;ri<R;ri++)a+=range[ids[0]][j][ri]*range[ids[1]][j][ri];for(let d=0;d<D;d++)b+=g((d-9.5-dot(radial[ids[0]][j],v)/.2)/.8)*g((d-9.5-dot(radial[ids[1]][j],w)/.2)/.8);sum+=a*b}return .85*sum/Math.max(1,nodes.length)})):null;
  function sd(i,v,ls,guard){
    if(!ls.length)return 0;let score=0;
    for(const l of ls){const f=freq(grid[i],v,tx[l.k],rx[l.j]);if(Math.abs(f)<1.7||Math.abs(f)>23)continue;
     const a=f+24,lo=Math.floor(a),t=a-lo;const z=l.spec[lo]*(1-t)+l.spec[lo+1]*t;
     score+=guard?Math.min(2,z/2):z/2;
    }return score/ls.length;
  }
  const available=links.filter(l=>l.available);
  const ss=ids.map(i=>vs.map(v=>sd(i,v,available,false))),gs=ids.map(i=>vs.map(v=>sd(i,v,valid,true)));
  const hs=ids.length===2?vs.flatMap((_,a)=>vs.map((_,b)=>[a,b])):ids.length===1?vs.map((_,i)=>[i]):[[]];
  const scores=hs.map(h=>{let a=0,b=0,c=0;for(let i=0;i<h.length;i++){a+=rd[i][h[i]];b+=ss[i][h[i]];c+=gs[i][h[i]]}if(h.length===2)a-=cross[h[0]][h[1]];return[a,b,c]});
  comparisons+=hs.length;
  const matches=[];let bestMatch={n:-1,e:Infinity,m:[]};
  function match(i,seen,m,e){if(i===ids.length){if(m.length>bestMatch.n||m.length===bestMatch.n&&e<bestMatch.e)bestMatch={n:m.length,e,m};return}match(i+1,seen,m,e);for(let j=0;j<p.length;j++)if(!seen.includes(j)){const d=dist(grid[ids[i]],p[j].p);if(d<=1.25)match(i+1,[...seen,j],[...m,[i,j]],e+d)}}
  match(0,[],[],0);matches.push(...bestMatch.m);
  rows.push({id,reg,epoch,now,ids,hs,scores,matches,p,valid:valid.map(l=>({source:l.k,node:l.j,expires:l.expires,clock_bound_ms:l.ageBound})),nodes,available:available.length});
 }return rows
}
const cal=Array.from({length:32},(_,i)=>session(i,["nominal","two","stationary","multipath","clock","empty","common_gain","hidden_cfo"][i%8])).flat();
const test=regimes.flatMap((reg,k)=>Array.from({length:10},(_,i)=>session(1000+k*100+i,reg))).flat();
function choice(row,m,w){let ix=0,best=-Infinity;for(let i=0;i<row.hs.length;i++){const [r,s,g]=row.scores[i],v=m==="radar"?r:m==="sdr_conditional"?s:m==="naive"?r+w*s:r+w*g;if(v>best){best=v;ix=i}}return row.hs[ix]}
function loss(rows,m,w){let n=0,e=0;for(const r of rows){const h=choice(r,m,w);for(const [i,j] of r.matches){e+=dist(vs[h[i]],r.p[j].v)**2;n++}}return n?e/n:null}
const weights=[0,.125,.25,.5,1,2],fit=Object.fromEntries(["naive","guarded"].map(m=>{const candidates=weights.map(w=>({w,mse:loss(cal,m,w)}));return[m,{candidates,selected:candidates.reduce((a,b)=>b.mse<a.mse?b:a).w}]}));
const methods=["radar","sdr_conditional","naive","naive_fixed","guarded","guarded_fixed"],weight=m=>m.endsWith("_fixed")?.5:fit[m]?.selected??0,mode=m=>m==="guarded_fixed"?"guarded":m==="naive_fixed"?"naive":m;
for(const r of [...cal,...test])if(!r.valid.length){for(const m of ["guarded","guarded_fixed"]){check(JSON.stringify(choice(r,"radar",0))===JSON.stringify(choice(r,mode(m),weight(m))),"fallback");fall++}}
function evaluate(rows,m){let n=0,e=0,wrong=0,stat=0,statFalse=0,tp=0,fp=0,fn=0,unknown=0,empty=0,velocity_withheld=0;for(const r of rows){const h=choice(r,mode(m),weight(m));tp+=r.matches.length;fp+=r.ids.length-r.matches.length;fn+=r.p.length-r.matches.length;unknown+=+(r.nodes.length<3);empty+=+(!r.p.length&&r.ids.length>0);if(m==="sdr_conditional"&&!r.available){velocity_withheld+=r.matches.length;continue}for(const [i,j] of r.matches){const d=dist(vs[h[i]],r.p[j].v);e+=d*d;n++;wrong+=+(d>.5);if(dist(r.p[j].v,[0,0,0])<.01){stat++;statFalse+=+(dist(vs[h[i]],[0,0,0])>.2)}}}return{tp,fp,fn,unknown,empty_false_frames:empty,matched:n,velocity_withheld,velocity_rmse:n?Math.sqrt(e/n):null,error_gt_0_5:wrong,stationary_matched:stat,stationary_false_motion:statFalse}}
const metrics=Object.fromEntries(["all",...regimes].map(k=>[k,Object.fromEntries(methods.map(m=>[m,evaluate(k==="all"?test:test.filter(r=>r.reg===k),m)]))]));
// Cluster bootstrap by synthetic session, paired squared error differences, fixed matched set.
const groups=Array.from(new Set(test.map(r=>r.id))).map(id=>{const a=test.filter(r=>r.id===id);let n=0,base=0,other=0;for(const r of a){const h=choice(r,"radar",0),q=choice(r,"guarded",weight("guarded"));for(const [i,j] of r.matches){n++;base+=dist(vs[h[i]],r.p[j].v)**2;other+=dist(vs[q[i]],r.p[j].v)**2}}return{n,base,other}});
const br=rng(271911),diffs=[];for(let b=0;b<1000;b++){let n=0,a=0,c=0;for(let i=0;i<groups.length;i++){const x=groups[Math.floor(br.u()*groups.length)];n+=x.n;a+=x.base;c+=x.other}if(n)diffs.push(Math.sqrt(c/n)-Math.sqrt(a/n))}diffs.sort((a,b)=>a-b);
const sample=test.find(r=>r.ids.length&&r.valid.length);const replay=sample?{synthetic:true,physical_validated:false,schema:"conditional-velocity-diagnostic-v1",session:sample.id,frame:sample.epoch,acquisition_center_ms:sample.now-750,acquisition_end_ms:sample.now,radar_nodes:sample.nodes,reference_links:sample.valid,positions:sample.ids.map(i=>grid[i]),velocities:choice(sample,"guarded",weight("guarded")).map(i=>vs[i]),outside_support:"unknown",dependency_generation:null,display_admissible:false}:null;
return {seed,Fs,N,window_s:N/Fs,grid_cells:grid.length,velocity_candidates:vs.length,cal_sessions:32,heldout_sessions:170,frames:test.length,fit,checks,iqPairs,tensors,comparisons,fall,metrics,guarded_minus_radar_velocity_rmse_bootstrap95:[diffs[25],diffs[975]],replay,notes:"Fixed radar-derived positions/count; SDR conditional comparator not standalone. Synthetic narrowband zero-delay separately accessible reference; no direct ranging or shared RF phase. Known background and simulated pilot residual CFO metadata. Scores not calibrated probabilities; no physical data. Window center at now-750ms, publication at now; independent overlapping synthetic windows, not a continuous stream. SDR conditional withholds velocity when no observed links. No production geometry."};
}
console.log(JSON.stringify(experiment(),null,2));
