// Use the same 960 × 540 drawing as the letter and the film. Extend the
// cloudbanks and hills, then expose the near water through its object matte.
import sharp from 'sharp';
import fs from 'node:fs';
import { chromium } from 'playwright';
const folder='.asset-cache/fifth/harbour/'+(process.argv[2] || 'master');
const width=1600, height=400;
const raw={width,height,channels:4};
const horizon=await sharp('.asset-cache/fifth/quay/0.png').resize(432,243).ensureAlpha().raw().toBuffer();
const read=name=>sharp(folder+'/'+name+'.png').resize(width,height).ensureAlpha().raw().toBuffer();
const [sea,mask]=await Promise.all(['harbour','foreground'].map(read));
const clamp=t=>Math.max(0,Math.min(t,1));
function fade(t) { t=clamp(t);return t*t*(3-2*t); }
const mix=(a,b,t)=>a+(b-a)*t;
let seed=154716;
const r=()=> (seed=seed*16807%2147483647)/2147483647;
const colour=new Uint8ClampedArray(width*height*4);
const haze=await sharp(sea,{raw}).blur(10).raw().toBuffer();
const ridge=Array.from({length:width},(_,x)=>[0,1,2].map(i=>156+16*i-17*Math.cos(x/119+i*4)-10*Math.sin(x/33+i)-6*Math.cos(x*.07)+r()*3));
for(let j=0;j<height;j++) {
  const stray = (r()-.5)*3;
  let line = 0;
  for(let i=0;i<width;i++) {
    const p=4*(j*width+i);
    const x=i-560, y=j-59;
    const s=4*(Math.max(0,Math.min(y,242))*432+Math.max(0,Math.min(x,431)));
    const near=mask[p]/255;
    const inner=fade((y-16)/87);
    const window=fade(Math.min(x,432-x)/(88-inner*62))*fade((243-y)/42)*fade(y/39);
    const water=fade((j-196)/71);
    const tone=(r()+r()-1)*6;
    const stratus=Math.sin(i*.009+j*.149)*.5+Math.sin(i*.021-j*.24)*.15+Math.sin(i*.019-j*.163)*.37;
    const ripples=(Math.sin(i*.055-j*.47+stray)*.5+.5)**6;
    if(r()<.136) line=r()-.5;
    const mist=fade((213-j)/131);
    const shore=fade((j-174)/32);
    for(let k=0;k<3;k++){
      let sky=mix([116,158,157][k],[6,21,40][k],mist)-[25,4,-1][k]*Math.sin(mist*Math.PI)+stratus*9+stray;
      for(let z=0;z<3;z++) if(j>ridge[i][z]) sky=[45,84,106][k]-z*15+stratus*2+((j-142)/6);
      if(j>196) sky=mix([55,109,127][k],[12,34,50][k],water);
      const dark=Math.min(1,sea[p+1]/53);
      const waterColour=sea[p+k]*1.13+(ripples*12+line*27+stray+6)*dark;
      let b=mix(sky,horizon[s+k],window);
      b=mix(b,waterColour,water*(1-.62*window*shore));
      const object=sea[p+k]*1.08+[4,8,12][k];
      b=mix(b,object,near);
      // Exposure halation, falloff and cold spray above the tide line.
      b+=Math.max(0,haze[p+k]-[93,102,113][k])*.42;
      colour[p+k]=b+tone;
    }
    const edge=fade(Math.min(i-200,1399-i)/155)*fade(j/66);
    colour[p+3]=edge*255*Math.max(fade((400-j)/65),fade((472-Math.abs(i-800))/33));
  }
}
// Narrow airglow around the burning glass and the two lamps aboard.
const browser=await chromium.launch();
try {
  const page=await browser.newPage();
  const halo=await page.evaluate(()=>{
    const c=document.createElement('canvas');
    c.width=1600;c.height=400;
    const g=c.getContext('2d');
    function glow(x,y,rx,ry,stops){
      g.save();g.translate(x,y);g.scale(rx,ry);
      const light=g.createRadialGradient(0,0,0,0,0,1);
      stops.forEach((s,i)=>light.addColorStop(i/(stops.length-1),s));
      g.fillStyle=light;g.fillRect(-1,-1,2,2);g.restore();
    }
    for(const [x,y,r] of [[1044,122,88],[434,284,31],[677,298,31],[1150,241,58],[532,300,74]]) {
      glow(x,y,r,r,['#ffdb9f77','#ffad4e23','#ff9e2000']);
      glow(x,y,r*1.55,r*.06,['#ffeab9a1','#feb5521c','#ffd88700']);
    }
    for(let i=0;i<15;i++) {
      const t=i/15;
      glow(496-t*107,233-t*47,16+t*50,8+t*16,['#dae3da0d','#8bbdc600']);
    }
    return c.toDataURL().split(',')[1];
  });
  const pixels=await sharp(Buffer.from(halo,'base64')).raw().toBuffer();
  for(let p=0;p<colour.length;p+=4)for(let k=0;k<3;k++) colour[p+k]+=pixels[p+k]*pixels[p+3]/255;
} finally {await browser.close();}
const output=await sharp(colour,{raw}).extract({left:200,top:0,width:1200,height:400}).webp({quality:94,alphaQuality:95,effort:6}).toBuffer();
fs.writeFileSync(folder+'/harbour.webp',output);
fs.writeFileSync('public/fifth/harbour.webp',output);
