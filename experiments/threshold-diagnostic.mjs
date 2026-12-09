// In-sample threshold diagnostic; NOT held-out validation.
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('./room10m.mjs',import.meta.url),'utf8');
const body=src.slice(src.indexOf('function roomExperiment()'),src.indexOf('\nconst result=roomExperiment();'));
const results=[];
for(const th of [.42,.55,.65,.75])for(const planar of [false,true]){
const variant=body.replace('c.score<.42','c.score<'+th).replace('dist(p.p,c.p)>1.3',planar?'Math.hypot(p.p[0]-c.p[0],p.p[1]-c.p[1])>1.3':'dist(p.p,c.p)>1.3');
const out=Function(variant+'\nreturn roomExperiment();')().summary.results.filter(r=>r.method==='range_doppler');
const n=out.reduce((s,r)=>s+r.matched,0),fp=out.reduce((s,r)=>s+r.false_peaks,0);
results.push({threshold:th,planar,matched:n,fp,recall:n/120,precision:n/(n+fp),f1:2*n/(120+n+fp)});
}
console.log(JSON.stringify(results,null,2));
