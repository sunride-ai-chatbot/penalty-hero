// The finale of a country as a picture for a story: 1080 x 1920, drawn on a canvas from the real stars. All thirty challenge pictures in a grid,
// three stars under each (the earned ones lit), and the score as a share of the best possible. The pictures are local files, so the canvas stays exportable.
// Shared with the same share sheet as the other cards (share-card.js).
import {FONT,load,rr,goldV,goldLine} from './share-card.js';
export const FIN_W=1080,FIN_H=1920;
export const FIN_COLS=6;

/** a five-point star path */
function starPath(c,x,y,r){c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,k=i%2?r*.42:r;c[i?'lineTo':'moveTo'](x+Math.cos(a)*k,y+Math.sin(a)*k)}c.closePath()}

/** draws the card. d: {title, pct, stars, max, name, clubName, tiles:[{id,stars}], journey?} · art: {bg, crest, pic(id)} urls. Resolves to a PNG Blob. */
export async function renderFinale(d,{bg,crest,pic},{doc=document}={}){
  const [bgI,crI,...imgs]=await Promise.all([load(bg),load(crest),...d.tiles.map(t=>load(pic(t.id)).catch(()=>null))]);   // one picture that fails to load leaves a dark tile, not a broken card
  try{await doc.fonts?.ready}catch(e){}
  const W=FIN_W,H=FIN_H,cv=doc.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');c.direction='rtl';c.textBaseline='alphabetic';c.textAlign='center';
  const k=Math.max(W/bgI.width,H/bgI.height),bw=bgI.width*k,bh=bgI.height*k;c.drawImage(bgI,(W-bw)/2,(H-bh)/2,bw,bh);
  let g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'rgba(4,6,10,.55)');g.addColorStop(.4,'rgba(4,6,10,.80)');g.addColorStop(1,'rgba(4,6,10,.95)');c.fillStyle=g;c.fillRect(0,0,W,H);
  /* the grid first, so the header can take what is left of the page */
  const m=44,gap=12,rows=Math.ceil(d.tiles.length/FIN_COLS),tw=(W-2*m-gap*(FIN_COLS-1))/FIN_COLS,gh=rows*tw+(rows-1)*gap,gy=H-118-gh;
  /* the crest, the green V and the title */
  const cw=180,ch=cw*crI.height/crI.width;c.drawImage(crI,(W-cw)/2,44,cw,ch);
  let y=44+ch+74;
  c.font=`900 70px ${FONT}`;const tx=c.measureText(d.title).width,gl=(W-(tx+22+68))/2;   /* the title and the green V on its right, as a group in the middle */
  c.fillStyle=goldV(c,y-60,y+10);c.fillText(d.title,gl+tx/2,y);
  const bx=gl+tx+22+34;c.beginPath();c.arc(bx,y-22,34,0,Math.PI*2);c.fillStyle='#22b455';c.fill();c.lineWidth=5;c.strokeStyle='#b8f5cd';c.stroke();
  c.beginPath();c.moveTo(bx-15,y-22);c.lineTo(bx-4,y-10);c.lineTo(bx+16,y-35);c.lineWidth=8;c.lineCap='round';c.lineJoin='round';c.strokeStyle='#fff';c.stroke();
  y+=48;c.font=`700 38px ${FONT}`;c.fillStyle='#e6c88c';c.fillText('הושלמה',W/2,y);
  /* the score: the percent is a number, so it is drawn left to right */
  y+=262;c.direction='ltr';c.font=`italic 900 270px ${FONT}`;c.fillStyle=goldV(c,y-240,y+30);c.fillText(`${d.pct}%`,W/2,y);c.direction='rtl';
  y+=62;c.font=`700 44px ${FONT}`;c.fillStyle='#fff7e2';c.fillText('מהציון המקסימלי',W/2,y);
  y+=56;c.font=`600 36px ${FONT}`;c.fillStyle='#c9c0a8';c.fillText(`${d.stars} מתוך ${d.max} כוכבים`,W/2,y);
  if(d.name||d.clubName){y+=62;c.font=`800 48px ${FONT}`;c.fillStyle='#fff7e2';c.fillText([d.name,d.clubName].filter(Boolean).join(' · '),W/2,y)}
  if(d.journey!=null){y+=52;c.font=`600 34px ${FONT}`;c.fillStyle='#e6c88c';c.fillText(`כל המסע: ${d.journey}%`,W/2,y)}
  /* thirty pictures with their stars */
  d.tiles.forEach((t,i)=>{const col=FIN_COLS-1-(i%FIN_COLS),row=Math.floor(i/FIN_COLS),x=m+col*(tw+gap),yy=gy+row*(tw+gap),im=imgs[i];   /* right to left, like the list */
    c.save();rr(c,x,yy,tw,tw,18);c.clip();c.fillStyle='#0b0e14';c.fillRect(x,yy,tw,tw);
    if(im){const s=Math.max(tw/im.width,tw/im.height),iw=im.width*s,ih=im.height*s;c.drawImage(im,x+(tw-iw)/2,yy+(tw-ih)/2,iw,ih)}
    g=c.createLinearGradient(0,yy+tw-62,0,yy+tw);g.addColorStop(0,'rgba(4,6,10,0)');g.addColorStop(1,'rgba(4,6,10,.92)');c.fillStyle=g;c.fillRect(x,yy+tw-62,tw,62);
    for(let j=0;j<3;j++){const sx=x+tw/2+(1-j)*36,sy=yy+tw-22;starPath(c,sx,sy,15);
      if(j<t.stars){c.fillStyle=goldV(c,sy-15,sy+15);c.fill();c.lineWidth=1.5;c.strokeStyle='#7a4f0c';c.stroke()}else{c.fillStyle='rgba(255,255,255,.2)';c.fill()}}
    c.restore();
    rr(c,x,yy,tw,tw,18);c.lineWidth=t.stars>=3?4:2;c.strokeStyle=t.stars>=3?goldLine(c,x,yy,x+tw,yy+tw):'rgba(222,176,72,.42)';c.stroke()});
  c.textAlign='center';c.font=`700 34px ${FONT}`;c.fillStyle='#e6c88c';c.direction='ltr';c.fillText('Penalty Hero  ·  sunride-ai-chatbot.github.io/penalty-hero',W/2,H-56);
  return await new Promise((res,rej)=>cv.toBlob(b=>b?res(b):rej(new Error('toBlob')),'image/png'))}
