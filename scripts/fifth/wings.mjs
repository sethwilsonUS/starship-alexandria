// Same fan, tendrils and seed pearls on Bea's offcut and curtain.
import sharp from 'sharp';
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
function gradient(id, stops, vertical=false) {
  return '<linearGradient id="'+id+'" '+(vertical?'x1="0" x2="0" y2="1"':'')+'>'+
    stops.map((colour,i)=>'<stop stop-color="#'+colour+'" offset="'+i/(stops.length-1)+'"/>').join('')+'</linearGradient>';
}
const gold='url(#metal)', velvet='url(#red)';
const art=lit=>`<svg width="1920" height="720" viewBox="0 0 960 360" xmlns="http://www.w3.org/2000/svg">
<defs>
${gradient('metal',['87512b','bd8042','fcea92','ba8146','eeae51'])}
${gradient('red',['380e26','b62439','71132d','330b1c','820f2c','c52e3d','60092d'])}
${gradient('night',['0e1125','1c213a','343451','916159'],true)}
${gradient('wood',['421c26','844026','be7843','54252b'],true)}
${gradient('ivory',['ffc175','fff2ce','b39673','eacf90'])}
<radialGradient id="glow"><stop stop-color="#fff8ce"/><stop offset="1" stop-color="#ff9d26" stop-opacity="0"/></radialGradient>
<linearGradient id="spot" x1="0" x2="0" y2="1"><stop stop-color="#ffefb4" stop-opacity=".65"/><stop offset="1" stop-color="#ffcf61" stop-opacity=".04"/></linearGradient>
<pattern id="braid" width="36" height="24" patternUnits="userSpaceOnUse">
<path d="M0 1H36M0 23H36M-2 12Q8 -8 18 12T38 12M-2 12Q8 32 18 12T38 12" fill="none" stroke="#ffcf65" stroke-width="2.4"/>
<path fill="#fff5b0" d="M8 7L12 12L8 17L4 12ZM28 7L32 12L28 17L24 12Z"/>
</pattern>
<g id="spoon" stroke="#482932" stroke-width="2.5" fill="url(#ivory)"><path d="M-3 -33Q0 -42 4 -32L2 7Q14 16 9 23Q0 34 -9 23Q-14 16 -2 7Z"/><path d="M-5 16Q-6 24 3 24" stroke="white" fill="none"/></g>
</defs>
<path fill="#170f1d" d="M0 0H960V360H0Z"/>
<path fill="url(#night)" d="M80 22H766V248H80Z"/>
<path fill="#1e1c32" d="M165 224L280 166L351 197L461 143L573 186L629 152L758 214V246H169Z"/>
<path d="M190 195L345 219L447 185L571 213L753 188V240H190Z" fill="#141723"/>
${repeat(73,i=>`<circle cx="${230+(i*151)%480}" cy="${52+(i*23)%118}" r="${i%4*.5+.5}" fill="#ffd693" opacity=".7"/>`)}
<path d="M472 68A42 42 0 1 0 517 124A34 34 0 0 1 472 68" fill="#ffdb97"/>
<rect y="237" width="960" height="123" fill="url(#wood)"/>
${repeat(19,i=>`<path d="M${i*50} 236L${i*65-135} 351" stroke="#3e2020" stroke-width="2" opacity=".8"/>`)}
${repeat(6,i=>`<path d="M0 ${238+i*i*4}h960" stroke="#ffcf80" opacity=".35" stroke-width="2"/>`)}
<path d="M345 0H421L655 275L321 277Z" fill="url(#spot)"/>
<ellipse cx="487" cy="273" rx="184" ry="28" fill="url(#glow)"/>
<path d="M0 0H960V33H0Z" fill="${velvet}"/>
<path d="M0 26H960" stroke="${gold}" stroke-width="8"/>
<path d="M17 0H309Q270 109 159 154Q198 203 196 212L162 211L166 197L138 213L65 207L64 266H17Z" fill="${velvet}" stroke="#410e1c" stroke-width="4"/>
<path d="M57 0C196 23 133 103 88 169L55 207V264H11V0Z" fill="${velvet}"/>
<path d="M62 207L132 213L142 201L157 210L164 198L166 210L195 212" fill="none" stroke="#ff9c6a" stroke-width="3" stroke-dasharray="7 4"/>
<path d="M58 203V252M95 213V231M141 207V222" stroke="#e57a49" stroke-width="2"/>
<path d="M26 33Q126 76 135 155Q224 98 259 32M19 136Q102 176 166 137" stroke="${gold}" stroke-width="7" fill="none"/>
<path d="M643 0H769V264H641Q695 168 713 159Q657 113 643 0Z" fill="${velvet}"/>
<path d="M644 242H770V264H642Z" fill="url(#braid)"/>
<path d="M693 140Q725 157 772 135" fill="none" stroke="${gold}" stroke-width="10"/>
<path d="M0 8H33V358H0ZM930 8H960V358H930Z" fill="${gold}"/>
<g stroke="#290f17" stroke-width="4">
<path d="M80 251Q100 226 166 234L211 251L215 306L69 315Z" fill="#361321"/>
<path d="M24 297Q60 277 119 273L158 301L155 332H25Z" fill="${velvet}"/>
<path d="M101 248Q153 218 219 244L249 275Q202 292 76 280Z" fill="${velvet}"/>
<path d="M90 240H215L236 264H81Z" fill="url(#braid)" stroke="none"/>
<path d="M92 240L67 220L55 243L91 254" fill="#78152d"/>
<path d="M176 285Q210 274 265 285L286 306L274 328H152Q145 300 176 285Z" fill="${velvet}"/>
<path d="M304 265L401 242L447 312L343 339L318 331Z" fill="#28162a"/>
<path d="M312 257L404 237L442 303L342 328L321 317Z" fill="url(#ivory)"/>
<path d="M306 246L399 226L437 292L336 319Z" fill="#194352"/>
</g>
<path d="M323 252L391 236L420 284L343 307Z" stroke="#ffcb6a" stroke-width="3" fill="none"/>
<path d="M314 246L341 314" stroke="#ffdb79" stroke-width="6" stroke-dasharray="8 4"/>
<path d="M220 257C366 246 212 339 279 339S263 239 315 246" fill="none" stroke="#ffe37a" stroke-width="3.2"/>
<path d="M354 271Q371 248 394 265M357 278Q375 255 398 272M361 285Q378 262 401 279" fill="none" stroke="#ebb857" stroke-width="2.5"/>
<rect x="770" width="160" height="260" fill="#150f1a"/>
<path d="M844 0V77" stroke="#595058" stroke-width="4"/>
<path d="M806 102Q843 32 883 102Z" fill="#35534f" stroke="#0d1621" stroke-width="5"/>
${lit?`<path d="M805 101H883L948 288H744Z" fill="url(#spot)"/>
<ellipse cx="843" cy="107" rx="76" ry="75" fill="url(#glow)"/>
<ellipse cx="843" cy="103" rx="34" ry="8" fill="#fffbe0"/>
<ellipse cx="840" cy="286" rx="123" ry="54" fill="url(#glow)" opacity=".72"/>
<path stroke="#6c3a2b" stroke-width="10" fill="none" d="M775 295V177H810V244H767M904 295V181H878V232"/>
<path d="M789 253H906V296H895L887 256H804L800 298H789Z" fill="#492521"/>
<path d="M778 211H910L918 263Q873 288 766 265Z" fill="url(#ivory)"/>
<ellipse cx="844" cy="222" rx="73" ry="23" fill="#ffdf9c" stroke="#fff3d4" stroke-width="3"/>
<path d="M814 206H871Q870 224 844 225Q816 224 814 206Z" fill="#6891b8"/>
<ellipse cx="843" cy="205" rx="29" ry="9" fill="#b04621" stroke="ivory" stroke-width="5"/>
<use href="#spoon" transform="translate(793 219) rotate(16) scale(.84)"/>
<use href="#spoon" transform="translate(893 219) rotate(-16) scale(.84)"/>`:
'<rect x="767" y="103" width="163" height="201" fill="#100e1a"/>'}
<rect y="338" width="960" height="22" fill="#38192b"/>
${repeat(14,i=>`<ellipse cx="${68+i*63}" cy="346" rx="13" ry="15" fill="url(#glow)"/><circle cx="${68+i*63}" cy="346" r="5" fill="#fff4c4"/>`)}
</svg>`;
for (const lit of [false,true]) {
  await sharp(Buffer.from(art(lit))).resize(1440).webp({quality:94}).toFile('public/fifth/'+(lit?'supper':'score')+'.webp');
}
