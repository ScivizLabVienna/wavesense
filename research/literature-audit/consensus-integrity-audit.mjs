// Synthetic scalar-bin consensus diagnostic; no hardware data.
function audit(){
const seed=26121109;
let state=seed, checks=0;
const assert=(x,m)=>{checks++;if(!x)throw Error(m)};
const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296};
const normal=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
const gate=.7, tol=.18, step=.25, z=1.1, n=240, cutoff=1;
const layouts=[[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],[[0,2,1.1],[8,0,1.1],[10,8,1.1],[2,10,1.1],[5,10,2.7]]];
const grid=[];for(let x=step/2;x<10;x+=step)for(let y=step/2;y<10;y+=step)grid.push([x,y,z]);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const bin=r=>Math.max(0,Math.min(15,Math.floor(r/gate)));
const gap=(r,b)=>Math.max(0,b*gate-r,r-(b+1)*gate);
assert(gap(.35,0)===0,"inside");assert(Math.abs(gap(1,0)-.3)<1e-12,"outside");assert(bin(1.41)===2,"gate");
function infer(y,pred){
let best=Infinity, trim=Infinity, a=null,b=null;
const sets=[[],[],[]];
for(let j=0;j<grid.length;j++){
 let sum=0,mx=0,k=0;
 for(let i=0;i<5;i++)if(y[i]!==null){let d=gap(pred[j][i],y[i]);sum+=d*d;mx=Math.max(mx,d*d);if(d<=tol)k++}
 if(sum<best){best=sum;a=grid[j]}
 if(sum-mx<trim){trim=sum-mx;b=grid[j]}
 for(let s=3;s<=5;s++)if(k>=s)sets[s-3].push(grid[j]);
}
assert(sets[0].length>=sets[1].length&&sets[1].length>=sets[2].length,"nested");
const envelope=ps=>{
 if(!ps.length)return null;
 const lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
 for(const p of ps)for(let i=0;i<2;i++){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i])}
 const center=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,z];
 const radius=Math.hypot(hi[0]-lo[0],hi[1]-lo[1])/2;
 return radius<=cutoff?center:null;
};
return [a,b,envelope(sets[0]),envelope(sets[1]),envelope(sets[2])];
}
const conditions=["clean","one_random","two_random","one_missing","empty_random","empty_consistent_ghost"];
const names=["all_L2","trim_one","consensus3","consensus4","consensus5"];
const rows=[];
for(let l=0;l<layouts.length;l++){
 const s=layouts[l],pred=grid.map(p=>s.map(q=>dist(p,q)));
 for(const condition of conditions){
 const ms=names.map(method=>({method,emitted:0,correct:0,wrong:0,absent_false:0,sum_error:0}));
 for(let t=0;t<n;t++){
 const truth=[2+6*rand(),2+6*rand(),z],empty=condition.startsWith("empty");
 const y=s.map(q=>bin(dist(truth,q)+.12*normal()));
 const i=Math.floor(5*rand()),j=(i+1+Math.floor(4*rand()))%5;
 const corrupt=k=>{y[k]=(y[k]+3+Math.floor(11*rand()))%16};
 if(condition==="one_random"||condition==="two_random")corrupt(i);
 if(condition==="two_random")corrupt(j);
 if(condition==="one_missing")y[i]=null;
 if(condition==="empty_random")for(let k=0;k<5;k++)y[k]=Math.floor(16*rand());
 // empty_consistent_ghost intentionally reuses a physically consistent vector with no real target.
 const out=infer(y,pred);
 for(let k=0;k<out.length;k++)if(out[k]){
 const m=ms[k];m.emitted++;
 if(empty)m.absent_false++;else{let e=dist(out[k],truth);m.sum_error+=e;if(e<=1)m.correct++;else m.wrong++}
 }
 }
 for(const m of ms){assert(m.emitted===m.correct+m.wrong+m.absent_false,"accounting");assert(m.emitted<=n,"count");m.mean_error_emitted_m=condition.startsWith("empty")||!m.emitted?null:+(m.sum_error/m.emitted).toFixed(4);delete m.sum_error}
 rows.push({layout:l,condition,n,metrics:ms});
 }
}
return {seed,checks,grid_points:grid.length,windows:layouts.length*conditions.length*n,assumptions:{gate,tol,step,z,noise_sd_m:.12,acceptance_radius_m:cutoff,matching_radius_m:1,layouts},rows};
}
console.log(JSON.stringify(audit(),null,2));
