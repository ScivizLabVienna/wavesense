// Synthetic replay audit; see paired-reference-display.md. No live acquisition.
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
function audit(upstream) {
 const seed=61211123, frames=[], totals={frames:0,withLinks:0,noLinks:0,insufficientRadar:0,radarFallbackChanged:0,radarFallbackChangedSet:0,radarFallbackAbstains:0,revocations:0,revocationChanged:0,revocationChangedSet:0,revocationAbstains:0,withholdCandidates:0,reissuedCandidates:0,removedCandidates:0,addedCandidates:0};
 let checks=0; const check=(c,m)=>{checks++;if(!c)throw Error(m)};
 const replace=(s,a,b)=>{check(s.split(a).length===2,"unique instrumentation anchor: "+a);return s.replace(a,b)};
 // Preserve full timeline and reference selection; use replicate zero of each mode.
 let src=upstream.slice(0,upstream.indexOf("// Fresh paired simulation bank;"));
 check(src.startsWith("// Paired radar tensor")&&src.length>10000,"source");
 src=replace(src,"F=48,reps=3,","F=48,reps=1,");
 src=replace(src,"const ds=detect(maps,bg,atoms,links);","const ds=detect(maps,bg,atoms,links); if(f%12===0 || f===18 || f===19 || f===30) capture({mode,f,rep,t,maps,bg,atoms,links,ds,detect});");
 const key=p=>p.join(",");
 const points=ds=>ds.map(d=>d.p.slice());
 const ordered=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const set=p=>new Set(p.map(key));
 const difference=(a,b)=>{let sb=set(b);return a.filter(p=>!sb.has(key(p))).length};
 const sameSet=(a,b)=>a.length===b.length&&difference(a,b)===0;
 let sample=null;
 function capture({mode,f,rep,t,maps,bg,atoms,links,ds,detect}){
  const radar=maps.map((m,i)=>m?i:null).filter(x=>x!==null), p=points(ds), fallback=points(detect(maps,bg,atoms,[]));
  const refs=links.map(l=>({node:l.i,slot:l.k,end_s:l.end,clock_bound_s:l.clock}));
  totals.frames++; totals.withLinks+=+(links.length>0);totals.noLinks+=+(links.length===0);totals.insufficientRadar+=+(radar.length<3);
  for(const a of [p,fallback]){check(a.length<=4,"candidate bound");check(set(a).size===a.length,"duplicate");for(const v of a)check(v.length===2&&v.every(x=>Number.isFinite(x)&&x>=0&&x<=10),"planar grid only")}
  if(radar.length<3)check(!p.length&&!fallback.length,"radar gate");
  if(!links.length)check(ordered(p,fallback),"exact no-reference fallback");
  else {totals.radarFallbackChanged+=+!ordered(p,fallback);totals.radarFallbackChangedSet+=+!sameSet(p,fallback);totals.radarFallbackAbstains+=+(!fallback.length&&p.length>0);}
  const row={mode,f,rep,simulated_time_s:t,radar_nodes:radar,reference_slots:refs,full:p,radar_only:fallback,revocations:[]};
  for(const slot of [...new Set(links.map(l=>l.k))].sort()){
   const kept=links.filter(l=>l.k!==slot), fresh=points(detect(maps,bg,atoms,kept));
   check(kept.every(l=>l.k!==slot),"revoked group excluded");
   if(!kept.length)check(ordered(fresh,fallback),"all refs revoked parity");
   check(ordered(fresh,points(detect(maps,bg,atoms,kept))),"rerun repeatability");
   const removed=difference(p,fresh),added=difference(fresh,p),changed=!sameSet(p,fresh);
   totals.revocations++;totals.revocationChanged+=+!ordered(p,fresh);totals.revocationChangedSet+=+changed;totals.revocationAbstains+=+(!fresh.length&&p.length>0);totals.withholdCandidates+=p.length;totals.reissuedCandidates+=fresh.length;totals.removedCandidates+=removed;totals.addedCandidates+=added;
   const reissue={revoked_slot:slot,remaining_slots:refs.filter(l=>l.slot!==slot),candidates:fresh,removed,added};
   row.revocations.push(reissue);
   if(changed&&!sample&&p.length&&fresh.length)sample={mode,f,slot,full:p,rerun:fresh,radar_only:fallback};
  }
  frames.push(row);
 }
 const upstreamRun=new Function("capture",src+"\nreturn experiment("+seed+",'guarded');")(capture);
 check(totals.frames===105,"15 modes x 7 frames");
 check(totals.withLinks+totals.noLinks===totals.frames,"frame accounting");
 check(sample!==null,"at least one changed candidate set");
 const svg=render(sample);
 return {scope:"synthetic planar candidates, not 3D geometry or probabilities",seed,replicate:0,frame_indices:[0,12,18,19,24,30,36],upstream:{tensors:upstreamRun.tensors,backgroundTensors:upstreamRun.backgroundTensors,iqBlocks:upstreamRun.quality.blocks,assertions:upstreamRun.assertions},checks,totals,sample,frames,svg};
}
function render(s){
 const esc=t=>String(t).replaceAll("&","&amp;").replaceAll("<","&lt;");
 const panel=(name,pts,x)=>'<g transform="translate('+x+',65)"><text x="0" y="-10" fill="#ddd" font-size="12">'+name+'</text><rect width="210" height="210" fill="#18202a" stroke="#8595a3"/>'+Array.from({length:9},(_,i)=>'<path d="M'+(21*(i+1))+' 0v210 M0 '+(21*(i+1))+'h210" stroke="#293644" stroke-width=".5"/>').join("")+pts.map(p=>'<circle cx="'+(21*p[0])+'" cy="'+(210-21*p[1])+'" r="4" fill="#7fe1cc"/>').join("")+'<text x="0" y="226" fill="#aaa" font-size="10">0–10 m, planar candidates only</text></g>';
 return '<svg xmlns="http://www.w3.org/2000/svg" width="710" height="320" viewBox="0 0 710 320"><rect width="710" height="320" fill="#111820"/><g font-family="sans-serif"><text x="15" y="22" fill="#eee" font-size="16">Synthetic paired radar + I/Q reference revocation</text><text x="15" y="40" fill="#aaa" font-size="11">'+esc(s.mode)+' / frame '+s.f+' / reference slot '+s.slot+' revoked (injected)</text>'+panel("Before revocation",s.full,15)+panel("Recomputed on remaining inputs",s.rerun,250)+panel("Radar-only counterfactual",s.radar_only,485)+'<text x="15" y="306" fill="#aaa" font-size="10">Dots are actual selected grid candidates; no height, shape, measured confidence or free-space claim.</text></g></svg>';
}
const bytes=readFileSync(process.argv[2]);
const sha=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
if(sha!=="82b5a602b24996edd141c5d5080934d9f27c67f3")throw Error("unexpected upstream blob");
const r=audit(bytes.toString("utf8"));const {svg,...json}=r;
if(process.argv.includes("--svg"))writeFileSync(new URL("./paired-reference-display.svg",import.meta.url),svg+"\n");
console.log(JSON.stringify(json,null,2));
