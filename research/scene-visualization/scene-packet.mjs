import {readFileSync,writeFileSync} from 'node:fs';
function sceneExperiment(d){
 const assert=(c,m)=>{if(!c)throw new Error(m)};
 const step=d.grid_spacing_m, dims=[29,29,8], max=dims.reduce((a,b)=>a*b);
 const encode=(points,seq=0)=>{
  assert(Number.isSafeInteger(seq)&&seq>=0,"sequence");
  const rows=new Map();
  for(const p of points){
   const coords=[p.x,p.y,p.z];assert(coords.every(Number.isFinite),"nonfinite coordinate");
   const idx=coords.map(x=>Math.round(x/step-.5));
   assert(idx.every((v,i)=>v>=0&&v<dims[i]&&Math.abs(coords[i]-(v+.5)*step)<.001),"off grid");
   const score=Math.round(p.score*1000);
   assert(Number.isFinite(p.score)&&p.score>=0&&p.score<=1&&Math.abs(p.score-score/1000)<1e-8,"score precision");
   const key=idx[0]*dims[1]+idx[1];
   if(!rows.has(key))rows.set(key,new Map());
   const row=rows.get(key);assert(!row.has(idx[2]),"duplicate voxel");row.set(idx[2],score);
  }
  return {version:1,seq,clock:"synthetic-replay",acquisition_ns:null,source:"synthetic_radar_inference",modalities:["radar24_sim"],value:"heuristic_evidence_milli",unknown:"unlisted_cells_unknown",grid_m:step,dims,columns:[...rows].sort((a,b)=>a[0]-b[0]).map(([key,row])=>{let mask=0;const scores=[];for(const [z,s] of [...row].sort((a,b)=>a[0]-b[0])){mask|=1<<z;scores.push(s)}return [Math.floor(key/dims[1]),key%dims[1],mask,...scores]})};
 };
 const decode=(frame)=>{
  assert(frame.version===1&&frame.source==="synthetic_radar_inference"&&frame.value==="heuristic_evidence_milli"&&frame.unknown==="unlisted_cells_unknown"&&frame.clock==="synthetic-replay"&&frame.acquisition_ns===null&&Array.isArray(frame.modalities)&&frame.modalities.length===1&&frame.modalities[0]==="radar24_sim","unsupported frame semantics");
  assert(Number.isSafeInteger(frame.seq)&&frame.seq>=0&&frame.grid_m===step&&Array.isArray(frame.dims)&&frame.dims.length===3&&frame.dims.every((x,i)=>x===dims[i]),"bad grid or sequence");
  assert(Array.isArray(frame.columns)&&frame.columns.length<=dims[0]*dims[1],"bad columns");
  const points=[],seen=new Set();
  for(const row of frame.columns){
   assert(Array.isArray(row)&&row.length>=4&&row.length<=11,"row shape");
   const [ix,iy,mask,...scores]=row;
   assert([ix,iy,mask].every(Number.isInteger)&&ix>=0&&ix<dims[0]&&iy>=0&&iy<dims[1]&&mask>0&&mask<256,"row bounds");
   const k=ix*dims[1]+iy;assert(!seen.has(k),"duplicate column");seen.add(k);
   let pos=0;for(let z=0;z<dims[2];z++)if(mask&(1<<z)){const v=scores[pos++];assert(Number.isInteger(v)&&v>=0&&v<=1000,"bad score");points.push({x:(ix+.5)*step,y:(iy+.5)*step,z:(z+.5)*step,score:v/1000});}
   assert(pos===scores.length,"mask mismatch");
  }
  assert(points.length<=max,"too many points");return points;
 };
 const summarize=(frame)=>frame.columns.map(([ix,iy,mask,...s])=>{
  const z=[];for(let i=0;i<8;i++)if(mask&(1<<i))z.push((i+.5)*step);
  const sum=s.reduce((a,b)=>a+b,0);
  const mean=sum?z.reduce((a,b,i)=>a+b*s[i],0)/sum:z.reduce((a,b)=>a+b,0)/z.length;
  const varZ=sum?z.reduce((a,b,i)=>a+s[i]*(b-mean)**2,0)/sum:z.reduce((a,b)=>a+(b-mean)**2,0)/z.length;
  // Display kernel only; finite cell width added; not posterior covariance.
  return {x:(ix+.5)*step,y:(iy+.5)*step,mean_z:mean,sigma_z:Math.sqrt(varZ+step**2/12),sigma_xy:step/Math.sqrt(12),support_mask:mask,score_max:Math.max(...s)/1000,score_sum:sum/1000,source:"inferred_display_summary"};
 });
 const frame=encode(d.points),line=JSON.stringify(frame)+"\n",decoded=decode(JSON.parse(line)),summary=summarize(frame);
 const key=p=>[p.x,p.y,p.z].map(x=>Math.round(x*1000)).join(",");
 const original=new Map(d.points.map(p=>[key(p),p.score]));
 assert(original.size===decoded.length,"count mismatch");for(const p of decoded)assert(original.get(key(p))===p.score,"not lossless at source precision");
 // TCP stream framing: ASCII lines, bounded size; abandon invalid connection on parse/size failure.
 function reader(onFrame){
  let pending="",last=-1;
  return chunk=>{
   assert(typeof chunk==="string"&&/^[\x20-\x7e\n]*$/.test(chunk),"invalid ASCII");
   for(const c of chunk){
    if(c==="\n"){
     assert(pending.length>0,"empty line");
     const f=JSON.parse(pending);decode(f);assert(f.seq>last,"nonincreasing sequence");last=f.seq;pending="";onFrame(f);
    }else{pending+=c;assert(pending.length<=100000,"oversize frame");}
   }
  };
 }
 const read=[];const ingest=reader(f=>read.push(f.seq));
 const stream=line+JSON.stringify(encode(d.points,1))+"\n";for(let i=0;i<stream.length;i+=137)ingest(stream.slice(i,i+137));
 assert(read.join(",")==="0,1","fragment/coalesce");
 let rejected=0;for(const mutate of [f=>f.columns[0][2]=0,f=>f.columns[0].push(7),f=>f.columns.push(f.columns[0]),f=>f.value="probability",f=>f.source="measured",f=>f.acquisition_ns="123"]){const f=JSON.parse(line);mutate(f);try{decode(f)}catch(e){rejected++}}
 assert(rejected===6,"malformed metadata/rows");
 let repeatRejected=false;try{ingest(line)}catch(e){repeatRejected=true}assert(repeatRejected,"sequence reject");
 let oversize=false;try{reader(()=>{})("a".repeat(100001))}catch(e){oversize=true}assert(oversize,"oversize reject");
 let unicode=false;try{reader(()=>{})("\u00ff")}catch(e){unicode=true}assert(unicode,"ASCII reject");
 let truthLeak=false;const other={...d,truth:[{p:[99,99,99]}]};truthLeak=JSON.stringify(encode(other.points))!==JSON.stringify(frame);assert(!truthLeak,"truth leak");
 const plain=JSON.stringify({...frame,columns:undefined,points:d.points})+"\n";
 const flat=JSON.stringify({...frame,columns:undefined,voxels:d.points.map(p=>[p.x,p.y,p.z].map(x=>Math.round(x/step-.5)).concat(Math.round(p.score*1000)))})+"\n";
 const spans=summary.map(s=>s.sigma_z).sort((a,b)=>a-b);
 const popcount=x=>{let n=0;for(let i=0;i<8;i++)if(x&(1<<i))n++;return n};
 const holes=summary.filter(s=>{let m=s.support_mask;while((m&1)===0)m>>=1;return (m&(m+1))!==0}).length;
 const stats={source_voxels:d.points.length,columns:summary.length,room_grid_cells:max,absent_unknown_cells:max-d.points.length,multilayer_columns:summary.filter(s=>popcount(s.support_mask)>1).length,noncontiguous_columns:holes,median_display_sigma_z_m:spans[Math.floor(spans.length/2)],max_display_sigma_z_m:spans.at(-1),bytes_ascii:{object_json:plain.length,flat_integer_json:flat.length,masked_columns_json:line.length},payload_at_10_frames_per_second_Bps:line.length*10,tests:{roundtrip:"pass",fragmentation:"pass",invalid_cases_rejected:rejected,repeat_rejected:repeatRejected,oversize_rejected:oversize,unicode_rejected:unicode,truth_not_serialized:!truthLeak},benchmark:null};
 // Isolate compute from network, acquisition, rendering. Coarse wall clock.
 const clock=typeof performance!=="undefined"?()=>performance.now():()=>Date.now();
 for(let i=0;i<50;i++){decode(JSON.parse(JSON.stringify(encode(d.points))));summarize(frame)}
 function bench(fn,n=500){const t=clock();for(let i=0;i<n;i++)fn();return (clock()-t)/n}
 stats.benchmark={iterations_per_stage:500,clock:typeof performance!=="undefined"?"performance.now":"Date.now",environment:"runtime-specific JS execution; not TouchDesigner",encode_and_json_ms:bench(()=>JSON.stringify(encode(d.points))),parse_and_decode_ms:bench(()=>decode(JSON.parse(line))),column_moments_ms:bench(()=>summarize(frame))};
 return {stats,frame,summary};
}
const d=JSON.parse(readFileSync(new URL('../../experiments/room10m-cloud.json',import.meta.url),'utf8'));
const r=sceneExperiment(d);
console.log(JSON.stringify(r.stats,null,2));
if(process.argv.includes('--export')){writeFileSync(new URL('./frame.ndjson',import.meta.url),JSON.stringify(r.frame)+'\n');writeFileSync(new URL('./column-display.json',import.meta.url),JSON.stringify(r.summary,null,2)+'\n');}
