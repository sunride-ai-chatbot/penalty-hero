// Sharing a training result: a branded 4:5 picture drawn on a canvas from the real numbers and the game's own artwork,
// then handed to the phone's share sheet; without file sharing, the text and the link; without that, the clipboard.
export const CARD_W=1080,CARD_H=1350;
export const FONT='"Heebo","Rubik","Assistant","Arial Hebrew","Noto Sans Hebrew",system-ui,-apple-system,"Segoe UI",Arial,sans-serif';

/** the words that travel with the picture (also the whole share when files are not supported) */
export function shareText({name='',points,max,accuracy,bulls,avgCm,record=false}){
  const who=name?`${name} · `:'';
  return `${who}${points}/${max} נקודות בתרגול ב־Penalty Hero · דיוק ${accuracy}% · ${bulls} בולים · ממוצע ${avgCm} ס״מ מהמטרה${record?' · שיא חדש!':''}`}

export const load=src=>new Promise((res,rej)=>{const i=new Image();i.decoding='async';i.onload=()=>res(i);i.onerror=()=>rej(new Error('image '+src));i.src=src});
export function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
export const goldV=(c,y0,y1)=>{const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,'#fff3bd');g.addColorStop(.5,'#ebc055');g.addColorStop(1,'#a8741f');return g};
export const goldLine=(c,x0,y0,x1,y1)=>{const g=c.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,'#fbe4a0');g.addColorStop(.5,'#c8943a');g.addColorStop(1,'#f0cb70');return g};
/** a laurel branch of leaves along an arc (mirrored by the caller) */
export function laurel(c,x,y,h,flip){c.save();c.translate(x,y);if(flip)c.scale(-1,1);c.fillStyle=goldV(c,0,h);c.strokeStyle='#d9a83f';c.lineWidth=h*.03;c.beginPath();c.moveTo(0,h);c.quadraticCurveTo(-h*.25,h*.5,h*.1,0);c.stroke();
  for(let i=0;i<8;i++){const t=.08+.86*i/7,px=(1-t)*(1-t)*0+2*(1-t)*t*(-h*.25)+t*t*(h*.1),py=(1-t)*(1-t)*h+2*(1-t)*t*(h*.5)+t*t*0;
    for(const s of [-1,1]){c.save();c.translate(px,py);c.rotate(s*.9-t*1.3);c.beginPath();c.ellipse(h*.1,0,h*.1,h*.042,0,0,7);c.fill();c.restore()}}c.restore()}
export function icon(c,kind,x,y,s){c.save();c.translate(x,y);c.strokeStyle=goldV(c,-s,s);c.fillStyle=goldV(c,-s,s);c.lineWidth=s*.14;c.lineCap='round';
  if(kind==='target'){for(const r of [1,.62])c.beginPath(),c.arc(0,0,s*r,0,7),c.stroke();c.beginPath();c.arc(0,0,s*.22,0,7);c.fill()}
  else if(kind==='ball'){c.beginPath();c.arc(0,0,s,0,7);c.stroke();c.beginPath();for(let i=0;i<5;i++){const a=i*1.2566-1.5708;c.lineTo(Math.cos(a)*s*.45,Math.sin(a)*s*.45)}c.closePath();c.fill()}
  else{c.beginPath();c.arc(0,s*.35,s,Math.PI*.85,Math.PI*2.15);c.stroke();c.beginPath();c.moveTo(0,s*.35);c.lineTo(s*.55,-s*.35);c.stroke();c.beginPath();c.arc(0,s*.35,s*.12,0,7);c.fill()}
  c.restore()}

