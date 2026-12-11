// Frequency-resolved synthetic I/Q fusion, no hardware data.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function experiment(parent){
 const conditions=["nominal","source_shift","node_shift","cochannel","frequency_offset","invalid"],regimes=["mixed","stationary","dropout","empty_drift"];
 const seed=(l,j,k)=>261251837+997*l+179*j+7919*k;
 const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),src=[[2,10,1.6],[9,2,2.2]];
 const center=a=>{const m=a.reduce((s,v)=>s+v,0)/a.length;return a.map(v=>v-m)};
 const att=(points,a,b,w)=>points.reduce((s,q)=>s+1.8*Math.exp(-Math.max(0,dist(q.p,a)+dist(q.p,b)-dist(a,b))/w),0);
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const pred=(points,sensors,w)=>src.map(a=>sensors.map(b=>att(points,a,b,w)));
 const mix=(a,b)=>-10*Math.log10((10**(-a/10)+10**(-b/10))/2);
 const loss=(a,b)=>mean(center(a.map((x,i)=>x-b[i])).map(x=>x*x))/.25;
 let blocks=0,samples=0,checks=0;
 const ok=(b,m)=>{checks++;if(!b)throw Error(m)};
 function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return(s+.5)/4294967296}}
 const gauss=u=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const N=64, bins=[[2,3,4],[9,10,11]], table=Array.from({length:12},(_,k)=>Array.from({length:N},(_,n)=>[Math.cos(2*Math.PI*k*n/N),Math.sin(2*Math.PI*k*n/N)]));
 function extract(I,Q){
  const total=mean(I.map((x,i)=>x*x+Q[i]*Q[i]));
  const bands=bins.map(ks=>ks.reduce((s,k)=>{let re=0,im=0;for(let n=0;n<N;n++){const [c,t]=table[k][n];re+=I[n]*c+Q[n]*t;im+=Q[n]*c-I[n]*t;}return s+(re*re+im*im)/(N*N)},0));
  return [total,...bands];
 }
 // Exact-bin positive control and total-power Parseval consistency.
 const I=Array.from({length:N},(_,n)=>.3*table[3][n][0]+.2*table[10][n][0]),Q=Array.from({length:N},(_,n)=>.3*table[3][n][1]+.2*table[10][n][1]);
 const x=extract(I,Q);ok(Math.abs(x[0]-.13)<1e-12&&Math.abs(x[1]-.09)<1e-12&&Math.abs(x[2]-.04)<1e-12,"DFT");
 function features(s,frame,truth,sensors,condition){
  const cal=rng(s^0x29351),live=rng(s^Math.imul(frame+1,0x9e3779b9));
  const gains=sensors.map(()=>.3*gauss(cal));
  let clipped=false;
  function observe(u,points,reps,isLive){
   const a=pred(points,sensors,.65);
   return sensors.map((b,i)=>{
    const accum=[0,0,0];
    for(let k=0;k<reps;k++){
     const shifts=isLive?(condition==="source_shift"?[6,-3]:condition==="node_shift"?[i%2?6:-6,i%2?-6:6]:[0,0]):[0,0];
     const gain=gains[i]+.10*gauss(u);
     const amp=shifts.map((v,j)=>.22*10**((v+gain-a[j][i])/20));
     const phase=[2*Math.PI*u(),2*Math.PI*u(),2*Math.PI*u()];
     const co=isLive&&condition==="cochannel"?.22:0,df=isLive&&condition==="frequency_offset"?.35:0;
     const I=[],Q=[];
     for(let n=0;n<N;n++){
      const t=phase[0]+2*Math.PI*(3+df)*n/N,v=phase[1]+2*Math.PI*(10-df)*n/N,z=phase[2]+2*Math.PI*3*n/N;
      const quant=x=>{if(Math.abs(x)>=1)clipped=true;return Math.max(-512,Math.min(511,Math.round(512*x)))/512};
      I.push(quant(amp[0]*Math.cos(t)+amp[1]*Math.cos(v)+co*Math.cos(z)+.012*gauss(u)));
      Q.push(quant(amp[0]*Math.sin(t)+amp[1]*Math.sin(v)+co*Math.sin(z)+.012*gauss(u)));
     }
     blocks++;samples+=N;
     const pow=extract(I,Q);for(let j=0;j<3;j++)accum[j]+=pow[j]/reps;
    }
    return accum.map(v=>10*Math.log10(Math.max(1e-12,v)));
   });
  }
  const empty=observe(cal,[],8,false),obs=observe(live,truth,2,true);
  const values=Array.from({length:3},(_,j)=>empty.map((v,i)=>v[j]-obs[i][j]));
  return {values,valid:condition!=="invalid"&&!clipped};
 }
 function linkLoss(peaks,s,sensors){
  const p=pred(peaks,sensors,.65);
  return s.mode==="band"?mean(p.map((a,j)=>loss(a,s.values[j+1]))):loss(p[0].map((v,i)=>mix(v,p[1][i])),s.values[0]);
 }
 // Shared additive receiver error per hypothesis, exact lower bound on squared centered loss difference.
 function lower(x,z,y,eps){
  const a=center(x.map((v,i)=>v-y[i])),b=center(z.map((v,i)=>v-y[i])),d=a.map((v,i)=>v-b[i]);
  return (mean(a.map((v,i)=>v*v-b[i]*b[i]))-2*eps*mean(d.map(Math.abs)))/.25;
 }
 for(const e0 of [-.3,0,.3])for(const e1 of [-.3,0,.3])for(const e2 of [-.3,0,.3]){
  const a=[.1,.8,1.2],b=[.4,.2,.9],y=[.2,.3,.4],yy=y.map((v,i)=>v+[e0,e1,e2][i]);
  ok(loss(a,yy)-loss(b,yy)>=lower(a,b,y,.3)-1e-12,"lower containment");
 }
 function accept(base,proposal,s,sensors){
  if(!s.valid||base.length!==proposal.length||JSON.stringify(base)===JSON.stringify(proposal))return false;
  return [.45,.65,1].every(w=>{const x=pred(base,sensors,w),z=pred(proposal,sensors,w);return mean(x.map((v,j)=>lower(v,z[j],s.values[j+1],.3)))>.02});
 }
 let body=parent.slice(0,parent.indexOf("function suite(){"));
 const rep=(a,b)=>{if(body.split(a).length!==2)throw Error("marker "+a);body=body.replace(a,b)};
 rep("step=.35, maxRange=10","step=.7, maxRange=10");
 rep("const mismatch=condition!=='nominal';","const mismatch=true;");
 rep(":[[0,1,1.0],[9,0,1.3],[10,9,1.05],[1,10,1.35],[10,5,2.5]];",":layout===1?[[0,1,1.0],[9,0,1.3],[10,9,1.05],[1,10,1.35],[10,5,2.5]]:[[0,3,.9],[7,0,1.4],[10,7,1.2],[3,10,1.1],[5,10,2.65]];");
 rep("function pursuit(maps,bg,scored,stop,weights){","function pursuit(maps,bg,scored,stop,weights,source=null,lambda=0){");
 rep("let best=null, gain=0, amp=0;","let best=null, gain=0, amp=0, rank=-Infinity; const oldLoss=source?linkLoss(peaks,source,sensors):0;");
 rep("if(alpha>=.15&&reduction>gain){best=a;gain=reduction;amp=alpha;}","if(alpha>=.15&&reduction>0){const radar=Math.sqrt(reduction)/.05;if(source&&radar<stop)continue;const score=radar+(source?lambda*(oldLoss-linkLoss([...peaks,a.q],source,sensors)):0);if(score>rank){rank=score;best=a;gain=reduction;amp=alpha;}}");
 const start=body.indexOf("  const cv=validateFolds(maps,bg,p,frame===0"),end=body.indexOf("\n }\n return rows;",start);
 if(start<0||end<0)throw Error("body boundary");
 body=body.slice(0,start)+`
 const base=p.filter(q=>q.support>=3),s=features(seed,frame,truth,sensors,condition);
 const mixed=s.valid?pursuit(maps,bg,b.scored,10,[1,1,1,1,1],{...s,mode:"mixed"},1).filter(q=>q.support>=3):base;
 const band=s.valid?pursuit(maps,bg,b.scored,10,[1,1,1,1,1],{...s,mode:"band"},1).filter(q=>q.support>=3):base;
 const guard=accept(base,band,s,sensors)?band:base;
 if(!s.valid&&[mixed,band,guard].some(q=>JSON.stringify(q)!==JSON.stringify(base)))throw Error("invalid fallback");
 for(const [method,peaks] of Object.entries({raw:a.peaks,column:columns(a.scored),radar:base,mixed,band,guard}))
 for(const radius of [.75,1.25])rows.push({seed,layout,regime,condition,frame,method,radius,...evaluate(truth,peaks,radius),changed:Number(JSON.stringify(peaks)!==JSON.stringify(base)),valid:s.valid});
 `+body.slice(end);
 const run=Function("features","linkLoss","accept",body+"\nreturn {runScene,testWeights,testConsistency};")(features,linkLoss,accept);
 checks+=run.testWeights()+run.testConsistency();
 const rows=[];
 for(let l=0;l<3;l++)for(let j=0;j<4;j++)for(let k=0;k<2;k++)for(const c of conditions)rows.push(...run.runScene(seed(l,j,k),regimes[j],c,l));
 const metrics={},paired={};
 for(const a of rows){
  ok(a.tp+a.fn===(a.regime==="empty_drift"?0:3),"truth count");
  const key=[a.condition,a.radius,a.method].join("|"),z=metrics[key]??={tp:0,fp:0,fn:0,changed:0,frames:0,invalid:0};
  for(const k of ["tp","fp","fn","changed"])z[k]+=a[k];z.frames++;z.invalid+=Number(!a.valid);
  if(["raw","column","radar"].includes(a.method)){const k=[a.seed,a.frame,a.radius,a.method].join("|"),v=JSON.stringify([a.tp,a.fp,a.fn,a.err,a.zerr]);if(k in paired)ok(paired[k]===v,"radar parity");else paired[k]=v;}
  else if(!a.valid)ok(!a.changed,"fallback");
 }
 for(const z of Object.values(metrics))z.f1=2*z.tp/(2*z.tp+z.fp+z.fn);
 ok(rows.length===3456,"rows");
 return {synthetic:true,seed_formula:"261251837+997*l+179*j+7919*k",blocks,samples,checks,metrics,rows};
}
const p=readFileSync(new URL('./heldout-receiver.mjs',import.meta.url),'utf8');
if(createHash('sha1').update('blob '+Buffer.byteLength(p)+'\0').update(p).digest('hex')!=='9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6')throw Error('parent blob mismatch');
console.log(JSON.stringify(experiment(p)));
