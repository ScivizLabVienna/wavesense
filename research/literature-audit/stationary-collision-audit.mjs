// Exhaustive synthetic identifiability diagnostic; not hardware data.
function collisionAudit(){
 const grid=[];for(let x=.5;x<10;x++)for(let y=.5;y<10;y++)for(let z=.5;z<=2.5;z+=.5)grid.push([x,y,z]);
 const d=(a,b,xy=false)=>Math.hypot(a[0]-b[0],a[1]-b[1],xy?0:a[2]-b[2]);
 const layoutA=[[0,0,1.1],[10,0,1.1],[10,10,1.1],[0,10,1.1]];
 const layoutB=[[0,1,1.1],[9,0,1.1],[10,9,1.1],[1,10,1.1]];
 const scenes=[];for(let a=0;a<grid.length;a++)for(let b=a+1;b<grid.length;b++)if(d(grid[a],grid[b],true)>=1.5)scenes.push([a,b]);
 const match=(s,t,xy=false)=>Math.min(Math.max(d(grid[s[0]],grid[t[0]],xy),d(grid[s[1]],grid[t[1]],xy)),Math.max(d(grid[s[0]],grid[t[1]],xy),d(grid[s[1]],grid[t[0]],xy)));
 function bins(p,s){const r=d(p,s);return r>10?16:Math.floor(r/.7)}
 function group(sensors){
  const table=grid.map(p=>sensors.map(s=>bins(p,s)));
  const key=([a,b])=>table[a].map((x,i)=>Math.min(x,table[b][i])*17+Math.max(x,table[b][i])).join(",");
  const groups=new Map();for(let j=0;j<scenes.length;j++){const k=key(scenes[j]);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(j)}
  let ambiguous=0,far=0,farXY=0,maxGroup=0,example=null;
  for(const [k,g] of groups){maxGroup=Math.max(maxGroup,g.length);if(g.length>1)ambiguous+=g.length;
   for(const a of g){let f=false,fx=false;for(const b of g){if(a===b)continue;const e=match(scenes[a],scenes[b]);const ex=match(scenes[a],scenes[b],true);f||=e>1.25;fx||=ex>1.25;
    if(fx&&!example){example={a:scenes[a].map(i=>grid[i]),b:scenes[b].map(i=>grid[i]),signature:k,match_m:e,match_xy_m:ex};if(key(scenes[a])!==key(scenes[b]))throw Error("collision invariant");}
    if(f&&fx)break;
   }far+=Number(f);farXY+=Number(fx);}
  }
  if([...groups.values()].reduce((s,g)=>s+g.length,0)!==scenes.length||farXY>far||far>ambiguous)throw Error("count invariant");
  return {sensors,distinct_signatures:groups.size,ambiguous,far_3d:far,far_xy:farXY,max_group:maxGroup,example};
 }
 if(bins([0,0,0],[.69,0,0])!==0||bins([0,0,0],[.71,0,0])!==1||bins([0,0,0],[11,0,0])!==16)throw Error("bin fixture");
 const results=[];
 for(const [name,base,fifth] of [["A",layoutA,[5,0]],["B",layoutB,[10,5]]]){
  const four=group(base),low=group([...base,[...fifth,1.1]]),high=group([...base,[...fifth,2.7]]);
  for(const g of [low,high])if(g.ambiguous>four.ambiguous||g.far_3d>four.far_3d||g.far_xy>four.far_xy)throw Error("additional measurement cannot increase exact collisions");
  results.push({layout:name,four,low,high});
 }
 return {grid_points:grid.length,unordered_two_target_scenes:scenes.length,range_bin_m:.7,far_threshold_m:1.25,notes:"Exhaustive deterministic grid, no RNG. Stationary equally bright point returns, hard range bins, isotropic visibility within 10 m, count per bin, absent sentinel 16, exact known two-target count, no angular/amplitude/sub-bin information, noise, clutter or SDR. Not a hardware ambiguity estimate.",results};
}
console.log(JSON.stringify(collisionAudit(),null,2));
