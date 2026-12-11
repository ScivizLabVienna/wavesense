// Synthetic paired-node interval-support motion audit. No RF acquisition or transmission.
function experiment(){
const seed=2612111501, R=16,D=20,N=32,us=25000,T=32,min=16,clockMax=1000;
const rx=[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],tx=[[0,5,1.3],[10,5,2.1]];
const modes=["clean","weak_radar","slow","two","common_burst","hidden_gain","known_shift","hidden_shift","fractional_shift","mixed_duration","bounded_edge","wide_uncertainty","disjoint","independent_burst","moving_source","dropout","declared_gain","radar_outage","expired"];
const trainModes=modes.slice(0,7),labels=["empty","stationary","motion"],methods=["index","center","interval"];
const rng=s=>{let a=s>>>0;const u=()=>{a=(Math.imul(a,1664525)+1013904223)>>>0;return(a+.5)/4294967296};return{u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}};
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length,med=a=>{let b=[...a].sort((a,b)=>a-b),i=b.length>>1;return b.length%2?b[i]:(b[i-1]+b[i])/2},variance=a=>{let m=avg(a);return avg(a.map(x=>(x-m)**2))},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),g=x=>Math.exp(-.5*x*x),sig=x=>1/(1+Math.exp(-Math.max(-35,Math.min(35,x))));
let checks=0,iq=0,tensors=0,calibration=0,exactFallback=0;
function check(v,m){checks++;if(!v)throw Error(m)}
// Input only metadata + locally reduced powers. No use of mode, ground truth, or true timestamps.
function feature(links,method,decision){
 const ls=links.filter(l=>l.valid&&l.expiry>decision);
 if(ls.length<3||method==="interval"&&ls.some(l=>!Number.isFinite(l.unc)||l.unc>clockMax||l.unc<0))return null;
 const used=ls.map(()=>new Set()),aligned=[];
 for(let i=0;i<ls[0].tiles.length;i++){
  const a=ls[0].tiles[i], row=[i];
  if(a.b+ls[0].unc>decision)continue;
  for(let j=1;j<ls.length;j++){
   let best=-1,bestDist=Infinity;
   for(let k=0;k<ls[j].tiles.length;k++){
    const b=ls[j].tiles[k];if(used[j].has(k)||b.b+ls[j].unc>decision)continue;
    const d=Math.abs((a.a+a.b)-(b.a+b.b))/2;
    if(method==="index"&&k!==i||method==="center"&&d>1000||method==="interval"&&(a.a!==b.a||a.b!==b.b))continue;
    if(d<bestDist){best=k;bestDist=d}
   }
   if(best<0)break;row.push(best);
  }
  if(row.length!==ls.length)continue;
  row.forEach((k,j)=>{check(!used[j].has(k),"reuse");used[j].add(k)});
  if(method==="interval")check(row.every((k,j)=>ls[j].tiles[k].a===a.a&&ls[j].tiles[k].b===a.b),"nominal interval match");
  aligned.push(row.map((k,j)=>ls[j].tiles[k].p));
 }
 if(aligned.length<min)return null;
 const centered=ls.map((_,j)=>{let a=aligned.map(r=>r[j]),m=avg(a);return a.map(v=>v-m)});
 const common=aligned.map((_,i)=>med(centered.map(x=>x[i])));
 return {x:[Math.log(1e-5+avg(centered.map(variance))),Math.log(1e-5+avg(centered.map(a=>variance(a.map((x,i)=>x-common[i])))))],n:aligned.length};
}
function session(id,mode,label){
 const r=rng(seed+id*1109), rows=[],moving=label==="motion",count=label==="empty"?0:mode==="two"?2:1;
 const people=Array.from({length:count},()=>{let a=r.u()*2*Math.PI,s=mode==="slow"?.09:.22+.55*r.u();return {p:[2+6*r.u(),2+6*r.u(),.8+.9*r.u()],v:moving?[s*Math.cos(a),s*Math.sin(a),0]:[0,0,0]}});
 const bg=rx.map(()=>Array.from({length:R*D},(_,i)=>.20+.09*r.u()+.25*g((Math.floor(i/R)-9.5)/1.4)));
 calibration+=5;const calib=bg.map(b=>b.map(x=>Math.max(0,x+.025*r.n())));
 const phase=rx.map(()=>tx.map(()=>2*Math.PI*r.u())), echo=rx.map(()=>tx.map(()=>people.map(()=>2*Math.PI*r.u()))),base=rx.map(()=>tx.map(()=>.14+.15*r.u()));
 const burstPhase=Math.floor(r.u()*5);
 for(let e=0;e<2;e++){
  const origin=e*2000000,decision=origin+6000000;
  let radar=[];
  for(let j=0;j<5;j++){
   if(mode==="radar_outage"||mode==="dropout"&&(j+e)%3===0)continue;
   tensors++;let sum=0;
   for(let i=0;i<R*D;i++){
    let rr=i%R,dd=Math.floor(i/R),val=bg[j][i]+.10*r.n();
    for(const o of people){const p=o.p.map((x,k)=>x+o.v[k]*e*2),d=dist(p,rx[j]),vr=p.reduce((s,x,k)=>s+(x-rx[j][k])*o.v[k],0)/d;
     val+=(mode==="weak_radar"?.16:.50)*g((rr+.5-d/.7)/.8)*g((dd-9.5-vr/.2)/.85)}
    if(Math.abs(dd-9.5)>1.5)sum+=Math.max(0,Math.max(0,val)-calib[j][i]-.09);
   }radar.push(sum);
  }
  const links=[];
  const burst=["common_burst","known_shift","hidden_shift","fractional_shift","mixed_duration","bounded_edge","wide_uncertainty","disjoint"].includes(mode);
  for(let j=0;j<5;j++){
   if(mode==="dropout"&&(j+e)%3===0)continue;
   const shift=mode==="known_shift"||mode==="hidden_shift"||mode==="wide_uncertainty"?(j%3)*50000:mode==="fractional_shift"?j*3000:mode==="disjoint"?j*1000000:mode==="mixed_duration"&&j%2===0?12500:0;
   const hidden=mode==="hidden_shift"?shift:mode==="bounded_edge"?(j%3-1)*800:0;
   const report=mode==="hidden_shift"?0:shift;
   const actual=mode==="bounded_edge"?shift+hidden:shift;
   const width=mode==="mixed_duration"&&j%2===1?2*us:us,nt=width===2*us?T/2:T;
   const unc=mode==="wide_uncertainty"?8000:mode==="bounded_edge"?1000:0;
   let tiles=[],clip=0;
   for(let t=0;t<nt;t++){
    const a=origin+report+t*width,b=a+width,real=origin+actual+t*width;
    let power=0;
    for(let n=0;n<N;n++){
     const tm=real+(n+.5)*width/N,rel=(tm-origin)/1e6,time=tm/1e6;
     const common=mode==="bounded_edge"?((Math.floor((tm-origin)/us+burstPhase)%2+2)%2===0?.025:2.0):burst?((Math.floor((tm-origin)/us+burstPhase)%5+5)%5<2?.25:1.55):1;
     const gain=(mode==="hidden_gain"||mode==="declared_gain")&&j%2===0&&t>=nt/2?1.8:1;
     let re=.025*r.n(),im=.025*r.n();
     for(let k=0;k<2;k++){
      const ap=mode==="moving_source"&&k===0?[2+1.6*Math.sin(time*5),4,1.3]:tx[k];
      let ar=base[j][k]*Math.cos(phase[j][k]),ai=base[j][k]*Math.sin(phase[j][k]);
      for(let q=0;q<people.length;q++){let o=people[q],p=o.p.map((x,i)=>x+o.v[i]*time),path=dist(p,ap)+dist(p,rx[j]),ref=dist(o.p,tx[k])+dist(o.p,rx[j]),ph=echo[j][k][q]-2*Math.PI*(path-ref)/.125,amp=.065*Math.exp(-Math.max(0,path-dist(ap,rx[j]))/9);ar+=amp*Math.cos(ph);ai+=amp*Math.sin(ph)}
      if(mode==="moving_source"){let ph=phase[j][k]+2*Math.PI*(2+j*.2)*time;ar+=.065*Math.cos(ph);ai+=.065*Math.sin(ph)}
      let w=common*(mode==="independent_burst"&&k===j%2&&Math.floor(rel/.025)%4<2?.13:1);
      const z=Math.floor(r.u()*4);re+=w*(z===0?ar:z===1?-ai:z===2?-ar:ai);im+=w*(z===0?ai:z===1?ar:z===2?-ai:-ar);
     }
     const quant=x=>{let z=Math.round(x*gain*32767);clip+=+(z>32767||z< -32768);return Math.max(-32768,Math.min(32767,z))/32767};
     let reQ=quant(re),imQ=quant(im);power+=reQ*reQ+imQ*imQ;iq++;
    }
    tiles.push({a,b,p:Math.log(Math.max(1e-8,power/N))});
   }
   links.push({tiles,unc,valid:clip===0&&mode!=="declared_gain",expiry:mode==="expired"?origin+1000000:decision+1});
  }
  const f=Object.fromEntries(methods.map(m=>[m,feature(links,m,decision)]));
  if(["fractional_shift","mixed_duration","wide_uncertainty","disjoint","declared_gain","expired"].includes(mode))check(f.interval===null,"required abstention "+mode);
  rows.push({id,mode,label,y:+moving,rad:radar.length>=3?avg(radar):null,f});
 }
 return rows;
}
const partitions=[[],[],[]],banks=[trainModes,trainModes,modes],reps=[12,12,16];
for(let s=0;s<3;s++)for(let m=0;m<banks[s].length;m++)for(let l=0;l<3;l++)for(let i=0;i<reps[s];i++)partitions[s].push(...session(s*100000+m*1000+l*100+i,banks[s][m],labels[l]));
function fit(rows,feat){
 const a=rows.flatMap(r=>{let x=feat(r);return x===null?[]:[{x,y:r.y}]});
 const mu=a[0].x.map((_,i)=>avg(a.map(v=>v.x[i]))),sd=mu.map((_,i)=>Math.max(1e-6,Math.sqrt(variance(a.map(v=>v.x[i])))));
 const z=a.map(v=>({x:[1,...v.x.map((x,i)=>(x-mu[i])/sd[i])],y:v.y})),w=Array(mu.length+1).fill(0);
 for(let it=0;it<800;it++){let grad=w.map(()=>0);for(let v of z){let err=sig(v.x.reduce((s,x,i)=>s+x*w[i],0))-v.y;for(let i=0;i<w.length;i++)grad[i]+=err*v.x[i]}for(let i=0;i<w.length;i++)w[i]-=.12*(grad[i]/z.length+(i?.02*w[i]:0))}
 return {mu,sd,w,p:x=>x===null?null:sig(w[0]+x.reduce((s,v,i)=>s+w[i+1]*(v-mu[i])/sd[i],0))};
}
const rad=r=>r.rad===null?null:[r.rad],rm=fit(partitions[0],rad),radar=r=>rm.p(rad(r)),pred={radar},tuning={},params={radar:{mu:rm.mu,sd:rm.sd,w:rm.w}};
for(const m of methods){
 const feat=r=>r.rad===null||!r.f[m]?null:[r.rad,...r.f[m].x],model=fit(partitions[0],feat);
 const blend=(r,a)=>{let p=radar(r),q=model.p(feat(r));return p===null?null:q===null||a===0?p:p+a*(q-p)};
 let choices=[0,.25,.5,.75,1].map(a=>({a,brier:avg(partitions[1].filter(r=>r.rad!==null).map(r=>(blend(r,a)-r.y)**2))})).sort((a,b)=>a.brier-b.brier||a.a-b.a);
 tuning[m]=choices;params[m]={mu:model.mu,sd:model.sd,w:model.w};
 pred[m]=r=>blend(r,choices[0].a);pred[m+"_full"]=r=>blend(r,1);
 for(const r of partitions[2])if(!r.f[m]||r.rad===null){check(pred[m](r)===radar(r)&&pred[m+"_full"](r)===radar(r),"fallback");exactFallback++}
}
function metric(rows,p){
 let tp=0,fp=0,fn=0,tn=0,n=0,brier=0;
 for(let r of rows){let q=p(r);if(q===null)continue;check(Number.isFinite(q)&&q>=0&&q<=1,"probability");n++;brier+=(q-r.y)**2;if(q>=.5){if(r.y)tp++;else fp++}else if(r.y)fn++;else tn++}
 return {n,tp,fp,fn,tn,f1:2*tp+fp+fn?2*tp/(2*tp+fp+fn):null,brier:n?brier/n:null};
}
const test=partitions[2],groups={all:test,...Object.fromEntries(modes.map(m=>[m,test.filter(r=>r.mode===m)]))};
const results=Object.fromEntries(Object.entries(groups).map(([m,rows])=>[m,{coverage:Object.fromEntries(methods.map(k=>[k,rows.filter(r=>r.rad!==null&&r.f[k]).length])),metrics:Object.fromEntries(Object.entries(pred).map(([k,p])=>[k,metric(rows,p)]))}]));
// Session-cluster bootstrap, paired, fixed seed, descriptive only for these simulator families.
const usable=test.filter(r=>r.rad!==null), ids=[...new Set(usable.map(r=>r.id))], sessionRows=ids.map(id=>usable.filter(r=>r.id===id)),bs=rng(seed+987654),ci={};
for(const m of methods){
 const deltas=sessionRows.map(a=>avg(a.map(r=>(pred[m](r)-r.y)**2-(radar(r)-r.y)**2)));
 let draws=[];for(let k=0;k<1000;k++){let sum=0;for(let i=0;i<deltas.length;i++)sum+=deltas[Math.floor(bs.u()*deltas.length)];draws.push(sum/deltas.length)}draws.sort((a,b)=>a-b);ci[m]={delta:avg(deltas),lo:draws[25],hi:draws[974],sessions:deltas.length};
}
// Counterexample: exact nominal interval match with bounded actual displacement does not bound burst-power ratio without envelope bound.
const L=25000,d=800,A=1e6;
const p0=1,p1=(L-d+d*A)/L;
check((L-d)/L>.96&&p1>10000,"overlap counterexample");
return {seed,tiles:T,nominal_tile_us:us,samples_per_tile:N,min_matched_tiles:min,clock_max_us:clockMax,partitions:partitions.map(a=>a.length/2),banks,tensors,calibration,iq,checks,exactFallback,tuning,params,ci,results,counterexample:{overlap:(L-d)/L,ratio:p1}};
}
console.log(JSON.stringify(experiment(),null,2));
