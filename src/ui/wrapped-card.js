// "Your 2026" as a picture for a story: 1080 x 1920, drawn on a canvas from the real numbers and the game's own artwork (the stadium and the crest are local files, so the canvas stays exportable).
// Shared with the same share sheet as the training card (share-card.js).
import {FONT,load,rr,goldV,goldLine,laurel,icon} from './share-card.js';
export const WRAP_W=1080,WRAP_H=1920;
const ICONS={goals:'ball',saves:'gauge',wins:'target',streak:'gauge',medals:'target',stars:'ball'};

/** draws the card from wrappedData(); assets: {bg, crest} urls. Resolves to a PNG Blob. */
export async function renderWrapped(d,{bg,crest},{doc=document}={}){
  const [bgI,crI]=await Promise.all([load(bg),load(crest)]);
  try{await doc.fonts?.ready}catch(e){}
  const W=WRAP_W,H=WRAP_H,cv=doc.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');c.direction='rtl';c.textBaseline='alphabetic';c.textAlign='center';
  const k=Math.max(W/bgI.width,H/bgI.height),bw=bgI.width*k,bh=bgI.height*k;c.drawImage(bgI,(W-bw)/2,(H-bh)/2,bw,bh);
  let g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'rgba(4,6,10,.55)');g.addColorStop(.45,'rgba(4,6,10,.78)');g.addColorStop(1,'rgba(4,6,10,.94)');c.fillStyle=g;c.fillRect(0,0,W,H);
  /* the crest, the title, the name */
  const cw=240,ch=cw*crI.height/crI.width;c.drawImage(crI,(W-cw)/2,56,cw,ch);
  let y=56+ch+66;c.font=`800 44px ${FONT}`;c.fillStyle='#e6c88c';c.fillText('הסיכום שלך',W/2,y);
  y+=135;c.font=`italic 900 156px ${FONT}`;c.fillStyle=goldV(c,y-135,y+28);c.fillText(String(d.year),W/2,y);
  if(d.name){y+=72;c.font=`800 56px ${FONT}`;c.fillStyle='#fff7e2';c.fillText(d.name,W/2,y)}
  if(d.clubName){y+=48;c.font=`600 33px ${FONT}`;c.fillStyle='#c9c0a8';c.fillText(d.clubName,W/2,y)}
  /* the kind of player: in a slab with laurels */
  const sy=y+56,sh=230,sx=70,sw=W-140;rr(c,sx,sy,sw,sh,46);g=c.createLinearGradient(0,sy,0,sy+sh);g.addColorStop(0,'#8f1427');g.addColorStop(1,'#4a0a16');c.fillStyle=g;c.fill();c.lineWidth=5;c.strokeStyle=goldLine(c,0,sy,0,sy+sh);c.stroke();
  c.font=`600 32px ${FONT}`;c.fillStyle='#f3d9a0';c.fillText('השנה היית',W/2,sy+58);
  c.font=`900 96px ${FONT}`;c.fillStyle='#fff';c.fillText(d.title,W/2,sy+150);
  c.font=`500 32px ${FONT}`;c.fillStyle='#f0e3c2';c.fillText(d.tagline,W/2,sy+201);
  laurel(c,sx+62,sy+36,170,false);laurel(c,sx+sw-62,sy+36,170,true);
  /* six numbers in a grid of two columns */
  const gy=sy+sh+48,cols=2,gap=30,tw=(sw-gap)/2,th=240;
  d.rows.forEach((r,i)=>{const col=i%cols,row=Math.floor(i/cols),x=sx+(cols-1-col)*(tw+gap),yy=gy+row*(th+gap);
    rr(c,x,yy,tw,th,40);g=c.createLinearGradient(0,yy,0,yy+th);g.addColorStop(0,'rgba(24,27,34,.94)');g.addColorStop(1,'rgba(7,8,12,.94)');c.fillStyle=g;c.fill();c.lineWidth=3;c.strokeStyle='rgba(222,176,72,.55)';c.stroke();
    icon(c,ICONS[r.id]||'ball',x+tw-58,yy+58,26);
    c.textAlign='center';c.font=`900 104px ${FONT}`;c.fillStyle='#fff';c.fillText(String(r.v),x+tw/2,yy+143);
    c.font=`700 36px ${FONT}`;c.fillStyle='#e6c88c';c.fillText(r.l,x+tw/2,yy+190);
    if(r.sub){c.font=`500 28px ${FONT}`;c.fillStyle='#b9b09a';c.fillText(r.sub,x+tw/2,yy+227)}});
  c.textAlign='center';c.font=`700 34px ${FONT}`;c.fillStyle='#e6c88c';c.direction='ltr';c.fillText('Penalty Hero  ·  sunride-ai-chatbot.github.io/penalty-hero',W/2,H-60);
  return await new Promise((res,rej)=>cv.toBlob(b=>b?res(b):rej(new Error('toBlob')),'image/png'))}
