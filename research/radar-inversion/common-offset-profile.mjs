// Synthetic common-offset profiling ablation; not hardware data.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function transform(src){
 const rep=(a,b)=>{if(src.split(a).length!==2)throw Error('marker '+a);src=src.replace(a,b)};
 rep("  const sdr=links.selected?sdrOnly(grid,links.selected,sensors):[];",`  const profiled=links.selected?pursuit(maps,bg,b.scored,10,[1,1,1,1,1],{...links.selected,profile:true},1).filter(q=>q.support>=3):base;
  if(!links.selected&&JSON.stringify(profiled)!==JSON.stringify(base))throw Error('profile fallback identity');
  if(profiled.some(q=>q.support<3))throw Error('profile radar support');
  const sdr=links.selected?sdrOnly(grid,links.selected,sensors):[];`);
 rep("radar:base,naive,guarded,sdr}","radar:base,naive,guarded,profiled,sdr}");
 rep("method==='guarded'?","(method==='guarded'||method==='profiled')?");
 rep("JSON.stringify(guarded)!==JSON.stringify(base))}:{}","JSON.stringify(peaks)!==JSON.stringify(base))}:{}");
 rep("['nominal','switch','invalid','unflagged_shift','common_bias']","['nominal','switch','invalid','unflagged_shift','common_bias','local_bias']");
 rep("261211731+997*l+179*r","261219913+997*l+179*r");
 rep("'261211731+997*layout+179*regime_index'","'261219913+997*layout+179*regime_index'");
 rep("+(condition==='common_bias'?1.5:0)","+(condition==='common_bias'?1.5:0)+(condition==='local_bias'&&i===0?1.5:0)");
 rep("return pred.reduce((sum,v,i)=>sum+Math.min(4,((v-source.values[i])/.5)**2),0)/pred.length;",`const residual=pred.map((v,i)=>v-source.values[i]);
 const offset=source.profile?residual.reduce((a,b)=>a+b,0)/residual.length:0;
 return residual.reduce((sum,v)=>sum+Math.min(4,((v-offset)/.5)**2),0)/pred.length;`);
 rep("ok(rows.length===1440,'row count');",`ok(rows.length===2016,'row count');
 const invalid=rows.filter(x=>x.condition==='invalid'&&x.method==='profiled');
 ok(invalid.length===48&&invalid.every(x=>x.changed===0&&x.selected===null),'profile invalid fallback');
 const ss=[[0,0,1],[10,0,1],[10,10,1],[0,10,1],[5,0,2.7]], ps=[{p:[4,3,1]}], source={a:[2,10,1.6],values:[.3,.7,.1,1.2,.9],profile:true};
 const baseLoss=linkLoss(ps,source,ss);
 for(const shift of [-10,-1.5,.5,1.5,10])ok(Math.abs(linkLoss(ps,{...source,values:source.values.map(v=>v+shift)},ss)-baseLoss)<1e-12,'common shift invariance');
 ok(Math.abs(linkLoss(ps,{...source,values:source.values.map((v,i)=>v+(i===0?1.5:0))},ss)-baseLoss)>1e-5,'local shift not invariant');`);
 return src;
}
const prev=readFileSync(new URL('./paired-link-pursuit.mjs',import.meta.url),'utf8');
const parent=readFileSync(new URL('./heldout-receiver.mjs',import.meta.url),'utf8');
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
if(blob(prev)!=='1e4c989720b7ab291c1d9adde6bb5ad70427e987'||blob(parent)!=='9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6')throw Error('input blob mismatch');
const transformed=transform(prev);
const run=Function('parent',transformed.slice(transformed.indexOf('function experiment('),transformed.indexOf("const parent=readFileSync"))+'\nreturn experiment(parent);');
console.log(JSON.stringify(run(parent)));
