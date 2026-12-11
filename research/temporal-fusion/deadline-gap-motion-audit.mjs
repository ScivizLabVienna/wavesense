// Causal deadline audit derived from indexed-gap-motion-audit.mjs blob c801298b60a06c6f1afd5a2b8cc42b27ff2531cd; only synthetic.
// Synthetic only; run with Node.js. No physical capture or RF transmission.
function audit(){
const seed=2612112016,N=64,T=8,R=16,D=20,H=[[.55,0],[.3,.2],[-.1,.1]],ampBound=Math.SQRT2;
const modes=["clean","short_gap","long_gap","edge_gap","duplicate","reorder","unknown_index","hidden_gap","hidden_reset","common_burst","moving_source","weak_motion","dropout","ood_gain_step","ood_burst_edge","ood_queue_storm"]; const known=modes.slice(0,13), deadlines=[0,60,150], keys=["batch",...deadlines.flatMap(d=>["bound"+d,"complete"+d])]; let timing={};
const labels=["empty","stationary","moving"];let checks=0,iq=0,tensors=0,calibration=0;
function ck(x,m){checks++;if(!x)throw Error(m)}
function rng(s){const u=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return(s+.5)/4294967296};return{u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())}}
const avg=x=>x.reduce((a,b)=>a+b,0)/x.length, log=x=>Math.log(Math.max(1e-8,x)),sig=x=>1/(1+Math.exp(-x));
const mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c];
function assemble(blocks,L,epoch){let x=Array(L).fill(null),bad=false;for(const b of blocks){if(b.epoch!==epoch||!Number.isInteger(b.start)||b.start<0||b.start+b.samples.length>L){bad=true;continue}for(let k=0;k<b.samples.length;k++){let j=b.start+k,v=b.samples[k];if(x[j]&&(x[j][0]!==v[0]||x[j][1]!==v[1]))bad=true;else x[j]=v}}return bad?null:x}
function tiles(x){let out=[];for(let t=0;t<T;t++){let lo=0,hi=0,mid=0,missing=0;for(let j=2+t*N;j<2+(t+1)*N;j++){let re=0,im=0,e=0;for(let k=0;k<H.length;k++){let z=x[j-k];if(!z){e+=Math.hypot(...H[k])*ampBound;missing++;continue}let v=mul(z,H[k]);re+=v[0];im+=v[1]}let a=Math.hypot(re,im);lo+=Math.max(0,a-e)**2;hi+=(a+e)**2;mid+=a*a}out.push({lo:log(lo/N),hi:log(hi/N),mid:log(mid/N),missing})}return out}
function contrast(a,field){let sum=0,n=0;for(let j=0;j<a.length;j++)for(let k=j+1;k<a.length;k++)for(let t=1;t<T;t++){let A=a[j][t],B=a[k][t],C=a[j][t-1],E=a[k][t-1];let v=A.mid-B.mid-C.mid+E.mid;if(field==="lower"){let lo=A.lo-B.hi-C.hi+E.lo,hi=A.hi-B.lo-C.lo+E.hi;v=Math.max(0,lo,-hi)}sum+=v*v;n++}return log(sum/n)}
let stat=Object.fromEntries(modes.map(m=>[m,{honest:0,hidden:0,fail:0,zeroMiss:0,compactMiss:0,width:0,complete:0,tiles:0}]));
const rx=[[0,0],[10,0],[10,10],[0,10],[5,0]],tx=[[2,4],[8,6]];
// Time in illustrative milliseconds relative to window start. No physical ADC-rate claim.
function deadlineView(packets,L,cut){return assemble(packets.filter(b=>b.arrival<=cut),L,1)}
function completeContrast(a,bounded){
 let sum=0,n=0,nodes=new Set();
 for(let j=0;j<a.length;j++)for(let k=j+1;k<a.length;k++)for(let t=1;t<T;t++){
 const A=a[j][t],B=a[k][t],C=a[j][t-1],E=a[k][t-1],q=[A,B,C,E];
 // Require observed support in each tile. Missing FIR taps are counted, not independent samples.
 if(q.some(x=>bounded?x.missing>=N*H.length:x.missing!==0))continue;
 const lo=A.lo-B.hi-C.hi+E.lo,hi=A.hi-B.lo-C.lo+E.hi;
 const v=bounded?Math.max(0,lo,-hi):A.mid-B.mid-C.mid+E.mid;
 sum+=v*v;n++;nodes.add(j);nodes.add(k);
 }
 return {feature:n>=12&&nodes.size>=3?log(sum/n):null,pairs:n,nodes:nodes.size};
}
function session(id,mode,label){const r=rng(seed+id*1109),moving=label==="moving",p=[2+6*r.u(),2+6*r.u()],angle=2*Math.PI*r.u(),speed=mode==="weak_motion"?.08:.35+.4*r.u(),v=moving?[speed*Math.cos(angle),speed*Math.sin(angle)]:[0,0],rad=[],sets=Object.fromEntries(keys.map(k=>[k,[]])),L=2+T*N,net=rng(seed^Math.imul(id+1,2654435761));
for(let j=0;j<5;j++){if(mode==="dropout"&&j<2)continue;
let bg=Array.from({length:R*D},()=>.18+.08*r.u()),base=bg.map(x=>Math.max(0,x+.025*r.n()));calibration++;tensors++;
let d=Math.hypot(p[0]-rx[j][0],p[1]-rx[j][1]),vr=((p[0]-rx[j][0])*v[0]+(p[1]-rx[j][1])*v[1])/d,energy=0;
for(let k=0;k<R*D;k++){let rr=k%R,dd=Math.floor(k/R),val=bg[k]+.09*r.n();if(label!=="empty")val+=.45*Math.exp(-.5*((rr+.5-d/.7)/.8)**2-.5*((dd-9.5-vr/.2)/.85)**2);if(Math.abs(dd-9.5)>1.5)energy+=Math.max(0,val-base[k]-.09)}rad.push(energy);
let phase=tx.map(()=>6.28*r.u()),echo=tx.map(()=>6.28*r.u()),raw=[];
for(let i=0;i<L;i++){let time=i*.00075,re=.018*r.n(),im=.018*r.n();for(let k=0;k<2;k++){let a=phase[k],b=echo[k],pos=p.map((q,h)=>q+v[h]*time),path=Math.hypot(pos[0]-tx[k][0],pos[1]-tx[k][1])+Math.hypot(pos[0]-rx[j][0],pos[1]-rx[j][1]),ref=Math.hypot(p[0]-tx[k][0],p[1]-tx[k][1])+d;let ph=b-2*Math.PI*(path-ref)/.125+(mode==="moving_source"?time*(12+j):0),e=label==="empty"?0:mode==="weak_motion"?.008:.08,w=mode==="common_burst"&&Math.floor(i/N)%2===0?.12:mode==="ood_burst_edge"&&(i%117)<54?.08:1,rot=Math.floor(r.u()*4)*Math.PI/2;re+=w*(.18*Math.cos(a+rot)+e*Math.cos(ph+rot));im+=w*(.18*Math.sin(a+rot)+e*Math.sin(ph+rot))}
if(mode==="ood_gain_step"&&i>180+j*13){re*=j%2?1.8:.45;im*=j%2?1.8:.45}const q=x=>Math.max(-32768,Math.min(32767,Math.round(x*32767)))/32768;raw.push([q(re),q(im)]);iq++}
let start=mode==="edge_gap"?N-1:12+j*23,len=mode==="long_gap"?105:mode==="short_gap"||mode==="edge_gap"||mode==="hidden_gap"?8:0;
let blocks=len?[{start:0,epoch:1,samples:raw.slice(0,start)},{start:start+len,epoch:1,samples:raw.slice(start+len)}]:[{start:0,epoch:1,samples:raw.slice(0,200)},{start:200,epoch:1,samples:raw.slice(200)}];
if(mode==="reorder")blocks.reverse();
if(mode==="duplicate")blocks.push({...blocks[0]});
if(mode==="unknown_index")blocks[1]={...blocks[1],start:null};
if(mode==="hidden_gap")blocks[1]={...blocks[1],start:start};
if(mode==="hidden_reset"){blocks[1]={...blocks[1],samples:blocks[1].samples.map(z=>[-z[0],z[1]])}}
let assembled=assemble(blocks,L,1),truth=tiles(raw);if(!assembled){ck(mode==="unknown_index","unexpected invalid block");continue}
let bounded=tiles(assembled),compact=tiles([...assembled.filter(Boolean),...Array(assembled.filter(z=>!z).length).fill([0,0])]),s=stat[mode];
for(let t=0;t<T;t++){let a=bounded[t],b=truth[t],ok=b.mid>=a.lo-1e-9&&b.mid<=a.hi+1e-9;s.tiles++;s.complete+=+(a.missing===0);
if(mode==="hidden_gap"||mode==="hidden_reset"){s.hidden++;s.fail+=+!ok}else{s.honest++;ck(ok,"honest containment");s.width+=a.hi-a.lo}
s.zeroMiss+=+(Math.abs(a.mid-b.mid)>1e-8);s.compactMiss+=+(Math.abs(compact[t].mid-b.mid)>1e-8);
if(a.missing===0)ck(Math.abs(a.hi-a.lo)<1e-9,"complete tile exact")}
sets.batch.push(bounded);
// Split into indexed chunks. Arrival is assigned by the simulator at the physical end
// of each chunk plus delay, independently from inference. Hidden bad metadata remains bad.
let packets=[];
for(const b of blocks){for(let z=0;z<b.samples.length;z+=64){
 const chunk=b.samples.slice(z,z+64),start=b.start+z;
 let delay=5+net.u()*55+(net.u()<.18?90+net.u()*150:0);
 if(mode==="ood_queue_storm"&&j<3&&start>128)delay+=240;
 const physicalStart=start+(mode==="hidden_gap"&&b.start!==0?8:0);
 packets.push({start,epoch:b.epoch,samples:chunk,arrival:(physicalStart+chunk.length)*.75+delay});
}}
const end=L*.75;
for(const d of deadlines){let cut=end+d,x=deadlineView(packets,L,cut);
 // A not-yet-arrived block may contain arbitrary samples: it must not affect output.
 const altered=packets.map(b=>b.arrival>cut?{...b,samples:b.samples.map(()=>[.99,-.99])}:b);
 ck(JSON.stringify(x)===JSON.stringify(deadlineView(altered,L,cut)),"future mutation");
 ck(JSON.stringify(x)===JSON.stringify(deadlineView([...packets].reverse(),L,cut)),"reorder");
 if(x){const tt=tiles(x);sets["bound"+d].push(tt);sets["complete"+d].push(tt);
 if(mode!=="hidden_gap"&&mode!=="hidden_reset")for(let t=0;t<T;t++)ck(truth[t].mid>=tt[t].lo-1e-9&&truth[t].mid<=tt[t].hi+1e-9,"deadline bound");}
}
}
let f={};for(const k of keys){let q=completeContrast(sets[k],!k.startsWith("complete"));f[k]=q.feature;let a=timing[mode]??={};let b=a[k]??={pairs:0,available:0,sessions:0};b.pairs+=q.pairs;b.available+=+(q.feature!==null);b.sessions++}
if(mode==="unknown_index")ck(Object.values(f).every(x=>x===null),"unknown fallback");

return{id,mode,y:+moving,rad:avg(rad),f}}
let parts=[[],[],[]];for(let z=0;z<3;z++)for(let m=0;m<(z===2?modes.length:known.length);m++)for(let l=0;l<3;l++)for(let i=0;i<[8,8,16][z];i++)parts[z].push(session(z*100000+m*1000+l*100+i,modes[m],labels[l]));
function fit(rows,feat){let a=rows.map(r=>({x:feat(r),y:r.y})).filter(r=>r.x!==null),mu=a[0].x.map((_,k)=>avg(a.map(r=>r.x[k]))),sd=mu.map((v,k)=>Math.max(1e-6,Math.sqrt(avg(a.map(r=>(r.x[k]-v)**2))))),w=Array(mu.length+1).fill(0);const vec=x=>[1,...x.map((v,k)=>(v-mu[k])/sd[k])],pred=x=>sig(vec(x).reduce((s,v,k)=>s+v*w[k],0));for(let i=0;i<350;i++){let g=w.map(()=>0);for(const r of a){let e=pred(r.x)-r.y;vec(r.x).forEach((v,k)=>g[k]+=v*e)}w.forEach((v,k)=>w[k]-=.12*(g[k]/a.length+(k?.02*v:0)))}return pred}
let radar=fit(parts[0],r=>[r.rad]),base=r=>radar([r.rad]),pred={radar:base},weights={};
for(const k of keys){let feature=r=>r.f[k]===null?null:[r.rad,r.f[k]],model=fit(parts[0],feature),p=(r,a)=>feature(r)===null||a===0?base(r):base(r)+a*(model(feature(r))-base(r));let a=[0,.25,.5,.75,1].map(a=>[a,avg(parts[1].map(r=>(p(r,a)-r.y)**2))]).sort((a,b)=>a[1]-b[1]||a[0]-b[0])[0][0];weights[k]=a;pred[k]=r=>p(r,a);pred[k+"_full"]=r=>p(r,1);for(const r of parts[2])if(feature(r)===null)ck(p(r,1)===base(r),"exact fallback")}
function metric(rows,p){let tp=0,fp=0,fn=0,tn=0;for(let r of rows){let q=p(r);if(q>=.5){if(r.y)tp++;else fp++}else if(r.y)fn++;else tn++}return{tp,fp,fn,tn,f1:2*tp/(2*tp+fp+fn),brier:avg(rows.map(r=>(p(r)-r.y)**2))}}
let groups={all:parts[2],in_distribution:parts[2].filter(r=>known.includes(r.mode)),ood:parts[2].filter(r=>!known.includes(r.mode)),...Object.fromEntries(modes.map(m=>[m,parts[2].filter(r=>r.mode===m)]))};
return {seed,partitions:parts.map(x=>x.length),checks,iq,tensors,calibration,weights,stat,timing,results:Object.fromEntries(Object.entries(groups).map(([m,rows])=>[m,{coverage:Object.fromEntries(Object.keys(weights).map(k=>[k,rows.filter(r=>r.f[k]!==null).length])),metrics:Object.fromEntries(Object.entries(pred).map(([k,p])=>[k,metric(rows,p)]))}]))}
}
console.log(JSON.stringify(audit(),null,2));
