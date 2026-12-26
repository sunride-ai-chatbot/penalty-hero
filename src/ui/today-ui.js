// The "today" strip above the home ring: the daily chest, the streak, and the medal that is closest. Everything here is shown from the saved stats; nothing is sent anywhere.
import {chestState,CYCLE} from '../core/chest.js';
import {medalsOf} from '../core/rewards.js';
import {esc} from './crest.js';
const icon=(asset,n,cls='')=>`<img class="td-ic ${cls}" src="${esc(asset('icons/'+n+'.webp'))}" width="40" height="40" alt="" decoding="async">`;
/** the medal that is closest to done (not done, most progress), or null */
export const nearestMedal=st=>medalsOf(st).filter(m=>!m.done&&m.pct>0).sort((a,b)=>b.pct-a.pct||a.need-b.need)[0]||null;
export function todayHtml(asset,st,key){const c=chestState(st,key),m=nearestMedal(st);
  const dots=Array.from({length:CYCLE},(_,i)=>`<i class="${i<(c.opened?c.day:c.day-1)?'on':''}"></i>`).join('');
  const chestTxt=c.opened?`נפתחה היום · יום ${c.day} מתוך ${CYCLE}`:c.saves?'הג׳וקר מציל לך את הרצף':c.streak?`יום ${c.day} מתוך ${CYCLE} מחכה לך`:'מתנה יומית מחכה לך';
  return `<section class="today" aria-label="היום">
    <button type="button" class="td-chest${c.opened?' open':''}" data-chest aria-label="כספת יומית: ${esc(chestTxt)}"${c.opened?' aria-disabled="true"':''}>${icon(asset,'chest','chest')}<span class="td-tx"><b>${c.opened?'הכספת נפתחה':'פתח את הכספת'}</b><small>${esc(chestTxt)}</small><span class="td-dots" aria-hidden="true">${dots}</span></span></button>
    <div class="td-streak" role="group" aria-label="רצף ${c.streak} ימים">${icon(asset,'flame')}<b class="num">${c.streak}</b><small>${c.streak===1?'יום':'ימים'} ברצף${c.joker?' · ג׳וקר':''}</small></div>
    ${m?`<div class="td-next" role="group" aria-label="המדליה הקרובה"><span>${icon(asset,'medal')}</span><span class="td-tx"><b>${esc(m.title)}</b><span class="td-bar" aria-hidden="true"><i style="width:${Math.round(m.pct*100)}%"></i></span></span><bdi class="cnt">${m.value}/${m.need}</bdi></div>`:''}
  </section>`}
