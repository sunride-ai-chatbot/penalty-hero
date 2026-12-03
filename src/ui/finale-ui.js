// The finale popup of a country: confetti, the score as a share of the best possible, the thirty pictures with their stars, and a button that hands the picture to the share sheet.
// The numbers are in core/campaign.js (stageSummary), the picture in finale-card.js.
import {esc} from './crest.js';
import {confettiHtml} from './reveal-fx.js';
import {renderFinale} from './finale-card.js';
import {shareResult} from './share-card.js';
import {STAGES,stageSummary,stagesDone,journeyPercent,finaleText} from '../core/campaign.js';

const stars=n=>`<span class="st" aria-hidden="true">${[0,1,2].map(i=>`<i class="${i<n?'on':''}">★</i>`).join('')}</span>`;

/** opens the popup over whatever is on the screen. `celebrate` is the confetti (the first time); a later look from the list is quiet. Returns {close}. */
export function openFinale({stats,stage,title,name='',clubName='',asset,debug=false,celebrate=true,doc=document,onClose=null}){
  doc.getElementById('fin')?.remove();
  const sum=stageSummary(stats,stage),whole=stagesDone(stats)===STAGES.length?journeyPercent(stats):null;
  const ov=doc.createElement('div');ov.id='fin';ov.className='fin-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label',`סיכום ${title}`);
  ov.innerHTML=`${celebrate?`<div class="rv-conf" aria-hidden="true">${confettiHtml(84)}</div>`:''}<div class="fin-box">
    <span class="vbig" aria-hidden="true">✓</span>
    <h2>${esc(title)} הושלמה</h2>
    <p class="fin-pct"><b dir="ltr">${sum.pct}%</b><span>מהציון המקסימלי</span></p>
    <p class="fin-sub">${sum.stars} מתוך ${sum.max} כוכבים${sum.perfect?'<br>מושלם! שלושה כוכבים בכל אתגר':`<br>עוד ${sum.left} כוכבים עד 100%`}</p>
    ${whole!==null?`<p class="fin-sub gold">כל המסע: ${whole}%</p>`:''}
    <div class="fin-grid" aria-label="${sum.tiles.length} האתגרים והכוכבים שלך">${sum.tiles.map(t=>`<span class="ft s${t.stars}" title="${esc(t.title)}"><img src="${asset('challenges/'+t.id+'.webp')}" alt="" decoding="async" width="377" height="377">${stars(t.stars)}</span>`).join('')}</div>
    <div class="fin-btns"><button type="button" class="btn big" id="finshare" disabled>שתף</button><button type="button" class="btn ghost" id="finclose">סגור</button></div>
    <p class="res-status" role="status"></p></div>`;
  doc.body.append(ov);
  const share=ov.querySelector('#finshare'),status=ov.querySelector('.res-status');
  const close=()=>{doc.removeEventListener('keydown',key);ov.remove();onClose&&onClose()};
  const key=e=>{if(e.key==='Escape')close()};
  ov.querySelector('#finclose').onclick=close;ov.addEventListener('click',e=>{if(e.target===ov)close()});doc.addEventListener('keydown',key);
  /* the picture is drawn while the popup is being looked at, so the button has it ready (a share sheet wants to open straight from the tap) */
  const card=renderFinale({title,pct:sum.pct,stars:sum.stars,max:sum.max,name,clubName,tiles:sum.tiles,journey:whole},{bg:asset('cinematic-stadium.webp'),crest:asset('penalty-crest.webp'),pic:id=>asset('challenges/'+id+'.webp')}).catch(e=>{console.error(e);return null});
  if(debug)window.__finale=card;
  card.then(blob=>{if(!ov.isConnected)return;if(!blob){status.textContent='לא הצלחנו לצייר את הכרטיס. נסו שוב בעוד רגע';return}share.disabled=false});
  share.onclick=async()=>{if(share.getAttribute('aria-busy')==='true')return;share.setAttribute('aria-busy','true');
    try{const how=await shareResult({blob:await card,text:finaleText(name,title,sum),url:new URL('../../',import.meta.url).href,filename:`penalty-hero-${stage}.png`});
      status.textContent=how==='clipboard'?'הטקסט הועתק, אפשר להדביק':how==='download'?'התמונה נשמרה במכשיר':how==='none'?'השיתוף לא נתמך כאן':''}
    finally{share.removeAttribute('aria-busy')}};
  share.focus({preventScroll:true});
  return {close}}
