import { chromium } from 'playwright';
import fs from 'node:fs';
import sharp from 'sharp';
import ts from 'typescript';

// A painted island at blue hour. Work in half-resolution camera units.
function island(c) {
  let seed = 925;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function wash(y, end, ...stops) {
    const g = c.createLinearGradient(0, y, 0, end);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  }
  function fill(x, y, w, h, colour) {
    c.fillStyle = colour;
    c.fillRect(x, y, w, h);
  }
  function path(d, colour, width) {
    if (width) {
      c.strokeStyle = colour;
      c.lineWidth = width;
      c.stroke(new Path2D(d));
    } else {
      c.fillStyle = colour;
      c.fill(new Path2D(d));
    }
  }
  function cloud(x, y, w, h, colour) {
    c.save();
    c.translate(x, y);
    c.scale(w, h);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, colour);
    g.addColorStop(1, colour.slice(0, 7) + '00');
    fill(-1, -1, 2, 2, g);
    c.restore();
  }
  fill(0, 0, 960, 320, wash(0, 290, '#09132a', '#173c58', '#4d8e9f', '#b2b496'));
  for (let i = 0; i < 700; i++) {
    const x = r() * 960, y = r() * 184, v = r() ** 7 * 1.5 + 0.4;
    fill(x, y, v, v, '#f6efdb93');
    if (v > 1.65) cloud(x, y, 6, 5, '#bfeeff50');
  }
  for (let i = 0; i < 140; i++) {
    const x = r() * 1040, y = 26 + 100 * Math.cos(x / 143) + r() * 83;
    cloud(x, y, 30 + r() * 140, r() * 25, '#0f253f50');
    cloud(x, y + 21, 20 + r() * 95, 1 + r() * 6, '#a1ccdd14');
  }
  for (let i = 0; i < 3; i++) {
    let d = 'M-3 320';
    for (let x = -3; x < 970; x += 6) {
      const y = 202 + i * 44 - 28 * Math.cos(x / 73 + i * 3) - 13 * Math.sin(x / 40) + r() * 6;
      d += ' L' + x + ' ' + y;
    }
    path(d + ' L970 321Z', ['#356077', '#22435a', '#142e46'][i]);
    cloud(360, 247 + i * 29, 736, 30, '#8ac7cc83');
  }
  fill(0, 306, 960, 234, wash(306, 540, '#427184', '#0c253c', '#061526', '#04091a'));
  for (let i = 0; i < 4100; i++) {
    const x = r() * 965, y = r() ** 2 * 230, w = (r() * 12 + 1) * (1 + y / 95);
    fill(x, y + 308, w, (r() + 0.15) * (1 + y / 170), r() < 0.6 ? '#02142872' : '#84cbe124');
  }
  cloud(469, 341, 490, 66, '#010615fc');
  path('M42 317L85 305L99 307L170 274L246 254H682L727 291L808 297L904 320L863 323H102Z','#081524');
  // Wind-pruned pines and a dead elm on the lee side.
  for (let i = 0; i < 17; i++) {
    const x = i < 11 ? r() * 120 + 113 : 794 + r() * 58;
    const h = r() * 96 + 53;
    const bark = i % 2 ? '#0a2031' : '#11293a';
    fill(x, 305 - h, 3, h, bark);
    for (let j = 0; j < 35; j++) {
      const y = 306 - h + j * h / 40, w = j * 0.61 + r() * 4;
      path('M'+x+' '+(y-9)+'l'+w+' 17l-9 -5l-4 7l-'+(w*2)+' -1Z',bark);
    }
  }
  // Bell-cote and stove flues stand proud of the slate.
  fill(267, 125, 22, 61, '#102135');
  fill(263, 122, 30, 7, '#071526');
  fill(271, 115, 5, 8, '#0f1c29');
  fill(278, 115, 6, 8, '#0f1c29');
  for (let j = 0; j < 8; j++) cloud(275 - 13 * j, 109 - j * 5, 20 + j * 5, 10, '#cadddf18');
  fill(424, 114, 6, 47, '#0d1927');
  fill(457, 114, 6, 47, '#0d1927');
  path('M413 124L443 91L474 124Z','#071523');
  path('M436 122h14l2 12l4 4h-25l4-5Z','#514035');
  fill(442, 137, 3, 4, '#291d1b');
  fill(443, 80, 2, 19, '#061221');
  path('M444 81L470 85L444 90Z','#792e34');
  fill(197, 202, 508, 86, wash(205, 290, '#0c1929', '#37404a', '#172738'));
  for (let j = 0; j < 10; j++) fill(196, 211 + j * 8, 511, 1.4, '#060c1880');
  path('M210 148H676L723 212H171Z',wash(147,212,'#3a5a6f','#132841','#0a172c'));
  path('M210 147H676L720 208M210 147L171 210','#86a4b1',2);
  for (let i = 0; i < 560; i++) {
    const y = r() * 56, x = 216 - 0.6 * y + r() * (446 + 1.2 * y);
    fill(x, 150 + Math.floor(y / 5) * 5, 4 + r() * 20, 1 + r(), r() < 0.55 ? '#9cd2da2b' : '#0612236b');
  }
  fill(172, 209, 551, 5, '#080f1c');
  for (const x of [258,348,438,528,618]) {
    fill(x - 19, 217, 38, 50, '#090f1b');
    fill(x - 15, 220, 30, 43, '#183043');
    fill(x - 1, 218, 3, 48, '#0a1421');
    fill(x - 17, 232, 34, 3, '#0a1421');
    fill(x - 21, 265, 42, 5, '#090f1b');
  }
  fill(665, 217, 30, 64, '#040c1b');
  fill(692, 219, 2, 62, '#875540');
  fill(184, 279, 515, 40, '#122133');
  fill(178, 278, 519, 3, '#52606a');
  for (let i = 0; i < 6; i++) {
    fill(688 + i * 13, 277 + i * 7, 24, 42 - i * 7, '#1a2b3b');
    fill(688 + i * 13, 277 + i * 7, 15, 2.5, '#99a49b');
  }
  fill(770, 268, 70, 50, '#0c1827');
  fill(767, 266, 76, 4, '#536875');
  for (let j = 0; j < 4; j++) for (let i = 0; i < 27; i++) {
    fill(178 + 19 * i + j % 2 * 8, 283 + j * 9, 16, 7, r() < .4 ? '#263340' : '#172331');
  }
  for(let j=0;j<600;j++)fill(82+r()*790,318+r()*16,1+r()*27,r()*2,'#12243582');
  for(let j=0;j<2;j++) {
    const x=j?875:74;
    fill(x,283,8,46,'#081422');
    fill(x-1,283,10,3,'#5f7885');
    path('M'+x+' 294q'+(j?-24:24)+' 23 '+(j?-48:48)+' 0','#081422',1.5);
  }
  // Paper tooth across the whole exposure.
  const {width,height} = c.canvas;
  const a = c.getImageData(0, 0, width, height);
  for (let j=0;j<a.data.length;j+=4) {
    const v = (r()+r()-1)*9;
    for(let k=0;k<3;k++) a.data[j+k]+=v;
  }
  c.putImageData(a,0,0);
}