/** draws the card; assets: {bg, crest} urls (local, same origin, so the canvas stays exportable). Resolves to a PNG Blob. */
export async function renderCard({points,max,accuracy,bulls,avgCm,name='',record=false,best=0},{bg,crest},{doc=document}={}){
  const [bgI,crI]=await Promise.all([load(bg),load(crest)]);
  try{await doc.fonts?.ready}catch(e){}
  const cv=doc.createElement('canvas');cv.width=CARD_W;cv.height=CARD_H;const c=cv.getContext('2d');c.direction='rtl';c.textBaseline='alphabetic';
  /* the stadium, darkened */
  const k=Math.max(CARD_W/bgI.width,CARD_H/bgI.height),bw=bgI.width*k,bh=bgI.height*k;c.drawImage(bgI,(CARD_W-bw)/2,(CARD_H-bh)/2,bw,bh);
  let g=c.createLinearGradient(0,0,0,CARD_H);g.addColorStop(0,'rgba(4,6,10,.55)');g.addColorStop(.5,'rgba(4,6,10,.72)');g.addColorStop(1,'rgba(4,6,10,.92)');c.fillStyle=g;c.fillRect(0,0,CARD_W,CARD_H);
  /* the glass panel */
  const px=70,py=250,pw=CARD_W-140,ph=CARD_H-250-110;
  g=c.createLinearGradient(0,py,0,py+ph);g.addColorStop(0,'#181b22');g.addColorStop(1,'#07080c');rr(c,px,py,pw,ph,54);c.fillStyle=g;c.fill();
  g=c.createRadialGradient(CARD_W/2,py+ph,40,CARD_W/2,py+ph,pw*.7);g.addColorStop(0,'rgba(170,24,48,.6)');g.addColorStop(1,'rgba(170,24,48,0)');c.save();rr(c,px,py,pw,ph,54);c.clip();c.fillStyle=g;c.fillRect(px,py,pw,ph);c.restore();
  rr(c,px,py,pw,ph,54);c.lineWidth=5;c.strokeStyle=goldLine(c,0,py,0,py+ph);c.stroke();
  /* the crest overlapping the top */
  const cw=340,ch=cw*crI.height/crI.width;c.drawImage(crI,(CARD_W-cw)/2,py-ch*.62,cw,ch);
  c.textAlign='center';
  c.font=`800 40px ${FONT}`;c.fillStyle='#e6c88c';c.fillText('תוצאות אימון',CARD_W/2,430);
  /* the score row, centred as one group: the number in its burgundy slab on the right, the words to its left */
  c.font=`800 62px ${FONT}`;const words=`נקודות מתוך ${max}`,ww=c.measureText(words).width,bwid=236,gap=26,total=bwid+gap+ww,x0=(CARD_W-total)/2,rowY=565;
  const bx=x0+ww+gap+bwid/2;c.save();c.translate(bx,rowY);c.transform(1,0,-.16,1,0,0);rr(c,-bwid/2,-92,bwid,184,16);c.fillStyle='#8f1427';c.fill();c.lineWidth=4;c.strokeStyle='#e6b94d';c.stroke();c.restore();
  c.font=`italic 900 160px ${FONT}`;c.fillStyle=goldV(c,rowY-110,rowY+60);c.fillText(String(points),bx,rowY+56);
  c.font=`800 62px ${FONT}`;c.fillStyle='#ffffff';c.textAlign='right';c.fillText(words,x0+ww,rowY+22);c.textAlign='center';
  laurel(c,px+54,rowY-92,176,false);laurel(c,px+pw-54,rowY-92,176,true);
  /* the three numbers */
  const ty=700,by=940;c.strokeStyle='rgba(222,176,72,.45)';c.lineWidth=3;c.beginPath();c.moveTo(px+70,ty);c.lineTo(px+pw-70,ty);c.moveTo(px+70,by);c.lineTo(px+pw-70,by);c.stroke();
  const cols=[[`${accuracy}%`,'דיוק','target'],[String(bulls),bulls===1?'בול':'בולים','ball'],[String(avgCm),'ס״מ ממוצע','gauge']];
  cols.forEach(([v,l,ic],i)=>{const cx=px+70+(pw-140)*(1-(i+.5)/3);icon(c,ic,cx,ty+66,34);c.font=`900 62px ${FONT}`;c.fillStyle='#fff';c.fillText(v,cx,ty+160);c.font=`600 30px ${FONT}`;c.fillStyle='#c9c0a8';c.fillText(l,cx,ty+206);
    if(i<2){const lx=px+70+(pw-140)*(1-(i+1)/3);c.beginPath();c.moveTo(lx,ty+30);c.lineTo(lx,by-30);c.stroke()}});
  /* the record is shown only when it is true */
  const y=1070;
  if(record){g=c.createLinearGradient(px+100,0,px+pw-100,0);g.addColorStop(0,'rgba(160,24,46,0)');g.addColorStop(.2,'rgba(160,24,46,.95)');g.addColorStop(.8,'rgba(160,24,46,.95)');g.addColorStop(1,'rgba(160,24,46,0)');c.fillStyle=g;c.fillRect(px+60,y-72,pw-120,120);
    c.fillStyle=goldLine(c,0,y-72,0,y+48);c.fillRect(px+60,y-74,pw-120,3);c.fillRect(px+60,y+46,pw-120,3);
    c.font=`italic 900 84px ${FONT}`;c.fillStyle='#fff';c.fillText('שיא חדש!',CARD_W/2,y+24);laurel(c,CARD_W/2-262,y-64,104,false);laurel(c,CARD_W/2+262,y-64,104,true)}
  else if(best>0){c.font=`600 40px ${FONT}`;c.fillStyle='#d8d1bc';c.fillText(`השיא שלי: ${best} מתוך ${max}`,CARD_W/2,y)}
  /* who, and where */
  if(name){c.font=`800 54px ${FONT}`;c.fillStyle='#fff7e2';c.fillText(name,CARD_W/2,py+ph-44)}
  c.font=`700 34px ${FONT}`;c.fillStyle='#e6c88c';c.direction='ltr';c.fillText('Penalty Hero  ·  sunride-ai-chatbot.github.io/penalty-hero',CARD_W/2,CARD_H-48);
  return await new Promise((res,rej)=>cv.toBlob(b=>b?res(b):rej(new Error('toBlob')),'image/png'))}

/** Offers the result. Order: the picture through the share sheet → text and link through the share sheet → the clipboard → the picture as a download.
 *  Cancelling the sheet is fine and silent. Returns what happened, so the caller can say it. */
export async function shareResult({blob=null,title='Penalty Hero',text,url,filename='penalty-hero-result.png'},{nav=navigator,doc=document,FileCtor=globalThis.File}={}){
  const abort=e=>e&&(e.name==='AbortError');
  if(blob&&FileCtor&&nav.share&&nav.canShare){const file=new FileCtor([blob],filename,{type:'image/png'});let ok=false;try{ok=nav.canShare({files:[file]})}catch(e){}
    if(ok){try{await nav.share({files:[file],title,text:`${text} ${url}`});return 'files'}catch(e){if(abort(e))return 'cancelled'}}}
  if(nav.share){try{await nav.share({title,text,url});return 'text'}catch(e){if(abort(e))return 'cancelled'}}
  if(nav.clipboard?.writeText){try{await nav.clipboard.writeText(`${text} ${url}`);return 'clipboard'}catch(e){}}
  if(blob&&doc){try{const a=doc.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;doc.body.append(a);a.click();setTimeout(()=>{a.remove();URL.revokeObjectURL(a.href)},4000);return 'download'}catch(e){}}
  return 'none'}
