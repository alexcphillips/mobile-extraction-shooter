// Draws the next port map's draft plan (scripts/harbor-plan.mjs) as a top-down sheet for
// review: the ground shaded by height with contours every 2 m, banks and cliffs, quay and
// retaining walls, roads, ramps and stairs, the crossings over the basin, rough boxes where
// places could stand, and how much of the land is flat, bank or cliff.
//
//   node scripts/harbor-plan-sheet.mjs [out.png]   (default node_modules/.cache/harbor-plan.png)
//
// Needs Playwright's Chromium (as map-shot.mjs); no dev server.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';
import * as P from './harbor-plan.mjs';

const out = resolve(process.argv[2] ?? resolve(import.meta.dirname, '../node_modules/.cache/harbor-plan.png'));
mkdirSync(dirname(out), { recursive: true });

const grid = P.heightGrid(2);
const { cell, cols, rows, heights } = grid;
// 1 where a cell is out of bounds (beyond the land's woods edge), for the sheet's shading
const woods = [];
for (let j = 0; j < rows; j++)
  for (let i = 0; i < cols; i++) {
    const x = (i + 0.5) * cell;
    const z = (j + 0.5) * cell;
    woods.push(!P.inLand(x, z) && P.outsideKind(x, z) === 'woods' ? 1 : 0);
  }

// how the land splits: flat, walkable bank, too steep to walk
let flat = 0, gentle = 0, bank = 0, cliff = 0, land = 0;
const byLevel = { quay: 0, shelf: 0, bluff: 0, other: 0 };
for (let j = 0; j < rows; j++)
  for (let i = 0; i < cols; i++) {
    const h = (heights[j][i] + heights[j][i + 1] + heights[j + 1][i] + heights[j + 1][i + 1]) / 4;
    if (P.isWater((i + 0.5) * cell, (j + 0.5) * cell) || !P.inLand((i + 0.5) * cell, (j + 0.5) * cell)) continue;
    land++;
    const gx = (heights[j][i + 1] + heights[j + 1][i + 1] - heights[j][i] - heights[j + 1][i]) / (2 * cell);
    const gz = (heights[j + 1][i] + heights[j + 1][i + 1] - heights[j][i] - heights[j][i + 1]) / (2 * cell);
    const s = Math.hypot(gx, gz);
    if (s > 1) cliff++;
    else if (s > 0.25) bank++;
    else if (s > 0.04) gentle++;
    else {
      flat++;
      if (Math.abs(h - P.LEVEL.quay) < 0.5) byLevel.quay++;
      else if (Math.abs(h - P.LEVEL.shelf) < 0.5) byLevel.shelf++;
      else if (Math.abs(h - P.LEVEL.bluff) < 0.5) byLevel.bluff++;
      else byLevel.other++;
    }
  }
const m2 = (n) => Math.round((n * cell * cell) / 1000) + 'k m²';
const pct = (n) => Math.round((100 * n) / land) + '%';
const stats = [
  ['Frame', `${P.SIZE.w} × ${P.SIZE.d} m (Port 672 × 458, Calder 420 × 400)`],
  ['Land', m2(land)],
  ['Level ground', `${pct(flat)}: quays ${m2(byLevel.quay)}, shelf ${m2(byLevel.shelf)}, bluff ${m2(byLevel.bluff)}, knoll and between ${m2(byLevel.other)}`],
  ['Gentle slopes', `${pct(gentle)} (rolling ground you can fight across)`],
  ['Walkable banks', pct(bank)],
  ['Too steep to walk', pct(cliff)],
];

const S = 2; // px per meter
const MARGIN = 24;
const PANEL = 420;
const W = P.SIZE.w * S + MARGIN * 2 + PANEL;
const H = P.SIZE.d * S + MARGIN * 2 + 40;

const data = { P: { ...P, heightAt: undefined, heightGrid: undefined, isWater: undefined, outsideKind: undefined, inBasin: undefined, inLand: undefined }, grid, woods, S, MARGIN, stats };

