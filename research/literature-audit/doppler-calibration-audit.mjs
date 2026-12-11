// Synthetic signed-Doppler calibration diagnostic; no hardware data.
function audit(){
 const seed=26121110;let rng=seed, checks=0;
 const rnd=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return(rng+.5)/4294967296};
 const norm=x=>Math.hypot(...x),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),sub=(a,b)=>a.map((x,i)=>x-b[i]);
 const gauss=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(2*Math.PI*rnd());
 const assert=(ok,msg)=>{checks++;if(!ok)throw Error(msg)};
 const unit=(p,s)=>{let a=sub(p,s),n=norm(a);return a.map(x=>x/n)};
 const layouts={one_elevated:[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1],[5,0,2.7]],two_elevated:[[0,0,1.1],[10,0,1.1],[10,10,2.7],[0,10,1.1],[5,0,2.7]]};
 function fit(H,y){
   const M=Array.from({length:3},(_,i)=>Array.from({length:4},(_,j)=>H.reduce((s,h,k)=>s+h[i]*(j===3?y[k]:h[j]),0)));
   for(let i=0;i<3;i++){let p=i;for(let j=i+1;j<3;j++)if(Math.abs(M[j][i])>Math.abs(M[p][i]))p=j;
     if(Math.abs(M[p][i])<1e-10)return null;
     [M[i],M[p]]=[M[p],M[i]];let d=M[i][i];M[i]=M[i].map(x=>x/d);
     for(let j=0;j<3;j++)if(j!==i){let q=M[j][i];M[j]=M[j].map((x,k)=>x-q*M[i][k]);}
   }
   const v=M.map(x=>x[3]);return {v,res:norm(H.map((h,k)=>dot(h,v)-y[k]))};
 }
 const H=layouts.one_elevated.map(s=>unit([5,5,1.1],s)), y=H.map(h=>dot(h,[.6,.4,.1]));
 const a=fit(H,y),b=fit(H,y.map((x,i)=>x+(i===4?.2:0)));
 assert(norm(sub(a.v,[.6,.4,.1]))<1e-9,"exact recovery");
 assert(Math.abs(a.res-b.res)<1e-9&&Math.abs(b.v[2]-a.v[2]-.2/H[4][2])<1e-9,"single elevated bias invisible");
 assert(fit(H.map(h=>[h[0],h[1],0]),y)===null,"coplanar rank");
 const obs=(v,g,o,extra=0)=>{let q=Math.round((g*v+o+extra+.06*gauss())/.2);assert(q>=-10&&q<=9,"synthetic bin domain");return q*.2};
 function calibrate(g,o){
   let xs=[],ys=[];
   for(let v of [-1,-.5,0,.5,1])for(let n=0;n<8;n++){xs.push(v);ys.push(obs(v,g,o));}
   let z=ys.reduce((s,x)=>s+x,0)/ys.length;
   let m=dot(xs,ys)/dot(xs,xs),zero=ys.filter((_,i)=>xs[i]===0).reduce((s,x)=>s+x,0)/8;
   assert(Math.abs(m)>.5,"calibration slope");return {m,z,zero};
 }
 const results={};
 for(let [layout,sensors] of Object.entries(layouts)){
   let accum={};for(let condition of ["stable","fifth_offset","fifth_sign_flip"])for(let method of ["nominal","zero_only","signed_affine"]){accum[condition+"/"+method]={n:0,err2:0,zerr2:0,bad:0,flag:0,badUnflagged:0};}
   let signErrors=0;
   for(let d=0;d<40;d++){
     let pars=sensors.map(()=>({g:(rnd()<.5?-1:1)*(.85+.3*rnd()),o:(rnd()-.5)*.3}));let c=pars.map(p=>calibrate(p.g,p.o));
     c.forEach((v,i)=>{if(Math.sign(v.m)!==Math.sign(pars[i].g))signErrors++});
     for(let t=0;t<200;t++){
       let p=[2+6*rnd(),2+6*rnd(),1.1],h=sensors.map(s=>unit(p,s));
       let ang=2*Math.PI*rnd(),speed=.3+.9*rnd(),v=[speed*Math.cos(ang),speed*Math.sin(ang),(rnd()-.5)*.6];
       for(let cond of ["stable","fifth_offset","fifth_sign_flip"]){
         let raw=h.map((row,i)=>obs(dot(row,v),pars[i].g*(cond==="fifth_sign_flip"&&i===4?-1:1),pars[i].o,cond==="fifth_offset"&&i===4?.2:0));
         for(let method of ["nominal","zero_only","signed_affine"]){
           let yy=raw.map((q,i)=>method==="nominal"?q:method==="zero_only"?q-c[i].zero:(q-c[i].z)/c[i].m);
           let f=fit(h,yy);assert(f&&Number.isFinite(f.res),"finite full rank");
           let e=norm(sub(f.v,v)),ze=f.v[2]-v[2],bad=e>.5,flag=f.res>.25,m=accum[cond+"/"+method];
           m.n++;m.err2+=e*e;m.zerr2+=ze*ze;m.bad+=+bad;m.flag+=+flag;m.badUnflagged+=+(bad&&!flag);
         }
       }
     }
   }
   results[layout]={signErrors,metrics:Object.fromEntries(Object.entries(accum).map(([k,m])=>[k,{n:m.n,rmse:Math.sqrt(m.err2/m.n),vertical_rmse:Math.sqrt(m.zerr2/m.n),bad:m.bad/m.n,flag:m.flag/m.n,bad_unflagged:m.badUnflagged/m.n}]))};
 }
 return {seed,checks,fixture:{vertical_delta:b.v[2]-a.v[2],residual_before:a.res,residual_after:b.res},results};
}
console.log(JSON.stringify(audit(),null,2));
