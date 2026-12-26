// The trophy cabinet: medals for what the player has done, and the balls and stadiums some of them open. The choice is kept on the phone.
import {revealArt,ballPercent,confettiHtml,sparklesHtml} from './reveal-fx.js';
import {fieldWeather} from '../core/weather.js';
import {BALLS,FIELDS,medalsOf,ownedOf,askOf,prizeName,freshMedals,ballById,fieldById,parseLook,parseSeen,pendingPrizes,parseRevealed} from '../core/rewards.js';
import {esc} from './crest.js';
import {ic} from './icons.js';

/** The card artwork: assets/cabinet/{balls,stadiums}/<id>.webp, one file per real item id (rewards.js). These are preview pictures for the
 *  cards only; the duel itself is still painted by the 3D scene from the ball skin colours and the stadium id, exactly as before. */
const ART={ball:'cabinet/balls/',field:'cabinet/stadiums/'};
export const artPath=(kind,id)=>ART[kind]+id+'.webp';
/** The medal artwork (assets/cabinet/medals): one badge per medal; medals of the same family share a picture. */
export const BADGE_OF={run8:'run5',streak5:'streak3',prac7:'prac3',sniper:'wins25',sniper10:'wins25',keep3:'saves10',keep5:'saves30',keep6:'shutout3',scn10:'prac3',scn30:'daily5',scn60:'cup1',scn90:'champion',chest7:'daily7',chest30:'daily10'};
export const badgeKey=id=>BADGE_OF[id]||id;
export const badgePath=id=>'cabinet/medals/b-'+badgeKey(id)+'.webp';
/* the gold medal with a check, and the tab icons; the gradients are defined once, in a hidden sheet at the top of the list */
const SHEET='<svg class="md-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs><radialGradient id="mdCoin" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#fff6c2"/><stop offset=".45" stop-color="#f6c533"/><stop offset="1" stop-color="#b9780d"/></radialGradient><linearGradient id="mdBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b79e6"/><stop offset="1" stop-color="#143a8f"/></linearGradient><linearGradient id="mdRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff4a5c"/><stop offset="1" stop-color="#a3121f"/></linearGradient></defs></svg>';
const DONE_SVG='<svg viewBox="0 0 34 54" width="34" height="54" focusable="false"><path d="M3 0h10l9 24H12z" fill="url(#mdBlue)"/><path d="M31 0H21l-9 24h10z" fill="url(#mdRed)"/><path d="M13 0h8l-5 13z" fill="#fff" opacity=".92"/><circle cx="17" cy="38" r="15" fill="url(#mdCoin)" stroke="#8a5a08" stroke-width="1.6"/><circle cx="17" cy="38" r="11.6" fill="none" stroke="#fff3b0" stroke-opacity=".7" stroke-width="1"/><path d="M10.4 38.4l4.6 4.8 8.8-10.6" fill="none" stroke="#15100a" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const TAB_ICON={
  balls:'<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10.4" fill="#f6f6f0" stroke="#1d1d1d" stroke-width="1.3"/><path d="M12 7.2l3.6 2.6-1.4 4.3H9.8L8.4 9.8z" fill="#171717"/><path d="M12 7.2V2M15.6 9.8L21 8M14.2 14.1l3.2 4.8M9.8 14.1l-3.2 4.8M8.4 9.8L3 8" fill="none" stroke="#1d1d1d" stroke-width="1.2"/></svg>',
  fields:'<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false"><ellipse cx="12" cy="8" rx="9.6" ry="3.3" fill="none" stroke="#eef2f8" stroke-width="1.6"/><path d="M2.4 8v7.6c0 1.8 4.3 3.2 9.6 3.2s9.6-1.4 9.6-3.2V8" fill="none" stroke="#eef2f8" stroke-width="1.6"/><path d="M6 10.6v7M9.6 11.4v7.4M14.4 11.4v7.4M18 10.6v7" stroke="#eef2f8" stroke-width="1.2" fill="none"/></svg>',
  medals:'<svg viewBox="0 0 24 24" width="27" height="27" aria-hidden="true" focusable="false"><path d="M7 1.8l4.2 7.4M17 1.8l-4.2 7.4" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><circle cx="12" cy="15.6" r="6.4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.1 15.7l2.2 2.3 3.9-4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'};

