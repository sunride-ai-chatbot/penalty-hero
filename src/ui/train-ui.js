// Training: one place with three ways to practise (the daily practice, goalkeeper mode, the thirty scenarios).
// The rules are in core/scenarios.js and core/keeper.js; the runners are in game/solo.js and game/match.js. This file is the screens only.
import {esc} from './crest.js';
import {ic} from './icons.js';
import {runKeeper,runSeries} from '../game/solo.js';
import {runDuel} from '../game/match.js';
import {recordKeeper,recordScenario,scnStars,dayKey} from '../core/stats.js';
import {weatherOf} from '../core/weather.js';
import {KEEP_KICKS} from '../core/keeper.js';
import {SCENARIOS,CHAPTERS,MAX_STARS,ME,byId,inChapter,kindName,starsText,starsOfCount,starsOfDuel,presetDuel,duelOutcome,sidesFor,situationLine,conditionLine,tuned} from '../core/scenarios.js';

/** three stars, the ones earned lit */
export const starsHtml=(n,cls='')=>`<span class="stars ${cls}" role="img" aria-label="${n} כוכבים מתוך 3">${[0,1,2].map(i=>`<i class="${i<n?'on':''}">★</i>`).join('')}</span>`;
const NEED_NAME={kick:'שערים',keep:'הצלות'};

