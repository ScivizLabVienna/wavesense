// Synthetic calibration-only low-rank interference subtraction. No hardware data.
import {readFileSync} from 'node:fs';
function experiment(parent,fixtureOnly){
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), norm=a=>Math.sqrt(dot(a,a));
 const sub=(a,b)=>a.map((x,i)=>x-b[i]);
 function clean(x,basis,fraction=1){
  const y=Float64Array.from(x);
  for(const u of basis){const c=fraction*dot(x,u);for(let i=0;i<y.length;i++)y[i]-=c*u[i];}
  return y;
 }
 function learn(samples,rank){
  if(samples.length<2||rank<0||rank>=samples.length)throw Error("calibration size");
  const n=samples[0].length,mean=Float64Array.from({length:n},(_,i)=>samples.reduce((s,x)=>s+x[i],0)/samples.length);
  const a=samples.map(x=>sub(x,mean)),basis=[],eigenvalues=[];
  for(let k=0;k<rank;k++){
   let v=clean(Float64Array.from({length:n},(_,i)=>Math.sin((i+1)*(k+1)*1.2345)),basis);
   for(let it=0;it<50;it++){
    const w=new Float64Array(n);
    for(const x of a){const c=dot(x,v);for(let i=0;i<n;i++)w[i]+=c*x[i];}
    v=clean(w,basis);const z=norm(v);if(z<1e-12)break;
    v=v.map(x=>x/z);
   }
   if(norm(v)<1e-12)break;
   v=clean(v,basis);v=v.map(x=>x/norm(v));
   basis.push(v);eigenvalues.push(a.reduce((s,x)=>s+dot(x,v)**2,0)/(a.length-1));
  }
  return {mean,basis,eigenvalues};
 }
 let assertions=0;const ok=(b,m)=>{if(!b)throw Error(m);assertions++};const near=(a,b,t=1e-8)=>Math.abs(a-b)<t;
 const b=learn([[3,2,1],[-3,2,1],[1,2,1],[-1,2,1]],1).basis;
 ok(near(Math.abs(b[0][0]),1),"rank one");
 ok(near(norm(clean([2,0,0],b)),0),"parallel erased");
 ok(near(norm(clean([0,2,0],b)),2),"orthogonal retained");
 ok(near(norm(clean([2,0,0],b,.5)),1),"half shrink");
 ok(near(norm(clean([2,1,0],b))**2+dot([2,1,0],b[0])**2,5),"Pythagoras");
 ok(learn([[1,1],[1,1]],1).basis.length===0,"constant calibration");
 ok(near(norm(clean([2,3],[],1)),Math.sqrt(13)),"empty basis");
 const R=16,D=20;
 function lobe(r,d,wr=.72,wd=.95){return Float64Array.from({length:R*D},(_,i)=>Math.exp(-.5*((Math.floor(i/D)-r)**2/wr**2+(i%D-d)**2/wd**2)));}
 function rng(seed){let s=seed;const u=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return(s+.5)/4294967296};return {u,g:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())};}
 const fixture={},fseed=26121107;
 for(let rep=0;rep<12;rep++){
  const random=rng(fseed+rep*137),modes=[lobe(4+rep%5,9.5),lobe(9+rep%3,14)];
  const cal=Array.from({length:48},()=>{const c=modes.map(()=>random.g());return Float64Array.from({length:R*D},(_,i)=>.8*c[0]*modes[0][i]+.5*c[1]*modes[1][i]+.05*random.g());});
  const fit=learn(cal,2),basis=fit.basis;
  ok(basis.length===2&&near(norm(basis[0]),1)&&near(norm(basis[1]),1)&&near(dot(...basis),0),"orthonormal");
  for(const mode of ["parallel","nearby","stationary_elsewhere","moving_elsewhere","shifted_interference"]){
   const target=mode==="parallel"?modes[0]:mode==="nearby"?lobe(5+rep%5,9.5):mode==="stationary_elsewhere"?lobe(13,9.5):mode==="moving_elsewhere"?lobe(7,3):lobe(5+rep%5,10.5);
   for(const frac of [0,.5,1]){
    const z=fixture[mode+"|"+frac]??={n:0,energy_retention:0,matched_amplitude_retention:0};
    const y=clean(target,basis,frac);z.n++;z.energy_retention+=dot(y,y)/dot(target,target);z.matched_amplitude_retention+=dot(y,target)/dot(target,target);
    ok(norm(y)<=norm(target)+1e-9,"contractive projection");
   }
  }
  for(const drift of [false,true])for(let f=0;f<16;f++){
   const actual=drift?[lobe(5+rep%5,10.5),lobe(10+rep%3,13)]:modes,c=actual.map(()=>random.g());
   const x=Float64Array.from({length:R*D},(_,i)=>.8*c[0]*actual[0][i]+.5*c[1]*actual[1][i]+.05*random.g());
   for(const frac of [0,.5,1]){const z=fixture["empty_"+(drift?"shifted":"stable")+"|"+frac]??={n:0,energy_retention:0};z.n++;z.energy_retention+=dot(clean(x,basis,frac),clean(x,basis,frac))/dot(x,x);}
  }
 }
 for(const v of Object.values(fixture))for(const k of Object.keys(v))if(k!=="n")v[k]/=v.n;
 const result={fixture_seed:fseed,fixture_calibration_frames_per_rep:48,fixture_replicates:12,unit_assertions:assertions,fixture};
 if(fixtureOnly)return result;
 function nuisance(seed,i,condition,calibrated,index){
  if(condition==="nominal")return new Float64Array(R*D);
  const r=rng((seed+100003*i+1877*index)>>>0),shift=calibrated&&condition==="shifted_nuisance";
  const a=lobe(4+(i+seed)%7+(shift?1:0),9.5+(shift?1:0)),b=lobe(8+(i+seed)%4+(shift?1:0),14-(shift?1:0));
  const ca=.2+1.6*r.u(),cb=.1+1.1*r.u();
  return a.map((v,j)=>ca*v+cb*b[j]);
 }
 // Parent code pinned by blob; all modifications are explicit and fail closed.
 const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error("parent marker changed: "+a);return s.replace(a,b);};
 let body=parent.trimEnd();
 const last="console.log(JSON.stringify(suite(),null,2));";
 if(!body.endsWith(last))throw Error("parent wrapper changed");body=body.slice(0,-last.length);
 body=replace(body,"const mismatch=condition!=='nominal';","const mismatch=true;");
 body=replace(body,"function simulate(truth,drop){","let simIndex=0;\nfunction simulate(truth,drop){\n const index=simIndex++;");
 body=replace(body," function add(p,v,strength){"," const n=nuisance(seed,i,condition,calibrated,index);for(let j=0;j<a.length;j++)a[j]+=n[j];\n function add(p,v,strength){");
 body=replace(body," for(let k=0;k<12;k++){const a=simulate([],-1);"," const samples=sensors.map(()=>[]);\n for(let k=0;k<48;k++){const a=simulate([],-1);for(let i=0;i<5;i++)samples[i].push(a[i]);");
 body=replace(body," const bg=sum.map(a=>a.map(x=>x/12)),weights=weightsFromCalibration(sum,sq,12);"," const bg=sum.map(a=>a.map(x=>x/48)),weights=weightsFromCalibration(sum,sq,48),fits=samples.map(a=>learn(a,2));");
 body=replace(body," for(let frame=0;frame<3;frame++){"," for(let frame=0;frame<1;frame++){");
 body=replace(body,"  for(const [method,peaks] of [['raw',a.peaks]","  const extra=[];\n  for(const frac of [.5,1]){\n   const filtered=maps.map((m,i)=>m&&clean(m.map((x,j)=>x-bg[i][j]),fits[i].basis,frac).map((x,j)=>x+bg[i][j]));\n   const field=reconstruct(filtered,true,bg),pp=pursuit(filtered,bg,field.scored,10,[1,1,1,1,1]);\n   extra.push(['project_'+frac,pp.filter(q=>q.support>=3)]);\n  }\n  for(const [method,peaks] of [...extra,['raw',a.peaks]");
 const run=Function("nuisance","learn","clean",body+"\nreturn runScene;")(nuisance,learn,clean);
 const rows=[];
 for(const condition of ["nominal","stable_nuisance","shifted_nuisance"])
 for(const [ri,regime] of ["mixed","stationary","empty_drift"].entries())
 for(let layout=0;layout<2;layout++)rows.push(...run(26121301+ri*179+layout*43,regime,condition));
 if(rows.length!==288)throw Error("row count "+rows.length);
 const totals={};
 for(const a of rows)for(const regime of [a.regime,"all"]){
  const k=[a.condition,regime,a.method,a.radius].join("|"),v=totals[k]??={tp:0,fp:0,fn:0,stat_tp:0,stat_total:0};
  for(const key of Object.keys(v))v[key]+=a[key];
 }
 for(const v of Object.values(totals)){v.f1=2*v.tp+v.fp+v.fn?2*v.tp/(2*v.tp+v.fp+v.fn):null;v.stationary_recall=v.stat_total?v.stat_tp/v.stat_total:null;}
 for(const [k,v] of Object.entries(totals))if(k.includes("|all|")&&(v.tp+v.fn!==12||v.stat_total!==8))throw Error("truth counts "+k);
 return {...result,scene_frames:18,scene_seed_formula:"26121301+179*regime_index+43*layout",scene_rows:rows,scene_metrics:totals};
}
const parent=readFileSync(new URL('./cross-receiver-consistency.mjs',import.meta.url),'utf8');
console.log(JSON.stringify(experiment(parent,process.argv.includes('--fixture-only')),null,2));
