// Synthetic only; normalized local latent variance chains.
import {readFileSync} from 'node:fs';
function localExperiment(previous,parent,fixtureOnly=false){
 const end=previous.indexOf('function tests()');
 if(end<0)throw Error('previous source marker');
 const base=Function(previous.slice(previous.indexOf('const logsum='),end)+'\nreturn models;')();
 const lse=(xs)=>{const m=Math.max(...xs);return m+Math.log(xs.reduce((a,x)=>a+Math.exp(x-m),0))};
 const mix=(xs)=>lse(xs)-Math.log(xs.length);
 function chain(a,b,p,rho){
  if(p===0)return a.reduce((s,v)=>s+v,0);
  if(p===1)return b.reduce((s,v)=>s+v,0);
  const t01=p*(1-rho),t10=(1-p)*(1-rho);
  let u=Math.log1p(-p)+a[0],v=Math.log(p)+b[0];
  for(let i=1;i<a.length;i++){
   [u,v]=[a[i]+lse([u+Math.log1p(-t01),v+Math.log(t10)]),b[i]+lse([u+Math.log(t01),v+Math.log1p(-t10)])];
  }
  return lse([u,v]);
 }
 function models(x,columns,sigma,p,mult,R,D){
  const prev=base(x,columns,sigma,p,mult,R,D);
  const a=[],b=[];
  for(let i=0;i<x.length;i++){
   const sv=columns.reduce((v,c)=>v+c[i]**2,0),v0=sv+sigma**2,v1=sv+(sigma*mult)**2;
   a.push(-.5*(Math.log(2*Math.PI*v0)+x[i]**2/v0));b.push(-.5*(Math.log(2*Math.PI*v1)+x[i]**2/v1));
  }
  function axis(transpose){
   let total=0;
   for(let j=0;j<(transpose?D:R);j++){
    const ids=Array.from({length:transpose?R:D},(_,k)=>transpose?k*D+j:j*D+k);
    const aa=ids.map(i=>a[i]),bb=ids.map(i=>b[i]);
    total+=mix([0,.65,.9].map(r=>chain(aa,bb,p,r)));
   }
   return total;
  }
  const row=axis(false),col=axis(true),local=mix([row,col]);
  return {...prev,row:-row,col:-col,local:-local,hybrid:-mix([-prev.multi,local])};
 }
 let assertions=0; const ok=(x,m)=>{if(!x)throw Error(m);assertions++};const near=(a,b,t=1e-8)=>Math.abs(a-b)<t;
 // Compare exact enumeration of all latent states with forward recursion.
 const a=[-.4,-2,-1.7,-.9],b=[-1.6,-.6,-1.1,-3];
 for(const p of [.05,.15,.6])for(const rho of [0,.65,.9]){
  let s=0;
  for(let mask=0;mask<16;mask++){
   let pr=1;
   for(let j=0;j<4;j++){
    const z=(mask>>j)&1,old=(mask>>(j-1))&1;
    const q=j===0?p:rho*old+(1-rho)*p;
    pr*=(z?q:1-q)*Math.exp(z?b[j]:a[j]);
   }
   s+=pr;
  }
  ok(near(chain(a,b,p,rho),Math.log(s)),'exact enumeration');
 }
 const x=[1,-2,3,4,0,-1];
 for(const [p,m] of [[0,4],[1,4],[.15,1]]){
  const v=models(x,[],1,p,m,2,3);ok(Object.values(v).every(y=>near(y,v.iid)),'degenerate component parity');
 }
 const z=models(x,[],1,.15,4,2,3);
 const tr=models([1,4,-2,0,3,-1],[],1,.15,4,3,2);
 ok(near(z.row,tr.col)&&near(z.col,tr.row)&&near(z.hybrid,tr.hybrid),'transpose');
 ok(Object.values(models([1e4,-1e4],[],1,.15,4,1,2)).every(Number.isFinite),'extreme');
 const single=models([2],[],1,.15,4,1,1);ok(Object.values(single).every(y=>near(y,single.iid)),'singleton');
 const sums={local:0,hybrid:0},marg={local:0,hybrid:0},h=.4;
 for(let a=-24+h/2;a<24;a+=h)for(let b=-24+h/2;b<24;b+=h){
  const v=models([a,b],[],1,.15,4,1,2);for(const k in sums)sums[k]+=Math.exp(-v[k])*h*h;
 }
 for(let b=-24+h/2;b<24;b+=h){const v=models([2,b],[],1,.15,4,1,2);for(const k in marg)marg[k]+=Math.exp(-v[k])*h}
 for(const k in sums){ok(near(sums[k],1,1e-6),'joint normalization');ok(near(marg[k],Math.exp(-single.iid),1e-7),'marginal')}
 const seed=26012171,R=16,D=20,n=160,p=.15,mult=4;
 let state=seed;const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state+.5)/4294967296};const norm=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const fixture={};
 for(const regime of ['iid','row_markov','column_markov','mixed_rows','local_offsets','block4','whole_frame','signed_row_offset']){
  const sum={},wins={};
  for(let f=0;f<n;f++){
   const states=new Map(),xs=new Float64Array(R*D);
   const whole=u()<p;
   const ro=Math.floor(u()*4),doff=Math.floor(u()*4);
   const signed=Array.from({length:R},()=>u()<p?norm()*4:0);
   const col=regime==='column_markov';
   for(let j=0;j<(col?D:R);j++){
    let s=u()<p;const rho=regime==='mixed_rows'?[0,.65,.9][j%3]:.65;
    for(let k=0;k<(col?R:D);k++){
     const r=col?k:j,d=col?j:k;
     if(k)s=u()<(rho*Number(s)+(1-rho)*p);
     let hot=s;
     if(regime==='iid'||regime==='signed_row_offset')hot=u()<p;
     if(regime==='whole_frame')hot=whole;
     if(regime==='local_offsets'||regime==='block4'){
      const B=regime==='block4'?4:2,shift=regime==='local_offsets'&&d>=D/2?1:0;
      const key=[regime==='local_offsets'?Number(d>=D/2):0,Math.floor((r+(regime==='block4'?ro:shift))/B),Math.floor((d+(regime==='block4'?doff:shift))/B)].join(',');
      if(!states.has(key))states.set(key,u()<p);hot=states.get(key);
     }
     xs[r*D+d]=norm()*(hot?mult:1)+(regime==='signed_row_offset'?signed[r]:0);
    }
   }
   const v=models(xs,[],1,p,mult,R,D);
   for(const k in v){sum[k]=(sum[k]||0)+v[k];wins[k]=(wins[k]||0)+Number(v[k]<v.multi)}
  }
  fixture[regime]={nll_per_bin:Object.fromEntries(Object.entries(sum).map(([k,v])=>[k,v/(n*R*D)])),frames_beating_previous:wins};
 }
 const result={unit_assertions:assertions,fixture:{seed,frames_per_regime:n,bins_per_frame:R*D,results:fixture}};
 if(fixtureOnly)return result;
 const marker='   if(uncertainty.diag_amp_shift.covered',last='console.log(JSON.stringify(suite(),null,2));';
 if(parent.split(marker).length!==2||!parent.trimEnd().endsWith(last))throw Error('parent source marker');
 const inject=`   for(const p of [.05,.15]){
    const ref=uncertainty[p===.05?'mix_05':'mix_15'];
    const extra=localModels(residual,[...amp,...shifts],calSigma[i],p,4,R,D);
    for(const [tag,nll] of Object.entries(extra))uncertainty['local_'+tag+'_p'+Math.round(p*100)]={...ref,nll};
    if(Math.abs(extra.iid-ref.nll)>1e-8)throw Error('iid score parity');
   }\n`;
 const body=parent.trimEnd().slice(0,-last.length).replace(marker,inject+marker);
 const run=Function('localModels',body+'\nreturn runScene;')(models);
 const rows=[];
 for(const condition of ['nominal','noise_shift','aspect_shift'])for(let layout=0;layout<2;layout++)rows.push(...run(26013001+113*layout,'mixed',condition,layout));
 const folds=[],detection={},scores={};
 for(const r of rows){
  const key=[r.condition,r.method,r.radius].join('|'),v=detection[key]??={tp:0,fp:0,fn:0,stat_tp:0,stat_total:0};
  for(const k of Object.keys(v))v[k]+=r[k];
  if(r.method!=='pursuit_10'||r.radius!==1.25)continue;
  for(const f of r.folds){
   const un=Object.fromEntries(Object.entries(f.uncertainty).filter(([k])=>k.startsWith('local_')));
   folds.push({condition:r.condition,seed:r.seed,layout:r.layout,receiver:f.receiver,uncertainty:un});
   for(const [method,z] of Object.entries(un)){
    const k=[r.condition,method].join('|'),s=scores[k]??={n:0,nll:0,covered:0,width:0};for(const key of Object.keys(s))s[key]+=z[key];
   }
  }
 }
 if(rows.length!==96||folds.length!==30)throw Error('unexpected counts '+rows.length+' '+folds.length);
 return {...result,scene_suite:{seed_formula:'26013001+113*layout',scene_frames:6,folds:folds.length,scores:Object.fromEntries(Object.entries(scores).map(([k,v])=>[k,{...v,nll_per_bin:v.nll/v.n,coverage:v.covered/v.n,mean_width:v.width/v.n}])),detection:Object.fromEntries(Object.entries(detection).map(([k,v])=>[k,{...v,f1:2*v.tp+v.fp+v.fn?2*v.tp/(2*v.tp+v.fp+v.fn):null}])),foldRows:folds}};
}
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
console.log(JSON.stringify(localExperiment(read('./shifted-contamination.mjs'),read('./block-contamination.mjs'),process.argv.includes('--fixture-only')),null,2));
