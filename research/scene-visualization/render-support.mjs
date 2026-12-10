import {readFileSync,writeFileSync} from 'node:fs';
function render(frame){
 const dims=frame.dims,step=frame.grid_m;
 const cells=frame.columns.flatMap(([ix,iy,mask,...scores])=>{let j=0;return Array.from({length:8},(_,iz)=>iz).filter(iz=>mask&(1<<iz)).map(iz=>({ix,iy,iz,s:scores[j++]}))});
 const proj=(axes)=>{const a=new Map();for(const c of cells){const k=c[axes[0]]+","+c[axes[1]];a.set(k,Math.max(a.get(k)||0,c.s));}return a};
 const color=s=>{const t=Math.max(0,Math.min(1,(s-600)/280));return `hsl(${Math.round(250-200*t)},75%,${Math.round(38+28*t)}%)`};
 const svgStart=`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="620" viewBox="0 0 1000 620"><rect width="1000" height="620" fill="#111922"/><g font-family="system-ui,sans-serif" fill="#e6edf3"><text x="30" y="37" font-size="24" font-weight="600">Wavesense | explicit voxel support</text><text x="30" y="63" font-size="14">Actual synthetic reconstruction candidates, no SDR or added geometry. Maximum score projections.</text>`;
 let s=svgStart;
 function panel(x,y,scale,a,b,label){
  const n=dims[a],m=dims[b],w=n*scale,h=m*scale;
  const keys=["ix","iy","iz"],map=proj([keys[a],keys[b]]);
  let out=`<text x="${x}" y="${y-13}" font-size="16">${label}</text><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#24313e"/>`;
  for(const [k,v] of map){const [i,j]=k.split(",").map(Number);out+=`<rect x="${x+i*scale+.5}" y="${y+(m-1-j)*scale+.5}" width="${scale-1}" height="${scale-1}" fill="${color(v)}"/>`}
  for(let i=0;i<=n;i++)out+=`<path d="M${x+i*scale} ${y}v${h}" stroke="#748394" stroke-opacity=".16"/>`;
  for(let j=0;j<=m;j++)out+=`<path d="M${x} ${y+j*scale}h${w}" stroke="#748394" stroke-opacity=".16"/>`;
  out+=`<text x="${x}" y="${y+h+18}" font-size="12">0</text><text x="${x+w}" y="${y+h+18}" font-size="12" text-anchor="end">${a===2?"2.8":"10"} m</text><text x="${x-8}" y="${y+12}" font-size="12" text-anchor="end">${b===2?"2.8":"10"} m</text>`;
  return out;
 }
 s+=panel(50,130,13,0,1,"Top · x/y");
 s+=panel(510,130,13,0,2,"Side · x/z");
 s+=panel(510,310,13,1,2,"Side · y/z");
 s+=`<rect x="50" y="560" width="14" height="14" fill="#24313e"/><text x="73" y="572" font-size="13">Unlisted support: unknown, not empty</text>`;
 for(let i=0;i<100;i++)s+=`<rect x="${510+i*2.7}" y="551" width="2.8" height="12" fill="${color(600+280*i/99)}"/>`;
 s+=`<text x="510" y="580" font-size="12">0.60</text><text x="780" y="580" font-size="12" text-anchor="end">0.88</text><text x="510" y="600" font-size="12">Heuristic evidence (not probability)</text></g></svg>`;
 return s;
}
const f=JSON.parse(readFileSync(new URL('./frame.ndjson',import.meta.url),'utf8'));
writeFileSync(new URL('./support-projections.svg',import.meta.url),render(f));
