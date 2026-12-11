// Synthetic frozen per-bin weighting, matched dictionary, common acceptance rule.
// Run: node research/radar-inversion/bin-reliability.mjs
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function experiment(parent){
 const unique=(s,a,b)=>{if(s.split(a).length!==2)throw Error('marker '+a);return s.replace(a,b)};
 let body=parent.slice(0,parent.indexOf('function suite(){'));
 const rep=(a,b)=>{body=unique(body,a,b)};
 rep('step=.35, maxRange=10','step=.7, maxRange=10');
 rep("const mismatch=condition!=='nominal';","const mismatch=true;");
 // Common acceptance statistic in ORIGINAL unweighted units; absent receivers
 // remain absent. The weighted fit itself still uses the weighted objective.
 rep('const predictive=consistency(c,n);','const predictive=consistency(c.map((x,i)=>weights[i]>0?x/weights[i]**2:0),n.map((x,i)=>weights[i]>0?x/weights[i]**2:0));');
 rep("const maps=simulate(truth,regime==='dropout'?(seed+frame)%5:-1);",`const drop=regime==='dropout'?(seed+frame)%5:-1;
 const maps=simulate(truth,drop);
 const bad=(seed>>>3)%5===drop?((seed>>>3)+1)%5:(seed>>>3)%5;
 const strength=[.4,1.2,2.4][(seed>>>5)%3], r0=3+(seed>>>8)%9,d0=5+(seed>>>12)%10;
 if(condition==='fault'){for(let j=0;j<R*D;j++)maps[bad][j]+=strength*Math.exp(-.5*((Math.floor(j/D)-r0)**2/.9**2+(j%D-d0)**2/1.1**2));}`);
 // Freeze per-bin weights for each full pursuit pass, transforming the dictionary as well.
 rep('function pursuit(maps,bg,scored,stop,weights){','function pursuit(maps,bg,scored,stop,weights,bin=null){\\n  const W=(i,k)=>weights[i]*(bin?bin[i][k]:1);'.replace('\\n','\n'));
 body=body.replaceAll('*weights[Math.floor(i/(R*D))]:0','*W(Math.floor(i/(R*D)),i%(R*D)):0');
 rep('const aw=w*weights[i];','const aw=w*W(i,j*D+k);');
 rep('c[i]+=best.val[j]*residual[best.idx[j]];n[i]+=best.val[j]**2;','const w=W(i,best.idx[j]%(R*D));c[i]+=best.val[j]*residual[best.idx[j]]/w**2;n[i]+=best.val[j]**2/w**2;');
 // c,n now already in original units.
 rep('const predictive=consistency(c.map((x,i)=>weights[i]>0?x/weights[i]**2:0),n.map((x,i)=>weights[i]>0?x/weights[i]**2:0));','const predictive=consistency(c,n);');
 rep('return {initial,final,reductions};','return {initial,final,reductions,residual};');
 rep(':[[0,1,1.0],[9,0,1.3],[10,9,1.05],[1,10,1.35],[10,5,2.5]];',':layout===1?[[0,1,1.0],[9,0,1.3],[10,9,1.05],[1,10,1.35],[10,5,2.5]]:[[0,3,.9],[7,0,1.4],[10,7,1.2],[3,10,1.1],[5,10,2.65]];');
 rep('add([t.p[0]+dx,t.p[1]+dy,t.p[2]+dz],t.v,w);','add([t.p[0]+dx,t.p[1]+dy,t.p[2]+dz],t.v,w*(regime==="directional"?[.25,.5,1,1.8,2.5][(i+truth.indexOf(t)+seed)%5]:1));');
 const start=body.indexOf('  const cv=validateFolds(maps,bg,p,frame===0');
 const end=body.indexOf('\n }\n return rows;',start);
 if(start<0||end<0)throw Error('body boundary');
 body=body.slice(0,start)+`  const score=maps.map((a,i)=>a?predictFold(p.atoms,a,bg[i],i).final*weights[i]**2/(R*D):null);
  const rel=score.map((v,i)=>{if(v===null)return null;const rest=score.filter((x,j)=>x!==null&&i!==j).sort((a,b)=>a-b);const m=(rest[Math.floor((rest.length-1)/2)]+rest[Math.floor(rest.length/2)])/2;return v/Math.max(1e-12,m)});
  const worst=rel.indexOf(Math.max(...rel.filter(x=>x!==null)));
  const soft=rel.map(x=>x===null?1:softWeight(x));
  const accept=q=>q.support>=3;
  const fit=w=>pursuit(maps,bg,b.scored,10,w).filter(accept);
  const omit=i=>{const train=maps.map((a,j)=>j===i?null:a);return pursuit(train,bg,reconstruct(train,true,bg).scored,10,[1,1,1,1,1]).filter(accept)};
  const hard=rel[worst]>2?omit(worst):p.filter(accept);
  const oracle=condition==='fault'?omit(bad):p.filter(accept);
  const oracleSoft=condition==='fault'?fit(maps.map((_,i)=>i===bad?.5:1)):p.filter(accept);
  const bins=maps.map((a,i)=>a?Array.from(predictFold(p.atoms,a,bg[i],i).residual,x=>Math.max(.25,1/Math.sqrt(Math.max(1,Math.abs(x)*weights[i]/.15)))):Array(R*D).fill(1));
  const fitBin=bb=>pursuit(maps,bg,b.scored,10,[1,1,1,1,1],bb).filter(accept);
  if(layout===0&&regime==='mixed'&&frame===0&&condition==='clean'){
   if(JSON.stringify(fitBin(bins.map(a=>a.map(()=>1))))!==JSON.stringify(p.filter(accept)))throw Error('unit equivalence');
  }
  const diag={live:0,weighted:0,faultBins:0,faultWeighted:0,truthBins:0,truthWeighted:0};
  for(let i=0;i<5;i++)if(maps[i])for(let k=0;k<R*D;k++){
   const w=bins[i][k];
   const hit=condition==='fault'&&i===bad&&strength*Math.exp(-.5*((Math.floor(k/D)-r0)**2/.9**2+(k%D-d0)**2/1.1**2))>=.2;
   const near=truth.some(t=>{const g=trueGeom(t.p,i);return g.visible&&Math.abs(Math.floor(k/D)-(g.r/dr-.5+g.rshift))<=1&&Math.abs(k%D-(dot(g.u,t.v)/dv+(D-1)/2+g.dshift))<=1;});
   diag.live++;diag.weighted+=w<1?1:0;
   if(hit){diag.faultBins++;diag.faultWeighted+=w<1?1:0;}
   if(near&&!hit){diag.truthBins++;diag.truthWeighted+=w<1?1:0;}
   if(!(w>=.25&&w<=1))throw Error('bin bounds');
  }
  const methods={raw:a.peaks,column:columns(a.scored),consistency:p.filter(accept),soft:fit(soft),bin:fitBin(bins)};
  for(const radius of [.75,1.25])for(const [method,peaks] of Object.entries(methods)){
    if(!['raw','column'].includes(method)&&peaks.some(q=>!accept(q)))throw Error('common acceptance');
    rows.push({seed,layout,regime,condition,frame,drop,bad,strength,method,radius, ...evaluate(truth,peaks,radius), ...(method==='soft'?{soft,rel,worst}:method==='bin'?{diag}:{})});
  }
`+body.slice(end);
 const run=Function('softWeight',body+'\nreturn {runScene,testWeights,testConsistency};')(softWeight);
 let checks=run.testWeights()+run.testConsistency();
 const ok=(x,m)=>{if(!x)throw Error(m);checks++};
 ok(softWeight(1)===1&&softWeight(2)===1,'neutral weights');
 ok(Math.abs(softWeight(8)-.5)<1e-12&&softWeight(1000)===.25,'weight cap');
 const rows=[];
 for(let l=0;l<3;l++)for(let r=0;r<4;r++)for(const c of ['clean','fault'])rows.push(...run.runScene(26126371+997*l+179*r,['mixed','stationary','directional','dropout'][r],c,l));
 const metrics={};
 for(const a of rows){
   ok(a.tp+a.fn===3&&a.fp>=0,'counts');
   if(a.soft)ok(a.soft.every(x=>x>=.25&&x<=1),'bounded');
   for(const regime of ['all',a.regime]){
    const k=[a.condition,regime,a.radius,a.method].join('|');
    const z=metrics[k]??={frames:0,tp:0,fp:0,fn:0,stat_tp:0,stat_total:0,err:0,zerr:0};
    z.frames++;for(const j of ['tp','fp','fn','stat_tp','stat_total','err','zerr'])z[j]+=a[j];
   }
 }
 for(const z of Object.values(metrics)){z.f1=2*z.tp/(2*z.tp+z.fp+z.fn);z.mean_error=z.tp?z.err/z.tp:null;}
 const diag={};
 for(const c of ['clean','fault']){
  const a=rows.filter(r=>r.condition===c&&r.method==='soft'&&r.radius===1.25);
  diag[c]={frames:a.length,downweighted:a.filter(r=>r.soft.some(w=>w<1)).length,worst_is_planted:a.filter(r=>r.worst===r.bad).length,planted_downweighted:a.filter(r=>r.soft[r.bad]<1).length};
 }
 ok(rows.length===480,'row count');
 const binDiag={};
 for(const a of rows.filter(a=>a.method==='bin'&&a.radius===1.25)){
  const z=binDiag[a.condition]??={};for(const [k,v] of Object.entries(a.diag))z[k]=(z[k]??0)+v;
 }
 return {binDiag,parent_blob:'9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6',seed_formula:'26126371+997*layout+179*regime_index',checks,metrics,diag,rows};
}
function softWeight(r){return Math.max(.25,1/Math.sqrt(Math.max(1,r/2)))}
const parent=readFileSync(new URL('./heldout-receiver.mjs',import.meta.url),'utf8');
if(createHash('sha1').update('blob '+Buffer.byteLength(parent)+'\0').update(parent).digest('hex')!=='9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6')throw Error('parent blob mismatch');
console.log(JSON.stringify(experiment(parent),null,2));
