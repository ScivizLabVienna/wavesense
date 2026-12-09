// Synthetic placement diagnostic; assumes circular 60 degree half-angle beams, not measured antenna patterns.
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('./room10m.mjs',import.meta.url),'utf8');
const body=src.slice(src.indexOf('function roomExperiment()'),src.indexOf('\nconst result=roomExperiment();'));
function variants(body){
 const results=[];
 for(const pos of [[5,0,1.1],[5,0,2.7],[5,5,2.7]]){
  const v=body.replace("[5,0,2.7]",JSON.stringify(pos)).replace("const seed=93261","const seed=12519")
  .replace("Math.abs(da)<=Math.PI/3&&Math.abs(de)<=Math.PI/4","dot(u,dirs[i])>=.5")
  .replace("Math.cos(da)**2*Math.cos(de)**2","dot(u,dirs[i])**2");
  const out=Function(v+"\nreturn roomExperiment();")().summary.results.filter(r=>r.method==="range_doppler");
  const n=out.reduce((s,r)=>s+r.matched,0),fp=out.reduce((s,r)=>s+r.false_peaks,0);
  results.push({fifth_sensor:pos,matched:n,fp,recall:n/120,precision:n/(n+fp),f1:2*n/(120+n+fp)});
 }
 return results;
}
console.log(JSON.stringify(variants(body),null,2));
