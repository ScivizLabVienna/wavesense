import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function experiment(frame){
  let checks=0; const ck=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
  ck(frame.version===1&&frame.source==="synthetic_radar_inference"&&frame.value==="heuristic_evidence_milli"&&frame.acquisition_ns===null&&frame.unknown==="unlisted_cells_unknown"&&frame.modalities.join(",")==="radar24_sim","fixture provenance");
  const h=frame.grid_m;ck(h===.35&&frame.dims.join(",")==="29,29,8","grid");
  const names=["unmasked_column","masked_renormalized_column","cell_conservative"];
  const totals=Object.fromEntries(names.map(n=>[n,{unknown_mass:0,outside_vertical_room_mass:0,known_absolute_error:0,known_max_absolute_error:0,unknown_cells_above_0_1:0,unknown_cells_above_0_5:0,columns_with_unknown_above_0_1:0,known_mass:0}]));
  const rows=[];let sourceMass=0,knownCount=0,unknownCount=0,holeCount=0;const seen=new Set();
  // Fixed midpoint quadrature: mass of a 1D Gaussian over one voxel interval.
  const integral=(a,b,mu,sig,n)=>{
    const dx=(b-a)/n;let sum=0;
    for(let k=0;k<n;k++){const t=(a+(k+.5)*dx-mu)/sig;sum+=Math.exp(-t*t/2);}
    return sum*dx/(sig*Math.sqrt(2*Math.PI));
  };
  for(const [x,y,mask,...scores] of frame.columns){
    ck(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<29&&y>=0&&y<29&&Number.isInteger(mask)&&mask>0&&mask<=255&&!seen.has(x+","+y),"column");seen.add(x+","+y);
    const ref=Array(8).fill(null);let j=0;
    for(let k=0;k<8;k++)if(mask&(1<<k)){const s=scores[j++];ck(Number.isInteger(s)&&s>0&&s<=1000,"positive fixture score");ref[k]=s/1000;}
    ck(j===scores.length,"score count");
    const mass=ref.reduce((s,v)=>s+(v??0),0);sourceMass+=mass;knownCount+=j;unknownCount+=8-j;
    const zs=ref.flatMap((v,k)=>v===null?[]:[k]);holeCount+=zs.at(-1)-zs[0]+1-j;
    const mu=ref.reduce((s,v,k)=>s+(v??0)*(k+.5)*h,0)/mass;
    const sig=Math.sqrt(h*h/12+ref.reduce((s,v,k)=>s+(v??0)*((k+.5)*h-mu)**2,0)/mass);
    const coarse=ref.map((_,k)=>integral(k*h,(k+1)*h,mu,sig,128));
    const q=ref.map((_,k)=>integral(k*h,(k+1)*h,mu,sig,256));
    ck(q.every((v,k)=>v>0&&Math.abs(v-coarse[k])<1e-5),"quadrature convergence");
    const inside=q.reduce((a,b)=>a+b,0);ck(inside<=1+1e-8,"bounded integral");
    const keep=q.reduce((s,v,k)=>s+(ref[k]===null?0:v),0);ck(keep>0,"supported Gaussian mass");
    const raw=q.map(v=>v*mass);
    const masked=q.map((v,k)=>ref[k]===null?0:v*mass/keep);
    // Per-cell normalized Gaussian profile: for z in cell k,
    // density(z) = ref[k]*normal_pdf(z;mu,sig)/q[k].
    // Integrate with independent 512-point quadrature (not a tautological assignment).
    const conservative=ref.map((v,k)=>v===null?0:v*integral(k*h,(k+1)*h,mu,sig,512)/q[k]);
    ck(Math.abs(masked.reduce((a,b)=>a+b,0)-mass)<1e-10,"column mass");
    ck(conservative.every((v,k)=>ref[k]===null?v===0:Math.abs(v-ref[k])<1e-5),"cell mass");
    const vals={unmasked_column:raw,masked_renormalized_column:masked,cell_conservative:conservative};
    for(const n of names){
      const a=vals[n],s=totals[n];let ghost=false;
      for(let k=0;k<8;k++){
        if(ref[k]===null){s.unknown_mass+=a[k];s.unknown_cells_above_0_1+=+(a[k]>.1);s.unknown_cells_above_0_5+=+(a[k]>.5);ghost||=a[k]>.1;}
        else{const e=Math.abs(a[k]-ref[k]);s.known_mass+=a[k];s.known_absolute_error+=e;s.known_max_absolute_error=Math.max(s.known_max_absolute_error,e);}
      }
      s.columns_with_unknown_above_0_1+=+ghost;
      if(n==="unmasked_column")s.outside_vertical_room_mass+=Math.max(0,1-inside)*mass;
    }
    rows.push({x,y,mask,ref,raw,masked,conservative,mu,sig});
  }
  ck(knownCount===500&&rows.length===87,"fixture counts");
  ck(totals.unmasked_column.unknown_mass>0&&totals.masked_renormalized_column.known_absolute_error>0,"counterexamples");
  ck(Math.abs(totals.unmasked_column.known_mass+totals.unmasked_column.unknown_mass+totals.unmasked_column.outside_vertical_room_mass-sourceMass)<1e-6,"unmasked accounting");
  ck(Math.abs(totals.cell_conservative.known_mass-sourceMass)<.001,"conservative mass accounting");
  for(const n of names){const s=totals[n];s.unknown_fraction_of_source_mass=s.unknown_mass/sourceMass;s.outside_fraction_of_source_mass=s.outside_vertical_room_mass/sourceMass;s.known_mean_absolute_error=s.known_absolute_error/knownCount;}
  // Every colored tile is an integrated vertical cell weight, not opacity/probability.
  let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1160" height="680" viewBox="0 0 1160 680"><rect width="1160" height="680" fill="#121921"/><g font-family="sans-serif" fill="#e6edf3"><text x="32" y="34" font-size="24">Wavesense | Gaussian display support audit</text><text x="32" y="57" font-size="13">One actual synthetic voxel export. Columns sorted by x,y index; this is not a spatial projection.</text>';
  const labels=[["Source weights (unknown in grey)","ref"],["Unmasked Gaussian — orange = invented support","raw"],["Mask + column normalization — altered cell weights","masked"],["Cell-conservative display — source cell integrals preserved","conservative"]];
  for(let i=0;i<labels.length;i++){
    const [label,key]=labels[i], top=95+i*137;
    svg+=`<text x="32" y="${top}" font-size="15">${label}</text><text x="24" y="${top+25}" font-size="11">2.8</text><text x="24" y="${top+110}" font-size="11">0 m</text>`;
    for(let c=0;c<rows.length;c++)for(let k=0;k<8;k++){
      const row=rows[c],v=row[key][k],unknown=row.ref[k]===null;
      const color=v===null||(unknown&&v===0)?"#34404b":unknown?`hsl(32,90%,${Math.round(22+40*Math.min(1,v))}%)`:`hsl(190,75%,${Math.round(17+45*Math.min(1,v))}%)`;
      svg+=`<rect x="${65+c*12}" y="${top+9+(7-k)*12}" width="11" height="11" fill="${color}"><title>(${row.x},${row.y},${k}) ${v===null?"unknown":v.toFixed(5)}</title></rect>`;
    }
  }
  svg+='<text x="32" y="662" font-size="13">Grey = unknown, not empty. Values above 1 saturate color only; weights are not occupancy probabilities.</text></g></svg>';
  return {stats:{scope:"synthetic vertical-only display-kernel integral audit; no probability calibration, xy blur, perspective, rendering benchmark or hardware",fixture_blob:"7616ec27b85c8f5e34aa94b3acbbf8057332ead0",inherited_seed:93261,columns:rows.length,known_cells:knownCount,unknown_cells_within_exported_columns:unknownCount,internal_holes:holeCount,source_weight_sum:sourceMass,checks,totals},svg};
}
const raw=readFileSync(new URL('./frame.ndjson',import.meta.url));
if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!=='7616ec27b85c8f5e34aa94b3acbbf8057332ead0')throw Error('fixture blob');
const r=experiment(JSON.parse(raw));
console.log(JSON.stringify(r.stats,null,2));
if(process.argv.includes('--export'))writeFileSync(new URL('./gaussian-support-audit.svg',import.meta.url),r.svg);
