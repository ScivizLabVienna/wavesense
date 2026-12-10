// Synthetic scene packet v2 diagnostic; no live data. Node.js, no dependencies.

const BLOB='e593aebc6a5dc6c43706bbbe85ce9c852f98cc65', SEED=561577;
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const point=v=>vec(v,3)&&v.every((x,i)=>x>=0&&x<=[10,10,2.8][i]);
function validate(frames){
 const last=new Map();
 for(let i=0;i<frames.length;i++){
  const f=frames[i];
  need(f.version===2&&f.source==='synthetic_radar_inference'&&f.source_blob===BLOB&&f.seed===SEED&&f.clock==='simulation_elapsed_us'&&f.acquisition_ns===null&&f.calibration_id===null&&f.sdr==='not_used','provenance');
  need(f.seq===i&&Number.isSafeInteger(f.time_us)&&f.time_us>=0&&(i===0||f.time_us>frames[i-1].time_us),'frame order');
  need(Number.isInteger(f.available_radar_mask)&&f.available_radar_mask>=0&&f.available_radar_mask<=31,'mask');
  need(Array.isArray(f.candidates)&&f.candidates.length<=8&&Array.isArray(f.tracks)&&f.tracks.length<=64,'array bounds');
  need(f.available_radar_mask!==0||f.candidates.length===0,'dropout candidate');
  need(f.candidates.every(c=>point(c.p)&&Number.isFinite(c.pursuit_score)&&c.pursuit_score>=10&&c.kind==='inferred_radar_candidate'),'candidate');
  const ids=new Set();
  for(const t of f.tracks){
   need(Number.isSafeInteger(t.id)&&t.id>0&&!ids.has(t.id),'track ID');ids.add(t.id);
   need(point(t.p)&&vec(t.v_xy,2)&&vec(t.model_var_xy,2)&&t.model_var_xy.every(x=>x>0)&&Number.isFinite(t.heuristic_zstd)&&t.heuristic_zstd>0,'geometry');
   need(Number.isSafeInteger(t.last_update_us)&&t.last_update_us>=0&&t.last_update_us<=f.time_us,'update timestamp');
   if(t.kind==='prediction_only')need(t.last_update_us<f.time_us&&last.get(t.id)===t.last_update_us,'coast history');
   else need(t.kind==='inferred_track_updated'&&t.last_update_us===f.time_us&&f.available_radar_mask!==0&&f.candidates.length>0,'update');
   last.set(t.id,t.last_update_us);
  }
 }
}
function build(source){
 // Exact upstream pure functions; omit aggregate experiment and entry point.
 const cut=source.indexOf('function experiment(){');need(cut>0,'source boundary');
 const {makeRoom,makeTracker}=new Function(source.slice(0,cut)+'\nreturn {makeRoom,makeTracker};')();
 const room=makeRoom(SEED),u=room.rand,tracker=makeTracker(),frames=[],lastUpdate=new Map();
 const cx=4.5+u(),cy=3+u(),speed=.65+.35*u(),offset=.45+.3*u(),x3=2+5*u(),y3=7+.8*u(),heights=[.85+.45*u(),.85+.45*u(),.85+.45*u()];
 // Same dropout trajectory/random draw order as the upstream suite.
 let time=0;
 for(let f=0;f<16;f++){
  if(f)time+=.15+.1*u();
  const truth=[{id:0,p:[cx-1.6+speed*time,cy,heights[0]],v:[speed,0,0]},
    {id:1,p:[cx+1.6-speed*time,cy+2.6,heights[1]],v:[-speed,0,0]},
    {id:2,p:[x3,y3-.45*time,heights[2]],v:[0,-.45,0]}];
  // Truth enters only the simulator.
  const maps=room.simulate(truth,f>=7&&f<=9?-2:f%5);
  const a=room.reconstruct(maps,true,room.bg);
  const sparse=room.pursuit(maps,room.bg,a.scored,10).map(d=>({...d,zstd:.8}));
  const time_us=Math.round(time*1e6);
  const tracks=tracker.step(sparse,time).map(t=>{
   if(!t.coasted)lastUpdate.set(t.id,time_us);
   return {id:t.id,p:t.p,v_xy:t.v,model_var_xy:t.varXY,heuristic_zstd:t.zstd,
     kind:t.coasted?'prediction_only':'inferred_track_updated',last_update_us:lastUpdate.get(t.id)};
  });
  const available_radar_mask=maps.reduce((m,x,i)=>m|(x?1<<i:0),0);
  frames.push({version:2,source:'synthetic_radar_inference',source_blob:BLOB,seed:SEED,
    clock:'simulation_elapsed_us',acquisition_ns:null,calibration_id:null,sdr:'not_used',
    seq:f,time_us,available_radar_mask,candidates:sparse.map(d=>({kind:'inferred_radar_candidate',p:d.p,pursuit_score:d.score})),tracks});
 }
 validate(frames);return frames;
}
function test(frames){
 const rejected=[];
 const bad=(name,edit)=>{const a=JSON.parse(JSON.stringify(frames));edit(a);let fail=false;try{validate(a)}catch(e){fail=true}need(fail,name);rejected.push(name)};
 bad('measured claim',a=>a[0].source='measured');
 bad('fake acquisition',a=>a[0].acquisition_ns='123');
 bad('fake SDR',a=>a[0].sdr='fused');
 bad('invalid mask',a=>a[0].available_radar_mask=32);
 bad('candidate during dropout',a=>a[7].candidates=a[6].candidates);
 bad('update during dropout',a=>{const t=a[7].tracks[0];t.kind='inferred_track_updated';t.last_update_us=a[7].time_us});
 bad('refresh coast timestamp',a=>a[7].tracks[0].last_update_us=a[7].time_us);
 bad('rewrite coast history',a=>a[7].tracks[0].last_update_us--);
 bad('sequence rollback',a=>a[7].seq=6);
 bad('negative model variance',a=>a[7].tracks[0].model_var_xy[0]=-1);
 const drop=frames.slice(7,10);
 need(drop.every(f=>f.available_radar_mask===0&&f.candidates.length===0&&f.tracks.length===3&&f.tracks.every(t=>t.kind==='prediction_only')),'dropout behavior');
 // Recovery is NOT immediate. Old IDs expire; new candidates need confirmation.
 need(frames[10].candidates.length===3&&frames[10].tracks.length===0,'recovery gap');
 need(frames[11].tracks.length===3&&frames[11].tracks.every(t=>t.kind==='inferred_track_updated'&&!frames[6].tracks.some(q=>q.id===t.id)),'new IDs');
 need(frames[14].available_radar_mask!==0&&frames[14].tracks.some(t=>t.kind==='prediction_only'),'coast with available inputs');
 const lines=frames.map(f=>JSON.stringify(f));
 validate(lines.map(s=>JSON.parse(s)));
 for(let i=0;i<50;i++)validate(JSON.parse(JSON.stringify(frames)));
 const n=2000,start=Date.now();
 for(let i=0;i<n;i++)validate(JSON.parse(JSON.stringify(frames)));
 const elapsed=Date.now()-start;
 return {source_blob:BLOB,seed:SEED,frames:frames.length,candidates:frames.reduce((n,f)=>n+f.candidates.length,0),
 tracks:frames.reduce((n,f)=>n+f.tracks.length,0),dropout_frames:drop.length,dropout_candidates:0,dropout_prediction_tracks:9,
 recovery_frame:10,recovery_candidates:3,recovery_confirmed_tracks:0,reconfirmed_frame:11,new_track_ids:frames[11].tracks.map(t=>t.id),
 reconfirmation_delay_s:(frames[11].time_us-frames[10].time_us)/1e6,
 rejected,packet_bytes_min:Math.min(...lines.map(s=>s.length+1)),packet_bytes_max:Math.max(...lines.map(s=>s.length+1)),
 benchmark:{scope:'JSON serialize/parse + sequence validation of 16-frame arrays; Date.now; no I/O, rendering, acquisition or inference',sequences:n,packets:n*frames.length,elapsed_ms:elapsed,mean_ms_per_frame:elapsed/(n*frames.length)}};
}
function svg(frames){
 const out=['<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="730" viewBox="0 0 1040 730">','<rect width="1040" height="730" fill="#101820"/>','<g fill="#e1e9ee" font-family="sans-serif">','<text x="24" y="34" font-size="21">Wavesense | inferred synthetic candidates and tracks (XY)</text>','<text x="24" y="58" font-size="14">No measured geometry. Full radar dropout: frames 7–9. No SDR.</text>'];
 for(const [k,index] of [6,7,9,10,11,14].entries()){
  const f=frames[index],x=30+340*(k%3),y=100+270*Math.floor(k/3),s=18;
  out.push('<text x="'+x+'" y="'+(y-10)+'" font-size="14">Frame '+f.seq+' | radar mask '+f.available_radar_mask.toString(2).padStart(5,'0')+'</text>');
  out.push('<rect x="'+x+'" y="'+y+'" width="180" height="180" fill="#16232d" stroke="#68818f"/>');
  for(let i=1;i<10;i++)out.push('<path d="M'+(x+i*s)+' '+y+'v180 M'+x+' '+(y+i*s)+'h180" stroke="#31444f" stroke-width=".5"/>');
  for(const c of f.candidates){const px=x+c.p[0]*s,py=y+(10-c.p[1])*s;out.push('<circle cx="'+px+'" cy="'+py+'" r="3" fill="#5ed5de"/>');}
  for(const t of f.tracks){
   const px=x+t.p[0]*s,py=y+(10-t.p[1])*s,coast=t.kind==='prediction_only',color=coast?'#ffb35a':'#a0e48c';
   out.push('<ellipse cx="'+px+'" cy="'+py+'" rx="'+(Math.sqrt(t.model_var_xy[0])*s)+'" ry="'+(Math.sqrt(t.model_var_xy[1])*s)+'" fill="none" stroke="'+color+'"'+(coast?' stroke-dasharray="4 3"':'')+'/>');
   out.push('<path d="M'+(px-4)+' '+py+'h8 M'+px+' '+(py-4)+'v8" stroke="'+color+'" stroke-width="2"/><text x="'+(px+6)+'" y="'+(py-5)+'" font-size="11" fill="'+color+'">'+t.id+'</text>');
  }
  out.push('<text x="'+x+'" y="'+(y+202)+'" font-size="13">'+f.candidates.length+' candidates / '+f.tracks.length+' tracks</text>');
  out.push('<text x="'+x+'" y="'+(y+220)+'" font-size="13">'+f.tracks.filter(t=>t.kind==='prediction_only').length+' prediction-only tracks</text>');
 }
 out.push('<circle cx="34" cy="635" r="4" fill="#5ed5de"/><text x="49" y="640" font-size="14">Inferred candidate</text><text x="250" y="640" font-size="14" fill="#a0e48c">+ Updated track</text><text x="460" y="640" font-size="14" fill="#ffb35a">+ Prediction-only track</text>');
 out.push('<text x="24" y="668" font-size="14">Ellipses: tracker model standard deviations in X/Y, not calibrated spatial uncertainty.</text>','<text x="24" y="692" font-size="14">Each panel: 10 × 10 m. Mask = available inputs, not per-target contributing sensors. Missing = unknown.</text>','</g></svg>');
 return out.join('\n')+'\n';
}

import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const source=readFileSync(process.argv[2]||'upstream-temporal.mjs','utf8');
const bytes=Buffer.from(source);
need(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')===BLOB,'pinned Git blob required');
const frames=build(source),results=test(frames);
const here=dirname(fileURLToPath(import.meta.url));
if(process.argv.includes('--export')){
 writeFileSync(join(here,'provenance-replay.ndjson'),frames.map(f=>JSON.stringify(f)).join('\n')+'\n');
 writeFileSync(join(here,'provenance-replay.svg'),svg(frames));
 writeFileSync(join(here,'provenance-replay-results.json'),JSON.stringify(results,null,2)+'\n');
}
console.log(JSON.stringify(results,null,2));
