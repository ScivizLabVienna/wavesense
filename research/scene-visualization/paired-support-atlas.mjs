// Exact planar support codec and atlas; synthetic fixture only.
function audit(fixture, measure=false){
  const formats=["xy","id","rank"], N=20, COUNT=N*N, SCALE=.5, OFFSET=.25;
  let checks=0;
  function check(v,m){checks++;if(!v)throw Error(m)}
  const require=(v,m)=>{if(!v)throw Error(m)};
  const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function id(p){
    require(Array.isArray(p)&&p.length===2&&p.every(v=>typeof v==="number"&&Number.isFinite(v)),"numeric xy pair");
    const [x,y]=p.map(v=>(v-OFFSET)/SCALE);
    require([x,y].every(v=>Number.isInteger(v)&&v>=0&&v<N),"off grid");
    return y*N+x;
  }
  function xy(i){require(Number.isInteger(i)&&i>=0&&i<COUNT,"cell ID");return [(i%N)*SCALE+OFFSET,Math.floor(i/N)*SCALE+OFFSET]}
  function variants(f){
    const v=[f.full,f.radar_only,null,null];
    for(const r of f.revocations){
      require((r.revoked_slot===0||r.revoked_slot===1)&&v[2+r.revoked_slot]===null,"slot");
      v[2+r.revoked_slot]=r.candidates;
    }
    return v;
  }
  function rankEncode(ids){
    const map=new Map();
    for(let k=0;k<4;k++)if(ids[k]!==null)for(let r=0;r<ids[k].length;r++){
      const i=ids[k][r];map.set(i,(map.get(i)||0)+(r+1)*2**(3*k));
    }
    return [...map.entries()].sort((a,b)=>a[0]-b[0]).map(([i,r])=>i+512*r);
  }
  function validateIds(ids,mask){
    require(Array.isArray(ids)&&ids.length===4,"four variants");
    for(let k=0;k<4;k++){
      const a=ids[k];if(!(mask&(1<<k))){require(a===null,"absent variant");continue}
      require(Array.isArray(a)&&a.length<=4,"candidate length");
      require(new Set(a).size===a.length,"duplicate candidate");
      for(const i of a)xy(i);
    }
    return ids;
  }
  function encode(f,format){
    const v=variants(f),mask=v.reduce((m,a,k)=>m+(a!==null?1<<k:0),0);
    const ids=validateIds(v.map(a=>a===null?null:a.map(id)),mask);
    require(formats.includes(format),"format");
    return {schema:"ws.synthetic.planar.v1",format,grid:[N,N,SCALE,OFFSET],mode:f.mode,frame:f.f,rep:f.rep,time_s:f.simulated_time_s,radar_nodes:f.radar_nodes,reference_slots:f.reference_slots,mask,payload:format==="xy"?v:format==="id"?ids:rankEncode(ids)};
  }
  function decode(p){
    require(p&&p.schema==="ws.synthetic.planar.v1"&&formats.includes(p.format)&&eq(p.grid,[N,N,SCALE,OFFSET]),"schema");
    const {mask,payload}=p;
    require(Number.isInteger(mask)&&mask>=3&&mask<=15&&(mask&3)===3,"variant mask");
    let ids;
    if(p.format==="rank"){
      require(Array.isArray(payload)&&payload.length<=16,"sparse length");
      ids=Array.from({length:4},(_,k)=>mask&(1<<k)?[]:null);
      let prev=-1;
      for(const w of payload){
        require(Number.isInteger(w)&&w>=512&&w<2**21,"word");
        const i=w%512, ranks=Math.floor(w/512);
        xy(i);require(i>prev,"canonical cell order");prev=i;
        for(let k=0;k<4;k++){
          const r=Math.floor(ranks/2**(3*k))%8;
          if(!r)continue;
          require(r<=4&&ids[k]!==null&&ids[k][r-1]===undefined,"rank");
          ids[k][r-1]=i;
        }
      }
      for(const a of ids)if(a!==null)for(let j=0;j<a.length;j++)require(a[j]!==undefined,"rank gap");
    }else if(p.format==="id"){ids=payload}
    else{
      require(Array.isArray(payload)&&payload.length===4,"xy variants");
      ids=payload.map(a=>a===null?null:(require(Array.isArray(a),"xy list"),a.map(id)));
    }
    validateIds(ids,mask);
    return ids.map(a=>a===null?null:a.map(xy));
  }
  function field(v){
    const a=Array(COUNT).fill(0);
    for(let k=0;k<4;k++)if(v[k]!==null)for(const p of v[k])a[id(p)]|=1<<k;
    return a;
  }
  function rejects(fn){let rejected=false;try{fn()}catch{rejected=true}check(rejected,"malformed payload accepted")}
  const totals={frames:0,variants:0,absent_variants:0,empty_present_variants:0,ranked_points:0,union_cells:0,changed_full_radar:0,common:0,full_only:0,radar_only:0,radar_gate_withheld:0,no_reference:0,bytes:Object.fromEntries(formats.map(k=>[k,{full:0,payload:0,max:0}])),smallest:Object.fromEntries(formats.map(k=>[k,0])),rank_smaller_than_id:0,rank_larger_than_id:0,rank_equal_id:0};
  const changed=[];
  for(const f of fixture.frames){
    const v=variants(f), a=field(v);totals.frames++;
    totals.variants+=v.filter(x=>x!==null).length;
    totals.absent_variants+=v.filter(x=>x===null).length;
    totals.empty_present_variants+=v.filter(x=>x!==null&&x.length===0).length;
    totals.ranked_points+=v.reduce((n,x)=>n+(x?.length||0),0);
    totals.union_cells+=a.filter(x=>x!==0).length;
    const c=a.filter(x=>(x&3)===3).length, j=a.filter(x=>(x&3)===1).length, r=a.filter(x=>(x&3)===2).length;
    totals.common+=c;totals.full_only+=j;totals.radar_only+=r;
    if(j||r){totals.changed_full_radar++;changed.push({mode:f.mode,frame:f.f,c,j,r,points:a.map((m,i)=>[i,m&3]).filter(p=>p[1])})}
    if(f.radar_nodes.length<3){totals.radar_gate_withheld++;check(v.every(x=>x===null||x.length===0),"radar availability gate")}
    if(!f.reference_slots.length){totals.no_reference++;check(eq(v[0],v[1]),"no-reference parity")}
    const lengths={};
    for(const format of formats){
      const p=encode(f,format), str=JSON.stringify(p), d=decode(JSON.parse(str));
      check(eq(v,d),"ordered exact round trip");
      check(eq(a,field(d)),"field parity");
      check(eq(p.radar_nodes,f.radar_nodes)&&eq(p.reference_slots,f.reference_slots),"metadata preserved");
      for(let k=0;k<4;k++){
        check((d[k]===null)===(v[k]===null),"absent vs present");
        if(d[k]!==null)check(d[k].length===v[k].length,"count");
      }
      for(let i=0;i<COUNT;i++)for(let k=0;k<4;k++)
        check(Boolean(a[i]&(1<<k))===(v[k]!==null&&v[k].some(p=>id(p)===i)),"exact support");
      const b=str.length;lengths[format]=b;
      totals.bytes[format].full+=b;totals.bytes[format].payload+=JSON.stringify(p.payload).length;
      totals.bytes[format].max=Math.max(totals.bytes[format].max,b);
    }
    const min=Math.min(...Object.values(lengths));for(const format of formats)totals.smallest[format]+=+(lengths[format]===min);
    totals.rank_smaller_than_id+=+(lengths.rank<lengths.id);
    totals.rank_larger_than_id+=+(lengths.rank>lengths.id);
    totals.rank_equal_id+=+(lengths.rank===lengths.id);
  }
  // Explicit malformed inputs, including rank collisions and invalid absent variants.
  const base=encode(fixture.frames[0],"rank"), bad=p=>rejects(()=>decode({...base,...p}));
  bad({mask:2});bad({mask:19});bad({grid:[20,20,1,0]});bad({format:"unknown"});
  bad({payload:[512+400]});bad({payload:[512,512]});bad({payload:[513,512]});
  bad({payload:[512*5]});bad({payload:[512*2]});bad({payload:[512,513]});
  bad({payload:[0]});bad({payload:[2**21]});bad({payload:[512.5]});
  bad({mask:3,payload:[512*64]});bad({payload:Array(17).fill(512)});
  rejects(()=>decode({...base,format:"id",payload:[[0,0],[],null,null],mask:3}));
  rejects(()=>decode({...base,format:"id",payload:[[400],[],null,null],mask:3}));
  rejects(()=>decode({...base,format:"id",payload:[[],[],[],null],mask:3}));
  rejects(()=>decode({...base,format:"xy",payload:[[[.26,.25]],[],null,null],mask:3}));
  rejects(()=>decode({...base,format:"xy",payload:[[["0.25",.25]],[],null,null],mask:3}));
  const special={...base,mask:3,payload:[]};
  check(eq(decode(special),[[],[],null,null]),"empty vs absent");
  // Distinct ordering across variants must be recoverable.
  const order=[[17,2,399],[2,399,17],[399,2],null];
  check(eq(decode({...base,mask:7,payload:rankEncode(order)}),order.map(a=>a===null?null:a.map(xy))),"different variant ranks");
  check(totals.frames===105&&totals.variants===387,"fixture coverage");
  check(totals.changed_full_radar===fixture.totals.radarFallbackChangedSet,"upstream set-change parity");
  check(totals.ranked_points>=totals.union_cells,"union bound");
  function render(rows){
    const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
    const cols=4,W=824,H=95+Math.ceil(rows.length/cols)*210+34;
    let s=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#10171e"/><g font-family="sans-serif"><text x="20" y="27" fill="#e6edf3" font-size="19">Wavesense | radar–SDR disagreement atlas</text><text x="20" y="48" fill="#b9c5d0" font-size="12">All ${rows.length} changed sets among 105 synthetic planar frames · 10 × 10 m per panel</text>`;
    for(const [x,color,label] of [[20,"#7fe1cc","Both candidate sets"],[275,"#f4a261","Joint only"],[480,"#82aaff","Radar only"]]){
      s+=`<circle cx="${x+5}" cy="68" r="4" fill="${color}"/><text x="${x+15}" y="72" font-size="12" fill="#c6d1db">${label}</text>`;
    }
    for(let i=0;i<rows.length;i++){
      const row=rows[i], x=20+(i%cols)*200,y=95+Math.floor(i/cols)*210;
      s+=`<g transform="translate(${x},${y})"><text x="0" y="0" fill="#dde7ef" font-size="11">${esc(row.mode)} · f${row.frame}</text><g transform="translate(0,9)"><rect width="176" height="176" fill="#19242e" stroke="#718496"/>`;
      for(let g=1;g<10;g++)s+=`<path d="M${17.6*g} 0v176 M0 ${17.6*g}h176" stroke="#344452" stroke-width=".5"/>`;
      for(const [i,m] of row.points){const [x,y]=xy(i);s+=`<circle cx="${(17.6*x).toFixed(2)}" cy="${(176-17.6*y).toFixed(2)}" r="3.3" fill="${m===3?"#7fe1cc":m===1?"#f4a261":"#82aaff"}" stroke="#10171e" stroke-width=".8"/>`}
      s+=`</g><text x="0" y="199" fill="#b5c3cf" font-size="10">Shared ${row.c} · joint ${row.j} · radar ${row.r}</text></g>`;
    }
    s+=`<text x="20" y="${H-12}" fill="#b9c5d0" font-size="11">Unselected = unknown, not free. No measured probability, height, anatomy or accuracy claim.</text></g></svg>\n`;
    return s;
  }
  const svg=render(changed);
  const report={scope:"Exact synthetic planar support, not a posterior or live packet",fixture_seed:fixture.seed,checks,grid:{shape:[N,N],spacing_m:SCALE,center_offset_m:OFFSET},variant_order:["joint","radar_only","revoke_slot_0","revoke_slot_1"],totals,changed_frames:changed.map(({points,...x})=>x)};
  let benchmark=null;
  if(measure){
    const reps=160,frames=fixture.frames;
    benchmark={environment:"V8 isolate; Date.now wall clock, coarse ms; no network, hardware, TD or sensor acquisition",reps,frames_per_rep:frames.length,formats:{}};
    for(const fmt of formats){
      const packets=frames.map(f=>encode(f,fmt)), strings=packets.map(p=>JSON.stringify(p));
      const stages={encode:()=>frames.reduce((n,f)=>n+encode(f,fmt).payload.length,0),serialize:()=>packets.reduce((n,p)=>n+JSON.stringify(p).length,0),parse:()=>strings.reduce((n,s)=>n+JSON.parse(s).mask,0),decode:()=>packets.reduce((n,p)=>n+decode(p).reduce((a,v)=>a+(v?.length||0),0),0)};
      benchmark.formats[fmt]={};
      for(const [k,fn] of Object.entries(stages)){
        for(let j=0;j<5;j++)fn();
        let sum=0;const start=Date.now();for(let j=0;j<reps;j++)sum+=fn();const elapsed=Date.now()-start;
        benchmark.formats[fmt][k]={elapsed_ms:elapsed,operations:reps*frames.length,checksum:sum};
      }
    }
  }
  return {report,svg,benchmark};
}
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
const bytes=readFileSync(new URL("./paired-reference-display-results.json",import.meta.url));
if(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex")!=="eb65aee72c65148c560adb4634eba3dde874323b")throw Error("fixture mismatch");
const r=audit(JSON.parse(bytes.toString("utf8")),process.argv.includes("--bench"));
if(process.argv.includes("--svg"))writeFileSync(new URL("./paired-support-atlas.svg",import.meta.url),r.svg);
if(r.benchmark)console.error(JSON.stringify(r.benchmark,null,2));
console.log(JSON.stringify(r.report,null,2));
