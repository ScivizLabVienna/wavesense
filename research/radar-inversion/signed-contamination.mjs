// Synthetic signed low-rank nuisance covariance; no detector changes.
import {readFileSync} from 'node:fs';
function experiment(previous,parent,fixtureOnly){
 const base=Function(previous.slice(previous.indexOf("const logsum="),previous.indexOf("function tests()"))+"\nreturn models;")();
 const lse=a=>{const m=Math.max(...a);return m+Math.log(a.reduce((s,x)=>s+Math.exp(x-m),0))};
 const mix=a=>lse(a)-Math.log(a.length);
 const gaussian=(z,v)=>-.5*(Math.log(2*Math.PI*v)+z*z/v);
 // Joint density of a hot group: diagonal variances retained, standardized
 // covariance (1-rho)I + rho * sign * sign^T. No coherent RF phase implied.
 function hot(q,s,ld,n,rho){
  const a=1-rho,b=a+n*rho;
  return -.5*(n*Math.log(2*Math.PI)+ld+(n-1)*Math.log(a)+Math.log(b)+(q-rho*s*s/b)/a);
 }
 function score(x,columns,sigma,p,mult,R,D){
  const old=base(x,columns,sigma,p,mult,R,D);
  const a=[],b=[],z=[],v=[];
  for(let i=0;i<x.length;i++){
   const sv=columns.reduce((s,c)=>s+c[i]**2,0),v0=sv+sigma**2,v1=sv+(sigma*mult)**2;
   a.push(gaussian(x[i],v0));b.push(gaussian(x[i],v1));z.push(x[i]/Math.sqrt(v1));v.push(Math.log(v1));
  }
  function group(ids,rho,sign){
   const cold=ids.reduce((s,i)=>s+a[i],0);
   if(p===0)return cold;
   let q=0,s=0,ld=0;
   for(const i of ids){q+=z[i]**2;s+=z[i]*sign(i);ld+=v[i]}
   const h=hot(q,s,ld,ids.length,rho);
   return p===1?h:lse([Math.log1p(-p)+cold,Math.log(p)+h]);
  }
  function axis(col,rho,alternate){
   let result=0;
   for(let j=0;j<(col?D:R);j++){
    const ids=Array.from({length:col?R:D},(_,k)=>col?k*D+j:j*D+k);
    result+=group(ids,rho,i=>alternate&&((col?Math.floor(i/D):i%D)%2)?-1:1);
   }
   return result;
  }
  function tile(rho,ro,doff){
   const groups=new Map();
   for(let i=0;i<x.length;i++){
    const key=Math.floor((Math.floor(i/D)+ro)/4)+","+Math.floor((i%D+doff)/4);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(i);
   }
   let total=0;for(const ids of groups.values())total+=group(ids,rho,()=>1);return total;
  }
  const axes=[],tiles=[];
  for(const rho of [.35,.8]){
   for(const col of [false,true])for(const alt of [false,true])axes.push(axis(col,rho,alt));
   const shifted=[];for(let r=0;r<4;r++)for(let d=0;d<4;d++)shifted.push(tile(rho,r,d));
   tiles.push(mix(shifted));
  }
  const signed=mix([mix(axes),mix(tiles)]);
  return {iid:old.iid,multi:old.multi,signed:-signed,hybrid:-mix([-old.multi,signed])};
 }
 let assertions=0;const ok=(b,m)=>{if(!b)throw Error(m);assertions++};const near=(a,b,t=1e-8)=>Math.abs(a-b)<t;
 // Dense analytical two-variable covariance check, including negative correlation.
 for(const rho of [0,.35,.8])for(const sign of [-1,1]){
  const a=1.2,b=-.7,c=rho*sign;
  const dense=-.5*(2*Math.log(2*Math.PI)+Math.log(1-c*c)+(a*a+b*b-2*c*a*b)/(1-c*c));
  ok(near(hot(a*a+b*b,a+sign*b,0,2,rho),dense),"two-bin covariance");
 }
 for(const rho of [0,.35,.8])ok(near(hot(4,2,Math.log(3),1,rho),gaussian(2*Math.sqrt(3),3)),"singleton");
 const x=[1,-2,3,4,0,-1];
 for(const p of [0,.15,1]){
  const z=score(x,[],1,p,4,2,3),neg=score(x.map(v=>-v),[],1,p,4,2,3);
  ok(Object.keys(z).every(k=>near(z[k],neg[k])),"global sign invariance");
  if(p===0)ok(Object.values(z).every(v=>near(v,z.iid)),"cold parity");
  const tr=score([1,4,-2,0,3,-1],[],1,p,4,3,2);
  ok(Object.keys(z).every(k=>near(z[k],tr[k])),"transpose");
 }
 const single=score([2],[],1,.15,4,1,1);ok(Object.values(single).every(v=>near(v,single.iid)),"singleton mixture");
 ok(Object.values(score([1e4,-1e4],[],1,.15,4,1,2)).every(Number.isFinite),"extreme");
 // Direct quadrature with no parent model required: hot bivariate density integrates to one
 // and has unit marginal, even with alternating signs.
 for(const rho of [.35,.8])for(const sign of [-1,1]){
  let sum=0,marginal=0;const h=.2;
  for(let a=-9+h/2;a<9;a+=h)for(let b=-9+h/2;b<9;b+=h)sum+=Math.exp(hot(a*a+b*b,a+sign*b,0,2,rho))*h*h;
  for(let b=-9+h/2;b<9;b+=h)marginal+=Math.exp(hot(4+b*b,2+sign*b,0,2,rho))*h;
  ok(near(sum,1,1e-7),"normalization");ok(near(marginal,Math.exp(gaussian(2,1)),1e-7),"marginal");
 }
 const seed=26121106,R=16,D=20,n=120,p=.15,mult=4;
 let state=seed;const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};const norm=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const fixture={};
 function lag(x,axis,squared){
  let a=0,b=0,c=0;const center=squared?x.reduce((s,v)=>s+v*v,0)/x.length:0;
  for(let r=0;r<R;r++)for(let d=0;d<D;d++){
   if(axis?r===R-1:d===D-1)continue;
   let v=x[r*D+d],w=x[(r+(axis?1:0))*D+d+(axis?0:1)];
   if(squared){v=v*v-center;w=w*w-center}
   a+=v*w;b+=v*v;c+=w*w;
  }
  return b*c>0?a/Math.sqrt(b*c):0;
 }
 for(const regime of ["iid","unsigned_tile","signed_row","signed_col","alternating_row","signed_tile","local_sign_break","weak_signed_row"]){
  const sums={},wins={},lags=[0,0,0,0];
  for(let f=0;f<n;f++){
   const groups=new Map(),ro=Math.floor(u()*4),doff=Math.floor(u()*4);
   const rho=regime==="weak_signed_row"?.12:.65;
   const xs=Float64Array.from({length:R*D},(_,i)=>{
    const r=Math.floor(i/D),d=i%D;
    const key=regime==="iid"?i:regime.includes("tile")?Math.floor((r+ro)/4)+","+Math.floor((d+doff)/4):regime==="signed_col"?d:r;
    if(!groups.has(key))groups.set(key,{hot:u()<p,z:norm()});
    const g=groups.get(key),noise=norm();
    if(!g.hot)return noise;
    if(regime==="iid"||regime==="unsigned_tile")return mult*noise;
    const sign=(regime==="alternating_row"&&d%2)||(regime==="local_sign_break"&&d>=D/2)?-1:1;
    return mult*(Math.sqrt(1-rho)*noise+Math.sqrt(rho)*sign*g.z);
   });
   const scores=score(xs,[],1,p,mult,R,D);
   for(const [k,v] of Object.entries(scores)){sums[k]=(sums[k]||0)+v;wins[k]=(wins[k]||0)+Number(v<scores.multi)}
   for(let j=0;j<4;j++)lags[j]+=lag(xs,j%2,j>=2);
  }
  fixture[regime]={nll_per_bin:Object.fromEntries(Object.entries(sums).map(([k,v])=>[k,v/(n*R*D)])),frames_beating_multi:wins,mean_lag:Object.fromEntries(["signed_doppler","signed_range","squared_doppler","squared_range"].map((k,j)=>[k,lags[j]/n]))};
 }
 const result={unit_assertions:assertions,fixture:{seed,frames_per_regime:n,bins_per_frame:R*D,results:fixture}};
 if(fixtureOnly)return result;
 const marker="   if(uncertainty.diag_amp_shift.covered",last="console.log(JSON.stringify(suite(),null,2));";
 if(parent.split(marker).length!==2||!parent.trimEnd().endsWith(last))throw Error("parent source marker");
 const inject=`   for(const p of [.05,.15]){
    const ref=uncertainty[p===.05?'mix_05':'mix_15'];
    const extra=signedModels(residual,[...amp,...shifts],calSigma[i],p,4,R,D);
    for(const [tag,nll] of Object.entries(extra))uncertainty['signed_'+tag+'_p'+Math.round(p*100)]={...ref,nll};
    if(Math.abs(extra.iid-ref.nll)>1e-8)throw Error('iid score parity');
   }\n`;
 const body=parent.trimEnd().slice(0,-last.length).replace(marker,inject+marker);
 const run=Function("signedModels",body+"\nreturn runScene;")(score);
 const rows=[];
 for(const condition of ["nominal","noise_shift","aspect_shift"])for(let layout=0;layout<2;layout++)rows.push(...run(26121201+139*layout,"mixed",condition,layout));
 const folds=[],detection={},scores={};
 for(const r of rows){
  const key=[r.condition,r.method,r.radius].join("|"),v=detection[key]??={tp:0,fp:0,fn:0,stat_tp:0,stat_total:0};
  for(const k of Object.keys(v))v[k]+=r[k];
  if(r.method!=="pursuit_10"||r.radius!==1.25)continue;
  for(const f of r.folds){
   const un=Object.fromEntries(Object.entries(f.uncertainty).filter(([k])=>k.startsWith("signed_")));
   folds.push({condition:r.condition,seed:r.seed,layout:r.layout,receiver:f.receiver,uncertainty:un});
   for(const [method,z] of Object.entries(un)){
    const k=[r.condition,method].join("|"),s=scores[k]??={n:0,nll:0,covered:0,width:0};for(const key of Object.keys(s))s[key]+=z[key];
   }
  }
 }
 if(rows.length!==96||folds.length!==30)throw Error("unexpected counts "+rows.length+" "+folds.length);
 return {...result,scene_suite:{seed_formula:"26121201+139*layout",scene_frames:6,folds:folds.length,scores:Object.fromEntries(Object.entries(scores).map(([k,v])=>[k,{...v,nll_per_bin:v.nll/v.n,coverage:v.covered/v.n,mean_width:v.width/v.n}])),detection:Object.fromEntries(Object.entries(detection).map(([k,v])=>[k,{...v,f1:2*v.tp+v.fp+v.fn?2*v.tp/(2*v.tp+v.fp+v.fn):null}])),foldRows:folds}};
}
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
console.log(JSON.stringify(experiment(read('./shifted-contamination.mjs'),read('./block-contamination.mjs'),process.argv.includes('--fixture-only')),null,2));
