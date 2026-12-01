// "Add to the home screen": on an iPhone the game kept inside Safari can lose what it remembers after a week of not opening it,
// and a game on the home screen opens full screen without the address bar. This asks once, kindly, after the player has played a bit.
export const MAX_ASKS=3,GAP_DAYS=10,MIN_PLAYS=3;
/** how many games and sessions the player has finished, in any mode */
export const plays=st=>(st.played||0)+(st.pracRuns||0)+(st.survRuns||0)+(st.tourPlayed||0)+(st.cupPlayed||0)+((st.daily&&st.daily.total)||0);
export const isIOS=ua=>/iPhone|iPad|iPod/.test(ua||'');
export function parseAsk(raw){try{const o=JSON.parse(raw||'null');return {n:Math.max(0,Math.floor(+o?.n)||0),at:Math.max(0,+o?.at||0),done:!!o?.done}}catch(e){return {n:0,at:0,done:false}}}
/** should the invitation show now? Only in Safari on an iPhone or iPad, only when the game is not already on the home screen */
export function shouldAsk({ua,standalone,stats,ask,now}){
  if(standalone||!isIOS(ua)||/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua||''))return false;
  if(ask.done||ask.n>=MAX_ASKS)return false;if(plays(stats)<MIN_PLAYS)return false;
  return !ask.at||now-ask.at>=GAP_DAYS*864e5}
export const isStandalone=()=>{try{return !!(navigator.standalone||(matchMedia&&matchMedia('(display-mode: standalone)').matches))}catch(e){return false}};

/** the little card at the bottom of the home screen; resolves when it is gone */
export function offerInstall({root,store,stats,now=Date.now(),ua=navigator.userAgent,standalone=isStandalone()}){
  const ask=parseAsk(store.get('a2hs'));if(!shouldAsk({ua,standalone,stats,ask,now}))return null;
  const save=o=>store.set('a2hs',JSON.stringify({...ask,...o}));save({n:ask.n+1,at:now});
  const el=document.createElement('div');el.className='a2hs';el.setAttribute('role','dialog');el.setAttribute('aria-label','הוספה למסך הבית');
  el.innerHTML=`<p><strong>המשחק על מסך הבית</strong><span>נפתח במסך מלא, בלי סרגל הכתובת, וההתקדמות שלך נשמרת יותר טוב.</span></p>
    <ol hidden><li>לחץ על כפתור השיתוף <span aria-hidden="true">⬆︎</span> בתחתית הדפדפן</li><li>בחר <strong>הוסף למסך הבית</strong></li><li>לחץ <strong>הוסף</strong></li></ol>
    <div class="a2hs-row"><button type="button" class="chip on" data-how>איך עושים את זה?</button><button type="button" class="link" data-no>לא עכשיו</button><button type="button" class="link" data-never>לא להציג שוב</button></div>`;
  const close=()=>el.remove();
  el.querySelector('[data-how]').onclick=e=>{const ol=el.querySelector('ol');ol.hidden=!ol.hidden;e.currentTarget.textContent=ol.hidden?'איך עושים את זה?':'הבנתי'; if(ol.hidden)close()};
  el.querySelector('[data-no]').onclick=close;
  el.querySelector('[data-never]').onclick=()=>{save({done:true});close()};
  (root||document.body).append(el);return {close,el}}
