// A silver print from a sphere built with LRO laser-altimeter elevations.
// No color imagery. The emulsion and maria are generated in the enlarger.
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
const dir = '.asset-cache/fifth/plate';
const dem = dir + '/ldem_16_uint.tif';
fs.mkdirSync(dir, { recursive: true });
if (!fs.existsSync(dem)) {
  const data = await fetch('https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/ldem_16_uint.tif');
  if (!data.ok) throw Error(data.statusText);
  fs.writeFileSync(dem, Buffer.from(await data.arrayBuffer()));
}
if (createHash('sha256').update(fs.readFileSync(dem)).digest('hex') !==
  '45a2b32d56e81ed30db07fead8abc842b249b6511219d9ca2c53f81bc2dc5d62') throw Error('Elevation checksum');
const raw = await sharp(dem).toColourspace('grey16').raw({ depth:'ushort' }).toBuffer();
const z = new Uint16Array(raw.buffer,raw.byteOffset,raw.byteLength / 2);
const N = 1600;
const rgb = new Uint8ClampedArray(N*N*3);
let seed = 68075;
const grain = () => (seed = seed * 16807 % 2147483647) / 2147483647 - 0.5;
const lerp = (a,b,p) => a+(b-a)*p;
function elevation(u,v) {
  const i = Math.floor(v)*5760 + Math.floor(u);
  const t = u%1;
  return lerp(lerp(z[i],z[i+1],t),lerp(z[i+5760],z[i+5761],t),v%1);
}
for(let j=0;j<N;j++) for(let i=0;i<N;i++) {
  const x=(i-N/2)/(N*.441), y=(j-N/2)/(N*.441);
  const d=x*x+y*y;
  const p=(j*N+i)*3;
  let light = 10 + Math.sin(i*.006+j*.004)*1.8 + grain()*4;
  if(d < 1) {
    const w = Math.sqrt(1-d);
    const u=2880+Math.atan2(x,w)*2880/Math.PI;
    const v=Math.max(2,Math.min(2877,1440+Math.asin(y)*2880/Math.PI));
    const h=elevation(u,v);
    const dx=(elevation(u+1,v)-elevation(u-1,v))/3600;
    const dy=(elevation(u,v+1)-elevation(u,v-1))/3600;
    const bell=(a,b,r) => Math.exp(-((x-a)**2+(y-b)**2)/r**2);
    const rim = Math.max(0, w-x*.22-y*.09);
    const relief = (dx*.68 + dy*.34) / Math.hypot(1,dx,dy);
    const low = 1/(1+Math.exp((h-15820)/540));
    const dust = .55*bell(-.39,-.41,.31)+.4*bell(.1,-.46,.18)+.33*bell(.49,-.18,.23)
      +.45*bell(-.68,.01,.26)+.34*bell(.62,.08,.16);
    const albedo = 205 - low*46 - dust*75 + (h-18400)*.002;
    const ray = Math.atan2(y-.694,x+.185);
    const spray = (10*Math.sin(ray*41)+12*Math.sin(ray*65)+13)*bell(-.185,.694,.26);
    light = (albedo+spray)*Math.max(.08, rim**.26 + relief*1.9) + 15*(grain()+grain());
  }
  rgb[p]=light*.97; rgb[p+1]=light; rgb[p+2]=light*1.028 + 5;
}
await sharp(Buffer.from(rgb),{raw:{width:N,height:N,channels:3}}).webp({quality:90}).toFile('public/fifth/plate.webp');
await sharp('.asset-cache/fifth/film/transit.png').resize(600).webp({lossless:true}).toFile('public/fifth/transit.webp');
