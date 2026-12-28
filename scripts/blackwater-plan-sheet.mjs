// Draws one of the next port map's draft plans (scripts/blackwater-plans/<v>.mjs) as a top-down sheet for
// review: the ground shaded by height with contours every 2 m, banks and cliffs, quay and
// retaining walls, roads, ramps and stairs, the crossings over the basin, rough boxes where
// places could stand, and how much of the land is flat, bank or cliff. A site plan also shows
// its sites (pads with landmarks, a halo of half the spacing rule round each major, so two
// touching halos means too close), rails, the land's middle, and the spacing checks (siteSpacing in terrain-plan.mjs);
// it prints which sites move the ground under them (siteFit).
//
//   node scripts/blackwater-plan-sheet.mjs [c|a|c-sites|valley|terraces] [out.png]
//   (default c; out defaults to node_modules/.cache/blackwater-plan-<v>.png)
//
// Needs Playwright's Chromium (as map-shot.mjs); no dev server.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';
import { siteFit, siteSpacing } from './mapkit/terrain-plan.mjs';
import { layTrees } from './mapkit/tree-layout.mjs';

const args = process.argv.slice(2);
const variant = args.find((a) => !a.endsWith('.png')) ?? 'c';
const P = (await import(`./blackwater-plans/${variant}.mjs`)).default;
const out = resolve(args.find((a) => a.endsWith('.png')) ?? resolve(import.meta.dirname, `../node_modules/.cache/blackwater-plan-${variant}.png`));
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
const byLevel = Object.fromEntries([...Object.keys(P.levels).filter((k) => k !== 'sea'), 'other'].map((k) => [k, 0]));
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
      const k = Object.keys(byLevel).find((k) => k !== 'other' && Math.abs(h - P.levels[k]) < 0.5) ?? 'other';
      byLevel[k]++;
    }
  }
const m2 = (n) => Math.round((n * cell * cell) / 1000) + 'k m²';
const pct = (n) => Math.round((100 * n) / land) + '%';
const stats = [
  ['Frame', `${P.size.w} × ${P.size.d} m (Port 672 × 458, Calder 420 × 400)`],
  ['Land', `${m2(land)} (Port about 300k, Calder about 170k)`],
  ['Level ground', `${pct(flat)}: ${Object.entries(byLevel).map(([k, n]) => `${k === 'other' ? 'hills and between' : k} ${m2(n)}`).join(', ')}`],
  ['Gentle slopes', `${pct(gentle)} (rolling ground you can fight across)`],
  ['Walkable banks', pct(bank)],
  ['Too steep to walk', pct(cliff)],
];

const S = 2; // px per meter
const MARGIN = 24;
const PANEL = 420;
const W = P.size.w * S + MARGIN * 2 + PANEL;
const H = Math.max(P.size.d * S + MARGIN * 2 + 40, 900);

