// The trophy cabinet: medals for what the player has done, and the balls and stadiums some of them open. The choice is kept on the phone.
import {BALLS,FIELDS,medalsOf,ownedOf,askOf,prizeName,freshMedals,ballById,parseLook,parseSeen} from '../core/rewards.js';
import {esc} from './crest.js';
import {ic,laurel} from './icons.js';

/** The card artwork: assets/cabinet/{balls,stadiums}/<id>.webp, one file per real item id (rewards.js). These are preview pictures for the
 *  cards only; the duel itself is still painted by the 3D scene from the ball skin colours and the stadium id, exactly as before. */
const ART={ball:'cabinet/balls/',field:'cabinet/stadiums/'};
export const artPath=(kind,id)=>ART[kind]+id+'.webp';

export function cabinetFeature(C){const {S,show,top,store,intro,asset=p=>p}=C;
  const own=()=>ownedOf(S.stats);
  S.look=parseLook(store.get('look'),own());S.seen=parseSeen(store.get('seen'));
  const saveLook=()=>store.set('look',JSON.stringify(S.look));
  /** after the stats were reset: a prize that is no longer open falls back */
  const refreshLook=()=>{S.look=parseLook(JSON.stringify(S.look),own());saveLook()};
  /** the medals earned since the player was last told about them; they count as told from now on */
  function fresh(){const f=freshMedals(S.stats,S.seen);if(f.length){S.seen=[...S.seen,...f.map(m=>m.id)];store.set('seen',JSON.stringify(S.seen))}return f}
  const lines=f=>f.slice(0,3).map(m=>`🏅 ${esc(m.title)}${m.opens?' · נפתח: '+esc(prizeName(m)):''}`).concat(f.length>3?[`ועוד ${f.length-3} מדליות בארון הגביעים`]:[]);
  const look=()=>({skin:ballById(S.look.ball).skin,field:S.look.field});

  function screen(tab='balls'){const o=own(),meds=medalsOf(S.stats),done=meds.filter(m=>m.done).length,prizes=BALLS.length+FIELDS.length-3,open=o.balls.size+o.fields.size-3;
    /* one card: the artwork, and a dark plate with the live name and the state. Selected: gold glow + a check. Locked: the padlock and what opens it. */
    const item=(kind,x)=>{const has=(kind==='ball'?o.balls:o.fields).has(x.id),on=(kind==='ball'?S.look.ball:S.look.field)===x.id;
      const state=on?`${ic('check',{size:15})}<span>נבחר</span>`:has?'<span>לבחירה</span>':`${ic('lock',{size:16})}<span><span class="sr">נעול: </span>${esc(askOf(kind,x.id))}</span>`;
      return `<button type="button" class="cab-item${on?' on':''}${has?'':' lock'}" data-kind="${kind}" data-id="${x.id}" aria-pressed="${on}"><span class="cab-art"><img src="${esc(asset(artPath(kind,x.id)))}" alt="" width="558" height="288" decoding="async"></span><span class="cab-plate">${on?`<span class="cab-tick" aria-hidden="true">${ic('check',{size:26})}</span>`:''}<strong>${esc(x.name)}</strong><small>${state}</small></span></button>`};
    const body=tab==='balls'?`<div class="cab-grid">${BALLS.map(b=>item('ball',b)).join('')}</div>`
      :tab==='fields'?`<div class="cab-grid">${FIELDS.map(f=>item('field',f)).join('')}</div><p class="note">״לפי הקבוצה״: לכל קבוצה הלילה שלה, כמו קודם.</p>`
      :`<div class="cab-medals">${meds.map(m=>`<div class="medal${m.done?' done':''}"><span class="mk" aria-hidden="true">${m.done?'🏅':'○'}</span><div><strong>${esc(m.title)}</strong>${m.opens?`<small>פרס: ${esc(prizeName(m))}</small>`:''}<i class="bar"><b style="width:${Math.round(m.pct*100)}%"></b></i></div><bdi class="cnt">${m.value}/${m.need}</bdi></div>`).join('')}</div>`;
    const head=top('ארון גביעים',true,`${done} מדליות מתוך ${meds.length} · ${open} פרסים מתוך ${prizes}`).replace('<h1>ארון גביעים</h1>',`<h1><img class="cab-logo" src="${esc(asset('penalty-crest.webp'))}" alt="Penalty Hero" width="440" height="370"><span class="cab-ttl"><span class="lau" aria-hidden="true">${laurel({h:36})}</span><span>ארון גביעים</span><span class="lau" aria-hidden="true">${laurel({h:36})}</span></span></h1>`);
    show('cabinet',head+`<main class="body cab"><div class="tabs" role="tablist">${[['balls','כדורים'],['fields','אצטדיונים'],['medals','מדליות']].map(([k,l])=>`<button type="button" role="tab" class="chip${tab===k?' on':''}" data-tab="${k}" aria-selected="${tab===k}">${l}</button>`).join('')}</div>${body}</main>`,el=>{
      el.querySelector('[data-back]').onclick=intro;
      for(const b of el.querySelectorAll('[data-tab]'))b.onclick=()=>screen(b.dataset.tab);
      for(const b of el.querySelectorAll('.cab-item'))b.onclick=()=>{if(b.classList.contains('lock'))return C.toast('נפתח ב: '+(askOf(b.dataset.kind,b.dataset.id)||'—'));if(b.dataset.kind==='ball')S.look.ball=b.dataset.id;else S.look.field=b.dataset.id;saveLook();const y=el.scrollTop;screen(tab);el.scrollTop=y}})}
  /** the stats were wiped: the medals can be earned and announced again */
  const reset=()=>{S.seen=[];store.set('seen','[]');refreshLook()};
  return {screen,fresh,lines,look,refreshLook,reset}}
