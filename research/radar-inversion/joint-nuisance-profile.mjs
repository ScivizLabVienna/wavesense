// Synthetic joint target/nuisance profile experiment. No physical data.
import {readFileSync} from 'node:fs';
function experiment(parent,previous){
 const unique=(s,a,b)=>{if(s.split(a).length!==2)throw Error("marker "+a);return s.replace(a,b)};
 const section=(s,a,b)=>{let i=s.indexOf(a),j=s.indexOf(b,i);if(i<0||j<i)throw Error("section "+a);return s.slice(i,j)};
 const prior=section(previous," const dot="," let assertions=");
 const extra=section(previous," function lobe("," const fixture={");
 const nuisanceCode=section(previous," function nuisance("," // Parent code pinned");
 const {learn,nuisance}=Function("const R=16,D=20;\n"+prior+extra+nuisanceCode+"\nreturn {learn,nuisance};")();
 // Profile signed nuisance coefficients b for min ||r-Ub||^2 + lambda||b||^2.
 // For orthonormal U, M=I-f UU^T, f=1/(1+lambda).
 function profile(r,bases,f){
  const y=Float64Array.from(r);
  for(let i=0;i<bases.length;i++)for(const u of bases[i]){
   let c=0;for(let j=0;j<u.length;j++)c+=u[j]*r[i*u.length+j];
   for(let j=0;j<u.length;j++)y[i*u.length+j]-=f*c*u[j];
  }
  return y;
 }
 function atomInfo(a,bases,f,L){
  const original=Array(bases.length).fill(0),coefs=bases.map(b=>b.map(()=>0));
  for(let j=0;j<a.idx.length;j++){
   const i=Math.floor(a.idx[j]/L),k=a.idx[j]%L,v=a.val[j];original[i]+=v*v;
   for(let h=0;h<bases[i].length;h++)coefs[i][h]+=v*bases[i][h][k];
  }
  const n=original.map((v,i)=>Math.max(0,v-f*coefs[i].reduce((s,c)=>s+c*c,0)));
  const sum=x=>x.reduce((s,v)=>s+v,0);
  return {n,n2:sum(n),retention:sum(n)/sum(original)};
 }
 let assertions=0;const ok=(b,m)=>{if(!b)throw Error(m);assertions++};const near=(a,b)=>Math.abs(a-b)<1e-8;
 const basis=[[[1,0,0]]],r=[3,2,1],a={idx:[0,1],val:[1,1]};
 for(const f of [0,.5,1]){
  const m=profile(r,basis,f),info=atomInfo(a,basis,f,3),c=m[0]+m[1],amp=c/info.n2;
  const rr=[r[0]-amp,r[1]-amp,r[2]],mm=profile(rr,basis,f);
  const energy=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0);
  ok(near(info.n2,2-f),"metric norm");ok(near(info.retention,1-f/2),"retention");
  ok(near(energy(r,m)-energy(rr,mm),c*c/info.n2),"profile improvement");
  ok(near(m[0],3*(1-f)),"profile residual");
 }
 ok(atomInfo({idx:[0],val:[1]},basis,1,3).n2===0,"exact blind direction");
 ok(near(atomInfo({idx:[1],val:[1]},basis,1,3).retention,1),"orthogonal");
 let body=parent.trimEnd();const last="console.log(JSON.stringify(suite(),null,2));";
 if(!body.endsWith(last))throw Error("wrapper");body=body.slice(0,-last.length);
 const rep=(a,b)=>{body=unique(body,a,b)};
 rep("const mismatch=condition!=='nominal';","const mismatch=true;");
 rep("step=.35, maxRange=10","step=.5, maxRange=10");
 rep("const sensors=[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]];","const sensors=seed%2?[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]]:[[0,1,0.7],[9.2,0,1.6],[10,9,0.9],[1,10,1.8],[5,10,2.7]];");
 rep("function simulate(truth,drop){","let simIndex=0;\nfunction simulate(truth,drop){\n const index=simIndex++;");
 rep(" function add(p,v,strength){"," const n=nuisance(seed,i,condition,calibrated,index);for(let j=0;j<a.length;j++)a[j]+=n[j];\n function add(p,v,strength){");
 rep(" for(let k=0;k<12;k++){const a=simulate([],-1);"," const samples=sensors.map(()=>[]);\n for(let k=0;k<48;k++){const a=simulate([],-1);for(let i=0;i<5;i++)samples[i].push(a[i]);");
 rep(" const bg=sum.map(a=>a.map(x=>x/12)),weights=weightsFromCalibration(sum,sq,12);"," const bg=sum.map(a=>a.map(x=>x/48)),weights=weightsFromCalibration(sum,sq,48),fits=samples.map(a=>learn(a,2));");
 rep(" for(let frame=0;frame<3;frame++){"," for(let frame=0;frame<1;frame++){");
 // Keep original proposal generator and score thresholds; profile both data and atom norm.
 rep("function pursuit(maps,bg,scored,stop,weights){","function pursuit(maps,bg,scored,stop,weights,f=0,bases=Array.from({length:5},()=>[])){\n  const L=R*D;");
 rep("  const peaks=[], energy=()=>residual.reduce((s,x)=>s+x*x,0);","  const all=shortlist.map(a=>Object.assign(a,atomInfo(a,bases,f,L))); const rejected=all.filter(a=>a.retention<.1||a.n2<1e-12).length;\n  const peaks=[], energy=()=>{const mr=profile(residual,bases,f);return residual.reduce((s,x,i)=>s+x*mr[i],0)};");
 rep("   for(const a of shortlist){","   const mr=profile(residual,bases,f);\n   for(const a of shortlist){\n    if(a.retention<.1||a.n2<1e-12)continue;");
 rep("c+=a.val[j]*residual[a.idx[j]];","c+=a.val[j]*mr[a.idx[j]];");
 rep("c[i]+=best.val[j]*residual[best.idx[j]];n[i]+=best.val[j]**2;","c[i]+=best.val[j]*mr[best.idx[j]];");
 rep("   const predictive=consistency(c,n);","   const predictive=consistency(c,best.n);");
 rep("score:Math.sqrt(gain)/.05,predictive,support:","score:Math.sqrt(gain)/.05,retention:best.retention,predictive,support:");
 rep("selected:active.length,emitted:out.length","selected:active.length,emitted:out.length,rejected,shortlist:all.length,retentions:active.map(a=>a.retention)");
 rep("  for(const [method,peaks] of [['raw',a.peaks]","  const extra=[];\n  for(const f of [.5,1]){\n   const pp=pursuit(maps,bg,b.scored,10,[1,1,1,1,1],f,fits.map((fit,i)=>maps[i]?fit.basis:[]));\n   extra.push(['profile_'+f,pp],['profile_'+f+'_3',pp.filter(q=>q.support>=3)]);\n  }\n  for(const [method,peaks] of [...extra,['raw',a.peaks]");
 const run=Function("nuisance","learn","profile","atomInfo",body+"\nreturn runScene;")(nuisance,learn,profile,atomInfo);
 const rows=[];
 for(const condition of ["nominal","stable_nuisance","shifted_nuisance"])
 for(const [ri,regime] of ["mixed","stationary","empty_drift","dropout"].entries())
 for(let layout=0;layout<2;layout++)rows.push(...run(26121401+ri*180+layout*43,regime,condition));
 ok(rows.length===480,"row count");
 const totals={};
 for(const a of rows)for(const regime of [a.regime,"all"]){
  const k=[a.condition,regime,a.method,a.radius].join("|"),v=totals[k]??={tp:0,fp:0,fn:0,stat_tp:0,stat_total:0};
  for(const key of Object.keys(v))v[key]+=a[key];
 }
 for(const v of Object.values(totals)){v.f1=2*v.tp+v.fp+v.fn?2*v.tp/(2*v.tp+v.fp+v.fn):null;v.stationary_recall=v.stat_total?v.stat_tp/v.stat_total:null;}
 for(const [k,v] of Object.entries(totals))if(k.includes("|all|"))ok(v.tp+v.fn===18&&v.stat_total===10,"truth count "+k);
 return {unit_assertions:assertions,scene_frames:24,seed_formula:"26121401+180*regime_index+43*layout",scene_rows:rows,scene_metrics:totals};
}
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
console.log(JSON.stringify(experiment(read('./cross-receiver-consistency.mjs'),read('./calibration-subspace.mjs')),null,2));
