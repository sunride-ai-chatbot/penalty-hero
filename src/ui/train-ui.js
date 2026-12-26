// Training: one place with three ways to practise (the daily practice, goalkeeper mode, the challenge: a journey of ten stages).
// The rules are in core/scenarios.js and core/keeper.js; the runners are in game/solo.js and game/match.js. This file is the screens only.
import {kickMarks} from './gold-icons.js';
import {esc,flagSVG} from './crest.js';
import {ic} from './icons.js';
import {runKeeper,runSeries} from '../game/solo.js';
import {runDuel} from '../game/match.js';
import {openFinale} from './finale-ui.js';
import {recordKeeper,recordScenario,dayKey} from '../core/stats.js';
import {weatherOf} from '../core/weather.js';
import {KEEP_KICKS} from '../core/keeper.js';
import {STAGES,PASS,stageById,stageIndex,starsIn,passedIn,stageDone,stageOpen,stageState,stagesDone,levelOpen,levelState,starsOfStage,nextStage,stageSummary} from '../core/campaign.js';
import {SCENARIOS,CHAPTERS,ME,byId,inChapter,kindName,starsText,starsOfCount,starsOfDuel,presetDuel,duelOutcome,sidesFor,situationLine,conditionLine,tuned} from '../core/scenarios.js';

/** three stars, the ones earned lit */
export const starsHtml=(n,cls='')=>`<span class="stars ${cls}" role="img" aria-label="${n} כוכבים מתוך 3">${[0,1,2].map(i=>`<i class="${i<n?'on':''}">★</i>`).join('')}</span>`;
const NEED_NAME={kick:'שערים',keep:'הצלות'};