export function trainFeature(C){
  const {S,show,top,crestOf,toast,clubById,loadSquad,buildSide,similarOpponent,game,intro,saveStats,nameOrDefault,pickMine,practiceDone}=C;
  const KEEP_THEM={shot:72,keep:72};
  /** the two squads of my club and a club of the same strength, or null with a message when they cannot be loaded */
  async function squads(){const my=clubById(S.my);if(!my){pickMine();return null}const op=similarOpponent(S.my);
    try{const [sa,sb]=await Promise.all([loadSquad(my.id),loadSquad(op.id)]);return {A:buildSide(my,sa,{participant:nameOrDefault()}),B:buildSide(op,sb,{twin:op.id===my.id,participant:'המחשב'}),my,op}}
    catch(e){toast('לא הצלחנו לטעון את הסגלים. בדקו את החיבור.');return null}}

  /* ---------- the hub ---------- */
  /** the two ways in to the goalkeeper and the challenge: from the training hub, or from their own cards on the home ring; "back" goes where it came from */
  const leave=()=>S.via==='home'?intro():hub();
  function hub(){S.mode='prac';S.via='hub';const st=S.stats,doneToday=practiceDone(st,dayKey());
    const card=(go,icon,title,sub,state,off=false)=>`<button type="button" class="tcard" data-go="${go}"${off?' aria-disabled="true"':''}><span class="ico">${ic(icon,{size:32})}</span><span class="tx"><b>${title}</b><small>${sub}</small></span>${state?`<span class="st">${state}</span>`:''}</button>`;
    show('train',top('אימון',true,'שלוש דרכים להשתפר')+`<main class="body"><div class="tcards">
      ${card('prac','target','תרגול יומי','בעיטות למטרה בשער. סבב אחד ביום',doneToday?`${ic('check',{size:16})} הושלם היום`:`רצף: ${st.prac.streak}`,doneToday)}
      ${card('keep','ball','מלך השוערים',`${KEEP_KICKS} בעיטות של המחשב ואתה בשער. הסקאוט מגלה מה הם אוהבים`,st.keepRuns?`שיא: ${st.keepBest}`:'חדש')}
      ${card('scn','flame','האתגר',`${SCENARIOS.length} אתגרים עם שלושה כוכבים: מזג אוויר, הכרעות ושוער ענק`,`★ ${scnStars(st)}/${MAX_STARS}`)}
      </div></main>`,el=>{el.querySelector('[data-back]').onclick=intro;
      el.querySelector('.tcards').addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;const go=b.dataset.go;
        if(go==='prac'&&b.getAttribute('aria-disabled')==='true')return toast('התרגול היומי הושלם. חוזרים מחר');
        S.mode=go;pickMine()})})}

  /* ---------- goalkeeper mode ---------- */
  function keeper(){const my=clubById(S.my);if(!my)return pickMine();S.mode='keep';const st=S.stats;
    show('keep',top('מלך השוערים',true)+`<main class="body center"><div class="vs-one">${crestOf(my)}<strong>${esc(my.name)}</strong></div>
      <div class="card"><p class="big">${st.keepRuns?`השיא שלך: <b>${st.keepBest}</b> הצלות מתוך ${KEEP_KICKS}`:'עוד לא שמרת'}</p>
      <p class="note">המחשב בועט ${KEEP_KICKS} בעיטות ואתה בשער. לפני כל בעיטה גוררים את העיגול למקום שבו השוער יזנק ומשחררים.</p>
      <p class="note">הסקאוט אומר לאיזו פינה הבועט אוהב לכוון. הוא פונה לשם ברוב הבעיטות, אבל לא בכולן. כל הצלה היא נקודה. שלוש הצלות ומעלה זה סבב טוב.</p>
      <button type="button" class="btn big" id="go">התחל</button></div></main>`,el=>{
      el.querySelector('[data-back]').onclick=leave;
      el.querySelector('#go').onclick=async()=>{const b=el.querySelector('#go');b.disabled=true;b.textContent='טוען…';const sq=await squads();if(!sq){b.disabled=false;b.textContent='התחל';return}if(S.mode!=='keep')return;
        const A=tuned(sq.A,{shot:ME.shot,keep:ME.keep}),B=tuned(sq.B,KEEP_THEM);
        game({sides:{a:A,b:B},me:'a',first:'b',exit:leave,wx:weatherOf('clear'),runner:({arena,audio,hud,signal,wx})=>runKeeper({arena,audio,sides:{a:A,b:B},hud,signal,n:KEEP_KICKS,wx}),custom:{end(res){
          const record=recordKeeper(S.stats,res)&&res.saves>0;saveStats();const row=res.marks.map(v=>v===1?'🟩':v===2?'🟨':'⬛').join('');
          return {good:res.saves>=3,title:res.saves?`${res.saves} הצלות מתוך ${res.kicks}`:'בלי הצלות הפעם',lines:[row,record?'שיא חדש!':`השיא שלך: ${S.stats.keepBest}`,'🟩 הצלה · 🟨 החטיא לבד · ⬛ שער'],buttons:[['again','עוד סבב',keeper],['home','יציאה',leave,'ghost']]}}}})}})}

  /* ---------- the scenarios ---------- */
  function scenarios(){const my=clubById(S.my);if(!my)return pickMine();S.mode='scn';const st=S.stats;let n=0;
    const chapter=c=>`<section class="chapter"><h2>${esc(c.name)}<small>${esc(c.sub)}</small></h2><div class="lvls">${inChapter(c.id).map(s=>{n++;const k=st.scn[s.id]||0;
      return `<button type="button" class="lvl${k?' got':''}${k===3?' full':''}" data-id="${s.id}"><b class="n">${n}</b><span class="t">${esc(s.title)}</span>${starsHtml(k)}</button>`}).join('')}</div></section>`;
    show('scn',top('האתגר',true,`${scnStars(st)} מתוך ${MAX_STARS} כוכבים`)+`<main class="body">${CHAPTERS.map(chapter).join('')}</main>`,el=>{
      el.querySelector('[data-back]').onclick=leave;
      el.querySelector('.body').addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(b)brief(b.dataset.id)})})}

  function brief(id){const s=byId(id);if(!s)return scenarios();const k=S.stats.scn[s.id]||0,next=SCENARIOS[SCENARIOS.indexOf(s)+1];
    show('scn-brief',top(s.title,true,kindName(s))+`<main class="body center"><div class="card brief">
      <p class="story">${esc(s.story)}</p>
      <p class="sit"><small>המצב</small><strong>${esc(situationLine(s))}</strong></p>
      <p class="sit wx" data-id="${esc(s.wx)}"><small>תנאים</small><strong>${esc(conditionLine(s))}</strong></p>
      <ol class="rules" aria-label="איך מקבלים כוכבים">${starsText(s).map(r=>`<li>${starsHtml(r.stars)}<span>${esc(r.text)}</span></li>`).join('')}</ol>
      <p class="note">${k?`הכוכבים שלך כאן: ${starsHtml(k)}`:'עוד לא שיחקת באתגר הזה'}${s.kind==='keep'?' · הסקאוט מגלה לאיזו פינה כל בועט אוהב לכוון':''}</p>
      <button type="button" class="btn big" id="go">התחל</button></div></main>`,el=>{
      el.querySelector('[data-back]').onclick=scenarios;
      el.querySelector('#go').onclick=async()=>{const b=el.querySelector('#go');b.disabled=true;b.textContent='טוען…';const ok=await play(s);if(!ok){b.disabled=false;b.textContent='התחל'}}})}

  /** loads the squads and plays one scenario; false when it could not start */
  async function play(s){const sq=await squads();if(!sq)return false;const [A,B]=sidesFor(s,sq.A,sq.B),sides={a:A,b:B},wx=weatherOf(s.wx,true),next=SCENARIOS[SCENARIOS.indexOf(s)+1];
    const seed='sc:'+s.id+':'+Math.floor(Math.random()*2**32).toString(16);
    const runner=({arena,audio,hud,signal,wx:W})=>s.kind==='kick'?runSeries({arena,audio,sides,hud,signal,seed,n:s.n,label:s.title,hard:s.hard??null,wx:W})
      :s.kind==='keep'?runKeeper({arena,audio,sides,hud,signal,seed,n:s.n,label:s.title,wx:W})
      :(()=>{let saves=0;const h={...hud,last:x=>{hud.last&&hud.last(x);if(!x.iKick&&x.result.how==='save')saves++}};
        return runDuel({arena,audio,sides,me:'a',first:s.first,hud:h,signal,wx:W,preset:presetDuel(s)}).then(r=>({...r,saves}))})();
    game({sides,me:'a',first:s.kind==='duel'?s.first:s.kind==='keep'?'b':'a',exit:scenarios,wx,runner,custom:{end(res){
      const duel=s.kind==='duel'?duelOutcome(s,res.duel):null;
      const stars=duel?starsOfDuel(s,{...duel,saves:res.saves}):starsOfCount(s.need,s.kind==='kick'?res.goals:res.saves);
      const rec=recordScenario(S.stats,s.id,stars);saveStats();
      const detail=duel?(duel.won?`ניצחת בדו־קרב${duel.misses?` · החטאת ${duel.misses}`:' · בלי להחטיא'}`:'הפסדת בדו־קרב')
        :`${s.kind==='kick'?res.goals:res.saves} ${NEED_NAME[s.kind]} מתוך ${s.n}`;
      const lines=[starsHtml(stars,'big'),esc(detail)];
      if(rec.gained)lines.push(rec.first?`זכית ב־${rec.gained===1?'כוכב':rec.gained+' כוכבים'}`:`עוד ${rec.gained===1?'כוכב':rec.gained+' כוכבים'} לשיא שלך`);
      if(stars<3)lines.push('הכוכב הבא: '+esc(starsText(s)[stars].text));
      return {good:stars>0,title:stars?'עברת את האתגר':'לא הפעם',lines,buttons:[['again','עוד ניסיון',()=>play(s)],...(stars>0&&next?[['next','האתגר הבא',()=>brief(next.id),'alt']]:[]),['home','רשימת האתגרים',scenarios,'ghost']]}}}});
    return true}

  return {hub,keeper,scenarios,brief};
}
