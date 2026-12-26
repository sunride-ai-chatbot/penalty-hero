// The screens: opening → mode → country → league → club → (opponent | room) → before the duel → the duel → result.
import {VERSION} from '../version.js';
import {clubCrest,flagSVG,esc} from './crest.js';
import {loadCatalog,getCatalog,clubById,loadSquad,buildSide,similarOpponent,leagueOf,loadFace,preloadFaces,kitsFor} from '../data/catalog.js';
import {inkFor} from './crest.js';
import {marksOf,scoreOf} from '../core/duel.js';
import {RULES_VERSION,makeRng} from '../core/rules.js';
import {parseStats,recordKick,recordDuel,recordBet,recordSurvival,recordPractice,recordTournament,recordDaily,recordCup,scnStars,dayKey,DAILY_KICKS,DAILY_PASS,dailyDone,practiceDone,recordPracticeDay} from '../core/stats.js';
import {runSurvival,runDaily,runPractice} from '../game/solo.js';
import {MAX_STARS} from '../core/scenarios.js';
import {STAGES,stagesDone} from '../core/campaign.js';
import {createArena} from '../game/arena.js';
import {runDuel} from '../game/match.js';
import {createRoom,MSG} from '../net/protocol.js';
import {loadTransport,newRoomCode,cleanCode} from '../net/transport.js';
import {cupFeature} from './cup-ui.js';
import {cabinetFeature} from './cabinet-ui.js';
import {settingsFeature} from './settings-ui.js';
import {qualityLevel} from '../core/settings.js';
import {verdict,MAX_POINTS,SESSION} from '../core/practice.js';
import {ic,laurel} from './icons.js';
import {mountRing} from './ring.js';
import {tilesHtml} from './home-tiles.js';
import {kickMarks,goldIcon} from './gold-icons.js';
import {todayHtml,nearestMedal,playerCardHtml} from './today-ui.js';
import {openChest} from '../core/chest.js';
import {collect} from '../core/progress.js';
import {albumFeature} from './album-ui.js';
import {challengeFeature,parseChallenge} from './challenge-ui.js';
import {recordRival,rivalLine} from '../core/rivals.js';
import {shareText,renderCard,shareResult} from './share-card.js';
import {weatherOf,fieldWeather,dailyWeather,weatherLine} from '../core/weather.js';
import {drawCup,settleRound,opponentOf,roundName,ROUNDS} from '../core/bracket.js';
import {treeHtml} from './tree-ui.js';
import {createStandFx} from './stand-fx.js';
import {createCloud,loadNetConfig,SYNC_KEYS} from '../net/cloud.js';
import {offerInstall} from './a2hs.js';
import {createReactions,reactionBar} from './reactions.js';
import {EMOJIS} from '../net/protocol.js';
import {wrap,wrapLobby,resumable,offerResume} from './net-resume.js';
import {trainFeature} from './train-ui.js';
import {wrappedFeature} from './wrapped-ui.js';
import {hintDue} from '../core/wrapped.js';
import {watchFeature} from './watch-ui.js';
import {BETS,cleanBet,betLine,betResult,betText} from '../core/bet.js';
import {renderBetCard} from './bet-card.js';
import {watchLinkOf,watchCodeOf,watchText} from '../core/watch-link.js';

