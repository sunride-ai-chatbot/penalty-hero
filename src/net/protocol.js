// The network duel: two phones, one room, no trusted server.
//
// Protocol v3 (not compatible with the source game's v1 — the room prefix differs, so the two never meet):
//   hi     guest -> host   {team, name, rules, catalog}           repeated until `start` arrives
//   start  host  -> guest  {to, n, a:{team,name,hash}, b:{team,name,hash}, first, salt, w, bet?}   w: the conditions on the pitch (weather.js), the host's choice; bet: what the loser owes (bet.js), only ever shown
//   c      both            {n, k, h}        commitment for kick k: h = SHA-256(choice + '|' + nonce)
//   r      both            {n, k, choice, nonce}   sent only after the other side's commitment arrived
//   again  both            {team}           wants another duel in this room (maybe with another club)
//   bye / p / full                           leaving / keep-alive / the room already has two players
//   away / back                              a phone left for another app for a while (the other waits longer) / is here again
//   watch  spectator -> host   "I am watching": the host answers with `log`, everything settled so far (see spectate.js)
//   log    host -> everybody   {n, g, a, b, first, w, salt, bet?, kicks:[{k, kn, gn, kc, gc}]}   both nonces and both choices of every settled kick
//   emo    anybody -> everybody {e}       a reaction (one of EMOJIS) that flies over the arena; never changes the duel
// Every message carries v (protocol), f (sender id). `n` is the number of the duel in this room.
//
// Coming back: the phone keeps a session (on.save) with its own commitments and what it has seen of the other's, and a room made
// with that session as `resume` has the same id, the same duel number and salt and the same kicks, so the other phone cannot tell
// the difference. A kick already answered is rebuilt without animation; a kick answered by me but not yet by them goes on from my
// stored commitment (never a new choice: the hash must match). Messages are idempotent, so a repeated commit or reveal changes nothing.
//
// A kick is resolved on both phones from the two revealed choices and a seed made from both nonces, through the same
// resolveKick(); neither side can see the other's choice before committing its own, and a reveal that does not match
// its commitment ends the duel. This keeps honest phones in agreement and stops peeking. It is not a referee: a
// modified client can still commit any aim it likes. A server-side resolver would be needed to rule that out.
import {RULES_VERSION} from '../core/rules.js';
import {cleanBet} from '../core/bet.js';
export const PROTOCOL=3;
/** the reactions a watcher can send; anything else is dropped on arrival */
export const EMOJIS=['🔥','👏','😱','😂','⚽','🧤'];
export const cleanEmoji=e=>EMOJIS.includes(e)?e:'';
const hex=buf=>[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
export async function sha256(text){return hex(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))}
export function randomNonce(){const a=new Uint8Array(16);globalThis.crypto.getRandomValues(a);return hex(a)}
export const encodeChoice=c=>c.d?('d:'+c.d.x.toFixed(2)+':'+c.d.y.toFixed(2)):('k:'+c.x.toFixed(2)+':'+c.y.toFixed(2)+':'+c.m.toFixed(3)+':'+(c.c||0)+':'+(c.f?1:0));
export function validChoice(c,kicker){if(!c||typeof c!=='object')return false;
  if(kicker)return Number.isFinite(c.x)&&Number.isFinite(c.y)&&Number.isFinite(c.m)&&Math.abs(c.x)<=6&&c.y>=0&&c.y<=4&&c.m>=.05&&c.m<=1&&(c.c===0||c.c===1||c.c===-1)&&(c.f===undefined||c.f===0||c.f===1);
  return !!c.d&&typeof c.d==='object'&&Number.isFinite(c.d.x)&&Number.isFinite(c.d.y)&&Math.abs(c.d.x)<=3.5&&c.d.y>=.1&&c.d.y<=2.5}
export const MSG={connecting:'מתחבר…',full:'החדר הזה כבר מלא',version:'הגרסאות של שני הטלפונים שונות. רעננו את המשחק בשניהם ונסו שוב.',mismatch:'הנתונים מהטלפון השני לא תואמים. המשחק הופסק.',left:'היריב עזב את המשחק',silent:'אין תשובה מהיריב. בדקו את החיבור ונסו שוב.',nobody:'אף אחד לא הצטרף לחדר',offline:'אין חיבור לאינטרנט. בדקו את החיבור ונסו שוב.',service:'שירות המשחק ברשת לא זמין כרגע. נסו שוב בעוד כמה דקות.'};

