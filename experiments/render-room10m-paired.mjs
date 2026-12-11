import {readFileSync,writeFileSync} from 'node:fs';
function render(d){
const p=(x,y,z)=>[300+36*x-23*y,440-10*x-13*y-42*z],t=(x,y)=>[756+20*x,365-20*y];
const line=(a,b,c='#71828f',o=.43,w=1)=>`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-opacity="${o}" stroke-width="${w}"/>`;
const txt=(x,y,v,s=13,c='#d9e2e8',w=400)=>`<text x="${x}" y="${y}" font-size="${s}" fill="${c}" font-weight="${w}">${v}</text>`;
const col=v=>{let q=Math.max(0,Math.min(1,(v-.60)/.28));return `rgb(${Math.round(75+160*q)},${Math.round(103+72*q)},${Math.round(151-88*q)})`};
let s=`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="650" viewBox="0 0 1000 650"><rect width="1000" height="650" fill="#141b21"/><g font-family="DejaVu Sans, sans-serif">`;
s+=txt(28,36,'Wavesense · paired RF sensing',24,'#edf3f7',600)+txt(28,61,'10 × 10 m room / synthetic radar evidence only',15)+txt(28,83,'SDR fusion is under research; no physical reconstruction measurements.',12,'#afbbc4');
s+=txt(30,115,'A / 3D evidence',16,'#edf3f7',600)+txt(750,115,'B / Top projection',16,'#edf3f7',600);
for(let i=0;i<=10;i+=2)s+=line(p(i,0,0),p(i,10,0))+line(p(0,i,0),p(10,i,0))+line(t(i,0),t(i,10))+line(t(0,i),t(10,i));
for(const q of [[0,0],[0,10],[10,0],[10,10]])s+=line(p(...q,0),p(...q,2.8));
for(const [a,b] of [[[0,0],[0,10]],[[0,10],[10,10]],[[10,10],[10,0]],[[10,0],[0,0]]])s+=line(p(...a,2.8),p(...b,2.8));
for(const v of [...d.points].sort((a,b)=>(b.x+b.y)-(a.x+a.y)||a.z-b.z)){const [x,y]=p(v.x,v.y,v.z);s+=`<rect x="${x-2.6}" y="${y-2.6}" width="5.2" height="5.2" fill="${col(v.score)}" opacity=".82"/>`;}
const xy=new Map();for(const v of d.points){const k=v.x+','+v.y;if(!xy.has(k)||xy.get(k).score<v.score)xy.set(k,v);}
for(const v of xy.values()){const [x,y]=t(v.x,v.y);s+=`<rect x="${x-3.1}" y="${y-3.1}" width="6.2" height="6.2" fill="${col(v.score)}" opacity=".85"/>`;}
const mark=(a,k)=>{let [x,y]=a;return k==='person'?`<path d="M${x-5} ${y-5}l10 10m0 -10l-10 10" stroke="#f1f3f5" stroke-width="1.8"/>`:k==='furniture'?`<path d="M${x-4} ${y}h8m-4 -4v8" stroke="#a9b5b4" stroke-width="1.6"/>`:`<rect x="${x-5}" y="${y-5}" width="10" height="10" rx="1" fill="#18252b" stroke="#91d0bf" stroke-width="1.8"/><circle cx="${x}" cy="${y}" r="2" fill="#91d0bf"/>`;};
for(const [k,items] of [['person',d.truth.map(v=>v.p)],['furniture',d.furniture],['node',d.sensors]])for(const a of items)s+=mark(p(...a),k)+mark(t(...a),k);
s+=txt(300,459,'0 m',11)+txt(655,357,'10 m x',11)+txt(42,328,'10 m y',11)+txt(43,212,'2.8 m',11)+txt(756,384,'0 m',11)+txt(905,384,'10 m x',11)+txt(756,151,'10 m y',11);
s+=mark([37,492],'node')+txt(50,497,'Paired node (proposed SDR placement)',12)+mark([350,492],'person')+txt(363,497,'Person truth',12)+mark([484,492],'furniture')+txt(497,497,'Furniture truth',12);
for(let i=0;i<100;i++)s+=`<rect x="${756+i*1.98}" y="411" width="2.1" height="10" fill="${col(.60+.28*i/99)}"/>`;
s+=txt(756,438,'0.60',11)+txt(930,438,'0.88',11)+txt(756,457,'Heuristic score, not probability',11);
s+=line([28,518],[972,518],'#40505b',1)+txt(28,543,'C / Proposed signal path — not reconstruction data',15,'#edf3f7',600);
const rect=(x,y,w,h,label)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#1e2b33" stroke="#52636e"/>`+txt(x+10,y+23,label,12);
s+=rect(28,559,158,36,'mmWave debug UART')+rect(212,559,190,36,'ESP32-S3 · SDR RX')+rect(430,559,184,36,'Joint host reconstruction')+rect(650,559,146,36,'TouchDesigner');
s+=line([186,577],[212,577],'#91d0bf',.9,1.8)+line([402,577],[430,577],'#91d0bf',.9,1.8)+line([614,577],[650,577],'#91d0bf',.9,1.8);
s+=txt(212,616,'Ambient RF → dynamic reference selection',11,'#91d0bf')+txt(28,637,'500 exported voxels · 35 cm grid ≠ resolution · dark space is unknown · no body surfaces or SDR spatial gain claimed',12,'#c0cbd3');
return s+'</g></svg>';}
const d=JSON.parse(readFileSync(new URL('./room10m-cloud.json',import.meta.url),'utf8'));
writeFileSync(new URL('../assets/room10m-paired-sensing.svg',import.meta.url),render(d));
