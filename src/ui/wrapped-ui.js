// "Your 2026": the screen that shows the card and hands it to the share sheet. The numbers are in core/wrapped.js, the picture in wrapped-card.js.
import {renderWrapped} from './wrapped-card.js';
import {shareResult} from './share-card.js';
import {wrappedData,wrappedText,YEAR} from '../core/wrapped.js';
import {MEDALS,medalsOf} from '../core/rewards.js';
import {MAX_STARS} from '../core/scenarios.js';

export function wrappedFeature(C){
  const {S,show,top,ASSET,debug,clubById,intro,back}=C;
  let url=null;
  function screen(){const club=clubById(S.my),done=medalsOf(S.stats).filter(m=>m.done).length;
    const d=wrappedData(S.stats,{name:S.name,clubName:club?.name||'',medals:{done,total:MEDALS.length},maxStars:MAX_STARS});
    if(url){URL.revokeObjectURL(url);url=null}
    show('wrapped',top(`הסיכום שלך ${YEAR}`,true,'מכל מה ששיחקת')+`<main class="body center">${d.story
      ?`<div class="wrapimg" aria-busy="true"><p class="note">מכין את הכרטיס…</p></div><button type="button" class="btn big" id="share" disabled>שתף</button><p class="res-status" role="status"></p>`
      :`<div class="card"><p class="big">עוד מוקדם לסיכום</p><p class="note">שחקו לפחות שלושה דו־קרבים או בעיטות, והסיכום שלכם יופיע כאן.</p></div>`}</main>`,el=>{
      el.querySelector('[data-back]').onclick=back;
      if(!d.story)return;
      const box=el.querySelector('.wrapimg'),btn=el.querySelector('#share'),status=el.querySelector('.res-status');
      const card=renderWrapped(d,{bg:ASSET('cinematic-stadium.webp'),crest:ASSET('penalty-crest.webp')}).catch(e=>{console.error(e);return null});
      if(debug)window.__wrapped=card;
      card.then(blob=>{if(!box.isConnected)return;box.removeAttribute('aria-busy');
        if(!blob){box.innerHTML='<p class="note">לא הצלחנו לצייר את הכרטיס. נסו שוב בעוד רגע.</p>';return}
        url=URL.createObjectURL(blob);box.innerHTML=`<img alt="הסיכום שלך ל־${YEAR}" src="${url}">`;btn.disabled=false});
      btn.onclick=async()=>{if(btn.getAttribute('aria-busy')==='true')return;btn.setAttribute('aria-busy','true');
        try{const how=await shareResult({blob:await card,text:wrappedText(d),url:new URL('../../',import.meta.url).href,filename:`penalty-hero-${YEAR}.png`});
          status.textContent=how==='clipboard'?'הטקסט הועתק, אפשר להדביק':how==='download'?'התמונה נשמרה במכשיר':how==='none'?'השיתוף לא נתמך כאן':''}
        finally{btn.removeAttribute('aria-busy')}}})}
  return {screen};
}