export function cabinetFeature(C){const {S,show,top,store,intro,audio,asset=p=>p}=C;
  const own=()=>ownedOf(S.stats);
  S.look=parseLook(store.get('look'),own());S.seen=parseSeen(store.get('seen'));
  /* a medal is news only when a game earns it. What the player had already earned when the app opened (old games, or medals that are new in
     this version and that old games already completed) is known: it is in the cabinet, and is never announced at the end of some other game. */
  {const known=freshMedals(S.stats,S.seen);if(known.length){S.seen=[...S.seen,...known.map(m=>m.id)];store.set('seen',JSON.stringify(S.seen))}}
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
  const lines=f=>f.slice(0,3).map(m=>`מדליה: ${esc(m.title)}${m.opens?' · נפתח פרס חדש בארון הגביעים':''}`).concat(f.length>3?[`ועוד ${f.length-3} מדליות בארון הגביעים`]:[]);
  /** the medals a game has just earned, as rows of the same look as the cabinet's (the prize itself is not named: it is shown in the cabinet) */
  const rows=f=>!f.length?'':SHEET+`<div class="res-medals">${f.slice(0,3).map(m=>`<div class="medal done res-medal unlock" role="group" aria-label="מדליה חדשה: ${esc(m.title)}"><img class="mcap" src="${esc(asset(badgePath(m.id)))}" alt="" width="244" height="170" decoding="async"><div class="mbody"><div class="mtx"><small class="new">מדליה חדשה</small><strong>${esc(m.title)}</strong>${m.opens?'<small>נפתח פרס חדש בארון הגביעים</small>':''}</div></div><span class="mst" aria-hidden="true">${DONE_SVG}</span></div>`).join('')}${f.length>3?`<p class="res-more">ועוד ${f.length-3} מדליות בארון הגביעים</p>`:''}</div>`;
  const look=()=>({skin:ballById(S.look.ball).skin,field:S.look.field});

  function screen(tab='balls'){const o=own(),meds=medalsOf(S.stats),done=meds.filter(m=>m.done).length,prizes=BALLS.length+FIELDS.length-3,open=o.balls.size+o.fields.size-3-pending().length;
    /* one card: the artwork, and a dark plate with the live name and the state. Selected: gold glow + a check. Locked: the padlock and what opens it. */
    const item=(kind,x)=>{const has=shown(kind,x.id),on=(kind==='ball'?S.look.ball:S.look.field)===x.id;
      const state=on?`${ic('check',{size:15})}<span>נבחר</span>`:has?'<span>לבחירה</span>':`${ic('lock',{size:16})}<span><span class="sr">נעול: </span>${esc(askOf(kind,x.id))}</span>`;
      return `<button type="button" class="cab-item${on?' on':''}${has?'':' lock'}" data-kind="${kind}" data-id="${x.id}" aria-pressed="${on}"><span class="cab-art"><img src="${esc(asset(artPath(kind,x.id)))}" alt="" width="558" height="288" decoding="async"></span><span class="cab-plate">${on?`<span class="cab-tick" aria-hidden="true">${ic('check',{size:26})}</span>`:''}<strong>${has?esc(kind==='field'?x.title:x.name):'???'}</strong><small>${state}</small>${kind==='field'&&has&&fieldWeather(x.id).tip?`<em class="fx">${esc(fieldWeather(x.id).tip)}</em>`:''}</span></button>`};
    const pct=m=>Math.round(m.pct*100);
    const row=m=>{const pr=m.opens?`<small>פרס: ${m.done&&shown(m.opens.ball?'ball':'field',m.opens.ball||m.opens.field)?esc(prizeName(m)):'???'}</small>`:'';
      return `<div class="medal${m.done?' done':''}" role="group" aria-label="${esc(m.title)}: ${m.done?'הושלם':m.value+' מתוך '+m.need}"><img class="mcap" src="${esc(asset(badgePath(m.id)))}" alt="" width="244" height="170" loading="lazy" decoding="async"><div class="mbody"><div class="mtop"><bdi class="cnt">${m.value}/${m.need}</bdi><div class="mtx"><strong>${esc(m.title)}</strong>${pr}</div></div><div class="mbar" role="progressbar" aria-label="${esc(m.title)}" aria-valuemin="0" aria-valuemax="${m.need}" aria-valuenow="${m.value}"><b style="--p:${pct(m)}%"></b></div></div><span class="mst" aria-hidden="true">${m.done?DONE_SVG:'<i class="ring"></i>'}</span></div>`};
    const body=tab==='balls'?`<div class="cab-grid">${BALLS.map(b=>item('ball',b)).join('')}</div>`
      :tab==='fields'?`<div class="cab-grid">${FIELDS.map(f=>item('field',f)).join('')}</div><p class="note">״מגרש הקבוצה״: לכל קבוצה הלילה שלה, כמו קודם.</p>`
      :`${SHEET}<div class="cab-medals">${meds.map(row).join('')}</div>`;
    const sub=`${done===1?'מדליה אחת':done+' מדליות'} מתוך ${meds.length} <i class="dotsep" aria-hidden="true">•</i> ${open===1?'פרס אחד':open+' פרסים'} מתוך ${prizes}`;
    const mid=`<img class="cab-logo" src="${esc(asset('cabinet/medals/logo.webp'))}" alt="Penalty Hero" width="420" height="425"><div class="cab-plate"><h1><span>ארון גביעים</span></h1></div><p class="cab-sub">${sub}</p><div class="cab-case" aria-hidden="true"><i class="dome l"></i><i class="dome r"></i><img class="cab-show" src="${esc(asset('cabinet/medals/showcase.webp'))}" alt="" width="888" height="188" decoding="async"></div>`;
    const head=top('ארון גביעים',true,sub).replace('<header class="top">','<header class="top cabh">').replace(/<div><h1>[\s\S]*?<\/div>/,mid);
    const tabs=[['balls','כדורים'],['fields','אצטדיונים'],['medals','מדליות']].map(([k,l])=>`<button type="button" role="tab" class="chip${tab===k?' on':''}" data-tab="${k}" aria-selected="${tab===k}">${TAB_ICON[k]}<span>${l}</span></button>`).join('');
    show('cabinet',head+`<main class="body cab"><div class="tabs" role="tablist">${tabs}</div>${body}<div class="cab-end" aria-hidden="true"></div></main>`,el=>{
      el.querySelector('[data-back]').onclick=intro;
      for(const b of el.querySelectorAll('[data-tab]'))b.onclick=()=>screen(b.dataset.tab);
      let io=null;const rows=el.querySelectorAll('.medal');   /* the bars fill, and shine once, when their row comes into view: no animation runs off screen */
      if(rows.length&&'IntersectionObserver' in window){io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){e.target.classList.add('vis');io.unobserve(e.target)}},{root:el,rootMargin:'0px 0px -4% 0px',threshold:.05});rows.forEach(r=>io.observe(r))}else rows.forEach(r=>r.classList.add('vis'));
      const wait=pending();if(wait.length&&!ov)reveal(wait,tab);
      for(const b of el.querySelectorAll('.cab-item'))b.onclick=()=>{if(b.classList.contains('lock')){const k=b.dataset.kind+':'+b.dataset.id;if(pending().includes(k))return reveal([k],tab);return C.toast('נפתח ב: '+(askOf(b.dataset.kind,b.dataset.id)||'—'))}if(b.dataset.kind==='ball')S.look.ball=b.dataset.id;else S.look.field=b.dataset.id;saveLook();const y=el.scrollTop;screen(tab);el.scrollTop=y};return()=>{closeOv();io&&io.disconnect()}})}
  /* ---- the reveal: the shadow turns into the prize, with light and confetti; one pop-up per new prize, told once ---- */
  let ov=null;
  const closeOv=()=>{if(ov){ov.remove();ov=null}};
  /** the prize reveal: the shadow lights up and, for a ball, the ball rolls out of the picture towards the player, over the frame's edge, to the foreground; confetti from two cannons */
  const preload=src=>new Promise(r=>{const i=new Image();i.onload=i.onerror=()=>r();i.src=src;setTimeout(r,1400)});
  let revealing=false;
  async function reveal(keys,tab){if(revealing)return;const key=keys[0],[kind,id]=key.split(':'),x=kind==='ball'?ballById(id):fieldById(id);closeOv();revealing=true;
    const art=kind==='ball'?revealArt(id,asset):null,pc=art?ballPercent(id):null;
    try{if(art)await Promise.all([preload(art.bg),preload(art.ball)])}finally{revealing=false}
    if(art&&!document.querySelector('#app[data-screen=cabinet]'))return;   /* the player left while the pictures were loading */
    ov=document.createElement('div');ov.className='reveal-ov'+(art?' has-ball':'');ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label','פרס חדש');
    const stage=art?`<div class="rv-stage" style="--ar:${pc.aspect}"><div class="rv-card"><img src="${esc(art.bg)}" alt=""></div><div class="rv-roll" style="--bl:${pc.left}%;--bt:${pc.top}%;--bw:${pc.width}%"><img class="rv-ball" src="${esc(art.ball)}" alt=""><i class="rv-gs"></i></div></div>`
      :`<div class="rv-stage"><div class="rv-card"><img src="${esc(asset(artPath(kind,id)))}" alt=""></div></div>`;
    ov.innerHTML=`<div class="rv-rays"></div><div class="rv-flash"></div><div class="rv-box"><span class="rv-tag">פרס חדש</span>${stage}<div class="rv-h">נפתח!</div><div class="rv-n">${kind==='ball'?'כדור '+esc(x.name):esc(x.title)}</div><div class="rv-s">${esc(askOf(kind,id))}</div>
      <div class="rv-btns"><button type="button" class="btn big" data-act="pick">${kind==='ball'?'בחר ככדור שלי':'בחר כאצטדיון שלי'}</button><button type="button" class="btn ghost" data-act="later">אחר כך</button></div></div><div class="rv-spark" aria-hidden="true">${sparklesHtml()}</div><div class="rv-conf" aria-hidden="true">${confettiHtml()}</div>`;
    document.body.appendChild(ov);try{audio?.unlock?.();audio?.win?.()}catch(e){}
    if(art){   /* where the ball ends up: centred, a little larger, its lower part over the frame's lower edge; the space is made under the picture */
      const st=ov.querySelector('.rv-stage'),roll=ov.querySelector('.rv-roll'),sw=st.offsetWidth,sh=st.offsetHeight,D=roll.offsetWidth,rs=Math.min(1.34,sw*.64/D),Df=D*rs,
        cx0=roll.offsetLeft+D/2,cy0=roll.offsetTop+D/2,cy1=sh-.1*Df;
      roll.style.setProperty('--rx',(sw/2-cx0).toFixed(1)+'px');roll.style.setProperty('--ry',(cy1-cy0).toFixed(1)+'px');roll.style.setProperty('--rs',rs.toFixed(3));
      st.style.marginBottom=Math.round(cy1+Df/2-sh+4)+'px'}
    const next=pickIt=>{if(pickIt){if(kind==='ball')S.look.ball=id;else S.look.field=id;saveLook()}S.revealed=[...S.revealed,key];saveRevealed();closeOv();const rest=keys.slice(1);if(rest.length)reveal(rest,tab);else screen(tab)};
    ov.querySelector('[data-act=pick]').onclick=()=>next(true);ov.querySelector('[data-act=later]').onclick=()=>next(false);
    setTimeout(()=>ov&&ov.querySelector('[data-act=pick]')?.focus({preventScroll:true}),2700)}
  /** the stats were wiped: the medals can be earned and announced again */
  const reset=()=>{S.seen=[];store.set('seen','[]');S.revealed=[];saveRevealed();refreshLook()};
  return {screen,fresh,lines,rows,look,refreshLook,reset,pending,shown}}
