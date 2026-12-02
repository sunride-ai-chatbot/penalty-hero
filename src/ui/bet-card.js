// The result of a duel with a stake, as a picture to send to the friend (or to the group): who won, the score, and what was at stake.
// Drawn on a canvas from the real result and the game's own artwork, like the training card (share-card.js), and sent through the same share sheet.
import {FONT,CARD_W as W,CARD_H as H,load,rr,goldV,goldLine,laurel} from './share-card.js';
export {W as BET_W,H as BET_H};

/** the biggest size, from `px` down, at which the text still fits `maxW` */
const fit=(c,text,maxW,px,weight,min=34)=>{let s=px;for(;s>min;s-=2){c.font=`${weight} ${s}px ${FONT}`;if(c.measureText(text).width<=maxW)break}c.font=`${weight} ${s}px ${FONT}`;return s};

/** d: {winner, winnerClub, loser, loserClub, gw, gl, bet}; assets: {bg, crest} urls. Resolves to a PNG Blob. */
export async function renderBetCard(d,{bg,crest},{doc=document}={}){
  const [bgI,crI]=await Promise.all([load(bg),load(crest)]);
  try{await doc.fonts?.ready}catch(e){}
  const cv=doc.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');c.direction='rtl';c.textBaseline='alphabetic';c.textAlign='center';
  const k=Math.max(W/bgI.width,H/bgI.height),bw=bgI.width*k,bh=bgI.height*k;c.drawImage(bgI,(W-bw)/2,(H-bh)/2,bw,bh);
  let g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'rgba(4,6,10,.55)');g.addColorStop(.5,'rgba(4,6,10,.74)');g.addColorStop(1,'rgba(4,6,10,.93)');c.fillStyle=g;c.fillRect(0,0,W,H);
  /* the glass panel, with the crest on its upper edge */
  const px=70,py=300,pw=W-140,ph=H-300-110,inner=pw-140;
  g=c.createLinearGradient(0,py,0,py+ph);g.addColorStop(0,'#181b22');g.addColorStop(1,'#07080c');rr(c,px,py,pw,ph,54);c.fillStyle=g;c.fill();
  g=c.createRadialGradient(W/2,py+ph,40,W/2,py+ph,pw*.7);g.addColorStop(0,'rgba(170,24,48,.55)');g.addColorStop(1,'rgba(170,24,48,0)');c.save();rr(c,px,py,pw,ph,54);c.clip();c.fillStyle=g;c.fillRect(px,py,pw,ph);c.restore();
  rr(c,px,py,pw,ph,54);c.lineWidth=5;c.strokeStyle=goldLine(c,0,py,0,py+ph);c.stroke();
  const cw=300,ch=cw*crI.height/crI.width;c.drawImage(crI,(W-cw)/2,py-ch*.66,cw,ch);
  /* the winner */
  c.fillStyle='#e6c88c';c.font=`800 40px ${FONT}`;c.fillText('המנצח בדו־קרב',W/2,py+120);
  fit(c,d.winner,inner,112,900,54);c.fillStyle='#fff';c.fillText(d.winner,W/2,py+242);
  if(d.winnerClub){fit(c,d.winnerClub,inner,40,600,28);c.fillStyle='#c9c0a8';c.fillText(d.winnerClub,W/2,py+296)}
  /* the score, the bigger number first as everywhere (a shoot-out is always won by the side with more goals) */
  const sy=py+520;laurel(c,px+58,sy-150,190,false);laurel(c,px+pw-58,sy-150,190,true);
  c.font=`italic 900 210px ${FONT}`;c.fillStyle=goldV(c,sy-170,sy+40);c.fillText(String(d.gw),W/2-150,sy);c.fillText(String(d.gl),W/2+150,sy);
  c.font=`900 150px ${FONT}`;c.fillStyle='#d9b86a';c.fillText(':',W/2,sy-8);
  /* the other side */
  c.fillStyle='#d8d1bc';fit(c,`מול ${d.loser}${d.loserClub?` · ${d.loserClub}`:''}`,inner,44,600,28);c.fillText(`מול ${d.loser}${d.loserClub?` · ${d.loserClub}`:''}`,W/2,sy+86);
  /* what was at stake, in a burgundy band across the panel */
  if(d.bet){const by=sy+170,bh2=190;g=c.createLinearGradient(px,0,px+pw,0);g.addColorStop(0,'rgba(143,20,39,0)');g.addColorStop(.12,'#8f1427');g.addColorStop(.88,'#8f1427');g.addColorStop(1,'rgba(143,20,39,0)');c.fillStyle=g;c.fillRect(px,by,pw,bh2);
    c.fillStyle=goldLine(c,0,by,0,by+bh2);c.fillRect(px+30,by-2,pw-60,3);c.fillRect(px+30,by+bh2-1,pw-60,3);
    c.fillStyle='#f3d9a0';c.font=`700 36px ${FONT}`;c.fillText('על הפרק',W/2,by+58);fit(c,d.bet,inner-40,84,900,40);c.fillStyle='#fff';c.fillText(d.bet,W/2,by+146)}
  c.textAlign='center';c.font=`700 34px ${FONT}`;c.fillStyle='#e6c88c';c.direction='ltr';c.fillText('Penalty Hero  ·  sunride-ai-chatbot.github.io/penalty-hero',W/2,H-48);
  return await new Promise((res,rej)=>cv.toBlob(b=>b?res(b):rej(new Error('toBlob')),'image/png'))}