const spacing = P.sites.length ? siteSpacing(P) : null;
if (spacing) {
  const majors = P.sites.filter((s) => s.kind === 'major').length;
  stats.push(['Sites', `${majors} major, ${P.sites.length - majors} minor`]);
}
const plain = Object.fromEntries(Object.entries(P).filter(([, v]) => typeof v !== 'function'));
// the woods: the trees the plan's forest lays (scripts/mapkit/tree-layout.mjs), drawn one by one
const polyArea = (pts) => Math.abs(pts.reduce((a, p, k) => { const q = pts[(k + 1) % pts.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const trees = P.forest ? layTrees(P) : [];
if (P.forest) {
  const byKind = {};
  for (const t of trees) { const k = t.prefab.replace(/-\d$/, ''); byKind[k] = (byKind[k] ?? 0) + 1; }
  stats.push(['Woods', `forest outline ${Math.round(polyArea(P.forest.poly) / 1000)}k m², ${trees.length} trees: ${Object.entries(byKind).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k.replace('tree-', '')} ${n}`).join(', ')}`]);
}
const data = { P: plain, grid, woods, S, MARGIN, stats, spacing, trees };

const html = `<!doctype html><html><head><style>
body{margin:0;background:#f4f1ea;font:13px/1.35 -apple-system,Helvetica,Arial,sans-serif;color:#222}
#wrap{position:relative;width:${W}px;height:${H}px}
canvas,svg{position:absolute;left:0;top:0}
.panel{position:absolute;left:${P.size.w * S + MARGIN * 2}px;top:${MARGIN}px;width:${PANEL - 24}px}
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
const img=c.createImageData(P.size.w*S,P.size.d*S);
const hAt=(x,z)=>{const fx=Math.min(cols-1e-6,Math.max(0,x/cell)),fz=Math.min(rows-1e-6,Math.max(0,z/cell));const i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j;
 return heights[j][i]*(1-u)*(1-v)+heights[j][i+1]*u*(1-v)+heights[j+1][i]*(1-u)*v+heights[j+1][i+1]*u*v;};
const lerp=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
const ramp=[[-3,[120,160,190]],[-0.5,[150,190,210]],[0.2,[214,204,170]],[2,[206,200,182]],[5,[190,198,160]],[8,[178,196,140]],[12,[160,180,120]],[16,[138,160,104]],[20,[120,140,92]]];
const colorAt=h=>{for(let k=1;k<ramp.length;k++)if(h<=ramp[k][0]){const [h0,c0]=ramp[k-1],[h1,c1]=ramp[k];return lerp(c0,c1,(h-h0)/(h1-h0));}return ramp[ramp.length-1][1];};
for(let py=0;py<P.size.d*S;py++)for(let px=0;px<P.size.w*S;px++){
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
 const o=(py*P.size.w*S+px)*4;img.data[o]=col[0];img.data[o+1]=col[1];img.data[o+2]=col[2];img.data[o+3]=255;}
c.putImageData(img,MARGIN,MARGIN+40);
// out of bounds beyond the woods edge
const svg=document.getElementById('s');const NS='http://www.w3.org/2000/svg';
const el=(t,a,parent=svg)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);parent.appendChild(e);return e;};
const path=(pts,closed)=>'M'+pts.map(p=>X(p[0])+','+Z(p[1])).join('L')+(closed?'Z':'');
for(const e of P.woodsEdges)el('path',{d:path(e,false),fill:'none',stroke:'#3d4f33','stroke-width':3,'stroke-dasharray':'2 5'});
// woods: the forest's outline and zones, then every tree the rule lays, sized by its crown
const TC={'tree-spruce':['#1f3a22',2.0],'tree-pine':['#3e5a2a',2.3],'tree-birch':['#b5c46e',1.8],'tree-oak':['#5d7030',3.2],'tree-dead':['#2a2422',1.0],'tree-sapling-pine':['#5d7f45',0.9],'tree-sapling-broadleaf':['#93a85a',0.9]};
if(P.forest){el('path',{d:path(P.forest.poly,true),fill:'#4a5f36','fill-opacity':.18,stroke:'#2f3f24','stroke-width':2,'stroke-dasharray':'8 4'});
 for(const zn of (P.forest.zones||[]))el('path',{d:path(zn.poly,true),fill:'none',stroke:'#2f3f24','stroke-opacity':.55,'stroke-width':1.2,'stroke-dasharray':'3 3'});}
for(const c of (P.clearings||[]))el('path',{d:path(c.poly,true),fill:'#dfe6b8','fill-opacity':.55,stroke:'#6d7d3c','stroke-width':1.5,'stroke-dasharray':'4 3'});
for(const t of D.trees){const k=t.prefab.replace(/-\d$/,'');const [col,r]=TC[k]||['#444',1.5];el('circle',{cx:X(t.x),cy:Z(t.z),r:Math.max(1.2,r*t.scale*S*0.75),fill:col,'fill-opacity':.92,stroke:'#0d140b','stroke-opacity':.35,'stroke-width':.6});}
// quay walls and retaining walls
for(const q of P.quays)el('path',{d:path(q,false),fill:'none',stroke:'#4b4b4b','stroke-width':3.5,'stroke-linejoin':'round'});
// roads
for(const r of P.roads)el('path',{d:path(r.pts,false),fill:'none',stroke:'#e9e5dc','stroke-width':r.w*S+3,'stroke-linejoin':'round','stroke-linecap':'round'});
for(const r of P.roads)el('path',{d:path(r.pts,false),fill:'none',stroke:'#55585c','stroke-width':r.w*S,'stroke-linejoin':'round','stroke-linecap':'round'});
// rails: a track line with sleepers
for(const r of P.rails){el('path',{d:path(r.pts,false),fill:'none',stroke:'#3b3026','stroke-width':5,'stroke-linejoin':'round'});
 el('path',{d:path(r.pts,false),fill:'none',stroke:'#d9cfbf','stroke-width':2.5,'stroke-dasharray':'2 3','stroke-linejoin':'round'});}
// ramps: chevrons pointing downhill
const arrowAlong=(r,color)=>{const [ax,az]=r.a,[bx,bz]=r.b;const n=Math.max(2,Math.round(Math.hypot(bx-ax,bz-az)/9));
 const dx=(bx-ax),dz=(bz-az),L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L,px=-uz,pz=ux,hw=r.w*0.45;
 for(let k=1;k<n;k++){const t=k/n,cx=ax+dx*t,cz=az+dz*t;
  el('path',{d:'M'+X(cx+px*hw-ux*2)+','+Z(cz+pz*hw-uz*2)+'L'+X(cx+ux*1.5)+','+Z(cz+uz*1.5)+'L'+X(cx-px*hw-ux*2)+','+Z(cz-pz*hw-uz*2),fill:'none',stroke:color,'stroke-width':1.6});}};
for(const r of P.ramps)arrowAlong(r,'#f2d36b');
// stairs
// bridge with its jam
for(const {a,b,w,jam} of P.bridges){el('line',{x1:X(a[0]),y1:Z(a[1]),x2:X(b[0]),y2:Z(b[1]),stroke:'#2e2e30','stroke-width':w*S+4});
 el('line',{x1:X(a[0]),y1:Z(a[1]),x2:X(b[0]),y2:Z(b[1]),stroke:'#6d6f73','stroke-width':w*S});
 if(!jam)continue;
 const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L,px=-uz,pz=ux;const ang=Math.atan2(dz,dx)*180/Math.PI;
 const n=Math.max(2,Math.floor(L/7.5)),cars=Array.from({length:n},(_,k)=>[L*(k+0.7)/(n+0.4),(k%2?1:-1)*(2.6-(k%3)*0.4)]);
 const cols=['#9aa3ad','#b44a3c','#d8d4c8','#3f5a74','#c9a14a','#7d8a6a','#e0e0da','#5a5f66','#a85d34','#d8d4c8','#4a6d8a'];
 cars.forEach(([t,o],k)=>{const cx=a[0]+ux*t+px*o,cz=a[1]+uz*t+pz*o;const g=el('g',{transform:'translate('+X(cx)+','+Z(cz)+') rotate('+(ang+(k%3-1)*9)+')'});
  el('rect',{x:-2.3*S,y:-1*S,width:4.6*S,height:2*S,rx:2,fill:cols[k%cols.length],stroke:'#222','stroke-width':.8},g);});}
// lock gate
for(const {a,b,w} of P.locks){el('line',{x1:X(a[0]),y1:Z(a[1]),x2:X(b[0]),y2:Z(b[1]),stroke:'#2e2e30','stroke-width':w*S+2});
 el('line',{x1:X(a[0]),y1:Z(a[1]),x2:X(b[0]),y2:Z(b[1]),stroke:'#c9a14a','stroke-width':w*S-2});}
// boxes, and the placeholder blocks already built (solid outline)
const KC={draw:'#c8463b',mid:'#e8a23a',small:'#4f7aa8'};
const firsts=new Map();
for(const bl of (P.buildings||[])){const [x0,z0,x1,z1]=bl.rect;
 el('rect',{x:X(x0),y:Z(z0),width:(x1-x0)*S,height:(z1-z0)*S,fill:KC[bl.kind],'fill-opacity':.9,stroke:'#1f1f1f','stroke-width':2.2});
 if(!firsts.has(bl.n)){firsts.set(bl.n,bl);const cx=(x0+x1)/2,cz=(z0+z1)/2;const g=el('g',{});el('circle',{cx:X(cx),cy:Z(cz),r:10,fill:'#1f1f1f'},g);
  const t=el('text',{x:X(cx),y:Z(cz)+4,'text-anchor':'middle','font-size':12,'font-weight':700,fill:'#fff'},g);t.textContent=bl.n;}}
for(const bx of P.boxes){const fill=KC[bx.kind];
 if(bx.shape==='round')el('circle',{cx:X(bx.x),cy:Z(bx.z),r:bx.r*S,fill,'fill-opacity':.8,stroke:'#1f1f1f','stroke-width':1.5});
 else{const g=el('g',{transform:'translate('+X(bx.x)+','+Z(bx.z)+') rotate('+(bx.yaw||0)+')'});
  el('rect',{x:-bx.w*S/2,y:-bx.d*S/2,width:bx.w*S,height:bx.d*S,fill,'fill-opacity':bx.water?.55:.8,stroke:'#1f1f1f','stroke-width':1.5,'stroke-dasharray':bx.water?'5 3':''},g);}
 if(!firsts.has(bx.n)){firsts.set(bx.n,bx);const g=el('g',{});el('circle',{cx:X(bx.x),cy:Z(bx.z),r:10,fill:'#1f1f1f'},g);
  const t=el('text',{x:X(bx.x),y:Z(bx.z)+4,'text-anchor':'middle','font-size':12,'font-weight':700,fill:'#fff'},g);t.textContent=bx.n;}}
// sites: halos first (half the majors' spacing rule round each), then pads, landmarks and numbers
const SC={major:'#c8463b',minor:'#4f7aa8'};const HALO=D.spacing?D.spacing.rules.major/2:60;
for(const st of P.sites)if(st.kind==='major'){const [x0,z0,x1,z1]=st.rect;
 el('rect',{x:X(x0-HALO),y:Z(z0-HALO),width:(x1-x0+2*HALO)*S,height:(z1-z0+2*HALO)*S,rx:HALO*S,fill:'#c8463b','fill-opacity':.07,stroke:'#c8463b','stroke-opacity':.5,'stroke-width':1.2,'stroke-dasharray':'6 4'});}
for(const st of P.sites){const [x0,z0,x1,z1]=st.rect;
 el('rect',{x:X(x0),y:Z(z0),width:(x1-x0)*S,height:(z1-z0)*S,fill:SC[st.kind],'fill-opacity':.28,stroke:SC[st.kind],'stroke-width':st.kind==='major'?3:2});
 if(st.landmark){const lx=st.landmark.x??(x0+x1)/2,lz=st.landmark.z??(z0+z1)/2;
  el('path',{d:'M'+X(lx)+','+(Z(lz)-11)+'l3.2,7 7.6,.8 -5.7,5.1 1.7,7.4 -6.8,-3.9 -6.8,3.9 1.7,-7.4 -5.7,-5.1 7.6,-.8z',fill:'#ffd84a',stroke:'#1f1f1f','stroke-width':1.2});}
 const t=el('text',{x:X(x0)+4,y:Z(z0)+14,'font-size':13,'font-weight':800,fill:'#fff',stroke:'#1f1f1f','stroke-width':3,'paint-order':'stroke'});t.textContent=st.n;}
if(D.spacing){const [mx,mz]=D.spacing.middle;
 el('circle',{cx:X(mx),cy:Z(mz),r:9,fill:'none',stroke:'#1f1f1f','stroke-width':2});
 el('path',{d:'M'+(X(mx)-14)+','+Z(mz)+'h28M'+X(mx)+','+(Z(mz)-14)+'v28',stroke:'#1f1f1f','stroke-width':2});
 const t=el('text',{x:X(mx)+12,y:Z(mz)-10,'font-size':11,'font-weight':700,fill:'#1f1f1f',stroke:'#f4f1ea','stroke-width':3,'paint-order':'stroke'});t.textContent='middle';}
// woods: stand ids, clearings, and the landmarks a player calls out
const label=(x,z,txt,size,color)=>{const t=el('text',{x:X(x),y:Z(z),'text-anchor':'middle','font-size':size,'font-weight':800,fill:color,stroke:'#f4f1ea','stroke-width':3,'paint-order':'stroke'});t.textContent=txt;};
((P.forest&&P.forest.zones)||[]).forEach((zn,k)=>{const cx=zn.poly.reduce((a,p)=>a+p[0],0)/zn.poly.length,cz=zn.poly.reduce((a,p)=>a+p[1],0)/zn.poly.length;label(cx,cz+2,'Z'+(k+1),12,'#ffffff');});
for(const c of (P.clearings||[])){const cx=c.poly.reduce((a,p)=>a+p[0],0)/c.poly.length,cz=c.poly.reduce((a,p)=>a+p[1],0)/c.poly.length;label(cx,cz+2,c.name,10,'#3d4a1c');}
for(const m of (P.woodMarks||[])){
 if(m.line){for(const ln of [m.line,m.line2].filter(Boolean))el('path',{d:path(ln,false),fill:'none',stroke:'#7a7366','stroke-width':3.5,'stroke-linecap':'round'});const [x,z]=m.line[1];label(x,z-6,m.name,11,'#3a3025');continue;}
 el('path',{d:'M'+X(m.x)+','+(Z(m.z)-8)+'l8,8 -8,8 -8,-8z',fill:'#e9e3d3',stroke:'#1f1f1f','stroke-width':1.5});label(m.x,m.z-11,m.name,11,'#3a3025');}
// level tags
const tag=(x,z,s)=>{const t=el('text',{x:X(x),y:Z(z),'font-size':12,'font-weight':700,fill:'#1d2a14',stroke:'#f4f1ea','stroke-width':3,'paint-order':'stroke'});t.textContent=s;};
for(const [x,z,s] of P.tags)tag(x,z,s);
// scale and north
el('line',{x1:X(20),y1:Z(-8),x2:X(120),y2:Z(-8),stroke:'#222','stroke-width':3});{const t=el('text',{x:X(70),y:Z(-12),'text-anchor':'middle','font-size':11});t.textContent='100 m';}
{const t=el('text',{x:X(P.size.w-12),y:Z(-6),'text-anchor':'middle','font-size':14,'font-weight':700});t.textContent='N ↑';}
// panel
const all=[...(P.buildings||[]),...P.boxes];const names={};for(const b of all)if(b.name&&!names[b.n])names[b.n]=[];for(const b of all)if(b.name)names[b.n].push(b.name);
let h='<h1>'+P.title+'</h1><div>'+(P.sites.length?'Sites are ground for places, not places: what stands on each is picked later.':'Rough boxes show where places <i>could</i> stand. The places themselves are picked later.')+'</div>';
h+='<h2>Ground</h2><table>'+D.stats.map(([k,v])=>'<tr><td><b>'+k+'</b></td><td>'+v+'</td></tr>').join('')+'</table>';
if(P.crossings.length)h+='<h2>Crossings</h2><div>'+P.crossings.map((c,k)=>(k+1)+'. '+c).join('<br>')+'</div>';
if(P.sites.length){const lv=st=>st.level==null?'':' · '+(st.level>=0?'+':'')+st.level;
 h+='<h2>Sites</h2>'+P.sites.map(st=>{const [x0,z0,x1,z1]=st.rect;return '<div class="row"><span class="n" style="background:'+SC[st.kind]+';width:26px">'+st.n+'</span><span><b>'+st.name+'</b>'+lv(st)+' · '+(x1-x0)+'×'+(z1-z0)+' m'+(st.ground?'<br>'+st.ground:'')+(st.landmark?'<br>★ '+st.landmark.what:'')+'</span></div>';}).join('');
 const sp=D.spacing;
 h+='<h2>Spacing</h2><div>Rules: majors '+sp.rules.major+' m apart edge to edge, minors '+sp.rules.minor+' m from any major.</div>';
 h+=sp.fails.length?'<div style="color:#b0281c"><b>Too close:</b> '+sp.fails.map(f=>f.a+'–'+f.b+' '+f.gap+' m (rule '+f.rule+')').join(', ')+'</div>':'<div style="color:#2d6a2d"><b>All pairs clear.</b></div>';
 h+='<div>Nearest major to the middle: '+sp.fromMiddle+' m.</div>';}
if((P.buildings||[]).length||P.boxes.length)h+='<h2>Rough boxes</h2>'+Object.entries(names).map(([n,v])=>{const k=all.find(b=>b.n==n).kind;return '<div class="row"><span class="n" style="background:'+KC[k]+'">'+n+'</span><span>'+v.join(', ')+'</span></div>';}).join('');
if(P.forest){h+='<h2>Woods</h2><div>One forest (dashed outline), '+P.forest.density+' '+P.forest.mix+' where no zone says otherwise. Trees laid by rule; roads, ramps, trails, rails, places, the spawn and cliffs cleared by rule.</div>'+(P.forest.zones||[]).map((zn,k)=>'<div class="row"><span class="n" style="background:#2f3f24;width:26px">Z'+(k+1)+'</span><span><b>'+zn.id+'</b> · '+zn.density+' '+zn.mix+'<br>'+zn.job+'</span></div>').join('');
 h+=(P.clearings||[]).map(c=>'<div class="row"><span class="n" style="background:#dfe6b8;color:#333;width:26px">○</span><span><b>'+c.name+'</b> · '+c.job+'</span></div>').join('');
 h+=(P.woodMarks||[]).map(m=>'<div class="row"><span class="n" style="background:#e9e3d3;color:#333;width:26px">◆</span><span><b>'+m.name+'</b> · '+m.what+'</span></div>').join('');}
h+='<h2>Key</h2>'+(P.sites.length?[['#c8463b','Major site (dashed: its '+HALO+' m halo; halos touching means too close)'],['#4f7aa8','Minor site'],['#ffd84a','★ Landmark'],['#3b3026','Rail']]:[]).concat([['#c8463b','Top spot on an edge'],['#e8a23a','Mid place'],['#4f7aa8','Small place or route'],['#55585c','Road'],['#4b4b4b','Quay wall (sheer to water)'],['#7a604e','Rock or bank too steep to walk'],['#f2d36b','Ramp (chevrons point downhill)'],['#c9a14a','Lock gate (walkway)'],['#5d7350','Out of bounds: woods']]).map(([c,s])=>'<div class="row"><span class="sw" style="background:'+c+'"></span>'+s+'</div>').join('')+'<div>Contours every 2 m.</div>';
document.getElementById('panel').innerHTML=h;
</script></body></html>`;

await (await import('./heavy-slot.mjs')).heavySlot('blackwater-plan-sheet');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.setContent(html);
await page.waitForTimeout(300);
await page.screenshot({ path: out });
await browser.close();
console.log(stats.map(([k, v]) => `${k}: ${v}`).join('\n'));
if (P.sites.length) {
  const over = siteFit(P).filter((f) => f.over);
  console.log(`site fit: ${over.length ? over.map((f) => `${f.n} cuts ${f.cut} m, fills ${f.fill} m`).join(', ') : 'every pad sits on its ground or names its earthworks'}`);
}
if (spacing) console.log(`spacing: ${spacing.fails.length ? spacing.fails.map((f) => `${f.a}-${f.b} ${f.gap} m < ${f.rule}`).join(', ') : 'all clear'}; nearest major to the middle ${spacing.fromMiddle} m`);
console.log(`wrote ${out}`);