/**
 * One end of a room.
 *   connect      transport function
 *   host         true for the phone that opened the room
 *   me           () => {team, name, hash}   my club id, my name, my squad's hash — read again for every duel
 *   catalog      catalog version string
 *   resolveTeam  async teamId => squad hash, or null when this phone does not know the club
 *   weather      () => id of the conditions for the next duel (the host's side; the guest takes what the start message says)
 *   on           {state(s), start({a,b,first,mine,n}), again(peerWants), fail(message)}
 */
/** the timers, in ms: retry (the resend beat), silence (no message at all), away (silence after the other said `away`), resume (how long a returning phone waits to hear the other), revive (hidden this long: rebuild the connection), lobby */
export const TIMERS={retry:1200,silence:45000,away:240000,resume:25000,revive:6000,lobby:600000};
/** a session read back from storage, or null when it is not one this version can use */
export function cleanResume(o){try{if(!o||o.v!==1||typeof o.id!=='string'||typeof o.peer!=='string'||!o.peer||!/^[A-Z2-9]{6}$/.test(String(o.code))||!Number.isInteger(o.n)||o.n<1||(o.mine!=='a'&&o.mine!=='b')||typeof o.salt!=='string'||!o.a||!o.b||typeof o.a.team!=='string'||typeof o.b.team!=='string'||!Array.isArray(o.kicks))return null;
  return {...o,first:o.first==='b'?'b':'a',w:String(o.w||'clear').slice(0,12),bet:cleanBet(o.bet),peerTeam:String(o.peerTeam||''),peerName:String(o.peerName||'').slice(0,24),kicks:o.kicks.filter(x=>x&&Number.isInteger(x.k)&&x.k>=0&&x.mine&&typeof x.mine.nonce==='string'&&typeof x.mine.h==='string'&&x.mine.choice&&(!x.done||(x.their&&x.their.choice&&x.seed))).slice(-40)}}catch(e){return null}}
