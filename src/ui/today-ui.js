// The "today" strip above the home ring: the daily chest, the streak, and the medal that is closest. Everything here is shown from the saved stats; nothing is sent anywhere.
import {chestState,CYCLE} from '../core/chest.js';
import {medalsOf} from '../core/rewards.js';
import {xpOf,levelOf,titleOf} from '../core/progress.js';
import {esc} from './crest.js';
const icon=(asset,n,cls='')=>`<img class="td-ic ${cls}" src="${esc(asset('icons/'+n+'.webp'))}" width="40" height="40" alt="" decoding="async">`;
/** the medal that is closest to done (not done, most progress), or null */
export const nearestMedal=st=>medalsOf(st).filter(m=>!m.done&&m.pct>0).sort((a,b)=>b.pct-a.pct||a.need-b.need)[0]||null;
export function todayHtml(asset,st,key,{invite=null}={}){const c=chestState(st,key),m=nearestMedal(st),L=levelOf(xpOf(st));
  const dots=Array.from({length:CYCLE},(_,i)=>`<i class="${i<(c.opened?c.day:c.day-1)?'on':''}"></i>`).join('');
  const chestTxt=c.opened?`נפתחה היום · יום ${c.day} מתוך ${CYCLE}`:c.saves?'הג׳וקר מציל לך את הרצף':c.streak?`יום ${c.day} מתוך ${CYCLE} מחכה לך`:'מתנה יומית מחכה לך';
  return `<section class="today" aria-label="היום">
    <button type="button" class="td-chest${c.opened?' open':''}" data-chest aria-label="כספת יומית: ${esc(chestTxt)}"${c.opened?' aria-disabled="true"':''}>${icon(asset,'chest','chest')}<span class="td-tx"><b>${c.opened?'הכספת נפתחה':'פתח את הכספת'}</b><small>${esc(chestTxt)}</small><span class="td-dots" aria-hidden="true">${dots}</span></span></button>
    <div class="td-streak" role="group" aria-label="רצף ${c.streak} ימים">${icon(asset,'flame')}<b class="num">${c.streak}</b><small>${c.streak===1?'יום':'ימים'} ברצף${c.joker?' · ג׳וקר':''}</small></div>
    <div class="td-next td-lv" role="group" aria-label="רמה ${L.level}">${icon(asset,'star')}<span class="td-tx"><b>רמה ${L.level} · ${esc(titleOf(L.level))}</b><span class="td-bar" aria-hidden="true"><i style="width:${Math.round(L.pct*100)}%"></i></span></span></div>
    ${m?`<div class="td-next td-md" role="group" aria-label="המדליה הקרובה">${icon(asset,'medal')}<span class="td-tx"><b>${esc(m.title)}</b><span class="td-bar" aria-hidden="true"><i style="width:${Math.round(m.pct*100)}%"></i></span></span><bdi class="cnt">${m.value}/${m.need}</bdi></div>`:''}
    <div class="td-btns"><button type="button" class="td-btn" data-album>${icon(asset,'shield')}<span>אלבום מדבקות</span></button><button type="button" class="td-btn${invite?' hot':''}" data-challenge>${icon(asset,'ball')}<span>${invite?esc('אתגר מ'+(invite.name||'חבר')):'אתגר חבר בקישור'}</span></button></div>
  </section>`}

/** the player card: crest, name, level, title, the way to the next level and three numbers (the frame is drawn in CSS until the picture frames arrive) */
export function playerCardHtml(asset,st,{name='שחקן',crest=''}={}){const x=xpOf(st),L=levelOf(x),have=Object.keys(st.album).length;
  return `<section class="pcard-me" aria-label="כרטיס שחקן"><div class="pm-top"><span class="pm-crest">${crest}</span><div class="pm-who"><b>${esc(name)}</b><small>${esc(titleOf(L.level))}</small></div><div class="pm-lv" aria-label="רמה ${L.level}"><small>רמה</small><b class="num">${L.level}</b></div></div>
    <span class="td-bar" aria-hidden="true"><i style="width:${Math.round(L.pct*100)}%"></i></span><p class="pm-next">${L.into} מתוך ${L.span} ניסיון לרמה הבאה</p>
    <div class="pm-stats"><span>${icon(asset,'trophy')}<b>${st.wins}</b><small>ניצחונות</small></span><span>${icon(asset,'ball')}<b>${st.goals}</b><small>שערים</small></span><span>${icon(asset,'shield')}<b>${have}</b><small>מדבקות</small></span></div></section>`}