const ASSET=p=>new URL('../../assets/'+p,import.meta.url).href;
const store={get(k,d=''){try{return localStorage.getItem('ph.'+k)??d}catch(e){return d}},set(k,v){try{if(v===null)localStorage.removeItem('ph.'+k);else localStorage.setItem('ph.'+k,v)}catch(e){}if(store.on)store.on(k)},on:null};
export const cleanName=s=>String(s||'').replace(/[\u0000-\u001f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,24);

export function startApp(root,{audio,haptics=null}){
  const params=new URLSearchParams(location.search),debug=params.has('debug'),force2d=params.get('view')==='2d';if(debug)window.__audio=audio;
  const S={name:cleanName(store.get('name')),nameChosen:!!cleanName(store.get('name')),mode:null,my:store.get('club')||null,opp:null,invite:cleanCode(params.get('room')||params.get('pen')),watchInvite:watchCodeOf(location.search),chInvite:parseChallenge(location.search),bet:'',room:null,transport:null,busy:null};
  const NS=debug?(params.get('ns')||''):'',SK=k=>k+(NS?'.'+NS:'');   /* the saved room and duel: a test page may have a namespace, two phones never do */
  let leave=null,screen='';   // leave(): cleanup of the screen on show
  S.stats=parseStats(store.get('stats'));const saveStats=()=>store.set('stats',JSON.stringify(S.stats));
  /* the screen stays on while a duel is on: a locked phone drops the room */
  const keepAwake=()=>{let lock=null,off=false;const ask=async()=>{try{if(!off&&navigator.wakeLock&&!document.hidden)lock=await navigator.wakeLock.request('screen')}catch(e){}};
    const vis=()=>{if(!document.hidden&&(!lock||lock.released))ask()};document.addEventListener('visibilitychange',vis);ask();
    return()=>{off=true;document.removeEventListener('visibilitychange',vis);try{lock&&lock.release()}catch(e){}}};
  const nameOrDefault=()=>S.name||'שחקן';
  /** who invites, as the friend reads it: the name and, in brackets, the club */
  /** the conditions this phone's own stadium brings (rain, mist) for the modes where the player's stadium decides; the host's in a duel between friends; the date's in the daily */
  const lookWx=()=>fieldWeather(cab.look().field);
  const inviter=()=>{const c=clubById(S.my);return c?`${nameOrDefault()} (${c.name})`:nameOrDefault()};
  const setName=v=>{S.name=cleanName(v);store.set('name',S.name)};
  const setInvite=code=>{S.invite=cleanCode(code);const u=new URL(location.href);u.searchParams.delete('pen');if(S.invite)u.searchParams.set('room',S.invite);else u.searchParams.delete('room');try{history.replaceState(history.state,'',u)}catch(e){}};
  const watchLink=code=>watchLinkOf(location.href,code);
  /** a watcher who leaves does not come back to the same link by a refresh */
  const forgetLink=()=>{S.watchInvite='';const u=new URL(location.href);u.searchParams.delete('watch');try{history.replaceState(null,'',u.href)}catch(e){}};
  const getTransport=async()=>{if(!S.transport)S.transport=await loadTransport(new URL('../../config/network.json',import.meta.url),{allowLocal:true});return S.transport};
  /* ---------- a friendly stake: chosen by the host in the room, shown on both phones, and the result as a card to send ---------- */
  const betPicker=()=>{const mine=S.bet,custom=mine&&!BETS.includes(mine);
    return `<div class="betbox" role="group" aria-label="על מה משחקים"><p class="note">על מה משחקים? (בלי כסף, רק מה שסיכמתם)</p><div class="betchips">${['',...BETS].map(b=>`<button type="button" class="chip" data-bet="${esc(b)}" aria-pressed="${b===mine&&!custom}">${esc(b||'בלי הימור')}</button>`).join('')}<button type="button" class="chip" data-bet="*" aria-pressed="${!!custom}">אחר…</button></div>
      <input id="betText" type="text" maxlength="40" placeholder="מה המפסיד חייב?" autocomplete="off" spellcheck="false" aria-label="הימור משלך" ${custom?`value="${esc(mine)}"`:'hidden'}></div>`};
  const wireBet=el=>{const box=el.querySelector('.betbox');if(!box)return;const input=box.querySelector('#betText'),chips=[...box.querySelectorAll('.chip')];
    const mark=on=>chips.forEach(c=>c.setAttribute('aria-pressed',String(c===on)));
    box.addEventListener('click',e=>{const c=e.target.closest('.chip');if(!c)return;mark(c);
      if(c.dataset.bet==='*'){input.hidden=false;S.bet=cleanBet(input.value);input.focus()}else{input.hidden=true;S.bet=cleanBet(c.dataset.bet)}});
    input.addEventListener('input',()=>{S.bet=cleanBet(input.value)})};
  /** the lines of the result panel that are about the stake, and the button that sends the card */
  const betPanel=(bet,res,sides,me,other)=>{const r=betResult({bet,won:res.won,otherName:sides[other].participant});
    return `<div class="bet-res ${res.won?'won':'lost'}" role="group" aria-label="ההימור"><p class="res-line"><b>${esc(r.title)}</b></p>${r.lines.map(l=>`<p class="res-line">${esc(l)}</p>`).join('')}<button type="button" class="btn big alt" id="betshare">שתף את התוצאה</button></div>`};
  async function shareBet(btn,{bet,res,sides,me,other}){if(btn.dataset.busy)return;btn.dataset.busy='1';btn.disabled=true;
    try{const W=res.won?me:other,L=res.won?other:me,d={winner:sides[W].participant,winnerClub:sides[W].club.short||sides[W].club.name,loser:sides[L].participant,loserClub:sides[L].club.short||sides[L].club.name,gw:res.score[W],gl:res.score[L],bet};
      const blob=await renderBetCard(d,{bg:ASSET('cinematic-stadium.webp'),crest:ASSET('penalty-crest.webp')}).catch(e=>{console.error(e);return null});
      const how=await shareResult({blob,text:betText(d),url:new URL('../../',import.meta.url).href,filename:'penalty-hero-duel.png'});
      if(how==='clipboard')toast('הטקסט הועתק, אפשר להדביק');else if(how==='download')toast('התמונה נשמרה במכשיר');else if(how==='none')toast('השיתוף לא נתמך כאן')}
    finally{delete btn.dataset.busy;btn.disabled=false}}
  /** the link for watchers, from the duel's own screen: the share sheet, or copied */
  async function shareWatch(code){const link=watchLink(code),data={title:'Penalty Hero',text:watchText(inviter()),url:link};
    try{if(navigator.share){await navigator.share(data);return}}catch(e){if(e&&e.name==='AbortError')return}
    try{await navigator.clipboard.writeText(`${data.text} ${link}`);toast('הקישור לצופים הועתק')}catch(e){toast('לא הצלחנו להעתיק את הקישור')}}
  const inviteLink=code=>{const u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('room',code);return u.href};
  function show(name,html,setup){try{leave&&leave()}catch(e){console.error(e)}leave=null;screen=name;root.dataset.screen=name;if(name==='game')audio.musicOff();else audio.musicOn();   /* menus have the music; the penalty scene has the stadium and the commentator */root.innerHTML=html;root.scrollTop=0;leave=setup?setup(root)||null:null}
  const $=s=>root.querySelector(s);
  const muteIcon=()=>ic(audio.muted?'mute':'sound',{size:22});
  const top=(title,back,sub='')=>`<header class="top">${back?`<button type="button" class="icon back" data-back aria-label="חזרה">${ic('back',{size:22})}</button>`:'<span></span>'}<div><h1>${esc(title)}</h1>${sub?`<p>${sub}</p>`:''}</div><button type="button" class="icon mute" data-mute aria-label="השתקה" aria-pressed="${audio.muted}">${muteIcon()}</button></header>`;
  root.addEventListener('click',e=>{const m=e.target.closest('[data-mute]');if(m){audio.unlock();audio.setMuted(!audio.muted);for(const b of root.querySelectorAll('[data-mute]')){b.innerHTML=muteIcon();b.setAttribute('aria-pressed',audio.muted)}}});
  root.addEventListener('pointerdown',()=>audio.unlock(),{passive:true});
  root.addEventListener('pointerup',()=>audio.unlock(),{passive:true});
  root.addEventListener('click',()=>audio.unlock(),{capture:true});
  /* every finished game can be sent: the words of the result and the link (the picture cards stay where they were made) */
  root.addEventListener('click',async e=>{const b=e.target.closest('[data-res-share]');if(!b||b.dataset.busy)return;b.dataset.busy='1';
    try{const p=b.closest('.res'),lines=[...p.querySelectorAll('.res-plate span,.res-vs,.res-line')].map(n=>n.textContent.replace(/\s+/g,' ').trim()).filter(Boolean).slice(0,4);
      const how=await shareResult({text:`${lines.join(' · ')} | Penalty Hero`,url:new URL('../../',import.meta.url).href});
      if(how==='clipboard')toast('הטקסט הועתק, אפשר להדביק');else if(how==='none')toast('השיתוף לא נתמך כאן')}finally{delete b.dataset.busy}});
  const crestOf=club=>`<span class="crest-box">${clubCrest(club)}</span>`;
  const toast=(text,ms=2600)=>{const t=document.createElement('div');t.className='toast';t.textContent=text;document.body.append(t);setTimeout(()=>t.remove(),ms)};

  /* ---------- 1–3: opening, name, mode ---------- */
  /* the training result: the crest over a dark glass panel, the score, three numbers, a record banner only when it is true, share, again, exit */
  /* every end-of-game panel: the crest over a dark glass panel, a metal plate with the title, then what the game has to say, then the buttons */
  /** the picture over a finished game: a win, a loss, or a title won (the cup or the league); questions and errors have none */
  const resPic=(cls,title)=>(cls!=='good'&&cls!=='bad')||title==='המשחק הופסק'?'':`<div class="res-pic ${cls==='good'?/אלופים|אלוף/.test(title)?'champ':'win':'loss'}" aria-hidden="true"><img src="${ASSET('night/'+(cls==='good'?/אלופים|אלוף/.test(title)?'champion':'win':'loss')+'.webp')}" width="1080" height="720" alt="" decoding="async"></div>`;
  /** how far the closest medal is, as a bar: the reason for one more game */
  const nextBar=()=>{const m=nearestMedal(S.stats);return m?`<div class="res-next" role="group" aria-label="המדליה הקרובה"><span class="rn-t">${goldIcon(ASSET,'medal',22)} המדליה הקרובה: <b>${esc(m.title)}</b></span><span class="td-bar" aria-hidden="true"><i style="width:${Math.round(m.pct*100)}%"></i></span><bdi class="cnt">${m.value}/${m.need}</bdi></div>`:''};
  const resPanel=(cls,title,inner,attrs='')=>`<div class="end res ${cls}"${attrs}><img class="result-logo" src="${ASSET('penalty-crest.webp')}" width="132" height="134" alt=""><div class="res-plate"><h2><span>${esc(title)}</span></h2></div>${resPic(cls,title)}${inner}${cls==='good'||cls==='bad'?nextBar():''}${(cls==='good'||cls==='bad')&&title!=='המשחק הופסק'&&!inner.includes('betshare')&&!inner.includes('data-act="send"')&&!inner.includes('data-act="share"')?'<button type="button" class="btn ghost" data-res-share>שתף את התוצאה</button>':''}</div>`;
  const vsSide=(side,goals,win)=>`<div class="vs-side${win?' w':''}"><span class="num"><i>${goals}</i></span><small>${esc(side.club.short||side.club.name)}</small></div>`;
  const bullsText=n=>n===1?'בול אחד':`${n} בולים`;
  const practicePanel=(v,news)=>`<div class="end ${v.good?'good':'bad'} practice-result" role="dialog" aria-label="תוצאות אימון"><img class="result-logo" src="${ASSET('penalty-crest.webp')}" alt="Penalty Hero">
      <button type="button" class="res-x" data-act="home" aria-label="יציאה">${ic('close',{size:18})}</button>
      <p class="res-label">תוצאות אימון</p>
      <div class="res-score"><button type="button" class="res-share" id="share" aria-label="שתף תוצאה">${ic('share',{size:20})}<span>שתף תוצאה</span></button><div class="res-points"><span class="num"><i>${v.score}</i></span><span class="lab">נקודות מתוך ${MAX_POINTS}</span></div></div>
      <div class="res-stats"><div>${ic('target',{size:26})}<b>דיוק ${v.stats.accuracy}%</b></div><div>${ic('ball',{size:26})}<b>${bullsText(v.stats.bulls)}</b></div><div>${ic('gauge',{size:26})}<b>ממוצע ${v.stats.avgCm} ס״מ</b></div></div>
      ${v.record?`<div class="res-banner">${laurel({h:46})}<b>שיא חדש!</b>${laurel({h:46})}</div>`:`<p class="res-best">השיא שלך: <b>${v.best}</b> מתוך ${MAX_POINTS}</p>`}
      <p class="res-verdict">${esc(v.verdict)}</p>${v.streak?`<p class="res-streak">${ic('check',{size:20})}<span>התרגול היומי הושלם · ימים ברצף: <b>${v.streak}</b></span></p>`:''}${cab.rows(news)}
      <button type="button" class="btn big" data-act="home">${ic('exit',{size:22})}<span>יציאה</span></button><p class="res-status" role="status"></p></div>`;
  /* the picture is drawn as soon as the panel shows, so the share sheet opens at once when the button is pressed (phones want it inside the tap) */
  function wireShare(p,v){const card=renderCard(v.share.card,{bg:ASSET('cinematic-stadium.webp'),crest:ASSET('penalty-crest.webp')}).catch(e=>{console.error(e);return null});
    if(debug)window.__shareCard=card;
    const btn=p.querySelector('#share'),status=p.querySelector('.res-status'),say=t=>{status.textContent=t};
    btn.onclick=async()=>{if(btn.getAttribute('aria-busy')==='true')return;btn.setAttribute('aria-busy','true');
      try{const how=await shareResult({blob:await card,text:v.share.text,url:v.share.url});
        if(how==='clipboard')say('התוצאה הועתקה, אפשר להדביק');else if(how==='download')say('התמונה נשמרה במכשיר');else if(how==='none')say('השיתוף לא נתמך כאן');else say('')}
      finally{btn.removeAttribute('aria-busy')}}}
  /** what the home tiles show: the daily ones are green and shut once done today, the cabinet blinks while a prize waits to be revealed */
  const tileState=()=>{const key=dayKey(),done=new Set();if(dailyDone(S.stats,key))done.add('daily');return {done,pulse:new Set(cab.pending().length?['cabinet']:[])}};
  const netCtx=()=>({rules:RULES_VERSION,cat:getCatalog().version});
  const netResume=()=>{const rs=resumable(store.get(SK('netSession'),null),store.get(SK('netLobby'),null),Date.now(),netCtx());return rs&&(rs.kind==='lobby'||clubById(rs.team))?rs:null};
  function intro(){S.mode=null;S.via=null;const rs=netResume();
    /* the invitation decides what the front card is; "against the computer" and "online" are cards of the ring like all the others */
    const primary=S.cupInvite?'cupjoin':S.invite?'net':S.watchInvite?'watch':'cpu';
    const st=tileState();
    if(S.cupInvite)st.extra=[{mode:'cupjoin',img:'cup',he:'הצטרף לליגה',en:'JOIN THE LEAGUE'}];
    if(S.watchInvite&&!S.cupInvite&&!S.invite)st.extra=[{mode:'watch',img:'net',he:'צפה בדו־קרב',en:'WATCH THE DUEL'}];
    if(S.invite)st.rename={net:{he:'הצטרף לדו־קרב',en:'JOIN THE DUEL'}};
    /* where the ring starts: the invitation, then a prize that is waiting, then where it was left */
    const startMode=S.cupInvite||S.invite||S.watchInvite?primary:cab.pending().length?'cabinet':(store.get('homeTile',null)||'cpu');
    show('intro',`<video class="intro-video" muted loop playsinline webkit-playsinline autoplay preload="auto" poster="${ASSET('cinematic-stadium.webp')}" src="${ASSET('penalty-intro.mp4')}"></video><div class="intro-shade"></div>
      <div class="intro-body"><img class="intro-logo" src="${ASSET('penalty-crest.webp')}" width="640" height="648" alt="Penalty Hero"><h1 class="sr">Penalty Hero</h1>
      <div class="dock">${S.chInvite&&!S.cupInvite&&!S.invite?`<p class="invite">${esc(S.chInvite.name||'חבר')} שלח לך אתגר פנדלים · קלע ${S.chInvite.goals} מתוך 5</p>`:''}${S.cupInvite?`<p class="invite">הוזמנת לליגת חברים · מתחילים ב־<bdi>${cup.hhmm(S.cupInvite.at)}</bdi></p>`:S.invite&&!(rs&&rs.code===S.invite)?`<p class="invite">הוזמנת לדו־קרב · חדר <bdi dir="ltr">${S.invite}</bdi></p>`:S.watchInvite&&!S.invite?`<p class="invite">הוזמנת לצפות בדו־קרב · חדר <bdi dir="ltr">${S.watchInvite}</bdi></p>`:''}
        <div id="today">${todayHtml(ASSET,S.stats,dayKey(),{invite:S.chInvite})}</div>
        <div class="ring" role="group" aria-label="מצבי משחק">${tilesHtml(ASSET,st)}</div>
        ${S.nameChosen&&S.name?'':`<form class="profile" autocomplete="off"><span class="pf-user" aria-hidden="true">${ic('user',{size:30})}</span><label class="sr" for="playerName">שם השחקן</label><input id="playerName" name="nickname" type="text" dir="auto" maxlength="24" placeholder="איך קוראים לך?" value="${esc(S.name)}" enterkeyhint="done" autocapitalize="words" spellcheck="false"></form>`}</div></div>`,
    el=>{const v=el.querySelector('video'),play=()=>{const p=v.play();p&&p.catch&&p.catch(()=>{})};play();const vis=()=>{document.hidden?v.pause():play()};document.addEventListener('visibilitychange',vis);el.addEventListener('pointerdown',play,{passive:true});
      const input=el.querySelector('#playerName');if(input)input.addEventListener('input',()=>setName(input.value));
      const born=dayKey(),midnight=()=>{if(!document.hidden&&screen==='intro'&&dayKey()!==born)intro()};document.addEventListener('visibilitychange',midnight);   /* a new day: the daily tiles open again */
      const choose=mode=>{if(input)setName(input.value);if((mode==='cup'||mode==='cupjoin')&&!S.name){toast('כתוב את שמך כדי להצטרף לליגה');input&&input.focus();return}
        if(mode==='daily'&&dailyDone(S.stats,dayKey()))return toast('האתגר היומי הושלם. חוזרים מחר');
        if(S.name&&['cpu','net','cup','cupjoin','daily','prac','surv','tour','keeper','challenge'].includes(mode))S.nameChosen=true;S.mode=mode;
        if(mode==='keeper'||mode==='challenge'){S.via='home';S.mode=mode==='keeper'?'keep':'scn';return mode==='keeper'?pickMine():train.campaign()}   /* straight to the goalkeeper, or to the challenge: the same screens as in the training hub */
        if(mode==='watch')return watch.start(S.watchInvite);if(mode==='stats')return statsScreen();if(mode==='cabinet')return cab.screen();if(mode==='settings')return settings.screen();if(mode==='cup')return cup.home();if(mode==='cupjoin')return cup.register(S.cupInvite);if(mode==='daily')return daily();if(mode==='prac')return train.hub();pickMine()};
      el.querySelector('form.profile')?.addEventListener('submit',e=>{e.preventDefault();choose(primary)});   /* the keyboard's "done" starts the main action */
      el.querySelector('#today').addEventListener('click',e=>{if(e.target.closest('[data-album]'))return album.screen();
        if(e.target.closest('[data-challenge]')){if(input)setName(input.value);return challenge.start(S.chInvite)}
        const b=e.target.closest('[data-chest]');if(!b)return;
        const r=openChest(S.stats,dayKey());if(!r)return toast('הכספת כבר נפתחה היום. חוזרים מחר');
        saveStats();b.classList.add('pop');try{audio.unlock();audio.win?.()}catch(_){}
        const f=cab.fresh();toast(r.jokerUsed?`הג׳וקר הציל את הרצף. יום ${r.streak} ברצף`:r.week?`שבוע שלם ברצף! קיבלת ג׳וקר שמציל יום אחד שהוחמץ`:`יום ${r.day} מתוך 7 ברצף`,3200);
        if(f.length)setTimeout(()=>toast(cab.lines(f)[0],3600),1400);
        setTimeout(()=>{if(screen==='intro'){el.querySelector('#today').innerHTML=todayHtml(ASSET,S.stats,dayKey(),{invite:S.chInvite})}},650)});
      let first=true;const ring=mountRing(el.querySelector('.ring'),{start:startMode,onOpen:choose,onTurn:m=>{if(first){first=false;return}store.set('homeTile',m)},reduced:!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)});
      if(debug)window.__ring=ring;
      let a2=null;const askT=setTimeout(()=>{if(screen!=='intro')return;
        if(rs){a2=offerResume({rs,onResume:resumeFrom,onDrop:r=>{store.set(SK('netSession'),null);store.set(SK('netLobby'),null);if(S.invite===r.code)setInvite('');intro()}});return}
        if(hintDue(S.stats,store.get('wrappedSeen'))){store.set('wrappedSeen','1');toast('הסיכום שלך ל־2026 מוכן. הסטטיסטיקה ← הסיכום השנתי');return}
        a2=offerInstall({root:document.body,store,stats:S.stats})},rs?900:2200);   /* once in a while, after a few games: put the game on the home screen */
      return()=>{clearTimeout(askT);a2?.close();ring.destroy();document.removeEventListener('visibilitychange',vis);document.removeEventListener('visibilitychange',midnight);v.pause();v.removeAttribute('src');v.load()}})}

  /* ---------- 4: country → league → club ---------- */
  /** from: {country,league} starts inside that league (the challenge plays one league of a stage) and "back" leaves the picker at once */
  function picker({title,note='',exclude=null,back,done,from=null}){const P={country:from?.country||null,league:from?.league||null};const cat=getCatalog();
    const paint=()=>{const country=cat.countries.find(c=>c.id===P.country),league=country?.leagues.find(l=>l.id===P.league);
      const card=(attr,id,art,name,sub='')=>`<button type="button" class="tile" ${attr}="${esc(id)}"><span class="tile-art">${art}</span><strong>${esc(name)}</strong>${sub?`<small>${sub}</small>`:''}</button>`;
      let body;if(!country)body=`<h2>בחר מדינה</h2><div class="grid">${cat.countries.map(c=>card('data-country',c.id,flagSVG(c.id),c.name,c.leagues.length>1?c.leagues.length+' ליגות':esc(c.leagues[0].name))).join('')}</div>`;
      else if(!league)body=`<h2>${esc(country.name)} · בחר ליגה</h2><div class="grid">${country.leagues.map(l=>card('data-league',l.id,flagSVG(country.id),l.name,l.clubs.length+' קבוצות')).join('')}</div>`;
      else body=`<h2>${esc(league.name)}</h2><div class="grid">${league.clubs.filter(id=>id!==exclude).map(id=>{const c=cat.clubs[id];return card('data-club',id,clubCrest(c),c.name,'עוצמה <bdi>'+c.str+'</bdi>')}).join('')}</div>`;
      show('pick',top(title,true,note)+`<main class="body">${body}</main>`,el=>{
        el.querySelector('[data-back]').onclick=()=>{if(from)back();else if(P.league&&country.leagues.length>1){P.league=null;paint()}else if(P.country){P.country=P.league=null;paint()}else back()};
        el.querySelector('.grid').addEventListener('click',e=>{const b=e.target.closest('.tile');if(!b)return;
          if(b.dataset.country){P.country=b.dataset.country;const c=cat.countries.find(x=>x.id===P.country);P.league=c.leagues.length===1?c.leagues[0].id:null;paint()}
          else if(b.dataset.league){P.league=b.dataset.league;paint()}else if(b.dataset.club)done(b.dataset.club)})})};
    paint()}
  function pickMine(){picker({title:'הקבוצה שלך',note:S.mode==='net'?'כל צד בוחר קבוצה משלו':'',back:['prac','keep','scn'].includes(S.mode)&&S.via!=='home'?train.hub:intro,done:id=>{S.my=id;store.set('club',id);S.mode==='net'?lobby():S.mode==='tour'?tournament():S.mode==='surv'?survival():S.mode==='prac'?practice():S.mode==='keep'?train.keeper():S.mode==='scn'?train.campaign():opponent()}})}

  /* ---------- 5: the opponent (computer) ---------- */
  function opponent(){const my=clubById(S.my);if(!my)return pickMine();
    show('opp',top('היריבה',true)+`<main class="body center"><div class="vs-one">${crestOf(my)}<strong>${esc(my.name)}</strong></div>
      <button type="button" class="btn big" id="draw">הגרל יריבה ברמה דומה</button><button type="button" class="btn big alt" id="choose">בחר יריבה</button></main>`,el=>{
      el.querySelector('[data-back]').onclick=pickMine;el.querySelector('#draw').onclick=()=>{S.opp=similarOpponent(S.my).id;before()};
      el.querySelector('#choose').onclick=()=>picker({title:'בחר יריבה',back:opponent,done:id=>{S.opp=id;before()}})})}

  /* ---------- 6: before the duel (the name can still be changed here) ---------- */
  async function before(){const my=clubById(S.my),op=clubById(S.opp);if(!my||!op)return opponent();
    show('before',top('לפני הדו־קרב',true)+`<main class="body center"><div class="load">טוען סגלים…</div></main>`,el=>{el.querySelector('[data-back]').onclick=opponent});
    let sa,sb;try{[sa,sb]=await Promise.all([loadSquad(my.id),loadSquad(op.id)])}catch(e){if(screen!=='before')return;return retry('לא הצלחנו לטעון את הסגלים. בדקו את החיבור.',before,opponent)}
    if(screen!=='before')return;const A=buildSide(my,sa),B=buildSide(op,sb,{twin:op.id===my.id});
    const five=side=>`<ol class="five">${side.order.slice(0,5).map(p=>`<li><bdi class="no">${p.no}</bdi><span>${esc(p.he)}</span><bdi class="sk">${p.shot}</bdi></li>`).join('')}</ol><p class="gk">בשער: ${esc(side.keeper.he)} <bdi class="sk">${side.keeper.keep}</bdi></p>`;
    show('before',top('לפני הדו־קרב',true)+`<main class="body"><div class="versus bc" style="--bg:url('${ASSET('night/arena-bg.webp')}')"><div class="bc-a">${crestOf(my)}<strong>${esc(my.name)}</strong></div><b class="vs" aria-label="נגד"><i>VS</i></b><div class="bc-b">${crestOf(op)}<strong>${esc(op.name)}</strong></div><div class="bc-five">${five(A)}</div><div class="bc-five">${five(B)}</div></div>
      <div class="card">
      <button type="button" class="btn big" id="go">לנקודה הלבנה</button><p class="note">חמש בעיטות לכל צד. כשאתה בועט: החזק, כוון ושחרר באזור הלבן. כשהם בועטים: אתה בשער.</p></div></main>`,el=>{
      el.querySelector('[data-back]').onclick=opponent;
      el.querySelector('#go').onclick=()=>{A.participant=nameOrDefault();B.participant='המחשב';game({sides:{a:A,b:B},me:'a',first:Math.random()<.5?'a':'b',again:before,exit:intro})}})}
  function retry(text,again,back){show('error',top('תקלה',true)+`<main class="body center"><p class="err">${esc(text)}</p><button type="button" class="btn big" id="again">נסה שוב</button></main>`,el=>{el.querySelector('[data-back]').onclick=back;el.querySelector('#again').onclick=again})}

  /* ---------- 7: the room ---------- */
  async function lobby(error=''){const my=clubById(S.my);if(!my)return pickMine();closeRoom();
    if(!S.transport)S.transport=await loadTransport(new URL('../../config/network.json',import.meta.url),{allowLocal:true});
    const off=!S.transport.available;
    show('lobby',top('מול חבר ברשת',true)+`<main class="body center"><div class="vs-one">${crestOf(my)}<strong>${esc(my.name)}</strong><button type="button" class="link" id="swap">החלף קבוצה</button></div>
      ${error?`<p class="err">${esc(error)}</p>`:''}
      ${off?`<p class="err">משחק ברשת לא מוגדר בגרסה הזו.</p><p class="note">כדי להפעיל אותו צריך להגדיר שירות רשת בקובץ <bdi dir="ltr">config/network.json</bdi>. אין כאן יריב מדומה: בלי שירות אין חדר ואין קישור.</p><button type="button" class="btn big" id="cpu">שחק מול המחשב</button>`
      :`<div class="card">
        ${S.invite?`<button type="button" class="btn big" id="join">הצטרף לחדר <bdi dir="ltr">${S.invite}</bdi></button><button type="button" class="link" id="forget">לא החדר הזה? פתח חדר חדש</button>`
        :`<button type="button" class="btn big" id="open">פתח חדר והזמן חבר</button><div class="or">או</div><label for="code">קוד חדר</label><input id="code" type="text" inputmode="latin" maxlength="6" dir="ltr" autocapitalize="characters" placeholder="ABC234" autocomplete="off" spellcheck="false"><button type="button" class="btn big alt" id="joinCode">הצטרף</button>`}</div>`}</main>`,el=>{
      el.querySelector('[data-back]').onclick=pickMine;el.querySelector('#swap').onclick=pickMine;if(off){el.querySelector('#cpu').onclick=()=>{S.mode='cpu';opponent()};return}
      const go=(host,code)=>room(host,code);
      el.querySelector('#open')?.addEventListener('click',()=>go(true,newRoomCode()));el.querySelector('#join')?.addEventListener('click',()=>go(false,S.invite));
      el.querySelector('#forget')?.addEventListener('click',()=>{setInvite('');lobby()});
      const code=el.querySelector('#code');code?.addEventListener('input',()=>{code.value=cleanCode(code.value)});
      el.querySelector('#joinCode')?.addEventListener('click',()=>{const c=cleanCode(code.value);if(c.length!==6){code.focus();return toast('קוד חדר הוא שישה תווים')}setInvite(c);go(false,c)})})}
  function closeRoom(){if(S.room){try{S.room.close()}catch(e){}S.room=null}store.set(SK('netLobby'),null)}
  /** back to a room or a duel that was left (another app, a refresh): the same room, the same kick */
  async function resumeFrom(rs){S.mode='net';if(!S.transport)S.transport=await loadTransport(new URL('../../config/network.json',import.meta.url),{allowLocal:true});if(!S.transport.available){store.set(SK('netSession'),null);store.set(SK('netLobby'),null);return intro()}
    if(rs.kind==='duel'){S.my=rs.team;room(rs.host,rs.code,rs.session)}else{if(!clubById(S.my))return pickMine();room(true,rs.code)}}
  function room(host,code,resume=null){closeRoom();setInvite(code);if(!resume)S.bet='';const R={ended:null,rematch:null};
    const mine=()=>{const c=clubById(S.my);return {team:c.id,name:nameOrDefault(),hash:c.hash}};
    const paint=state=>{if(screen==='game')return;const my=clubById(S.my),link=inviteLink(code);
      const text={connecting:MSG.connecting,open:'החדר פתוח. שלח את הקישור לחבר — המשחק יתחיל כשהוא ייכנס.',joining:'מתחבר לחדר… ממתין לבעל החדר.',play:'מתחילים!'}[state]||'';
      show('room',top(host?'החדר שלך':'מצטרף לחדר',true)+`<main class="body center"><div class="vs-one">${crestOf(my)}<strong>${esc(my.name)}</strong><small>${esc(nameOrDefault())}</small></div>
        <div class="card"><p class="code" aria-label="קוד החדר"><bdi dir="ltr">${code}</bdi></p><p class="note" role="status">${text}</p>
        ${host&&state==='open'?betPicker():''}${host&&state!=='connecting'?`<button type="button" class="btn big" id="share">שתף קישור הזמנה</button><input class="linkbox" dir="ltr" readonly value="${esc(link)}" aria-label="קישור הזמנה">`:'<div class="spinner" aria-hidden="true"></div>'}</div></main>`,el=>{
        el.querySelector('[data-back]').onclick=()=>{closeRoom();if(host)setInvite('');lobby()};
        wireBet(el);
        el.querySelector('#share')?.addEventListener('click',async()=>{const data={title:'Penalty Hero',text:`${inviter()} מזמין אותך לדו־קרב פנדלים${S.bet?`. ${betLine(S.bet)}`:''}`,url:link};try{if(navigator.share){await navigator.share(data);return}}catch(e){if(e&&e.name==='AbortError')return}
          try{await navigator.clipboard.writeText(`${data.text} ${link}`);toast('ההזמנה הועתקה')}catch(e){el.querySelector('.linkbox').select();toast('סמנו והעתיקו את הקישור')}})})};
    S.room=createRoom({connect:S.transport.connect,code,host,resume,me:mine,bet:()=>S.bet,catalog:getCatalog().version+'/'+RULES_VERSION,weather:()=>lookWx().id,
      resolveTeam:async id=>{const c=clubById(id);if(!c)return null;try{await loadSquad(c.id);return c.hash}catch(e){return null}},
      on:{emoji:e=>R.emo?.show?.(e),save:s=>store.set(SK('netSession'),s?wrap(s,netCtx()):null),peer:s=>toast(s==='away'?'החבר יצא לרגע. מחכים לו…':'החבר חזר',s==='away'?4200:1800),
        state:s=>{if(host&&s==='open')store.set(SK('netLobby'),wrapLobby(code));else if(s==='play')store.set(SK('netLobby'),null);if(s==='alone'&&R.ended)R.ended.alone();else if(s!=='play'&&s!=='over')paint(s)},
        fail:message=>{store.set(SK('netLobby'),null);const was=S.room;S.room=null;if(R.fail)return R.fail(message);if(was)lobby(message)},
        again:()=>{R.ended&&R.ended.peerWants()},
        start:async({a,b,first,mine:side,w,bet})=>{const room=S.room;try{const [ca,cb]=[clubById(a.team),clubById(b.team)];const [sa,sb]=await Promise.all([loadSquad(ca.id),loadSquad(cb.id)]);if(S.room!==room)return;
            const A=buildSide(ca,sa,{participant:cleanName(a.name)||'שחקן'}),B=buildSide(cb,sb,{twin:cb.id===ca.id,participant:cleanName(b.name)||'שחקן'});
            game({sides:{a:A,b:B},me:side,first,net:room,R,wx:weatherOf(w,true),inviteWatch:true,bet:cleanBet(bet),emo:(R.emo={show:null,send:null}),exit:()=>{closeRoom();setInvite('');intro()}})}catch(e){console.error(e);closeRoom();lobby(MSG.version)}}}});
    paint('connecting')}


  /* ---------- more ways to play: cup, survival, the daily challenge, my numbers ---------- */
  const pct=(a,b)=>b?Math.round(a/b*100)+'%':'—';
  function statsScreen(){const st=S.stats,D=st.daily;
    const row=(k,v)=>`<div class="stat"><span>${k}</span><b>${v}</b></div>`;
    show('stats',top('הסטטיסטיקה שלי',true,'נשמרת בטלפון הזה בלבד')+`<main class="body">${playerCardHtml(ASSET,st,{name:nameOrDefault(),crest:S.my&&clubById(S.my)?clubCrest(clubById(S.my)):''})}<button type="button" class="btn big wrapbtn" id="wrapped"><span>הסיכום שלך 2026</span></button><div class="card statlist">
      ${row('דו־קרבים',st.played)}${row('ניצחונות',st.wins+' · '+pct(st.wins,st.played))}${row('רצף ניצחונות / שיא',st.streak+' / '+st.bestStreak)}
      ${row('בעיטות / שערים',st.shots+' / '+st.goals+' · '+pct(st.goals,st.shots))}${row('הצלות כששמרת',st.saves+' מתוך '+st.faced)}${row('מלך השוערים: שיא הצלות',st.keepRuns?st.keepBest+' מתוך 10':'עוד לא שמרת')}${row('האתגר: מדינות עם V',stagesDone(st)+' מתוך '+STAGES.length)}${row('האתגר: כוכבים (השיא בכל אתגר)',scnStars(st)+' מתוך '+MAX_STARS)}
      ${row('הימורי חברים: זכיות / הפסדים',st.betsWon+' / '+st.betsLost)}${row('שיא הישרדות',st.survBest+' שערים')}${row('טורנירים: זכיות / ניסיונות',st.tourWins+' / '+st.tourPlayed)}
      ${row('אתגר יומי: רצף ימים / שיא',D.streak+' / '+D.best+' מתוך '+DAILY_KICKS)}${row('תרגול יומי: רצף ימים / שיא',st.prac.streak+' / '+st.prac.bestStreak)}${row('תרגול: דיוק / שיא',st.pracKicks?pct(st.pracPoints,st.pracKicks*3)+' / '+st.pracBest+' מתוך '+MAX_POINTS:'עוד לא התאמנת')}</div>
      <button type="button" class="btn big alt" id="album">אלבום מדבקות</button><button type="button" class="btn big alt" id="king">${goldIcon(ASSET,'crown',26)} מלך הפנדלים</button>
      <button type="button" class="link" id="reset">איפוס הסטטיסטיקה</button></main>`,el=>{el.querySelector('[data-back]').onclick=intro;el.querySelector('#wrapped').onclick=wrapped.screen;el.querySelector('#king').onclick=()=>cup.kingScreen(statsScreen);el.querySelector('#album').onclick=()=>album.screen();
      el.querySelector('#reset').onclick=()=>{const b=el.querySelector('#reset');if(b.dataset.sure){S.stats=parseStats(null);saveStats();cab.reset();statsScreen()}else{b.dataset.sure='1';b.textContent='ללחוץ שוב כדי למחוק הכול';}}})}
  /* a cup: quarter-final, semi-final, final. Win the shoot-out to go on, lose and you are out. */
  /* the cup against the computer: sixteen clubs in a World-Cup tree, four wins from the round of 16 to the final. Nothing is shown in
     advance: my own club, then my opponent when I ask for the draw, then the rest of a round after I have won it. */
  function tournament(T){const my=clubById(S.my);if(!my)return pickMine();
    if(!T){try{T=drawCup({my:{id:my.id,str:my.str},pool:Object.values(getCatalog().clubs).map(c=>({id:c.id,str:c.str}))})}catch(e){return retry('אין מספיק קבוצות לטורניר.',intro,intro)}}
    S.mode='tour';if(debug){window.__tour=T;window.__tourShow=()=>tournament(T)}const rd=Math.min(T.round,ROUNDS-1),over=T.over,known=!over&&(T.round>0||T.peek),op=known?clubById(opponentOf(T,rd)):null,won=T.champion===T.my;
    /* the columns that appeared since this screen was last drawn pop in: the draw shows the first one, every played round the next */
    const level=over?5:(T.peek||T.round>0)?T.round+1:0,before=T.shownLevel??0,fresh=[];for(let r=before;r<Math.min(level,4);r++)fresh.push(r);T.shownLevel=level;
    const {tree,results,champion}=treeHtml(T,{clubById,fresh,asset:ASSET});
    show('cup',top('טורניר נוקאאוט',true,over?(won?'אלופים!':'הטורניר הסתיים'):roundName(rd)).replace('<h1>טורניר נוקאאוט</h1>',`<h1><img class="tour-logo" src="${ASSET('penalty-crest.webp')}" alt="טורניר נוקאאוט"></h1>`)+`<main class="body center">${tree}
      ${over?`<p class="tree-next">${won?'זכית בגביע!':`האלופה: <strong>${esc(champion||'')}</strong>`}</p><button type="button" class="btn big" id="new">טורניר חדש</button><button type="button" class="btn ghost" id="home">יציאה</button>`
        :`<p class="tree-next">${known?`היריבה: <strong>${esc(op.name)}</strong> <bdi>${op.str}</bdi>`:'כל המשחקים של שמינית הגמר יוגרלו עכשיו'}</p>
          <div class="card"><button type="button" class="btn big" id="go">${known?'המשך':'הגרל את המשחקים'}</button><p class="note">מנצחים בדו־קרב מעפילים לשלב הבא. מפסידים: הטורניר נגמר. אחרי כל דו־קרב נחשפות התוצאות של שאר המשחקים והעמודה הבאה בעץ.</p></div>`}
      ${results?`<div class="card rounds">${results}</div>`:''}</main>`,el=>{
      el.querySelector('[data-back]').onclick=intro;if(over){if(won&&!T.fireworks){T.fireworks=true;fx.play('fireworks',{screen:'cup',repeat:1})}el.querySelector('#new').onclick=()=>tournament();el.querySelector('#home').onclick=intro;return}
      
      el.querySelector('#go').onclick=async()=>{if(!known){T.peek=true;return tournament(T)}
        const b=el.querySelector('#go');b.disabled=true;b.textContent='טוען…';let sa,sb;
        try{[sa,sb]=await Promise.all([loadSquad(my.id),loadSquad(op.id)])}catch(e){b.disabled=false;b.textContent='המשך';return toast('לא הצלחנו לטעון את הסגלים. בדקו את החיבור.')}if(screen!=='cup')return;
        const A=buildSide(my,sa,{participant:nameOrDefault()}),B=buildSide(op,sb,{twin:op.id===my.id,participant:'המחשב'});
        game({sides:{a:A,b:B},me:'a',first:Math.random()<.5?'a':'b',exit:intro,custom:{end(res,p,done){
          settleRound(T,rd,{won:res.won,mine:res.score.a,theirs:res.score.b});
          if(res.won&&!T.over)return {good:true,title:'עלית ל'+roundName(T.round)+'!',lines:[`${roundName(rd)}: ${res.score.a}:${res.score.b}`,'התוצאות של שאר המשחקים נחשפו בעץ'],buttons:[['next','לעץ הטורניר',()=>tournament(T)],['home','יציאה',intro,'ghost']]};
          recordTournament(S.stats,res.won?ROUNDS:rd);saveStats();
          return res.won?{good:true,title:'אלופים! זכית בגביע',lines:['ארבעה ניצחונות: מהשמינית ועד הגמר'],buttons:[['tree','לעץ המלא',()=>tournament(T)],['again','טורניר חדש',()=>tournament()],['home','יציאה',intro,'ghost']]}
            :{good:false,title:'הודחת ב'+roundName(rd),lines:[`${res.score.a}:${res.score.b} נגד ${esc(op.name)}`],buttons:[['tree','לראות את העץ המלא',()=>tournament(T)],['again','טורניר חדש',()=>tournament()],['home','יציאה',intro,'ghost']]}}}})}})}
  /* survival: one kick after another until the first miss; the keeper improves with every goal */
  async function survival(){const my=clubById(S.my);if(!my)return pickMine();S.mode='surv';
    show('surv',top('הישרדות',true)+`<main class="body center"><div class="vs-one">${crestOf(my)}<strong>${esc(my.name)}</strong></div>
      <div class="card"><p class="big">השיא שלך: <b>${S.stats.survBest}</b> שערים</p><p class="note">בועטים ברצף. החמצה אחת וזה נגמר. אחרי כל שער השוער משתפר, ומהשער השישי הסמן מהיר יותר.</p>
      <button type="button" class="btn big" id="go">התחל</button></div></main>`,el=>{
      el.querySelector('[data-back]').onclick=intro;
      el.querySelector('#go').onclick=async()=>{const b=el.querySelector('#go');b.disabled=true;b.textContent='טוען…';const op=similarOpponent(S.my);let sa,sb;
        try{[sa,sb]=await Promise.all([loadSquad(my.id),loadSquad(op.id)])}catch(e){b.disabled=false;b.textContent='התחל';return toast('לא הצלחנו לטעון את הסגלים. בדקו את החיבור.')}if(screen!=='surv')return;
        const A=buildSide(my,sa,{participant:nameOrDefault()}),B=buildSide(op,sb,{twin:op.id===my.id,participant:'המחשב'});const best=S.stats.survBest;
        game({sides:{a:A,b:B},me:'a',first:'a',exit:intro,runner:({arena,audio,hud,signal,wx})=>runSurvival({arena,audio,sides:{a:A,b:B},hud,signal,best,wx}),custom:{end(res){
          const record=recordSurvival(S.stats,res.goals);saveStats();return {good:res.goals>0,title:res.goals?`${res.goals} שערים ברצף`:'לא הבקעת הפעם',lines:[record&&res.goals?'שיא חדש!':`השיא שלך: ${S.stats.survBest}`],buttons:[['again','עוד ניסיון',survival],['home','יציאה',intro,'ghost']]}}}})}})}
  /* practice: ten kicks at a marked spot, the score is how near the ball came */
  async function practice(){const my=clubById(S.my);if(!my)return pickMine();S.mode='prac';if(practiceDone(S.stats,dayKey())){toast('התרגול היומי הושלם. חוזרים מחר');return train.hub()}const st=S.stats,acc=st.pracKicks?Math.round(100*st.pracPoints/(st.pracKicks*3)):0;
    show('prac',top('תרגול יומי',true)+`<main class="body center"><div class="vs-one">${crestOf(my)}<strong>${esc(my.name)}</strong></div>
      <div class="card"><p class="big">${st.pracRuns?`השיא שלך: <b>${st.pracBest}</b> מתוך ${MAX_POINTS}`:'עוד לא התאמנת'}</p>${st.pracRuns?`<p class="note">דיוק כללי ${acc}% · ${st.pracBulls} בולים · ${st.pracKicks} בעיטות</p>`:''}
      <p class="note">סבב אחד ביום: ${SESSION} בעיטות. מי שמתאמן כמה ימים ברצף פותח הפתעות בארון הגביעים. ימים ברצף עכשיו: <b>${st.prac.streak}</b>.</p><p class="note">בכל בעיטה מסומנת מטרה בשער, והשוער עומד באמצע. בול שווה 3 נקודות, קרוב 2, באזור 1. אחרי כל בעיטה מראים כמה סנטימטרים החטאת.</p>
      <button type="button" class="btn big" id="go">התחל</button></div></main>`,el=>{
      el.querySelector('[data-back]').onclick=train.hub;
      el.querySelector('#go').onclick=async()=>{const b=el.querySelector('#go');b.disabled=true;b.textContent='טוען…';const op=similarOpponent(S.my);let sa,sb;
        try{[sa,sb]=await Promise.all([loadSquad(my.id),loadSquad(op.id)])}catch(e){b.disabled=false;b.textContent='התחל';return toast('לא הצלחנו לטעון את הסגלים. בדקו את החיבור.')}if(screen!=='prac')return;
        const A=buildSide(my,sa,{participant:nameOrDefault()}),B=buildSide(op,sb,{twin:op.id===my.id,participant:'המחשב'});
        game({sides:{a:A,b:B},me:'a',first:'a',exit:intro,wx:null,runner:({arena,audio,hud,signal})=>runPractice({arena,audio,sides:{a:A,b:B},hud,signal}),custom:{end(res){
          const record=recordPractice(S.stats,res)&&res.points>0;recordPracticeDay(S.stats,dayKey());saveStats();
          const text=shareText({name:S.name,points:res.points,max:MAX_POINTS,accuracy:res.accuracy,bulls:res.bulls,avgCm:res.avgCm,record});
          return {practice:true,streak:S.stats.prac.streak,score:res.points,good:res.accuracy>=60,title:`${res.points} נקודות מתוך ${MAX_POINTS}`,verdict:verdict(res.accuracy),record,best:S.stats.pracBest,stats:{accuracy:res.accuracy,bulls:res.bulls,avgCm:res.avgCm},
            share:{text,url:new URL('../../',import.meta.url).href,card:{points:res.points,max:MAX_POINTS,accuracy:res.accuracy,bulls:res.bulls,avgCm:res.avgCm,name:S.name,record,best:S.stats.pracBest}},
            lines:[],buttons:[['home','יציאה',intro]]}}}})}})}
  /* the daily challenge: the same keeper and the same dice for everybody today, ten kicks, eight goals to pass */
  function dailySetup(key){const rng=makeRng('daily:'+key+':clubs'),all=Object.values(getCatalog().clubs).sort((a,b)=>a.id<b.id?-1:1);const my=all[Math.floor(rng()*all.length)];
    const near=all.filter(c=>c.id!==my.id).sort((a,b)=>Math.abs(a.str-my.str)-Math.abs(b.str-my.str)).slice(0,6);return {my,op:near[Math.floor(rng()*near.length)]}}
  function daily(){S.mode='daily';const key=dayKey(),{my,op}=dailySetup(key),D=S.stats.daily;
    if(dailyDone(S.stats,key)){toast('האתגר היומי הושלם. חוזרים מחר');return intro()}
    show('daily',top('אתגר יומי',true,key)+`<main class="body center"><div class="versus one"><div>${crestOf(my)}<strong>${esc(my.name)}</strong></div><b class="vs">נגד</b><div>${crestOf(op)}<strong>${esc(op.name)}</strong></div></div>
      <div class="card"><p class="note">${DAILY_KICKS} בעיטות. כדי לעבור צריך לפחות <b>${DAILY_PASS}</b> שערים. אותו שוער ואותם קוביות לכולם היום.</p><p class="note">שלוש החמצות והאתגר נגמר: מתחילים מהתחלה, עד שעוברים.</p>
      <p class="wx-today" data-id="${dailyWeather(key).id}"><small>תנאי היום</small><strong>${esc(weatherLine(dailyWeather(key)))}</strong></p>
      <p class="note">ימים ברצף: ${D.streak} · שיא: ${D.best} מתוך ${DAILY_KICKS}</p><button type="button" class="btn big" id="go">התחל את האתגר</button></div></main>`,el=>{
      el.querySelector('[data-back]').onclick=intro;
      el.querySelector('#go').onclick=async()=>{const b=el.querySelector('#go');b.disabled=true;b.textContent='טוען…';let sa,sb;
        try{[sa,sb]=await Promise.all([loadSquad(my.id),loadSquad(op.id)])}catch(e){b.disabled=false;b.textContent='התחל';return toast('לא הצלחנו לטעון את הסגלים. בדקו את החיבור.')}if(screen!=='daily')return;
        const A=buildSide(my,sa,{participant:nameOrDefault()}),B=buildSide(op,sb,{participant:'המחשב'});
        game({sides:{a:A,b:B},me:'a',first:'a',exit:intro,wx:dailyWeather(key),runner:({arena,audio,hud,signal,wx})=>runDaily({arena,audio,sides:{a:A,b:B},hud,signal,key,wx}),custom:{end(res){
          const pass=res.goals>=DAILY_PASS;if(pass){recordDaily(S.stats,key,res.goals);saveStats()}
          const row=kickMarks([...res.marks.map(v=>v?'g':'k'),...Array(Math.max(0,res.kicks-res.marks.length)).fill('')]);
          if(!pass)return {good:false,title:res.ended?'שלוש החמצות: האתגר נגמר':`${res.goals} מתוך ${DAILY_KICKS}`,lines:[row,`צריך לפחות ${DAILY_PASS} שערים. מתחילים מהתחלה`],buttons:[['again','נסה שוב',daily],['home','יציאה',intro,'ghost']]};
          return {good:true,title:`עברת! ${res.goals} מתוך ${DAILY_KICKS}`,lines:[row,`האתגר היומי הושלם · ימים ברצף: ${S.stats.daily.streak}`],buttons:[['share','שתף את התוצאה',async()=>{const text=`Penalty Hero · אתגר יומי ${key} · ${dailyWeather(key).name}\n${row} ${res.goals}/${DAILY_KICKS}`;try{if(navigator.share)await navigator.share({text});else{await navigator.clipboard.writeText(text);toast('הועתק')}}catch(e){}},'alt',true],['home','יציאה',intro,'ghost']]}}}})}})}

  /* ---------- 8: the duel ---------- */
  function game({sides,me,first,net=null,R=null,again=null,exit,runner=null,custom=null,wx,emo=null,watch=false,inviteWatch=false,bet=''}){const other=me==='a'?'b':'a';const W=wx===undefined?lookWx():wx;let arena=null,ac=new AbortController(),over=false;
    const row=k=>`<div class="hud-row" data-side="${k}">${crestOf(sides[k].club)}<div class="hud-names"><strong>${esc(sides[k].club.short||sides[k].club.name)}</strong><small>${esc(sides[k].participant)}${k===me&&!watch?' · אתה':''}</small></div><span class="marks" aria-hidden="true"></span><b class="score">0</b></div>`;
    show('game',`<div class="hud"><div class="hud-side${inviteWatch&&net?.code?' three':''}"><button type="button" class="icon" id="quit" aria-label="יציאה מהדו־קרב">${ic('close',{size:20})}</button><button type="button" class="icon mute" data-mute aria-label="השתקה" aria-pressed="${audio.muted}">${muteIcon()}</button>${inviteWatch&&net?.code?`<button type="button" class="icon" id="watchlink" aria-label="הזמן צופים לדו־קרב">${ic('share',{size:20})}</button>`:''}</div><div class="hud-rows">${row(me)}${row(other)}</div></div>
      <div class="arena" id="arena"></div><div class="who" id="who" aria-live="polite"></div><div class="panel" id="panel" hidden></div>`,el=>{
      const release=keepAwake();const guard=e=>{if(net&&!over){e.preventDefault();e.returnValue=''}};window.addEventListener('beforeunload',guard);
      arena=createArena(el.querySelector('#arena'),{debug,audio,force2d,fx,look:()=>cab.look(),quality:()=>({level:qualityLevel(S.set.quality,S.qAuto),auto:S.set.quality==='auto'&&(!debug||params.has('adapt'))}),onQuality:l=>{S.qAuto=Math.max(S.qAuto,l);store.set('qAuto',String(S.qAuto))}});if(debug)window.__ph={arena,sides,me,net};audio.bedOn();
      if(emo){const layer=createReactions(el.querySelector('#arena'));emo.show=layer.show;if(emo.send)el.querySelector('#who').before(reactionBar(EMOJIS,e=>{if(emo.send(e))layer.show(e)}))}   /* reactions fly over the arena; watchers send them, players only see them */
      if(bet)el.querySelector('#arena').insertAdjacentHTML('beforeend',`<div class="bet-pill" role="note">${esc(betLine(bet))}</div>`);
      preloadFaces([sides.a,sides.b]);
      const hud={turn({turn,taker,keeper,iKick,takerSide,keeperSide}){for(const r of el.querySelectorAll('.hud-row'))r.classList.toggle('on',r.dataset.side===turn.side);
          const kit=kitsFor(takerSide,keeperSide).kit;   /* the face waits in the club's colour with the shirt number until the photograph is in */
          el.querySelector('#who').innerHTML=`<button type="button" class="face" data-pid="${esc(taker.id)}" style="--kit:${kit};--ink:${inkFor(kit)}" aria-label="תמונת ${esc(taker.he)}"><b>${taker.no}</b></button><div><strong>בועט: ${esc(taker.he)} <bdi class="no">${taker.no}</bdi></strong><small>בעיטה <bdi>${taker.shot}</bdi> · בשער: ${esc(keeper.he)} <bdi>${keeper.keep}</bdi></small></div><span class="role ${watch?'watch':iKick?'kick':'keep'}">${watch?'צופה':iKick?'אתה בועט':'אתה בשער'}${turn.sudden?' · הכרעה':''}</span>`;
          loadFace(taker).then(f=>{const box=el.querySelector('#who .face');if(!f||!box||box.dataset.pid!==taker.id)return;const img=new Image();img.alt='';img.decoding='async';img.draggable=false;
            img.onload=()=>{if(box.isConnected&&box.dataset.pid===taker.id){box.append(img);box.classList.add('has')}};img.src=f.src;
            if(f.credit){box.title=`צילום: ${f.credit.author} · ${f.credit.license}`;box.onclick=()=>toast(`צילום: ${f.credit.author||'לא ידוע'}${f.credit.license?' · '+f.credit.license:''} · Wikimedia Commons`,3200)}})},
        last({iKick,result}){recordKick(S.stats,{iKick,how:result.how})},
        solo({marks,best,label,total,score,cap}){const mine=el.querySelector(`.hud-row[data-side="${me}"]`),oth=el.querySelector(`.hud-row[data-side="${other}"]`);const goals=marks.filter(Boolean).length;
          const slots=total||Math.max(5,marks.length+1);mine.classList.add('on');oth.classList.remove('on');
          mine.querySelector('.marks').innerHTML=Array.from({length:slots},(_,i)=>`<i class="${marks[i]===1?'in':marks[i]===2?'mid':marks[i]===0?'no':''}"></i>`).join('');mine.querySelector('.score').textContent=score??goals;
          oth.querySelector('.marks').innerHTML='';oth.querySelector('.hud-names small').textContent=total?(label||'אתגר יומי'):'שיא אישי';oth.querySelector('.score').textContent=cap??(total?total:best||0)},
        marks(duel){const sc=scoreOf(duel);for(const r of el.querySelectorAll('.hud-row')){const k=r.dataset.side;r.querySelector('.score').textContent=sc[k];r.querySelector('.marks').innerHTML=marksOf(duel,k).map(v=>`<i class="${v===1?'in':v===0?'no':''}"></i>`).join('');r.querySelector('.marks').setAttribute('aria-label',marksOf(duel,k).map(v=>v===1?'שער':v===0?'החמצה':'').filter(Boolean).join(', '))}}};
      hud.marks({kicks:{a:[],b:[]},log:[],winner:null,first});
      el.querySelector('#watchlink')?.addEventListener('click',()=>shareWatch(net.code));
      const stop=()=>{if(over)return;over=true;ac.abort();audio.stopAll()};
      const quit=()=>{stop();if(R)R.fail=null;exit()};
      el.querySelector('#quit').onclick=()=>{if(over)return quit();const p=el.querySelector('#panel');p.hidden=false;p.innerHTML=resPanel('ask','לצאת מהדו־קרב?',`<button type="button" class="btn big" id="stay">ממשיכים לשחק</button><button type="button" class="btn big alt" id="leave">יציאה למסך הפנדלים</button>`);
        p.querySelector('#stay').onclick=()=>{p.hidden=true;p.innerHTML=''};p.querySelector('#leave').onclick=quit};
      const vis=()=>{if(document.hidden){arena.pause();audio.suspend()}else{arena.resume();audio.resume()}};document.addEventListener('visibilitychange',vis);
      const failed=message=>{if(over)return;stop();const p=el.querySelector('#panel');p.hidden=false;p.innerHTML=resPanel('bad','המשחק הופסק',`<p class="res-line">${esc(message)}</p><button type="button" class="btn big" id="home">חזרה למסך הפנדלים</button>`);p.querySelector('#home').onclick=()=>{if(R)R.fail=null;exit()}};
      if(R)R.fail=failed;
      let rival=null,sticker=null;
      (runner?runner({arena,audio,hud,signal:ac.signal,wx:W}):runDuel({arena,audio,sides,me,first,net,hud,signal:ac.signal,wx:W})).then(res=>{over=true;audio.bedOff();if(!runner){audio.finale();recordDuel(S.stats,{won:res.won,conceded:res.score[other]});if(net&&bet)recordBet(S.stats,res.won);if(!runner&&!net&&res.won)sticker=collect(S.stats,sides[other].club.id)?sides[other].club.name:null;if(net)rival=recordRival(S.stats,sides[other].participant,res.won);saveStats();if(res.won)audio.win();if(net)net.finish()}else saveStats();let news=[];if(!custom)news=cab.fresh();
        if(custom){const v=custom.end(res),p=el.querySelector('#panel');news=cab.fresh();p.hidden=false;if(v.good&&runner)audio.win();p.innerHTML=v.practice?practicePanel(v,news):resPanel(v.good?'good':'bad',v.title,`${v.lines.map(l=>`<p class="res-line">${l}</p>`).join('')}${cab.rows(news)}${v.buttons.map(([id,label,fn,cls,keep])=>`<button type="button" class="btn ${cls==='ghost'?'ghost':cls==='alt'?'big alt':'big'}" data-act="${id}">${esc(label)}</button>`).join('')}`);
          if(v.practice)wireShare(p,v);
          for(const b of v.buttons)for(const node of p.querySelectorAll(`[data-act="${b[0]}"]`))node.onclick=()=>{b[4]?b[2]():(over=true,b[2]())};return}
        const p=el.querySelector('#panel');p.hidden=false;const paintEnd=(status='')=>{p.innerHTML=resPanel(res.won?'good':'bad',res.won?'ניצחת בדו־קרב!':'הפסדת בדו־קרב',`<div class="res-vs" role="group" aria-label="התוצאה הסופית">${vsSide(sides[me],res.score[me],res.won)}<span class="res-colon" aria-hidden="true">:</span>${vsSide(sides[other],res.score[other],!res.won)}</div>
            ${sticker?`<p class="res-line sticker">מדבקה חדשה באלבום: ${esc(sticker)}</p>`:''}${rival?`<p class="res-line rival">${esc(rivalLine(rival))}</p>`:''}${net&&bet?betPanel(bet,res,sides,me,other):''}${cab.rows(news)}${status?`<p class="res-line" role="status">${esc(status)}</p>`:''}<button type="button" class="btn big" id="again">משחק חוזר</button><button type="button" class="btn big alt" id="swap">החלף קבוצה</button><button type="button" class="btn ghost" id="home">יציאה למסך הפנדלים</button>`);
          p.querySelector('#home').onclick=()=>{if(R)R.fail=null;exit()};
          p.querySelector('#betshare')?.addEventListener('click',e=>shareBet(e.currentTarget,{bet,res,sides,me,other}));
          p.querySelector('#again').onclick=()=>{if(!net)return again();net.again();paintEnd(net.theirAgain?'מתחילים…':'ביקשת משחק חוזר. ממתין ליריב…');p.querySelector('#again').disabled=true};
          p.querySelector('#swap').onclick=()=>{if(!net){S.mode='cpu';return pickMine()}picker({title:'החלף קבוצה',note:'החדר נשאר פתוח',back:()=>back2(),done:id=>{S.my=id;store.set('club',id);back2(true)}})}};
        const back2=ask=>{show('room',top('משחק חוזר',false)+`<main class="body center"><div class="vs-one">${crestOf(clubById(S.my))}<strong>${esc(clubById(S.my).name)}</strong></div><div class="card"><p class="note" role="status">${ask?'ממתין ליריב…':'החדר פתוח.'}</p>${ask?'<div class="spinner"></div>':'<button type="button" class="btn big" id="again2">משחק חוזר</button>'}<button type="button" class="btn ghost" id="home2">יציאה למסך הפנדלים</button></div></main>`,e2=>{
          e2.querySelector('#home2').onclick=()=>{R.fail=null;exit()};e2.querySelector('#again2')?.addEventListener('click',()=>{net.again();back2(true)})});if(ask)net.again()};
        if(R){R.ended={peerWants:()=>{if(screen==='game'&&!p.querySelector('#again')?.disabled)paintEnd('היריב רוצה משחק חוזר')},alone:()=>{if(screen==='game')paintEnd('היריב עזב את החדר')}};R.fail=m=>{if(screen==='game')paintEnd(m);else lobby(m)}}
        paintEnd(net&&net.theirAgain?'היריב רוצה משחק חוזר':'')},
        e=>{if(e&&e.name==='AbortError')return;console.error(e);failed(e&&e.message||'תקלה במשחק')});
      return()=>{over=true;ac.abort();release();window.removeEventListener('beforeunload',guard);document.removeEventListener('visibilitychange',vis);audio.stopAll();try{arena.dispose()}catch(e){}if(emo)emo.show=null;if(debug)window.__ph=null;if(R){R.ended=null}}})}

  const fx=createStandFx({asset:ASSET,root,enabled:()=>qualityLevel(S.set.quality,S.qAuto)<2});if(debug)window.__fx=fx;
  const cab=cabinetFeature({S,show,top,store,intro,toast,audio,asset:ASSET});
  /* the cloud save: every change to what the player keeps is filed a few seconds later; leaving the page files what is waiting */
  const cloud=createCloud({getConfig:()=>loadNetConfig(new URL('../../config/network.json',import.meta.url)),read:k=>store.get(k),write:(k,v)=>store.set(k,v)});
  store.on=k=>{if(SYNC_KEYS.includes(k))cloud.touch()};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cloud.flush();const r=S.room;if(r){if(document.hidden)r.away();else r.back()}});addEventListener('pageshow',e=>{if(e.persisted&&S.room)S.room.back()});addEventListener('pagehide',()=>{cloud.flush()});
  if(debug)window.__cloud=cloud;
  const watch=watchFeature({S,show,top,esc,toast,clubById,loadSquad,buildSide,cleanName,game,intro,getTransport,forgetLink});
  const album=albumFeature({S,show,top,intro,clubById,catalog:getCatalog,back:intro});
  const challenge=challengeFeature({S,show,top,crestOf,toast,clubById,loadSquad,buildSide,similarOpponent,game,intro,saveStats,nameOrDefault,pickMine,collect});
  const wrapped=wrappedFeature({S,show,top,ASSET,debug,clubById,intro,back:()=>statsScreen()});
  const train=trainFeature({S,show,top,crestOf,toast,clubById,loadSquad,buildSide,similarOpponent,game,intro,saveStats,nameOrDefault,pickMine,practiceDone,pickIn:picker,catalog:getCatalog,store,asset:ASSET,debug});
  const settings=settingsFeature({S,show,top,store,intro,audio,haptics,toast,setName,muteIcon,cloud});
  const cupDone=won=>{recordCup(S.stats,won);saveStats();const f=cab.lines(cab.fresh());if(f.length)toast(f.join(' · '),4800)};
  const cup=cupFeature({fx,cupDone,S,show,top,crestOf,toast,store,getCatalog,clubById,loadSquad,buildSide,cleanName,nameOrDefault,inviter,hostWeather:()=>lookWx().id,setName,intro,game,keepAwake,audio,RULES_VERSION,loadTransport,pickClub:picker});
  S.cupInvite=cup.parseInvite(params);
  /* ---------- start ---------- */
  show('boot',`<div class="boot"><img src="${ASSET('penalty-crest.webp')}" alt="" width="220" height="185"><p role="status">טוען…</p></div>`);
  /* While the player types a name and picks a club, the stadium is already on its way: the 3D code and the pictures
     the first kick needs are fetched now, so the duel opens without a long wait. Failures here are silent — the arena
     loads the same files itself and reports what is missing. */
  const warmUp=()=>{import('../../assets/penalties29/demo3d/preload.js').then(m=>m.preloadStadium()).catch(()=>{});import('../../assets/penalties29/demo3d/penalty.js').catch(()=>{})};
  let readyDone;const ready=new Promise(r=>readyDone=r);   /* the opening film waits for this: 'ok' once the home screen stands, 'error' when the catalogue could not load */
  const boot=()=>loadCatalog().then(()=>{if(S.my&&!clubById(S.my))S.my=null;intro();setTimeout(warmUp,400);readyDone('ok')},e=>{console.error(e);readyDone('error');retry('לא הצלחנו לטעון את נתוני הקבוצות. בדקו את החיבור.',()=>{show('boot','<div class="boot"><p>טוען…</p></div>');boot()},()=>location.reload())});
  boot();
  return {state:S,go:{intro,pickMine,opponent,before,lobby},ready}}