export function createRoom({connect,code,host,me,catalog,resolveTeam,on,weather=()=>'clear',bet=()=>'',timers={},now=()=>Date.now(),random=Math.random,resume=null}){
  const TM={...TIMERS,...timers};resume=cleanResume(resume);if(resume&&(resume.code!==code||resume.host!==!!host))resume=null;
  const id=resume?resume.id:randomNonce().slice(0,12);let ch=null,peer=null,state='connecting',duel=null,n=0,startMsg=null,last=now(),tick=null,closed=false,wantAgain=false,theirAgain=false,peerTeam=null,peerName='',starting=0,info=null,peerAway=false,awayAt=0,lastPulse=now(),reviving=false;
  const kicks=new Map();const kickOf=k=>{if(!kicks.has(k))kicks.set(k,{});return kicks.get(k)};
  let resumedDone=[];
  if(resume){peer=resume.peer;peerTeam=resume.peerTeam;peerName=resume.peerName;n=resume.n;duel={n,mine:resume.mine,salt:resume.salt};info={a:resume.a,b:resume.b,first:resume.first,w:resume.w,bet:resume.bet};starting=n;state='play';
    startMsg=host?{t:'start',to:peer,n,a:info.a,b:info.b,first:info.first,salt:duel.salt,w:info.w,...(info.bet?{bet:info.bet}:{})}:null;
    for(const x of resume.kicks)kicks.set(x.k,{iKick:!!x.iKick,mine:x.mine,theirH:x.theirH||undefined,their:x.their||undefined,sentR:!!x.sentR,done:!!(x.done&&x.their&&x.seed),seed:x.done?x.seed:undefined});
    resumedDone=[...kicks.entries()].filter(([,K])=>K.done).map(([k])=>k).sort((a,b)=>a-b)}
  /** what a returning phone needs: who is who, and every kick this phone answered (its own commitment and nonce, what it saw of the other's) */
  function snapshot(){if(!duel||!info||closed)return null;const ks=[...kicks.entries()].filter(([,K])=>K.mine).sort((x,y)=>x[0]-y[0]).slice(-40).map(([k,K])=>({k,iKick:!!K.iKick,mine:K.mine,theirH:K.theirH||null,their:K.their||null,sentR:!!K.sentR,done:!!(K.done&&K.seed),seed:K.seed||null}));
    return {v:1,code,host:!!host,id,peer,peerTeam:peerTeam||'',peerName,n:duel.n,mine:duel.mine,salt:duel.salt,a:info.a,b:info.b,first:info.first,w:info.w,bet:info.bet||'',kicks:ks}}
  const persist=()=>{try{on.save&&on.save(snapshot())}catch(e){console.error(e)}};
  /** for a watcher who came in late: who plays, and every settled kick with both nonces and both choices (all of it was revealed already) */
  function sendLog(){if(!duel||!info||closed)return;const done=[...kicks.entries()].filter(([,K])=>K.done&&K.seed&&K.mine&&K.their).sort((x,y)=>x[0]-y[0]).slice(-40)
      .map(([k,K])=>({k,kn:(K.iKick?K.mine:K.their).nonce,gn:(K.iKick?K.their:K.mine).nonce,kc:K.iKick?K.mine.choice:K.their.choice,gc:K.iKick?K.their.choice:K.mine.choice}));
    send({t:'log',n:duel.n,g:peer,a:info.a,b:info.b,first:info.first,w:info.w,salt:duel.salt,...(info.bet?{bet:info.bet}:{}),kicks:done})}
  const send=m=>{if(ch&&!closed)ch.send({v:PROTOCOL,f:id,...m})};
  const setState=s=>{state=s;try{on.state&&on.state(s)}catch(e){console.error(e)}};
  function fail(message){if(closed)return;const pending=[...kicks.values()];close(false);for(const K of pending)if(K.reject)K.reject(new Error(message));try{on.fail&&on.fail(message)}catch(e){console.error(e)}}
  function close(sayBye=true,keep=false){if(closed)return;if(sayBye)send({t:'bye'});closed=true;clearInterval(tick);try{ch&&ch.close()}catch(e){}ch=null;if(!keep)try{on.save&&on.save(null)}catch(e){}}
  async function beginAsHost(){const mine=me();const theirHash=await resolveTeam(peerTeam);if(closed)return;if(!theirHash){send({t:'full',to:peer,why:'version'});peer=null;return}
    n++;kicks.clear();wantAgain=theirAgain=false;const salt=randomNonce(),stake=cleanBet(bet());
    startMsg={t:'start',to:peer,n,a:{team:mine.team,name:mine.name,hash:mine.hash},b:{team:peerTeam,name:peerName,hash:theirHash},first:random()<.5?'a':'b',salt,w:String(weather()||'clear').slice(0,12),...(stake?{bet:stake}:{})};
    send(startMsg);duel={n,mine:'a',salt};info={a:startMsg.a,b:startMsg.b,first:startMsg.first,w:startMsg.w,bet:stake};persist();setState('play');on.start({a:startMsg.a,b:startMsg.b,first:startMsg.first,mine:'a',n,w:startMsg.w,bet:stake})}
  async function onMessage(m){if(closed||!m||typeof m!=='object'||!m.f||m.f===id)return;
    if(m.v!==PROTOCOL){if(m.t==='hi'&&host)send({t:'full',to:m.f,why:'version'});return}
    if(m.t==='emo'){const e=cleanEmoji(m.e);if(e)try{on.emoji&&on.emoji(e,m.f===peer)}catch(x){}return}   // from the other player or a watcher: it changes nothing but the picture
    if(m.t==='watch'){if(host&&duel&&info)sendLog();return}
    if(m.t==='hi'&&host){if(peer&&m.f!==peer)return send({t:'full',to:m.f});last=now();
      if(m.rules!==RULES_VERSION||m.catalog!==catalog)return send({t:'full',to:m.f,why:'version'});
      if(duel&&startMsg)return send(startMsg);if(state==='over'||peer)return;       // already seen: the start is on its way
      peer=m.f;peerTeam=String(m.team||'');peerName=String(m.name||'').slice(0,24);return beginAsHost()}
    if(m.t==='full'&&!host&&m.to===id&&!duel)return fail(m.why==='version'?MSG.version:MSG.full);
    if(m.t==='start'&&!host){if(m.to!==id||!m.a||!m.b||(duel&&m.n<=duel.n)||starting>=m.n)return;starting=m.n;last=now();
      const mine=me();const [ha,hb]=await Promise.all([resolveTeam(m.a.team),resolveTeam(m.b.team)]);if(closed)return;
      if(!ha||!hb||ha!==m.a.hash||hb!==m.b.hash||m.b.team!==mine.team){starting=0;return fail(MSG.version)}
      peer=m.f;n=m.n;kicks.clear();wantAgain=theirAgain=false;duel={n,mine:'b',salt:String(m.salt)};peerName=String(m.a.name||'').slice(0,24);info={a:m.a,b:m.b,first:m.first==='b'?'b':'a',w:String(m.w||'clear').slice(0,12),bet:cleanBet(m.bet)};persist();setState('play');
      return on.start({a:m.a,b:m.b,first:m.first==='b'?'b':'a',mine:'b',n,w:String(m.w||'clear').slice(0,12),bet:info.bet})}
    if(m.f!==peer)return;last=now();
    if(m.t==='away'){if(!peerAway){peerAway=true;try{on.peer&&on.peer('away')}catch(e){}}return}
    if(peerAway){peerAway=false;try{on.peer&&on.peer('back')}catch(e){}}
    if(m.t==='bye'){if(state==='over'){theirAgain=false;peer=host?null:peer;setState('alone');return}return fail(MSG.left)}
    if(m.t==='again'){if(duel)return;theirAgain=true;if(m.team)peerTeam=String(m.team);try{on.again&&on.again(true)}catch(e){}if(host&&wantAgain)beginAsHost();return}
    if(!duel||m.n!==duel.n)return;                                                   // a message of an earlier duel
    if(m.t==='c'){const K=kickOf(+m.k);if(!K.theirH)K.theirH=String(m.h);return step(+m.k)}
    if(m.t==='r'){const K=kickOf(+m.k);if(K.their||!K.theirH)return step(+m.k);     // a repeat, or a reveal before its commitment
      const digest=await sha256(encodeChoiceSafe(m.choice)+'|'+String(m.nonce));if(closed)return;
      if(digest!==K.theirH)return fail(MSG.mismatch);K.their={choice:m.choice,nonce:String(m.nonce)};persist();return step(+m.k)}}
  const encodeChoiceSafe=c=>{try{return encodeChoice(c)}catch(e){return 'invalid'}};
  /* a kick moves on as far as it can: my reveal goes out once their commitment is in, the result once both reveals are known */
  async function step(k){const K=kickOf(k);if(!K.mine||!K.resolve)return;
    if(K.theirH&&!K.sentR){K.sentR=true;persist();send({t:'r',n:duel.n,k,choice:K.mine.choice,nonce:K.mine.nonce})}
    if(K.their&&K.sentR&&!K.done){if(!validChoice(K.their.choice,!K.iKick))return fail(MSG.mismatch);K.done=true;
      const nk=K.iKick?K.mine.nonce:K.their.nonce,ng=K.iKick?K.their.nonce:K.mine.nonce;const seed=await sha256(nk+'|'+ng+'|'+k+'|'+duel.salt);K.seed=seed;persist();
      const resolve=K.resolve;K.resolve=K.reject=null;resolve({kick:K.iKick?K.mine.choice:K.their.choice,dive:(K.iKick?K.their.choice:K.mine.choice).d,seed})}}
  const api={id,code,host,get state(){return state},get peerName(){return peerName},get peerTeam(){return peerTeam},get wantAgain(){return wantAgain},get theirAgain(){return theirAgain},
    /** My choice for kick k ({x,y,m} when I kick, {d} when I keep). Resolves with both choices and the shared seed. */
    exchange(k,choice,iKick){return new Promise(async(resolve,reject)=>{if(closed||!duel)return reject(new Error(MSG.left));const K=kickOf(k);if(K.mine)return reject(new Error('kick '+k+' already played'));
      const nonce=randomNonce();const clean=iKick?{x:+(+choice.x).toFixed(2),y:+(+choice.y).toFixed(2),m:+(+choice.m).toFixed(3),c:+choice.c>0?1:+choice.c<0?-1:0,f:+choice.f>0?1:0}:{d:{x:+(+choice.d.x).toFixed(2),y:+(+choice.d.y).toFixed(2)}};
      if(!validChoice(clean,iKick)){kicks.delete(k);return reject(new Error('invalid choice'))}
      K.mine={choice:clean,nonce,h:await sha256(encodeChoice(clean)+'|'+nonce)};K.iKick=iKick;K.resolve=resolve;K.reject=reject;if(closed)return reject(new Error(MSG.left));persist();
      send({t:'c',n:duel.n,k,h:K.mine.h});step(k)})},
    /** The duel on this phone is over (both phones reach this by themselves). The room stays open for another one. */
    finish(){duel=null;startMsg=null;info=null;kicks.clear();wantAgain=theirAgain=false;persist();setState('over')},
    /** I want another duel; `team` may have changed. */
    again(){if(closed||duel)return;wantAgain=true;send({t:'again',team:me().team});if(host&&theirAgain)beginAsHost()},
    close(){close(true)},
    /** leaving for another app: the other phone waits longer (and says so to its player) */
    away(){if(closed)return;awayAt=now();send({t:'away'})},
    /** back from another app: the silence clock starts again, and a connection that sat idle for long is built anew */
    back(){if(closed)return;const gone=awayAt?now()-awayAt:0;awayAt=0;last=now();lastPulse=now();if(gone>TM.revive)revive();send({t:'back'});pulse()},
    revive,get peerAway(){return peerAway},session:snapshot,
    /** what this phone knows of kick k: null; {pending, iKick, choice}: I answered it but the answer is not complete; {done, iKick, kick, dive, seed}: it is settled */
    known(k){const K=kicks.get(k);if(!K||!K.mine)return null;
      if(K.done&&K.seed&&K.their)return {done:true,iKick:!!K.iKick,kick:K.iKick?K.mine.choice:K.their.choice,dive:(K.iKick?K.their.choice:K.mine.choice).d,seed:K.seed};
      return {pending:true,iKick:!!K.iKick,choice:K.mine.choice}},
    /** the kicks that were settled before this room was made from a session, in order: the match rebuilds them without a picture */
    get resumedKicks(){return resumedDone},
    /** go on with a kick I had answered before: the same commitment goes out again, never a new choice */
    resumeKick(k){return new Promise((resolve,reject)=>{const K=kicks.get(k);if(closed||!duel||!K||!K.mine||K.done)return reject(new Error(MSG.left));K.resolve=resolve;K.reject=reject;send({t:'c',n:duel.n,k,h:K.mine.h});step(k)})},
    /** leave without a word, as a crash does (for tests, and for a phone that means to come back) */
    detach(){close(false,true)}};
  const handler=m=>{onMessage(m).catch(e=>{console.error(e);fail(MSG.mismatch)})};
  const hello=()=>{const mine=me();send({t:'hi',team:mine.team,name:mine.name,rules:RULES_VERSION,catalog})};
  /* the beat: say again whatever the other phone may have missed. A long gap since the last beat means this phone was frozen (another app in front):
     the silence clock cannot be read across that, so it starts again and the connection is rebuilt */
  function pulse(){if(closed)return;const t=now();if(t-lastPulse>TM.retry*6+3000){last=t;revive()}lastPulse=t;
    if(state==='over'||state==='alone'){send(wantAgain?{t:'again',team:me().team}:{t:'p'});if(state==='over'&&peer&&now()-last>TM.silence){if(host)peer=null;setState('alone')}return}
    if(!duel){if(!host)hello();else if(now()-last>TM.lobby)fail(MSG.nobody);return}
    if(now()-last>(peerAway?TM.away:TM.silence))return fail(MSG.silent);
    /* say again whatever the other phone may have missed: the open kick, and the reveal of the kick before it */
    let sent=false;for(const k of [...kicks.keys()].sort((a,b)=>b-a).slice(0,2)){const K=kicks.get(k);if(!K.mine)continue;sent=true;if(!K.done)send({t:'c',n:duel.n,k,h:K.mine.h});if(K.sentR)send({t:'r',n:duel.n,k,choice:K.mine.choice,nonce:K.mine.nonce})}
    if(!sent)send(host&&startMsg&&kicks.size===0?startMsg:{t:'p'})}
  function revive(){if(closed||reviving||!ch)return;reviving=true;
    connect(code,handler).then(c=>{reviving=false;if(closed){try{c.close()}catch(e){}return}const old=ch;ch=c;try{old&&old.close()}catch(e){}last=now();send({t:'back'});pulse()},e=>{reviving=false;console.warn('revive',e)})}
  connect(code,handler).then(c=>{if(closed){try{c.close()}catch(e){}return}ch=c;last=resume?now()-(TM.silence-TM.resume):now();lastPulse=now();
    if(resume){setState('play');try{on.start({a:info.a,b:info.b,first:info.first,mine:duel.mine,n:duel.n,w:info.w,bet:info.bet||'',resumed:true})}catch(e){console.error(e)}}else setState(host?'open':'joining');
    tick=setInterval(pulse,TM.retry);if(resume)pulse();else if(!host)hello()},e=>{console.warn('room',e);if(closed)return;closed=true;try{on.fail&&on.fail(typeof navigator!=='undefined'&&navigator.onLine===false?MSG.offline:MSG.service)}catch(x){}});
  return api}
