// Synthetic placement diagnostic; center-mounted radar retains original aiming rule and may be unrealistic at low height.
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('./room10m.mjs',import.meta.url),'utf8');
const body=src.slice(src.indexOf('function roomExperiment()'),src.indexOf('\nconst result=roomExperiment();'));
const results=[];
for(const h of [1.1,2.7])for(const alt of [false,true]){
const v=body.replace('[5,0,2.7]',alt?'[5,5,'+h+']':'[5,0,'+h+']').replace('const seed=93261','const seed=12519');
const out=Function(v+'\nreturn roomExperiment();')().summary.results.filter(r=>r.method==='range_doppler');
const n=out.reduce((s,r)=>s+r.matched,0),fp=out.reduce((s,r)=>s+r.false_peaks,0);
results.push({fifth_sensor:alt?[5,5,h]:[5,0,h],matched:n,fp,recall:n/120,precision:n/(n+fp),f1:2*n/(120+n+fp)});
}
console.log(JSON.stringify(results,null,2));
