// Synthetic only; pinned previous experiment + heldout-receiver. No hardware measurements.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function run(source,parent){
 const replace=(a,b)=>{if(source.split(a).length!==2)throw Error("marker "+a);source=source.replace(a,b)};
 source=source.slice(source.indexOf("function experiment(parent)"),source.indexOf("\nconst parent=readFileSync"));
 replace("const sdr=links.selected?",`const gate=links.selected?.probeValid?robustGate(base,probe,links.selected,sensors):{consensus:false,interval:false};
  const consensus=gate.consensus?probe:base,interval=gate.interval?probe:base;
  if((!gate.consensus&&JSON.stringify(consensus)!==JSON.stringify(base))||(!gate.interval&&JSON.stringify(interval)!==JSON.stringify(base)))throw Error('robust fallback');
  if(interval.some(q=>q.support<3)||consensus.some(q=>q.support<3))throw Error('support');
  const sdr=links.selected?`);
 replace("{raw:a.peaks,column:columns(a.scored),radar:base,naive,guarded,contrast,probe,sdr}","{raw:a.peaks,column:columns(a.scored),radar:base,naive,guarded,contrast,probe,consensus,interval,sdr}");
 replace("method==='contrast'||method==='probe'","method==='contrast'||method==='probe'||method==='consensus'||method==='interval'");
 replace("Function('makeLinks','linkLoss','sdrOnly',body","Function('makeLinks','linkLoss','sdrOnly','robustGate',body");
 replace(")(makeLinks,linkLoss,sdrOnly);",")(makeLinks,linkLoss,sdrOnly,robustGate);");
 replace("'geometry_shift','weak_probe','invalid'","'geometry_shift','weak_probe','node_mix','invalid'");
 replace("261231731+997*l+179*r","261241783+997*l+179*r");
 replace("261231731+997*layout+179*regime_index","261241783+997*layout+179*regime_index");
 replace("rows.length===2304","rows.length===3360");
 replace("const liveShift=condition==='mix_hidden'?-6:mix;","const liveShift=condition==='node_mix'?[6,-6,6,-6,6]:condition==='mix_hidden'?-6:mix;");
 replace("const common=.15*g(u);sum+=power(u,common-t1+shift+.08*g(u),common-t2+.08*g(u),gains[i]);","const sh=Array.isArray(shift)?shift[i]:shift;const common=.15*g(u)-(Array.isArray(shift)?10*Math.log10((1+10**(sh/10))/2):0);sum+=power(u,common-t1+sh+.08*g(u),common-t2+.08*g(u),gains[i]);");
 // Pairwise differences cancel a common offset; independent mixture uncertainty yields intervals.
 function bounds(peaks,source,sensors,width){
  const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  const att=(q,a,b)=>1.8*Math.exp(-Math.max(0,dist(q.p,a)+dist(q.p,b)-dist(a,b))/width);
  return sensors.map(b=>[source.a,source.a2].map(a=>peaks.reduce((sum,q)=>sum+att(q,a,b),0)));
 }
 const mix=(ab,w)=>-10*Math.log10(w*10**(-ab[0]/10)+(1-w)*10**(-ab[1]/10));
 const clip=e=>Math.min(4,(e/.5)**2);
 function pointLoss(b,y,w){
  const v=b.map(ab=>mix(ab,w));let z=0,n=0;
  for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++){z+=clip(v[i]-v[j]-y[i]+y[j]);n++;}
  return z/n;
 }
 function intervalLoss(b,y,gain){
  let low=0,high=0,n=0;
  for(let i=0;i<b.length;i++)for(let j=i+1;j<b.length;j++){
   const lo=Math.min(...b[i])-Math.max(...b[j])-y[i]+y[j]-2*gain;
   const hi=Math.max(...b[i])-Math.min(...b[j])-y[i]+y[j]+2*gain;
   low+=clip(lo<=0&&hi>=0?0:Math.min(Math.abs(lo),Math.abs(hi)));
   high+=clip(Math.max(Math.abs(lo),Math.abs(hi)));n++;
  }return [low/n,high/n];
 }
 function robustGate(base,proposal,s,sensors){
  if(base.length!==proposal.length||JSON.stringify(base)===JSON.stringify(proposal))return {consensus:false,interval:false};
  let c=Infinity,b=Infinity;
  for(const width of [.45,.65,1.0]){
   const x=bounds(base,s,sensors,width),z=bounds(proposal,s,sensors,width);
   for(const w of [0,.25,.5,.75,1])c=Math.min(c,pointLoss(x,s.values,w)-pointLoss(z,s.values,w));
   b=Math.min(b,intervalLoss(x,s.values,.3)[0]-intervalLoss(z,s.values,.3)[1]);
  }
  return {consensus:c>.02,interval:b>.02};
 }
 // Exhaustive finite fixture grid verifies interval containment under independent mixture and gain choices.
 let boundChecks=0;
 const bb=[[.1,1.1],[.5,.2],[1.2,.9]],yy=[.3,-.4,.2],iv=intervalLoss(bb,yy,.3);
 for(const a of [0,.5,1])for(const b of [0,.5,1])for(const c of [0,.5,1])for(const g0 of [-.3,0,.3])for(const g1 of [-.3,0,.3])for(const g2 of [-.3,0,.3]){
  const v=[a,b,c].map((w,i)=>mix(bb[i],w)-yy[i]+[g0,g1,g2][i]);
  const l=(clip(v[0]-v[1])+clip(v[0]-v[2])+clip(v[1]-v[2]))/3;
  if(l<iv[0]-1e-12||l>iv[1]+1e-12)throw Error("interval containment");boundChecks++;
 }
 const out=Function("parent","robustGate",source+"\nreturn experiment(parent);")(parent,robustGate);
 const stats={};
 for(const c of Object.keys(out.diag)){
  const rows=out.rows.filter(r=>r.condition===c&&r.radius===1.25);
  stats[c]={};
  for(const m of ["raw","column","radar","contrast","probe","consensus","interval"]){
   const rr=rows.filter(r=>r.method===m),bb=rows.filter(r=>r.method==="radar");
   const mm=out.metrics[c+"|1.25|"+m],strict=out.metrics[c+"|0.75|"+m];
   let better=0,worse=0;
   for(let i=0;i<rr.length;i++){const cost=r=>r.fp+r.fn;if(cost(rr[i])<cost(bb[i]))better++;if(cost(rr[i])>cost(bb[i]))worse++;}
   stats[c][m]={f1:mm.f1,strictF1:strict.f1,changed:rr.reduce((s,r)=>s+(r.changed??0),0),lowerDetectionErrorFrames:better,higherDetectionErrorFrames:worse};
   if(["consensus","interval"].includes(m))for(const r of rr)if(r.changed&&!r.probeValid)throw Error("invalid probe gate");
  }
 }
 return {...out,method:"posthoc pairwise consensus and independent-mixture interval guard",boundChecks,stats};
}
const read=(name,sha)=>{const s=readFileSync(new URL(name,import.meta.url),'utf8');if(createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)throw Error('parent blob mismatch '+name);return s;};
console.log(JSON.stringify(run(read('./mixed-iq-probe-mixture.mjs','15d5b28319bf48b6f3b686197d13987947313a13'),read('./heldout-receiver.mjs','9b5e75f0da6c90d0b9698b32cd4a3e64b6e2a7a6'))));
