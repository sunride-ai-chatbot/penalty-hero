// Coming back to a duel after leaving for another app or a refresh: what is kept on this phone, when it is still good, and the card on the home screen.
import {cleanResume} from '../net/protocol.js';
/** a duel or a room older than this is not offered again (the friend has long given up waiting) */
export const MAX_AGE=10*60*1000;
const CODE=/^[A-Z2-9]{6}$/;
export const wrap=(session,{rules,cat},now=Date.now())=>JSON.stringify({v:1,at:now,rules,cat,session});
export const wrapLobby=(code,now=Date.now())=>JSON.stringify({v:1,at:now,code});
const fresh=(o,now)=>o&&o.v===1&&Number.isFinite(o.at)&&now-o.at<=MAX_AGE&&now>=o.at-60000;
/** an open duel: only with the same rules and the same game data as the phone that saved it, or the kicks would not resolve the same */
export function readSession(raw,now=Date.now(),{rules,cat}={}){try{const o=JSON.parse(raw||'null');if(!fresh(o,now)||o.rules!==rules||o.cat!==cat)return null;const s=cleanResume(o.session);if(!s)return null;
  return {kind:'duel',at:o.at,session:s,code:s.code,host:s.host,peerName:s.peerName||'',team:s.mine==='a'?s.a.team:s.b.team,kicks:s.kicks.filter(k=>k.done).length}}catch(e){return null}}
/** a room I opened and am waiting in (the invitation may be on its way in another app) */
export function readLobby(raw,now=Date.now()){try{const o=JSON.parse(raw||'null');if(!fresh(o,now)||!CODE.test(String(o.code)))return null;return {kind:'lobby',at:o.at,code:o.code,host:true}}catch(e){return null}}
export const resumable=(rawSession,rawLobby,now,ctx)=>readSession(rawSession,now,ctx)||readLobby(rawLobby,now);

/** the card at the bottom of the home screen; the same look as the home-screen invitation */
export function offerResume({rs,onResume,onDrop,root=document.body}){
  const duel=rs.kind==='duel',who=duel?(rs.peerName||'חבר'):'';
  const el=document.createElement('div');el.className='a2hs resume';el.setAttribute('role','dialog');el.setAttribute('aria-label',duel?'דו־קרב פתוח':'החדר שלך פתוח');
  el.innerHTML=duel?`<p><strong>דו־קרב פתוח מול <bdi>${esc(who)}</bdi></strong><span>יצאת באמצע. אפשר לחזור לאותה בעיטה, כל עוד החבר ממשיך לחכות.</span></p>
      <div class="a2hs-row"><button type="button" class="chip on" data-go>חזור לדו־קרב</button><button type="button" class="link" data-drop>ויתור</button></div>`
    :`<p><strong>החדר שלך עדיין פתוח</strong><span>קוד החדר <bdi dir="ltr">${esc(rs.code)}</bdi>. חזור לחכות לחבר שהזמנת.</span></p>
      <div class="a2hs-row"><button type="button" class="chip on" data-go>חזור לחדר</button><button type="button" class="link" data-drop>סגור את החדר</button></div>`;
  const close=()=>el.remove();
  el.querySelector('[data-go]').onclick=()=>{close();onResume(rs)};el.querySelector('[data-drop]').onclick=()=>{close();onDrop(rs)};
  root.append(el);return {close,el}}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
