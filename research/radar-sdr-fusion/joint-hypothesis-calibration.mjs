// Synthetic joint hypothesis calibration audit; no physical inference.
function experiment(){
const seed=261211901, N=128, R=16,D=20, rx=[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],tx=[[0,5,1.3],[10,5,2.1]];
const methods=["radar","sdr","naive","guarded"], regimes=["nominal","empty","stationary","multipath","common","dropout","clock","expiry","revocation","hidden_move","switch"];
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])), g=x=>Math.exp(-.5*x*x);
function rng(s){let q=s>>>0;const u=()=>{q=(Math.imul(q,1664525)+1013904223)>>>0;return(q+.5)/4294967296};return {u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}}
const grid=[];for(let x=.5;x<10;x++)for(let y=.5;y<10;y++)for(let z=.5;z<3;z++)grid.push([x,y,z]);
const link=(p,a,b,w=.85)=>2.8*Math.exp(-Math.max(0,dist(p,a)+dist(p,b)-dist(a,b))/w);
const rad=grid.map(p=>rx.flatMap(b=>Array.from({length:R},(_,r)=>g((r+.5-dist(p,b)/.7)/.8))));
const sdr=grid.map(p=>tx.flatMap(a=>rx.map(b=>link(p,a,b))));
let checks=0,tensors=0,iqBlocks=0,hypotheses=0,fallback=0,revoked=0;function check(v,m){checks++;if(!v)throw Error(m)}
function power(random,db){let sum=0,clip=0;const a=.08*10**(db/20);for(let i=0;i<N;i++){const re=Math.round((a*random.n()+.006*random.n())*32767),im=Math.round((a*random.n()+.006*random.n())*32767);const x=Math.max(-32768,Math.min(32767,re)),y=Math.max(-32768,Math.min(32767,im));clip+=+(x!==re||y!==im);sum+=x*x+y*y}iqBlocks++;return {db:10*Math.log10(Math.max(1,sum)/(N*32767**2)),clip}}
function session(id,reg,frames){
 const r=rng(seed+id*1973),s=rng((seed+id*1973)^0x3e51), out=[];
 const num=reg==="empty"?0:reg==="nominal"&&id%3===0?1:2;
 const targets=Array.from({length:num},(_,i)=>({p:[1.2+7.5*r.u(),1.2+7.5*r.u(),.5+1.6*r.u()],v:reg==="stationary"?[0,0,0]:[.6*(i? -1:1),.3*(r.u()-.5),0],a:.8+.4*r.u()}));
 const clutter=rx.map(()=>Array.from({length:R*D},(_,i)=>.17+.08*r.u()+.45*g((Math.floor(i/R)-9.5)/1.2)*r.u()));
 function tensor(j,people,drift){tensors++;const a=rx[j];return Float64Array.from(clutter[j],(b,i)=>{const ri=i%R,di=Math.floor(i/R);let v=b+.045*r.n()+drift*g((di-9.5)/1.4)*g((ri-7)/2);for(const t of people){const range=dist(t.p,a),vel=t.v.reduce((q,x,k)=>q+x*(t.p[k]-a[k])/Math.max(.01,range),0);const motion=Math.hypot(...t.v);v+=t.a*(motion<.01?.45:1)*g((ri+.5-range/.7)/.85)*g((di-9.5-vel/.2)/.8);if(reg==="multipath")v+=.40*t.a*g((ri+.5-range/.7-2)/1.0)*g((di-9.5+vel/.2)/1.1)}return Math.max(0,v)})}
 const bg=rx.map((_,j)=>{const b=new Float64Array(R*D);for(let k=0;k<8;k++){const a=tensor(j,[],0);for(let i=0;i<a.length;i++)b[i]+=a[i]/8}return b});
 const gain=rx.map(()=>.8*s.n()), offsets=tx.map(()=>rx.map(()=>.3*s.n()));
 // Separate calibration captures: ratio baseline and variance from independent empty blocks.
 const base=tx.flatMap((_,k)=>rx.map((_,j)=>{let a=[];for(let t=0;t<6;t++){const common=1.5*s.n(),z=power(s,common+gain[j]+offsets[k][j]),m=power(s,common+gain[j]);a.push(m.db-z.db)}return a.reduce((x,y)=>x+y,0)/a.length}));
 let chosen=null,warm=0;
 for(let f=0;f<frames;f++){
  const now=(f+1)*200,people=targets.map(t=>({...t,p:t.p.map((x,k)=>x+f*.2*t.v[k])}));
  const observed=rx.map((_,j)=>{if(reg==="dropout"&&(j+f)%3===0)return null;const t=tensor(j,people,reg==="multipath"?.16:0), y=new Float64Array(R);for(let i=0;i<t.length;i++)y[i%R]+=(t[i]-bg[j][i])/2;return y});
  const yr=observed.flatMap(a=>a?Array.from(a):Array(R).fill(null));
  const common=tx.map(()=>1.5*s.n()), correlated=tx.map(()=>reg==="common"?3*s.n():.25*s.n());
  const links=tx.flatMap((a,k)=>rx.map((b,j)=>{
    const avail=!(reg==="switch"&&(k===0?f>=2:f<1))&&!(reg==="dropout"&&(j+k+f)%3===0);
    const actual=reg==="hidden_move"&&k===0?[a[0]+2.5,a[1]-2,a[2]]:a;
    const att=people.reduce((v,t)=>v+link(t.p,actual,b,reg==="multipath"?1.5:.85),0);
    const mismatch=reg==="multipath"?1.3*s.n():.22*s.n();
    const age=reg==="clock"&&k===0?150:8;
    const gainDrift=reg==="common"?correlated[k]:0;
    const scene=power(s,avail?common[k]+gain[j]+offsets[k][j]-att+mismatch+gainDrift:-45);
    const monitor=power(s,avail?common[k]+gain[j]:-45);
    const pilot0=power(s,gain[j]), pilot1=power(s,gain[j]+gainDrift);
    const gainError=Math.abs(pilot1.db-pilot0.db);
    const good=avail&&monitor.db>-28&&scene.clip+monitor.clip===0&&gainError<2.8&&age<=50&&!(reg==="expiry"&&f>=2)&&!(reg==="revocation"&&f>=2&&k===0);
    return {k,j,y:avail?monitor.db-scene.db-base[k*5+j]:null,good,quality:monitor.db-.7*gainError,age,expires:reg==="expiry"?400:10000}
  }));
  const candidates=[0,1].map(k=>{const a=links.filter(l=>l.k===k&&l.good);return {k,n:a.length,q:a.reduce((z,l)=>z+l.quality,0)/Math.max(1,a.length)}}).filter(a=>a.n>=3).sort((a,b)=>b.q-a.q);
  const old=candidates.find(a=>a.k===chosen),best=candidates[0];const next=old&&(!best||old.q>=best.q-2)?chosen:best?.k??null;
  if(next!==chosen){chosen=next;warm=1}else if(warm>0)warm--;
  const valid=chosen!==null&&warm===0?links.filter(l=>l.k===chosen&&l.good):[];
  if(reg==="revocation"&&f>=2){check(!valid.some(l=>l.k===0),"revocation");revoked++}
  const all=links.filter(l=>l.y!==null);
  const er=(ids)=>{let loss=0;for(let i=0;i<yr.length;i++)if(yr[i]!==null){let mu=0;for(const k of ids)mu+=rad[k][i]*.94;loss+=(yr[i]-mu)**2/(2*.40**2)}return loss};
  const es=(ids,ls,guard)=>{let loss=0;for(const l of ls){let mu=0;for(const k of ids)mu+=sdr[k][l.k*5+l.j];const e=(l.y-mu)/1.2;loss+=guard?Math.min(e*e/2,4):e*e/2}return guard?loss/Math.max(1,ls.length)*3:loss};
  const rr=grid.map((_,i)=>er([i])),ss=grid.map((_,i)=>es([i],all,false));
  const shortlist=score=>score.map((v,i)=>[v,i]).sort((a,b)=>a[0]-b[0]).slice(0,18).map(x=>x[1]);
  function infer(mode){
    const ids=shortlist(mode==="sdr"?ss:rr), hs=[[]];for(const i of ids)hs.push([i]);for(let a=0;a<ids.length;a++)for(let b=a+1;b<ids.length;b++)if(dist(grid[ids[a]],grid[ids[b]])>=1.1)hs.push([ids[a],ids[b]]);
    const costs=hs.map(h=>(mode==="sdr"?0:er(h))+(mode==="naive"||mode==="sdr"?es(h,all,false):mode==="guarded"?es(h,valid,true):0)+h.length*3.0);
    hypotheses+=hs.length;return {hs,costs,unknown:(mode==="sdr"?all.length===0:observed.filter(Boolean).length<3)};
  }
  const outputs=Object.fromEntries(methods.map(m=>[m,infer(m)]));
  if(!valid.length){fallback++;check(JSON.stringify(outputs.radar)===JSON.stringify(outputs.guarded),"radar fallback")}
  const truth=people.map(t=>grid.reduce((a,p,i)=>dist(p,t.p)<dist(grid[a],t.p)?i:a,0));
  out.push({outputs,truth,people:people.map(t=>t.p),reg,id,valid:valid.map(l=>[l.k,l.j]),now, radarNodes:observed.flatMap((v,j)=>v?[j]:[])});
 }return out
}
const cal=Array.from({length:18},(_,i)=>session(i,["nominal","empty","stationary","multipath","dropout","common"][i%6],3)).flat();
const test=regimes.flatMap((reg,k)=>Array.from({length:8},(_,i)=>session(1000+i+k*100,reg,4)).flat());
function posterior(o,temp){const min=Math.min(...o.costs),w=o.costs.map(c=>Math.exp(-(c-min)/temp)),sum=w.reduce((a,b)=>a+b,0),p=new Float64Array(grid.length);for(let h=0;h<w.length;h++)for(const i of o.hs[h])p[i]+=w[h]/sum;return {p,any:1-w[0]/sum,map:o.hs[o.costs.indexOf(min)],support:new Set(o.hs.flat())}}
const temps={};for(const m of methods){let best=Infinity;for(const t of [.5,1,2,4,8,16]){let loss=0;for(const row of cal){const o=row.outputs[m];if(o.unknown)continue;const p=posterior(o,t).any,y=+(row.truth.length>0);loss+=(p-y)**2}if(loss<best){best=loss;temps[m]=t}}}
function evaluate(rows,m){let tp=0,fp=0,fn=0,empty=0,emptyFP=0,err=0,brier=0,cellBrier=0,used=0,missSupport=0,totalTruth=0,unknown=0,bins=Array.from({length:5},()=>[0,0,0]);for(const r of rows){const o=r.outputs[m];if(o.unknown){unknown++;fn+=r.truth.length;continue}const {p,any,map,support}=posterior(o,temps[m]);const y=+(r.truth.length>0);brier+=(any-y)**2;used++;const bin=bins[Math.min(4,Math.floor(any*5))];bin[0]++;bin[1]+=any;bin[2]+=y;for(const i of r.truth){totalTruth++;missSupport+=+!support.has(i)}for(let i=0;i<p.length;i++)cellBrier+=(p[i]-+r.truth.includes(i))**2;const pred=map.map(i=>grid[i]);let best={n:-1,e:Infinity};function match(i,seen,n,e){if(i===pred.length){if(n>best.n||n===best.n&&e<best.e)best={n,e};return}match(i+1,seen,n,e);for(let j=0;j<r.people.length;j++)if(!seen.includes(j)){const d=dist(pred[i],r.people[j]);if(d<=1.25)match(i+1,[...seen,j],n+1,e+d)}}match(0,[],0,0);tp+=best.n;fp+=pred.length-best.n;fn+=r.people.length-best.n;err+=best.e;if(!y){empty++;emptyFP+=+(pred.length>0)}}
return {tp,fp,fn,f1:2*tp/Math.max(1,2*tp+fp+fn),matched_mean_m:tp?err/tp:null,empty_frames:empty,empty_false_alarm_frames:emptyFP,unknown,any_brier:used?brier/used:null,cell_brier_zero_fill_diagnostic:used?cellBrier/(used*grid.length):null,truth_outside_shortlist:totalTruth?missSupport/totalTruth:null,reliability_bins:bins.map(([n,p,y])=>({n,mean_p:n?p/n:null,frequency:n?y/n:null}))}}
const metrics=Object.fromEntries(["all",...regimes].map(k=>[k,Object.fromEntries(methods.map(m=>[m,evaluate(k==="all"?test:test.filter(r=>r.reg===k),m)]))]));
// Immutable diagnostic example, no occupancy/free space outside shortlist.
const row=test.find(r=>r.valid.length&&r.people.length===2);const p=posterior(row.outputs.guarded,temps.guarded);
const replay={schema:"synthetic-fusion-diagnostic-v1",synthetic:true,session:row.id,acquisition_end_ms:row.now,radar_nodes:row.radarNodes,reference_links:row.valid,lease_until_ms:row.now+200,reference_epoch:"synthetic-frame-only",cells:[...p.support].map(i=>({xyz:grid[i],conditional_hypothesis_probability:p.p[i]})),outside_support:"unknown",physical_validated:false};
check(replay.cells.every(c=>c.conditional_hypothesis_probability>=0&&c.conditional_hypothesis_probability<=1.00000001),"posterior bounds");
return {seed,grid_cells:grid.length,calibration_frames:cal.length,heldout_frames:test.length,heldout_sessions:88,temps,tensors,iqBlocks,hypotheses,fallback,revoked,checks,metrics,replay,notes:"Independent session seeds, fixed scenario families. Doppler-major synthetic debug tensors projected to range profile; 128-sample CS16 Gaussian blocks with hypothetical separated monitor, no actual source discovery. Temperature selected on calibration presence Brier only, not calibrated spatial probabilities. Unknown outside shortlist; zero-filled cell Brier is diagnostic only. Count prior heuristic and model mismatch. No hardware."}
}
console.log(JSON.stringify(experiment(),null,2));