const html = `<!doctype html><html><head><style>
body{margin:0;background:#f4f1ea;font:13px/1.35 -apple-system,Helvetica,Arial,sans-serif;color:#222}
#wrap{position:relative;width:${W}px;height:${H}px}
canvas,svg{position:absolute;left:0;top:0}
.panel{position:absolute;left:${P.SIZE.w * S + MARGIN * 2}px;top:${MARGIN}px;width:${PANEL - 24}px}
h1{font-size:18px;margin:0 0 4px}h2{font-size:13px;margin:14px 0 4px;text-transform:uppercase;letter-spacing:.04em;color:#555}
.row{display:flex;gap:6px;margin:2px 0}.sw{width:14px;height:14px;border:1px solid #333;flex:none;margin-top:1px}
.n{display:inline-block;width:18px;height:18px;border-radius:9px;background:#222;color:#fff;text-align:center;font-size:11px;line-height:18px;flex:none}
td{vertical-align:top;padding:1px 6px 1px 0}
</style></head><body><div id="wrap"><canvas id="c" width="${W}" height="${H}"></canvas><svg id="s" width="${W}" height="${H}"></svg>
<div class="panel" id="panel"></div></div>
<script>
const D=${JSON.stringify(data)};
const {P,grid,S,MARGIN,woods}=D;const {cell,cols,rows,heights}=grid;
const c=document.getElementById('c').getContext('2d');
const X=x=>MARGIN+x*S, Z=z=>MARGIN+40+z*S;
// ---- terrain
const img=c.createImageData(P.SIZE.w*S,P.SIZE.d*S);
const hAt=(x,z)=>{const fx=Math.min(cols-1e-6,Math.max(0,x/cell)),fz=Math.min(rows-1e-6,Math.max(0,z/cell));const i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j;
 return heights[j][i]*(1-u)*(1-v)+heights[j][i+1]*u*(1-v)+heights[j+1][i]*(1-u)*v+heights[j+1][i+1]*u*v;};
const lerp=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
const ramp=[[-3,[120,160,190]],[-0.5,[150,190,210]],[0.2,[214,204,170]],[2,[206,200,182]],[5,[190,198,160]],[8,[178,196,140]],[12,[160,180,120]],[16,[138,160,104]],[20,[120,140,92]]];
const colorAt=h=>{for(let k=1;k<ramp.length;k++)if(h<=ramp[k][0]){const [h0,c0]=ramp[k-1],[h1,c1]=ramp[k];return lerp(c0,c1,(h-h0)/(h1-h0));}return ramp[ramp.length-1][1];};
for(let py=0;py<P.SIZE.d*S;py++)for(let px=0;px<P.SIZE.w*S;px++){
 const x=(px+.5)/S,z=(py+.5)/S;const h=hAt(x,z);
 const gx=(hAt(x+1,z)-hAt(x-1,z))/2,gz=(hAt(x,z+1)-hAt(x,z-1))/2;const s=Math.hypot(gx,gz);
 let col=colorAt(h);
 if(h>-0.5){ if(s>1)col=lerp(col,[122,96,78],0.7); else if(s>0.12)col=lerp(col,[150,140,110],0.35);
  const shade=Math.max(0.55,Math.min(1.15,1+(gx+gz)*0.35)); col=col.map(v=>v*shade);
  // contours every 2 m
  const k=Math.floor(h/2), k2=Math.floor(hAt(x+0.6,z)/2), k3=Math.floor(hAt(x,z+0.6)/2);
  if(k!==k2||k!==k3)col=col.map(v=>v*0.72);
  if(woods[Math.min(rows-1,Math.floor(z/cell))*cols+Math.min(cols-1,Math.floor(x/cell))])col=[93,115,80];
 }
 const o=(py*P.SIZE.w*S+px)*4;img.data[o]=col[0];img.data[o+1]=col[1];img.data[o+2]=col[2];img.data[o+3]=255;}
c.putImageData(img,MARGIN,MARGIN+40);
// out of bounds beyond the woods edge
const svg=document.getElementById('s');const NS='http://www.w3.org/2000/svg';
const el=(t,a,parent=svg)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);parent.appendChild(e);return e;};
const path=(pts,closed)=>'M'+pts.map(p=>X(p[0])+','+Z(p[1])).join('L')+(closed?'Z':'');
const woodsEdge=P.LAND.slice(P.SEA_TO).concat(P.LAND.slice(0,P.SEA_FROM+1));
el('path',{d:path(woodsEdge,false),fill:'none',stroke:'#3d4f33','stroke-width':3,'stroke-dasharray':'2 5'});
// quay walls and retaining walls
for(const q of P.QUAYS)el('path',{d:path(q,false),fill:'none',stroke:'#4b4b4b','stroke-width':3.5,'stroke-linejoin':'round'});
// roads
for(const r of P.ROADS)el('path',{d:path(r.pts,false),fill:'none',stroke:'#e9e5dc','stroke-width':r.w*S+3,'stroke-linejoin':'round','stroke-linecap':'round'});
for(const r of P.ROADS)el('path',{d:path(r.pts,false),fill:'none',stroke:'#55585c','stroke-width':r.w*S,'stroke-linejoin':'round','stroke-linecap':'round'});
// ramps: chevrons pointing downhill
const arrowAlong=(r,color)=>{const [ax,az]=r.a,[bx,bz]=r.b;const n=Math.max(2,Math.round(Math.hypot(bx-ax,bz-az)/9));
 const dx=(bx-ax),dz=(bz-az),L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L,px=-uz,pz=ux,hw=r.w*0.45;
 for(let k=1;k<n;k++){const t=k/n,cx=ax+dx*t,cz=az+dz*t;
  el('path',{d:'M'+X(cx+px*hw-ux*2)+','+Z(cz+pz*hw-uz*2)+'L'+X(cx+ux*1.5)+','+Z(cz+uz*1.5)+'L'+X(cx-px*hw-ux*2)+','+Z(cz-pz*hw-uz*2),fill:'none',stroke:color,'stroke-width':1.6});}};
for(const r of P.RAMPS)arrowAlong(r,'#f2d36b');
// stairs
for(const s of P.STAIRS){const [ax,az]=s.a,[bx,bz]=s.b;el('line',{x1:X(ax),y1:Z(az),x2:X(bx),y2:Z(bz),stroke:'#3a3a3a','stroke-width':s.w*S+2});
 el('line',{x1:X(ax),y1:Z(az),x2:X(bx),y2:Z(bz),stroke:'#f6f3ec','stroke-width':s.w*S-1,'stroke-dasharray':'1.5 2.5'});}
// bridge with its jam
{const {a,b,w}=P.BRIDGE;el('line',{x1:X(a[0]),y1:Z(a[1]),x2:X(b[0]),y2:Z(b[1]),stroke:'#2e2e30','stroke-width':w*S+4});
 el('line',{x1:X(a[0]),y1:Z(a[1]),x2:X(b[0]),y2:Z(b[1]),stroke:'#6d6f73','stroke-width':w*S});
 const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L,px=-uz,pz=ux;const ang=Math.atan2(dz,dx)*180/Math.PI;
 const cars=[[8,-2.6],[15,2.6],[22,-2.4],[28,2.8],[37,-2.6],[45,1.8],[52,-2.8],[60,2.5],[66,-1.6],[74,2.6],[82,-2.5]];
 const cols=['#9aa3ad','#b44a3c','#d8d4c8','#3f5a74','#c9a14a','#7d8a6a','#e0e0da','#5a5f66','#a85d34','#d8d4c8','#4a6d8a'];
 cars.forEach(([t,o],k)=>{const cx=a[0]+ux*t+px*o,cz=a[1]+uz*t+pz*o;const g=el('g',{transform:'translate('+X(cx)+','+Z(cz)+') rotate('+(ang+(k%3-1)*9)+')'});
  el('rect',{x:-2.3*S,y:-1*S,width:4.6*S,height:2*S,rx:2,fill:cols[k],stroke:'#222','stroke-width':.8},g);});}
// lock gate
{const {a,b}=P.LOCK;el('line',{x1:X(a[0]),y1:Z(a[1]),x2:X(b[0]),y2:Z(b[1]),stroke:'#2e2e30','stroke-width':P.LOCK.w*S+2});
 el('line',{x1:X(a[0]),y1:Z(a[1]),x2:X(b[0]),y2:Z(b[1]),stroke:'#c9a14a','stroke-width':P.LOCK.w*S-2});}
// boxes
const KC={draw:'#c8463b',mid:'#e8a23a',small:'#4f7aa8'};
const firsts=new Map();
for(const bx of P.BOXES){const fill=KC[bx.kind];
 if(bx.shape==='round')el('circle',{cx:X(bx.x),cy:Z(bx.z),r:bx.r*S,fill,'fill-opacity':.8,stroke:'#1f1f1f','stroke-width':1.5});
 else{const g=el('g',{transform:'translate('+X(bx.x)+','+Z(bx.z)+') rotate('+(bx.yaw||0)+')'});
  el('rect',{x:-bx.w*S/2,y:-bx.d*S/2,width:bx.w*S,height:bx.d*S,fill,'fill-opacity':bx.water?.55:.8,stroke:'#1f1f1f','stroke-width':1.5,'stroke-dasharray':bx.water?'5 3':''},g);}
 if(!firsts.has(bx.n)){firsts.set(bx.n,bx);const g=el('g',{});el('circle',{cx:X(bx.x),cy:Z(bx.z),r:10,fill:'#1f1f1f'},g);
  const t=el('text',{x:X(bx.x),y:Z(bx.z)+4,'text-anchor':'middle','font-size':12,'font-weight':700,fill:'#fff'},g);t.textContent=bx.n;}}
// level tags
const tag=(x,z,s)=>{const t=el('text',{x:X(x),y:Z(z),'font-size':12,'font-weight':700,fill:'#1d2a14',stroke:'#f4f1ea','stroke-width':3,'paint-order':'stroke'});t.textContent=s;};
tag(60,100,'BLUFF +16');tag(360,60,'SHELF +8');tag(150,170,'SHELF +8');tag(420,250,'QUAY +2');tag(250,370,'QUAY +2');tag(96,330,'KNOLL');tag(40,230,'HILLSIDE');tag(450,455,'SEA');tag(356,300,'BASIN');
// scale and north
el('line',{x1:X(20),y1:Z(-8),x2:X(120),y2:Z(-8),stroke:'#222','stroke-width':3});{const t=el('text',{x:X(70),y:Z(-12),'text-anchor':'middle','font-size':11});t.textContent='100 m';}
{const t=el('text',{x:X(P.SIZE.w-12),y:Z(-6),'text-anchor':'middle','font-size':14,'font-weight':700});t.textContent='N ↑';}
// panel
const names={};for(const b of P.BOXES)if(b.name&&!names[b.n])names[b.n]=[];for(const b of P.BOXES)if(b.name)names[b.n].push(b.name);
let h='<h1>Next port map: terrain plan (draft)</h1><div>Rough boxes show where places <i>could</i> stand. The places themselves are picked later.</div>';
h+='<h2>Ground</h2><table>'+D.stats.map(([k,v])=>'<tr><td><b>'+k+'</b></td><td>'+v+'</td></tr>').join('')+'</table>';
h+='<h2>Crossings over the basin</h2><div>1. The jammed bridge, at quay level between the quays\\' places, cars in both lanes.<br>2. Round the basin head, by the shipyard.<br>3. The lock gate at the mouth: narrow and exposed.</div>';
h+='<h2>Rough boxes</h2>'+Object.entries(names).map(([n,v])=>{const k=P.BOXES.find(b=>b.n==n).kind;return '<div class="row"><span class="n" style="background:'+KC[k]+'">'+n+'</span><span>'+v.join(', ')+'</span></div>';}).join('');
h+='<h2>Key</h2>'+[['#c8463b','Top spot on an edge'],['#e8a23a','Mid place'],['#4f7aa8','Small place or route'],['#55585c','Road'],['#4b4b4b','Quay wall (sheer to water)'],['#7a604e','Rock or bank too steep to walk'],['#f2d36b','Ramp (chevrons point downhill)'],['#5d7350','Out of bounds: woods']].map(([c,s])=>'<div class="row"><span class="sw" style="background:'+c+'"></span>'+s+'</div>').join('')+'<div class="row"><span class="sw" style="background:repeating-linear-gradient(90deg,#3a3a3a 0 2px,#f6f3ec 2px 5px)"></span>Stairs</div><div>Contours every 2 m.</div>';
document.getElementById('panel').innerHTML=h;
</script></body></html>`;

await (await import('./heavy-slot.mjs')).heavySlot('harbor-plan-sheet');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.setContent(html);
await page.waitForTimeout(300);
await page.screenshot({ path: out });
await browser.close();
console.log(stats.map(([k, v]) => `${k}: ${v}`).join('\n'));
console.log(`wrote ${out}`);
