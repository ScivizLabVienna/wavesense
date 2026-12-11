// Synthetic identity ambiguity diagnostic; no hardware data.
function experiment(){
 const seed=26121111;let rng=seed,checks=0;
 const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return(rng+.5)/4294967296};
 const normal=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
 const assert=(x,m)=>{checks++;if(!x)throw Error(m)};
 const sensors=[[0,0,1.1],[10,0,1.1],[10,10,2.7],[0,10,1.1],[5,0,2.7]];
 const n=320, sigma=.22, N=400, threshold=.90;
 function states(pass,t,geom){
  const u=(t+2)/4, [cx,cy,a]=geom;
  let x,y,vx,vy;
  if(u<=0){x=-1+(t+2)*.5;y=0;vx=.5;vy=0}
  else if(u>=1){x=(pass?1:-1)*(1+(t-2)*.5);y=0;vx=(pass?1:-1)*.5;vy=0}
  else if(pass){x=-1+2*u;y=.6*Math.sin(Math.PI*u)**2;vx=.5;vy=.6*Math.PI/4*Math.sin(2*Math.PI*u)}
  else{x=-1+2*u*(1-u);y=0;vx=.5-u;vy=0}
  return [-1,1].map(s=>({p:[cx+s*(x*Math.cos(a)-y*Math.sin(a)),cy+s*(x*Math.sin(a)+y*Math.cos(a)),1.1],v:[s*(vx*Math.cos(a)-vy*Math.sin(a)),s*(vx*Math.sin(a)+vy*Math.cos(a)),0]}));
 }
 function tensor(pass,t,g,s){
  const z=new Float64Array(n);
  for(const {p,v} of states(pass,t,g)){
   const d=p.map((q,i)=>q-s[i]),r=Math.hypot(...d),vr=d.reduce((q,x,i)=>q+x*v[i],0)/r;
   const rb=r/.7-.5,db=vr/.2+9.5;
   for(let j=0;j<16;j++)for(let k=0;k<20;k++)z[j*20+k]+=Math.exp(-.5*((j-rb)**2/.55**2+(k-db)**2/.75**2));
  }
  return z;
 }
 const conds=["gap","one_mid","five_mid","one_late_as_mid","five_late_as_mid"];
 const methods=["force_pass","prior_95","equal_prior","known_template"];
 const out=Object.fromEntries(conds.map(c=>[c,Object.fromEntries(methods.map(m=>[m,{n:0,emitted:0,wrong:0,brier:0}]))]));
 const logistic=x=>x>=0?1/(1+Math.exp(-x)):Math.exp(x)/(1+Math.exp(x));
 function score(c,m,p,truth){
  const o=out[c][m];o.n++;o.brier+=(p-truth)**2;
  if(p>=threshold||p<=1-threshold){o.emitted++;o.wrong+=Number((p>=.5)!==!!truth)}
 }
 for(let trial=0;trial<N;trial++){
  const g=[4+2*rand(),4+2*rand(),2*Math.PI*rand()], only=Math.floor(rand()*5);
  for(const t of [-3,-2,2,3])for(const s of sensors){
   const a=tensor(true,t,g,s),b=tensor(false,t,g,s);
   assert(a.every((v,i)=>Math.abs(v-b[i])<1e-12),"outside-gap permutation invariance");
  }
  const pa=sensors.map(s=>tensor(true,0,g,s)),pb=sensors.map(s=>tensor(false,0,g,s));
  const la=sensors.map(s=>tensor(true,1.5,g,s)),lb=sensors.map(s=>tensor(false,1.5,g,s));
  const noise=sensors.map(()=>Float64Array.from({length:n},()=>sigma*normal()));
  for(const c of conds)for(const truth of [0,1]){
   let ll=0;
   const use=c==="gap"?[]:c.startsWith("one")?[only]:[0,1,2,3,4];
   for(const i of use){
    const late=c.includes("late"), source=truth?(late?la[i]:pa[i]):(late?lb[i]:pb[i]);
    for(let k=0;k<n;k++){
     const x=source[k]+noise[i][k],a=pa[i][k],b=pb[i][k];
     ll+=((x-b)**2-(x-a)**2)/(2*sigma*sigma);
    }
   }
   assert(Number.isFinite(ll),"finite log likelihood");
   if(c==="gap")assert(ll===0,"no observation no evidence");
   score(c,"force_pass",1,truth);score(c,"prior_95",logistic(Math.log(19)+ll),truth);
   score(c,"equal_prior",.5,truth);score(c,"known_template",logistic(ll),truth);
  }
 }
 for(const rows of Object.values(out))for(const o of Object.values(rows)){
  assert(o.n===2*N&&o.wrong<=o.emitted&&o.emitted<=o.n,"count conservation");
  o.brier/=o.n;
 }
 assert(out.gap.known_template.emitted===0&&out.gap.prior_95.wrong===N,"gap decision invariant");
 return {seed,paired_geometries:N,worlds_per_condition:2*N,sigma,threshold,checks,notes:"Synthetic equal-strength point scatterers; idealized signed residuals with independent Gaussian noise. Range/Doppler bins and exact templates assumed. Paired worlds share noise; no hardware data. Prior_95 uses likelihood plus fixed 95% prior. Equal_prior ignores data. Late frames deliberately interpreted as midpoint.",out};
}
console.log(JSON.stringify(experiment(),null,2));
