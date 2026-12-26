// The sticker album: one sticker for every club the player has beaten, by league. Beating a club (a game against the computer, a challenge) puts its crest in.
import {albumOf} from '../core/progress.js';
import {clubCrest,esc} from './crest.js';
export function albumFeature(C){const {S,show,top,intro,clubById,catalog,back}=C;
  function screen(open=null){const cat=catalog(),rows=albumOf(S.stats,cat),have=Object.keys(S.stats.album).filter(id=>clubById(id)).length,total=Object.keys(cat.clubs).length;
    const byCountry=cat.countries.filter(c=>!c.cup).map(c=>({c,leagues:rows.filter(r=>r.country.id===c.id)})).filter(x=>x.leagues.length);
    const sec=({c,leagues})=>{const h=leagues.reduce((n,l)=>n+l.have,0),t=leagues.reduce((n,l)=>n+l.total,0);
      return `<section class="al-country${open===c.id?' open':''}" data-c="${esc(c.id)}"><button type="button" class="al-head" aria-expanded="${open===c.id}"><b>${esc(c.name)}</b><span class="al-n">${h}/${t}</span><i class="al-bar" aria-hidden="true"><u style="width:${Math.round(h/Math.max(1,t)*100)}%"></u></i></button>
        <div class="al-body">${open===c.id?leagues.map(({league:l,have:lh,total:lt,done})=>`<h3 class="${done?'done':''}">${esc(l.name)} <bdi>${lh}/${lt}</bdi>${done?' <span class="al-gold">הליגה הושלמה</span>':''}</h3><div class="al-grid">${l.clubs.map(id=>{const k=clubById(id);if(!k)return '';const got=!!S.stats.album[id];
          return `<div class="stk${got?' got':''}" role="img" aria-label="${esc(k.name)}${got?'':' · עוד לא ניצחת'}"><span class="stk-c">${clubCrest(k)}</span><small>${esc(k.short||k.name)}</small></div>`}).join('')}</div>`).join(''):''}</div></section>`};
    show('album',top('אלבום מדבקות',true,`${have} מתוך ${total} קבוצות`)+`<main class="body"><p class="lead">מנצחים קבוצה, מקבלים את הסמל שלה. עם ${total} קבוצות יש סיבה לשחק גם מול מי שלא בחרת.</p><div class="al-list">${byCountry.map(sec).join('')}</div></main>`,el=>{
      el.querySelector('[data-back]').onclick=back||intro;
      el.querySelector('.al-list').addEventListener('click',e=>{const h=e.target.closest('.al-head');if(!h)return;const id=h.closest('.al-country').dataset.c;const y=el.scrollTop;screen(open===id?null:id);el.scrollTop=y})})}
  return {screen}}
