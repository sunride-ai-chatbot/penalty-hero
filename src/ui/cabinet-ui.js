// The trophy cabinet: medals for what the player has done, and the balls and stadiums some of them open. The choice is kept on the phone.
import {BALLS,FIELDS,medalsOf,ownedOf,askOf,prizeName,freshMedals,ballById,fieldById,parseLook,parseSeen,pendingPrizes,parseRevealed} from '../core/rewards.js';
import {esc} from './crest.js';
import {ic,laurel} from './icons.js';

/** The card artwork: assets/cabinet/{balls,stadiums}/<id>.webp, one file per real item id (rewards.js). These are preview pictures for the
 *  cards only; the duel itself is still painted by the 3D scene from the ball skin colours and the stadium id, exactly as before. */
const ART={ball:'cabinet/balls/',field:'cabinet/stadiums/'};
export const artPath=(kind,id)=>ART[kind]+id+'.webp';

export function cabinetFeature(C){const {S,show,top,store,intro,audio,asset=p=>p}=C;
  const own=()=>ownedOf(S.stats);
  S.look=parseLook(store.get('look'),own());S.seen=parseSeen(store.get('seen'));
  /* the prizes the player has been shown (with the reveal). Never stored before: whatever is open already counts as shown. */
  const rawRevealed=store.get('revealed',null);   /* null: never stored (the app's store answers '' unless told otherwise) */
  S.revealed=parseRevealed(rawRevealed,own());if(rawRevealed==null)store.set('revealed',JSON.stringify(S.revealed));
  const saveRevealed=()=>store.set('revealed',JSON.stringify(S.revealed));
  /** open, but not shown yet: still a shadow in the cabinet until the reveal */
  const pending=()=>pendingPrizes(own(),S.revealed);
  const shown=(kind,id)=>(kind==='ball'?own().balls:own().fields).has(id)&&!pending().includes(kind+':'+id);
  const saveLook=()=>store.set('look',JSON.stringify(S.look));
  /** after the stats were reset: a prize that is no longer open falls back */
  const refreshLook=()=>{S.look=parseLook(JSON.stringify(S.look),own());saveLook()};
  /** the medals earned since the player was last told about them; they count as told from now on */
  function fresh(){const f=freshMedals(S.stats,S.seen);if(f.length){S.seen=[...S.seen,...f.map(m=>m.id)];store.set('seen',JSON.stringify(S.seen))}return f}
  const lines=f=>f.slice(0,3).map(m=>`🏅 ${esc(m.title)}${m.opens?' · נפתח פרס חדש בארון הגביעים':''}`).concat(f.length>3?[`ועוד ${f.length-3} מדליות בארון הגביעים`]:[]);
  const look=()=>({skin:ballById(S.look.ball).skin,field:S.look.field});

  function screen(tab='balls'){const o=own(),meds=medalsOf(S.stats),done=meds.filter(m=>m.done).length,prizes=BALLS.length+FIELDS.length-3,open=o.balls.size+o.fields.size-3-pending().length;
    /* one card: the artwork, and a dark plate with the live name and the state. Selected: gold glow + a check. Locked: the padlock and what opens it. */
    const item=(kind,x)=>{const has=shown(kind,x.id),on=(kind==='ball'?S.look.ball:S.look.field)===x.id;
      const state=on?`${ic('check',{size:15})}<span>נבחר</span>`:has?'<span>לבחירה</span>':`${ic('lock',{size:16})}<span><span class="sr">נעול: </span>${esc(askOf(kind,x.id))}</span>`;
      return `<button type="button" class="cab-item${on?' on':''}${has?'':' lock'}" data-kind="${kind}" data-id="${x.id}" aria-pressed="${on}"><span class="cab-art"><img src="${esc(asset(artPath(kind,x.id)))}" alt="" width="558" height="288" decoding="async"></span><span class="cab-plate">${on?`<span class="cab-tick" aria-hidden="true">${ic('check',{size:26})}</span>`:''}<strong>${has?esc(x.name):'???'}</strong><small>${state}</small></span></button>`};
    const body=tab==='balls'?`<div class="cab-grid">${BALLS.map(b=>item('ball',b)).join('')}</div>`
      :tab==='fields'?`<div class="cab-grid">${FIELDS.map(f=>item('field',f)).join('')}</div><p class="note">״לפי הקבוצה״: לכל קבוצה הלילה שלה, כמו קודם.</p>`
      :`<div class="cab-medals">${meds.map(m=>`<div class="medal${m.done?' done':''}"><span class="mk" aria-hidden="true">${m.done?'🏅':'○'}</span><div><strong>${esc(m.title)}</strong>${m.opens?`<small>פרס: ${m.done&&shown(m.opens.ball?'ball':'field',m.opens.ball||m.opens.field)?esc(prizeName(m)):'???'}</small>`:''}<i class="bar"><b style="width:${Math.round(m.pct*100)}%"></b></i></div><bdi class="cnt">${m.value}/${m.need}</bdi></div>`).join('')}</div>`;
    const head=top('ארון גביעים',true,`${done===1?'מדליה אחת':done+' מדליות'} מתוך ${meds.length} · ${open===1?'פרס אחד':open+' פרסים'} מתוך ${prizes}`).replace('<h1>ארון גביעים</h1>',`<h1><img class="cab-logo" src="${esc(asset('penalty-crest.webp'))}" alt="Penalty Hero" width="440" height="370"><span class="cab-ttl"><span class="lau" aria-hidden="true">${laurel({h:36})}</span><span>ארון גביעים</span><span class="lau" aria-hidden="true">${laurel({h:36})}</span></span></h1>`);
    show('cabinet',head+`<main class="body cab"><div class="tabs" role="tablist">${[['balls','כדורים'],['fields','אצטדיונים'],['medals','מדליות']].map(([k,l])=>`<button type="button" role="tab" class="chip${tab===k?' on':''}" data-tab="${k}" aria-selected="${tab===k}">${l}</button>`).join('')}</div>${body}</main>`,el=>{
      el.querySelector('[data-back]').onclick=intro;
      for(const b of el.querySelectorAll('[data-tab]'))b.onclick=()=>screen(b.dataset.tab);
      const wait=pending();if(wait.length&&!ov)reveal(wait,tab);
      for(const b of el.querySelectorAll('.cab-item'))b.onclick=()=>{if(b.classList.contains('lock')){const k=b.dataset.kind+':'+b.dataset.id;if(pending().includes(k))return reveal([k],tab);return C.toast('נפתח ב: '+(askOf(b.dataset.kind,b.dataset.id)||'—'))}if(b.dataset.kind==='ball')S.look.ball=b.dataset.id;else S.look.field=b.dataset.id;saveLook();const y=el.scrollTop;screen(tab);el.scrollTop=y};return()=>{closeOv()}})}
  /* ---- the reveal: the shadow turns into the prize, with light and confetti; one pop-up per new prize, told once ---- */
  let ov=null;
  const closeOv=()=>{if(ov){ov.remove();ov=null}};
  const CONF=['#f3cf72','#2ee07a','#ffffff','#e64b5b','#4aa8ff','#e8b84a'];
  function confetti(n=46){let h='';for(let i=0;i<n;i++){const r=Math.random,w=6+Math.floor(r()*6),hh=10+Math.floor(r()*9);
    h+=`<i style="left:${Math.floor(r()*98)}%;width:${w}px;height:${hh}px;background:${CONF[i%CONF.length]};border-radius:${['2px','50%','1px'][i%3]};--dx:${Math.floor(r()*140-70)}px;--d:${(1.45+r()*.6).toFixed(2)}s;--t:${(2.8+r()*1.6).toFixed(2)}s;--r:${Math.floor(r()*900-450)}deg"></i>`}return h}
  function reveal(keys,tab){const key=keys[0],[kind,id]=key.split(':'),x=kind==='ball'?ballById(id):fieldById(id);closeOv();
    ov=document.createElement('div');ov.className='reveal-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label','פרס חדש');
    ov.innerHTML=`<div class="rv-rays"></div><div class="rv-flash"></div><div class="rv-box"><span class="rv-tag">פרס חדש</span><div class="rv-card"><img src="${esc(asset(artPath(kind,id)))}" alt=""></div><div class="rv-h">נפתח!</div><div class="rv-n">${kind==='ball'?'כדור':'אצטדיון'} ${esc(x.name)}</div><div class="rv-s">${esc(askOf(kind,id))}</div>
      <div class="rv-btns"><button type="button" class="btn big" data-act="pick">${kind==='ball'?'בחר ככדור שלי':'בחר כאצטדיון שלי'}</button><button type="button" class="btn ghost" data-act="later">אחר כך</button></div></div><div class="rv-conf" aria-hidden="true">${confetti()}</div>`;
    document.body.appendChild(ov);try{audio?.unlock?.();audio?.win?.()}catch(e){}
    const next=pickIt=>{if(pickIt){if(kind==='ball')S.look.ball=id;else S.look.field=id;saveLook()}S.revealed=[...S.revealed,key];saveRevealed();closeOv();const rest=keys.slice(1);if(rest.length)reveal(rest,tab);else screen(tab)};
    ov.querySelector('[data-act=pick]').onclick=()=>next(true);ov.querySelector('[data-act=later]').onclick=()=>next(false);
    setTimeout(()=>ov&&ov.querySelector('[data-act=pick]')?.focus({preventScroll:true}),1900)}
  /** the stats were wiped: the medals can be earned and announced again */
  const reset=()=>{S.seen=[];store.set('seen','[]');S.revealed=[];saveRevealed();refreshLook()};
  return {screen,fresh,lines,look,refreshLook,reset,pending,shown}}