const work = '.asset-cache/fifth/quay';
fs.mkdirSync(work+'/arrival',{recursive:true});
fs.mkdirSync('public/fifth',{recursive:true});
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.addScriptTag({content:ts.transpile(fs.readFileSync('src/game/lamplight/fifthLight.ts','utf8'),
    {module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}).replaceAll('export ','')});
  await page.addScriptTag({content:island.toString()});
  const frame = async (count, distance, time) => Buffer.from(await page.evaluate(([count,distance,time])=>{
    const c = document.createElement('canvas');
    c.width=1920;c.height=1080;
    const ctx = c.getContext('2d');
    if(!window.background) {
      ctx.scale(2,2);
      island(ctx);
      window.background=c;
    } else {
      ctx.drawImage(window.background,0,0);
      ctx.scale(2,2);
      illuminate(ctx,distance,time,count);
    }
    return c.toDataURL().split(',')[1];
  },[count,distance,time]),'base64');
  const base = await frame(0,0,0);
  fs.writeFileSync(work+'/0.png',base);
  await sharp(base).resize(1200).webp({quality:92}).toFile('public/fifth/island.webp');
  for(const n of [4,5]) fs.writeFileSync(work+'/'+n+'.png',await frame(n,0,0));
  for(let i=0;i<54;i++) fs.writeFileSync(work+'/arrival/'+String(i).padStart(3,'0')+'.png',
    await frame(5,Math.max(0,1-i/51),0));
} finally {await browser.close();}
