// Synthetic paired-node reference revocation and alias stress test. See companion audit.
function run(){
 const seed=2026121125, epochs=16,sessions=100, cases=["stable","declared_switch","hidden_switch","outage"], methods=["radar","naive","guarded"];
 const nodes=[[0,0,1],[10,0,1],[10,10,1],[0,10,1],[5,0,2.7]],src=[[0,5,1.3],[10,5,2.1]], moved=[5,10,1.3],v=[.55,.25,0];
 const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 const pred=(p,s)=>{let r=dist(p,s);return [r/.7-.5,9.5+v.reduce((a,x,i)=>a+x*(p[i]-s[i]),0)/r/.2]};
 const feature=(p,a,b)=>3*Math.exp(-Math.max(0,dist(p,a)+dist(p,b)-dist(a,b))/.7);
 const grid=[];for(let x=.5;x<10;x+=.5)for(let y=.5;y<10;y+=.5){let p=[x,y,1.2];grid.push({p,r:nodes.map(s=>pred(p,s)),f:src.map(a=>nodes.map(b=>feature(p,a,b)))});}
 let assertions=0;const check=(x,msg)=>{assertions++;if(!x)throw Error(msg)};
 function eligible(o,t){return o&&o.available&&o.captureEpoch===t&&o.calEpoch===o.refEpoch&&o.clockMs<=50&&o.geo>=.7&&o.quality>=.5&&o.stability>=.5&&o.bandwidth>0}
 function rank(o){return o.quality*o.stability*o.geo*Math.min(1,o.bandwidth/20)/(1+o.clockMs/50)}
 function choose(obs,t,previous){let out=[];for(const group of [0,1]){let valid=obs.filter(o=>o.group===group&&eligible(o,t)).sort((a,b)=>rank(b)-rank(a)||a.slot-b.slot);if(valid.length){let old=valid.find(o=>previous.includes(o.slot));out.push(old&&rank(old)>=.85*rank(valid[0])?old:valid[0]);}}return out}
 const center=x=>x.map(y=>y-x.reduce((a,b)=>a+b,0)/x.length);
 function locate(rd,obs,mode){let best=Infinity,bp=null;for(const g of grid){let score=0;for(let j=0;j<5;j++)if(rd[j]){let [r,d]=rd[j], [gr,gd]=g.r[j];score+=.5*((r-gr)**2/.95**2+(d-gd)**2/1.6**2)}for(const o of obs){const f=center(g.f[o.group]);for(let j=0;j<5;j++){let e=.5*((o.y[j]-f[j])/.55)**2;score+=mode==="guarded"?.8*Math.min(e,5):e}}if(score<best){best=score;bp=g.p}}return bp}
 const results={};
 for(const scenario of cases){
 let state=seed;const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296};const n=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 const stats=Object.fromEntries(methods.map(m=>[m,{n:0,sq:0,within:0,large:0}]));let fallbacks=0,staleRejected=0,aliasSuppressed=0,hiddenAccepted=0,selectedCounts=[0,0,0],switches=0;
 for(let s=0;s<sessions;s++){let prev=[],cache=[null,null,null];let x=2+5*u(),y=2+5*u();
 for(let t=0;t<epochs;t++){let p=[x+.055*t,y+.025*t,1.2];
 const rd=nodes.map((a,j)=>{let [r,d]=pred(p,a);r+=.8*n();d+=1.3*n();let tensor=new Float64Array(320);let best=-1,idx=0;for(let k=0;k<320;k++){let rr=k%16,dd=Math.floor(k/16);tensor[k]=.13*u()+Math.exp(-.5*((rr-r)**2/.75**2+(dd-d)**2/.9**2));if(tensor[k]>best){best=tensor[k];idx=k}}check(tensor.length===320,"tensor");return j===s%5||j===(s+2)%5?null:[idx%16,Math.floor(idx/16)]});
 const raw=src.map((a,i)=>{let shift=i===0&&t>=6&&(scenario==="declared_switch"||scenario==="hidden_switch");let aa=shift?moved:a;let drift=1.2*n();let vals=nodes.map(b=>{let db=drift-feature(p,aa,b),power=10**(db/10),sum=0;for(let k=0;k<128;k++){let I=n()*Math.sqrt(power/2),Q=n()*Math.sqrt(power/2);sum+=I*I+Q*Q}return -10*Math.log10(sum/128)});return center(vals)});
 let availableA=!(scenario==="outage"&&t>=6),availableB=!(scenario==="outage"&&t>=10);
 const obs=[0,1,2].map(slot=>{let group=slot===2?1:0;let available=group===0?availableA:availableB;let changed=group===0&&scenario==="declared_switch"&&t>=6;let quality=slot===0?.85:slot===1?.93:.72;if(t%5===0&&slot===1)quality=.67;return {slot,group,available,captureEpoch:t,refEpoch:changed?2:1,calEpoch:1,quality,stability:.9,geo:.9,bandwidth:group===0?20:16,clockMs:20,y:raw[group]};});
 for(const o of obs)if(o.available)cache[o.slot]=o;
 const selected=choose(obs,t,prev);let ids=selected.map(o=>o.slot);if(t&&ids.join()!==prev.join())switches++;prev=ids;
 check(new Set(selected.map(o=>o.group)).size===selected.length,"group duplicate");
 check(selected.every(o=>eligible(o,t)),"stale gate");
 if(selected.some(o=>o.group===0))aliasSuppressed++;
 for(const o of selected)selectedCounts[o.slot]++;
 if(scenario==="declared_switch"&&t>=6){check(selected.every(o=>o.group!==0),"epoch revocation");staleRejected++}
 if(scenario==="hidden_switch"&&t>=6&&selected.some(o=>o.group===0))hiddenAccepted++;
 const b=locate(rd,[],"radar"),na=locate(rd,cache.filter(Boolean),"naive"),g=locate(rd,selected,"guarded");
 if(!selected.length){fallbacks++;check(b===g,"exact fallback")}
 for(const [m,est] of [["radar",b],["naive",na],["guarded",g]]){let e=dist(p,est),z=stats[m];z.n++;z.sq+=e*e;z.within+=e<=1;z.large+=e>2;}
 }}
 results[scenario]={methods:Object.fromEntries(methods.map(m=>{let z=stats[m];return [m,{n:z.n,rmse:Math.sqrt(z.sq/z.n),within1m:z.within/z.n,over2m:z.large/z.n}]})),fallbacks,staleRejected,aliasSuppressed,hiddenAccepted,selectedCounts,switches};
 }
 // Extra direct adversarial metadata regressions, independent of geometry.
 const a={slot:0,group:0,available:true,captureEpoch:4,refEpoch:1,calEpoch:1,quality:.9,stability:.9,geo:.9,bandwidth:20,clockMs:10};
 for(const patch of [{available:false},{captureEpoch:3},{refEpoch:2},{clockMs:51},{geo:.6},{quality:.4},{stability:.4},{bandwidth:0}])check(!eligible({...a,...patch},4),"invalid metadata");
 check(choose([a,{...a,slot:1}],4,[]).length===1,"alias");check(choose([a,{...a,slot:1,quality:.95}],4,[0])[0].slot===0,"hysteresis");
 return {seed,sessionsPerCase:sessions,epochs,gridCells:grid.length,windows:cases.length*sessions*epochs,assertions,results};
}
console.log(JSON.stringify(run(),null,2));