export function trainFeature(C){
  const {S,show,top,crestOf,toast,clubById,loadSquad,buildSide,similarOpponent,game,intro,saveStats,nameOrDefault,pickMine,practiceDone,pickIn,catalog,store,asset,debug}=C;
  const KEEP_THEM={shot:72,keep:72};
  /** the two squads of my club and a club of the same strength, or null with a message when they cannot be loaded */
  async function squads(){const my=clubById(S.my);if(!my){pickMine();return null}const op=similarOpponent(S.my);
    try{const [sa,sb]=await Promise.all([loadSquad(my.id),loadSquad(op.id)]);return {A:buildSide(my,sa,{participant:nameOrDefault()}),B:buildSide(op,sb,{twin:op.id===my.id,participant:'המחשב'}),my,op}}
    catch(e){toast('לא הצלחנו לטעון את הסגלים. בדקו את החיבור.');return null}}

  /* ---------- the hub ---------- */
  /** the two ways in to the goalkeeper and the challenge: from the training hub, or from their own cards on the home ring; "back" goes where it came from */
  const leave=()=>S.via==='home'?intro():hub();
  function hub(){S.mode='prac';S.via='hub';const st=S.stats,doneToday=practiceDone(st,dayKey());
    const card=(go,title,sub,state,off=false)=>`<button type="button" class="tcard" data-go="${go}"${off?' aria-disabled="true"':''}><img class="bg" src="${asset('hub/'+go+'.webp')}" alt="" width="720" height="360" decoding="async"><span class="scrim"></span>${state?`<span class="st">${state}</span>`:''}<span class="tx"><b>${title}</b><small>${sub}</small></span></button>`;
    show('train',top('אימון',true,'שלוש דרכים להשתפר')+`<main class="body"><div class="tcards">
      ${card('prac','תרגול יומי','בעיטות למטרה בשער. סבב אחד ביום',doneToday?`${ic('check',{size:16})} הושלם היום`:`רצף: ${st.prac.streak}`,doneToday)}
      ${card('keep','מלך השוערים',`${KEEP_KICKS} בעיטות של המחשב ואתה בשער. מנחשים לאן כל אחד יבעט`,st.keepRuns?`שיא: ${st.keepBest}`:'חדש')}
      ${card('scn','האתגר',`עשר מדינות, שלושים אתגרים בכל אחת. שני כוכבים פותחים את הבא`,`${stagesDone(st)}/${STAGES.length}`)}
      </div></main>`,el=>{el.querySelector('[data-back]').onclick=intro;
      el.querySelector('.tcards').addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;const go=b.dataset.go;
        if(go==='prac'&&b.getAttribute('aria-disabled')==='true')return toast('התרגול היומי הושלם. חוזרים מחר');
        if(go==='scn'){S.mode='scn';return campaign()}
        S.mode=go;pickMine()})})}

  /* ---------- goalkeeper mode ---------- */
  function keeper(){const my=clubById(S.my);if(!my)return pickMine();S.mode='keep';const st=S.stats;
    show('keep',top('מלך השוערים',true)+`<main class="body center"><div class="vs-one">${crestOf(my)}<strong>${esc(my.name)}</strong></div>
      <div class="card"><p class="big">${st.keepRuns?`השיא שלך: <b>${st.keepBest}</b> הצלות מתוך ${KEEP_KICKS}`:'עוד לא שמרת'}</p>
      <p class="note">המחשב בועט ${KEEP_KICKS} בעיטות ואתה בשער. לפני כל בעיטה גוררים את העיגול למקום שבו השוער יזנק ומשחררים.</p>
      <p class="note">כל בועט נוטה לפינה אחת שהוא אוהב, אבל לא בכל בעיטה. מי שמבחין בזה מציל יותר. כל הצלה היא נקודה. שלוש הצלות ומעלה זה סבב טוב.</p>
      <button type="button" class="btn big" id="go">התחל</button></div></main>`,el=>{
      el.querySelector('[data-back]').onclick=leave;
      el.querySelector('#go').onclick=async()=>{const b=el.querySelector('#go');b.disabled=true;b.textContent='טוען…';const sq=await squads();if(!sq){b.disabled=false;b.textContent='התחל';return}if(S.mode!=='keep')return;
        const A=tuned(sq.A,{shot:ME.shot,keep:ME.keep}),B=tuned(sq.B,KEEP_THEM);
        game({sides:{a:A,b:B},me:'a',first:'b',exit:leave,wx:weatherOf('clear'),runner:({arena,audio,hud,signal,wx})=>runKeeper({arena,audio,sides:{a:A,b:B},hud,signal,n:KEEP_KICKS,wx}),custom:{end(res){
          const record=recordKeeper(S.stats,res)&&res.saves>0;saveStats();const row=kickMarks(res.marks.map(v=>v===1?'g':v===2?'y':'k'));
          return {good:res.saves>=3,title:res.saves?`${res.saves} הצלות מתוך ${res.kicks}`:'בלי הצלות הפעם',lines:[row,record?'שיא חדש!':`השיא שלך: ${S.stats.keepBest}`,'<span class="mkrow"><i class="mk g"></i></span> הצלה · <span class="mkrow"><i class="mk y"></i></span> החטיא לבד · <span class="mkrow"><i class="mk k"></i></span> שער'],buttons:[['again','עוד סבב',keeper],['home','יציאה',leave,'ghost']]}}}})}})}

  /* ---------- the challenge: a journey of ten stages (nine countries, then the Champions League), thirty challenges in each ---------- */
  const stageTitle=id=>id==='cl'?'ליגת האלופות':(catalog().countries.find(c=>c.id===id)?.name||id);
  const readClubs=()=>{try{const o=JSON.parse(store.get('campClubs','{}'));return o&&typeof o==='object'?o:{}}catch(e){return {}}};
  const saveClub=(stage,club)=>store.set('campClubs',JSON.stringify({...readClubs(),[stage]:club}));
  /** the picture of a challenge: assets/challenges/<id>.webp, a square picture of the scene (cut from the sheets the artist generated) */
  /** the finale of a country: the popup with the confetti, the score out of the best possible and the share button */
  const finale=stage=>openFinale({stats:S.stats,stage,title:stageTitle(stage),name:S.name||'',clubName:clubById(S.my)?.name||'',asset,debug});
  const pic=(id,cls='pic')=>`<img class="${cls}" src="${asset('challenges/'+id+'.webp')}" alt="" loading="lazy" decoding="async" width="377" height="377">`;
  const LOCKED_LEVEL='עוברים את האתגר הקודם בשני כוכבים כדי לפתוח אותו';

  /** the map: ten stages, only the first one open at the start; a locked one is grey, a finished one has a green V */
  /** a postcard for each stage (assets/journey), and the passport: a round stamp per country that has its V */
  const POST={il:'tel-aviv',en:'london',es:'madrid',it:'rome',de:'berlin',fr:'paris',nl:'amsterdam',pt:'lisbon',be:'brussels',cl:'champions'};
  const passport=st=>`<div class="passport" role="img" aria-label="דרכון: ${stagesDone(st)} חותמות מתוך ${STAGES.length}">${STAGES.map(g=>{const d=stageDone(st,g.id);return `<span class="stamp${d?' on':''}"><span class="flg">${flagSVG(g.id)}</span>${d?'<i aria-hidden="true">✓</i>':''}</span>`}).join('')}</div>`;
  function campaign(){S.mode='scn';S.stage=null;const st=S.stats;
    const cards=STAGES.map((g,i)=>{const state=stageState(st,g.id),n=passedIn(st,g.id),name=stageTitle(g.id),
        sub=state==='locked'?(g.id==='cl'?'נפתחת אחרי כל תשע המדינות':`נפתחת אחרי ${stageTitle(STAGES[i-1].id)}`):`${n} מתוך ${SCENARIOS.length}`;
      return `<button type="button" class="stg ${state}" data-stage="${g.id}"${state==='locked'?' aria-disabled="true"':''} aria-label="${esc(name)} · ${state==='done'?'הושלמה':state==='locked'?'נעולה':esc(sub)}"><span class="pcard"><img src="${asset('journey/'+POST[g.id]+'.webp')}" alt="" width="900" height="900" loading="lazy" decoding="async"></span><span class="flg">${flagSVG(g.id)}</span><b>${esc(name)}</b><small>${esc(sub)}</small>${state==='done'?'<span class="vmark" aria-hidden="true">✓</span>':state==='locked'?`<span class="lk" aria-hidden="true">${ic('lock',{size:22})}</span>`:''}<i class="bar"><u style="width:${Math.round(n/SCENARIOS.length*100)}%"></u></i></button>`}).join('');
    show('camp',top('האתגר',true,`${stagesDone(st)} מתוך ${STAGES.length} שלבים עם V`)+`<main class="body"><p class="lead">שלושים אתגרים בכל מדינה. שני כוכבים פותחים את האתגר הבא, ושלושים אתגרים שעברת מביאים V ירוק ופותחים את המדינה הבאה. ליגת האלופות מחכה בסוף.</p>${passport(st)}<div class="stages">${cards}</div></main>`,el=>{
      el.querySelector('[data-back]').onclick=leave;
      el.querySelector('.stages').addEventListener('click',e=>{const b=e.target.closest('[data-stage]');if(!b)return;const id=b.dataset.stage;
        if(!stageOpen(S.stats,id))return toast(id==='cl'?'ליגת האלופות נפתחת אחרי V בכל תשע המדינות':`צריך V ב${stageTitle(STAGES[stageIndex(id)-1].id)} כדי לפתוח את ${stageTitle(id)}`);
        enterStage(id)})})}

  /** into a stage: with the club that was used there, or with a new choice among the clubs of its top league (one club is enough for the whole country) */
  function enterStage(id){const g=stageById(id);if(!g||!stageOpen(S.stats,id))return campaign();S.stage=id;
    const league=catalog().countries.find(c=>c.id===id)?.leagues.find(l=>l.id===g.league),saved=readClubs()[id];
    if(saved&&league?.clubs.includes(saved)&&clubById(saved)){S.my=saved;return levels()}
    chooseClub(id)}
  function chooseClub(id,swap=false){const g=stageById(id);S.stage=id;
    pickIn({title:'בחר קבוצה',note:`${stageTitle(id)} · קבוצה אחת מספיקה לכל המדינה`,from:{country:id,league:g.league},back:swap?levels:campaign,done:cid=>{S.my=cid;saveClub(id,cid);levels()}})}

  /** the thirty challenges of the stage, with their pictures; a challenge opens when the one before it was passed (two stars) */
  function levels(){const id=S.stage,g=stageById(id);if(!g||!stageOpen(S.stats,id))return campaign();const my=clubById(S.my);if(!my)return chooseClub(id);S.mode='scn';
    const st=S.stats,passed=passedIn(st,id),done=stageDone(st,id);
    const lvl=s=>{const i=SCENARIOS.indexOf(s),state=levelState(st,id,i),k=starsIn(st,id,s.id),locked=state==='locked';
      return `<button type="button" class="lvl ${state}" data-id="${s.id}"${locked?' aria-disabled="true"':''}>${pic(s.id)}<span class="n">${i+1}</span>${locked?`<span class="lk" aria-hidden="true">${ic('lock',{size:26})}</span>`:state==='passed'||state==='full'?'<span class="vmark sm" aria-hidden="true">✓</span>':''}<span class="inf"><span class="t">${esc(s.title)}</span>${locked?'<small class="lt">נפתח אחרי הקודם</small>':starsHtml(k)}</span></button>`};
    const chapter=c=>`<section class="chapter"><h2>${esc(c.name)}<small>${esc(c.sub)}</small></h2><div class="lvls">${inChapter(c.id).map(lvl).join('')}</div></section>`;
    show('scn',top(stageTitle(id),true,`${passed} מתוך ${SCENARIOS.length} עברת`)+`<main class="body"><div class="stagehead${done?' done':''}"><span class="flg">${flagSVG(id)}</span><div class="swho"><b>${esc(stageTitle(id))}${done?' <span class="vmark sm" aria-hidden="true">✓</span>':''}</b><small>${done?'V · כל האתגרים עברו':`${passed} מתוך ${SCENARIOS.length} · ${starsOfStage(st,id)} כוכבים`}</small><i class="bar"><u style="width:${Math.round(passed/SCENARIOS.length*100)}%"></u></i></div><button type="button" class="swap" id="swapclub" aria-label="החלף קבוצה">${crestOf(my)}<span>${esc(my.name)}<small>החלף קבוצה</small></span></button></div>${done?`<button type="button" class="btn big alt" id="finbtn">סיכום ושיתוף · ${stageSummary(st,id).pct}%</button>`:''}${CHAPTERS.map(chapter).join('')}${done?'<button type="button" class="btn big" id="tomap">למפת האתגר</button>':''}</main>`,el=>{
      el.querySelector('[data-back]').onclick=campaign;
      el.querySelector('#swapclub').onclick=()=>chooseClub(id,true);
      el.querySelector('#finbtn')?.addEventListener('click',()=>finale(id));
      el.querySelector('#tomap')?.addEventListener('click',campaign);
      el.querySelector('.body').addEventListener('click',e=>{const b=e.target.closest('.lvl');if(!b)return;if(b.getAttribute('aria-disabled')==='true')return toast(LOCKED_LEVEL);brief(b.dataset.id)})})}

  function brief(sid){const s=byId(sid),stage=S.stage;if(!s||!stage)return campaign();const i=SCENARIOS.indexOf(s);if(!levelOpen(S.stats,stage,i)){toast(LOCKED_LEVEL);return levels()}
    const k=starsIn(S.stats,stage,s.id);
    show('scn-brief',top(s.title,true,kindName(s))+`<main class="body center"><div class="card brief">${pic(s.id,'hero')}
      <p class="story">${esc(s.story)}</p>
      <p class="sit"><small>המצב</small><strong>${esc(situationLine(s))}</strong></p>
      <p class="sit wx" data-id="${esc(s.wx)}"><small>תנאים</small><strong>${esc(conditionLine(s))}</strong></p>
      <ol class="rules" aria-label="איך מקבלים כוכבים">${starsText(s).map(r=>`<li>${starsHtml(r.stars)}<span>${esc(r.text)}</span></li>`).join('')}</ol>
      <p class="note">${k?`הכוכבים שלך כאן: ${starsHtml(k)}`:'עוד לא שיחקת באתגר הזה'}${s.kind==='keep'?' · כל בועט נוטה לפינה אחת':''}</p>
      <p class="gate${k>=PASS?' ok':''}">${k>=PASS?'עברת את האתגר. אפשר להמשיך לבא':`${PASS} כוכבים לפחות כדי לעבור ולפתוח את האתגר הבא`}</p>
      <button type="button" class="btn big" id="go">התחל</button></div></main>`,el=>{
      el.querySelector('[data-back]').onclick=levels;
      el.querySelector('#go').onclick=async()=>{const b=el.querySelector('#go');b.disabled=true;b.textContent='טוען…';const ok=await play(s);if(!ok){b.disabled=false;b.textContent='התחל'}}})}

  /** loads the squads and plays one challenge; false when it could not start */
  async function play(s){const sq=await squads();if(!sq)return false;const [A,B]=sidesFor(s,sq.A,sq.B),sides={a:A,b:B},wx=weatherOf(s.wx,true),stage=S.stage,idx=SCENARIOS.indexOf(s),next=SCENARIOS[idx+1];
    const seed='sc:'+s.id+':'+Math.floor(Math.random()*2**32).toString(16);
    const runner=({arena,audio,hud,signal,wx:W})=>s.kind==='kick'?runSeries({arena,audio,sides,hud,signal,seed,n:s.n,label:s.title,hard:s.hard??null,wx:W})
      :s.kind==='keep'?runKeeper({arena,audio,sides,hud,signal,seed,n:s.n,label:s.title,wx:W})
      :(()=>{let saves=0;const h={...hud,last:x=>{hud.last&&hud.last(x);if(!x.iKick&&x.result.how==='save')saves++}};
        return runDuel({arena,audio,sides,me:'a',first:s.first,hud:h,signal,wx:W,preset:presetDuel(s)}).then(r=>({...r,saves}))})();
    game({sides,me:'a',first:s.kind==='duel'?s.first:s.kind==='keep'?'b':'a',exit:levels,wx,runner,custom:{end(res){
      const duel=s.kind==='duel'?duelOutcome(s,res.duel):null;
      const stars=duel?starsOfDuel(s,{...duel,saves:res.saves}):starsOfCount(s.need,s.kind==='kick'?res.goals:res.saves);
      const before=starsIn(S.stats,stage,s.id),wasDone=stageDone(S.stats,stage);
      const rec=recordScenario(S.stats,s.id,stars,stage);saveStats();
      const nowDone=stageDone(S.stats,stage),opened=stars>=PASS&&before<PASS&&next,passedNow=stars>=PASS;
      const detail=duel?(duel.won?`ניצחת בדו־קרב${duel.misses?` · החטאת ${duel.misses}`:' · בלי להחטיא'}`:'הפסדת בדו־קרב')
        :`${s.kind==='kick'?res.goals:res.saves} ${NEED_NAME[s.kind]} מתוך ${s.n}`;
      const lines=[starsHtml(stars,'big'),esc(detail)];
      if(rec.gained)lines.push(rec.first?`זכית ב־${rec.gained===1?'כוכב':rec.gained+' כוכבים'}`:`עוד ${rec.gained===1?'כוכב':rec.gained+' כוכבים'} לשיא שלך`);
      if(!passedNow)lines.push(stars?'עוד כוכב אחד ועוברים לאתגר הבא':`צריך ${PASS} כוכבים כדי לעבור`);
      if(opened)lines.push('נפתח: '+esc(next.title));
      if(stars<3)lines.push('הכוכב הבא: '+esc(starsText(s)[stars].text));
      if(!wasDone&&nowDone){const ns=nextStage(stage);lines.unshift(`<span class="vbig" aria-hidden="true">✓</span>`,`${esc(stageTitle(stage))} הושלמה`);lines.push(ns?`נפתחה: ${esc(stageTitle(ns))}${ns==='cl'?'. כל תשע המדינות מאחוריך':''}`:'סיימת את כל המסע!')}
      const title=!wasDone&&nowDone?`V · ${stageTitle(stage)}`:passedNow?'עברת את האתגר':stars?'כמעט עברת':'לא הפעם';
      const finished=!wasDone&&nowDone;if(finished)setTimeout(()=>{if(S.stage===stage&&document.querySelector('#panel .res'))finale(stage)},1300);   // once the panel is on the screen
      return {good:passedNow,title,lines,buttons:[...(finished?[['sum','סיכום ושיתוף',()=>finale(stage),'alt',true],['map','למפת האתגר',campaign,'alt']]:[]),['again','עוד ניסיון',()=>play(s)],...(passedNow&&next&&!(!wasDone&&nowDone)?[['next','האתגר הבא',()=>brief(next.id),'alt']]:[]),['home','רשימת האתגרים',levels,'ghost']]}}}});
    return true}

  return {hub,keeper,campaign,levels,brief};
}
