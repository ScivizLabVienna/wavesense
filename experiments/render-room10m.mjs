import {readFileSync,writeFileSync} from 'node:fs';
function render(d){
 const p=(x,y,z)=>[310+35*x-23*y,440-10*x-12*y-33*z], top=(x,y)=>[756+21*x,350-21*y];
 const line=(a,b)=>`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#91a2b3" stroke-opacity=".38"/>`;
 const color=v=>{const t=Math.max(0,Math.min(1,(v-.60)/.28));return `hsl(${Math.round(250-200*t)},${Math.round(65+20*t)}%,${Math.round(45+13*t)}%)`};
 let s=`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="590" viewBox="0 0 1000 590"><rect width="1000" height="590" fill="#101820"/><g font-family="system-ui, sans-serif" fill="#e5edf4"><text x="30" y="35" font-size="24" font-weight="600">Wavesense | synthetic 10 × 10 m room</text><text x="30" y="59" font-size="14">Five 24 GHz radars · ${d.points.length} highest-scoring voxels · 35 cm grid · no SDR fusion</text><text x="30" y="84" font-size="12" fill="#b9c9d8">Evidence scores, not calibrated occupancy probabilities. No measured hardware data.</text>`;
 for(let i=0;i<=10;i+=2)s+=line(p(i,0,0),p(i,10,0))+line(p(0,i,0),p(10,i,0));
 for(const a of [[0,0],[0,10],[10,0],[10,10]])s+=line(p(...a,0),p(...a,2.8));
 for(const [a,b] of [[[0,0],[0,10]],[[0,10],[10,10]],[[10,10],[10,0]],[[10,0],[0,0]]])s+=line(p(...a,2.8),p(...b,2.8));
 s+=`<text x="50" y="115" font-size="16">3D evidence field</text><text x="755" y="115" font-size="16">Top view</text>`;
 for(let i=0;i<=10;i+=2)s+=line(top(i,0),top(i,10))+line(top(0,i),top(10,i));
 for(const v of [...d.points].sort((a,b)=>(b.x+b.y)-(a.x+a.y)||a.z-b.z)){const [x,y]=p(v.x,v.y,v.z);s+=`<rect x="${x-2.6}" y="${y-2.6}" width="5.2" height="5.2" rx=".7" fill="${color(v.score)}" opacity=".8"/>`;}
 const xy=new Map();for(const v of d.points){const k=v.x+","+v.y;if(!xy.has(k)||xy.get(k).score<v.score)xy.set(k,v);}
 for(const v of xy.values()){const [x,y]=top(v.x,v.y);s+=`<rect x="${x-3.5}" y="${y-3.5}" width="7" height="7" fill="${color(v.score)}" opacity=".86"/>`;}
 const mark=(a,kind)=>{const [x,y]=a;return kind==="truth"?`<path d="M${x-6} ${y-6}l12 12m0 -12l-12 12" stroke="#f4f7fb" stroke-width="2.4"/>`:kind==="radar"?`<path d="M${x} ${y-6}l6 11h-12z" fill="#ffb45c" stroke="#101820"/>`:`<path d="M${x-5} ${y}h10m-5 -5v10" stroke="#9cdbbc" stroke-width="2"/>`;};
 for(const [kind,items] of [["truth",d.truth.map(t=>t.p)],["radar",d.sensors],["furniture",d.furniture]])for(const a of items)s+=mark(p(...a),kind)+mark(top(...a),kind);
 s+=`<text x="310" y="458" font-size="12">0 m</text><text x="662" y="354" font-size="12">10 m x</text><text x="41" y="332" font-size="12">10 m y</text><text x="40" y="222" font-size="11">2.8 m</text><text x="756" y="370" font-size="11">0 m</text><text x="923" y="370" font-size="11">10 m x</text><text x="756" y="133" font-size="11">10 m y</text>`;
 s+=mark([45,485],"truth")+`<text x="58" y="490" font-size="13">Person center (truth)</text>`+mark([270,485],"radar")+`<text x="283" y="490" font-size="13">Radar</text>`+mark([380,485],"furniture")+`<text x="393" y="490" font-size="13">Furniture center (truth)</text>`;
 for(let i=0;i<100;i++)s+=`<rect x="${710+i*2.35}" y="465" width="2.5" height="11" fill="${color(.60+.28*i/99)}"/>`;
 s+=`<text x="710" y="495" font-size="11">0.60</text><text x="920" y="495" font-size="11">0.88</text><text x="710" y="510" font-size="11">Heuristic evidence</text><text x="30" y="542" font-size="14" font-weight="600">Vertical ambiguity and ghost clusters are visible; furniture surfaces are not recovered.</text><text x="30" y="566" font-size="12" fill="#b9c9d8">Grid spacing ≠ spatial resolution. Truth markers are not reconstructions. Source: experiments/room10m-cloud.json</text></g></svg>`;
 return s;
}
const d=JSON.parse(readFileSync(new URL('./room10m-cloud.json',import.meta.url),'utf8'));
writeFileSync(new URL('../assets/room10m-reconstruction.svg',import.meta.url),render(d));
