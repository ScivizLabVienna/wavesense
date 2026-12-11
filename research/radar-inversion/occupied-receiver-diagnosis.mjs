// Synthetic occupied-reference receiver diagnosis. No hardware data.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function experiment(parent){
 const unique=(s,a,b)=>{if(s.split(a).length!==2)throw Error('marker '+a);return s.replace(a,b)};
 let body=parent.slice(0,parent.indexOf('function suite(){'));
 const rep=(a,b)=>{body=unique(body,a,b)};
 rep('step=.35, maxRange=10','step=.7, maxRange=10');
 rep("const mismatch=condition!=='nominal';","const mismatch=true;");
 rep("const liveNoise=condition==='noise_shift'?calNoise.map((_,i)=>calNoise[(i+2)%5]):calNoise;","const liveNoise=calNoise;");
 rep("const maps=simulate(truth,regime==='dropout'?(seed+frame)%5:-1);","const maps=simulate(truth,-1); const bad=(seed>>>3)%5; if(condition==='fault'&&frame>=1){for(let j=0;j<R*D;j++)maps[bad][j]+=1.2*Math.exp(-.5*((Math.floor(j/D)-(4+bad))**2/.9**2+(j%D-11)**2/1.1**2));}");
 rep('for(let frame=0;frame<2;frame++)','for(let frame=0;frame<3;frame++)');
 rep("const cv=validateFolds(maps,bg,p,frame===0&&regime==='mixed'&&condition==='nominal'&&layout===0);",`const cv=validateFolds(maps,bg,p,frame===0&&seed===26122101);
 const scores=cv.folds.map(f=>f.final*weights[f.receiver]**2/(R*D));
 const fullScores=maps.map((a,i)=>predictFold(p.atoms,a,bg[i],i).final*weights[i]**2/(R*D));
 const rel=a=>a.map((v,i)=>{const rest=a.filter((_,j)=>i!==j).sort((a,b)=>a-b);return v/Math.max(1e-12,(rest[1]+rest[2])/2)});
 const candidate=Object.fromEntries(cv.folds.map(f=>[f.receiver,f.peaks]));
 rows.push({seed,layout,regime,condition,frame,bad,scores,fullScores,relative:rel(scores),fullRelative:rel(fullScores),
  methods:Object.fromEntries([['raw',a.peaks],['column',columns(a.scored)],['consistency',p.filter(q=>q.support>=3)],...cv.folds.map(f=>['omit_'+f.receiver,f.peaks])].map(([k,v])=>[k,evaluate(truth,v,1.25)]))});
 continue;`);
 // Preserve fold predictions as generated, not full-fit candidate association.
 rep("return {annotated,folds:folds.map(({peaks,...f})=>({...f,n:peaks.length}))};","return {annotated,folds:folds.map(f=>({...f,n:f.peaks.length}))};");
 const run=Function(body+'\nreturn {runScene,testWeights,testConsistency};')();
 const cal=[],test=[];let checks=run.testWeights()+run.testConsistency();
 const ok=(x,m)=>{if(!x)throw Error(m);checks++};
 // Distinct occupied calibration seeds and evaluation seeds. Threshold is maximum
 // per-frame, per-receiver standardized ratio on reference sessions; no claim of FPR coverage.
 for(let l=0;l<2;l++)for(let r=0;r<2;r++)cal.push(...run.runScene(26122101+l*521+r*109,r?'stationary':'mixed','clean',l));
 for(let l=0;l<2;l++)for(let r=0;r<2;r++)for(const c of ['clean','fault'])test.push(...run.runScene(26123113+l*617+r*127,r?'stationary':'mixed',c,l));
 const keys=['scores','relative','fullScores','fullRelative'];
 const thresholds=Object.fromEntries(keys.map(k=>[k,Math.max(...cal.flatMap(r=>r[k]))]));
 const summary={};const sum=(a,b)=>{for(const k of ['tp','fp','fn','stat_tp','stat_total'])a[k]+=b[k]};
 const fresh=()=>({tp:0,fp:0,fn:0,stat_tp:0,stat_total:0});
 for(const k of keys){
  const z=summary[k]={clean_frames:0,clean_alarms:0,fault_frames:0,fault_alarms:0,correct_alarms:0,wrong_alarms:0,correct_rank:0,threshold:thresholds[k],first_frame_alarms:0,det:{clean:fresh(),fault:fresh()}};
  for(const r of test){
   const i=r[k].indexOf(Math.max(...r[k])),alarm=r[k][i]>thresholds[k],fault=r.condition==='fault'&&r.frame>=1;
   if(fault){z.fault_frames++;z.fault_alarms+=+alarm;z.correct_alarms+=+(alarm&&i===r.bad);z.wrong_alarms+=+(alarm&&i!==r.bad);z.correct_rank+=+(i===r.bad);}
   else{z.clean_frames++;z.clean_alarms+=+alarm;}
   if(r.frame===0)z.first_frame_alarms+=+alarm;
   sum(z.det[r.condition],r.methods[alarm?'omit_'+i:'consistency']);
  }
 }
 const baseline={};for(const c of ['clean','fault']){
  const z=baseline[c]={raw:fresh(),column:fresh(),consistency:fresh(),oracle:fresh()};
  for(const r of test.filter(r=>r.condition===c)){
   for(const k of ['raw','column','consistency'])sum(z[k],r.methods[k]);
   sum(z.oracle,r.methods[c==='fault'&&r.frame>=1?'omit_'+r.bad:'consistency']);
  }
 }
 for(const r of [...cal,...test]){
  ok(r.scores.length===5&&r.relative.every(Number.isFinite),'score shape');
  ok(r.methods.consistency.tp+r.methods.consistency.fn===3,'target count');
 }
 for(const r of test.filter(r=>r.condition==='fault'&&r.frame===0)){
  const twin=test.find(s=>s.seed===r.seed&&s.frame===0&&s.condition==='clean');
  ok(JSON.stringify(r.scores)===JSON.stringify(twin.scores),'paired before fault');
 }
 for(const z of Object.values(summary))for(const a of Object.values(z.det))a.f1=2*a.tp/(2*a.tp+a.fp+a.fn);
 for(const z of Object.values(baseline))for(const a of Object.values(z))a.f1=2*a.tp/(2*a.tp+a.fp+a.fn);
 return {parent_blob:'9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6',checks,calibration_frames:cal.length,test_frames:test.length,thresholds,summary,baseline,calibration:cal,evaluation:test};
}
const parent=readFileSync(new URL('./heldout-receiver.mjs',import.meta.url),'utf8');
if(createHash('sha1').update('blob '+Buffer.byteLength(parent)+'\0').update(parent).digest('hex')!=='9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6')throw Error('parent blob mismatch');
console.log(JSON.stringify(experiment(parent),null,2));
