// A watcher of a match room. It never says hi, never commits and is never counted: it listens to the same channel the two players use and rebuilds
// every kick from what they reveal (both choices and both nonces give the seed, as on the players' phones), and it can send reactions.
//   watch  -> host   asked until the duel is known, then now and then
//   start / log      who plays (teams, names, the first kicker, the weather, the salt) and every kick settled so far
//   c / r            the players' commitments and reveals of the kick in progress (a reveal is checked against its commitment when that was seen)
// The host answers `watch` with `log`, so a watcher who comes in the middle of the shoot-out catches up at once.
import {PROTOCOL,sha256,encodeChoice,validChoice,EMOJIS,cleanEmoji} from './protocol.js';
import {cleanBet} from '../core/bet.js';
export {EMOJIS,cleanEmoji};
const randomId=()=>{const a=new Uint8Array(6);globalThis.crypto.getRandomValues(a);return [...a].map(b=>b.toString(16).padStart(2,'0')).join('')};
export const WATCH_MSG={none:'המשחק עוד לא התחיל, או שכבר נגמר.',silent:'המשחק נקטע: אין יותר הודעות מהשחקנים.',service:'שירות המשחק ברשת לא זמין כרגע.'};

/**
 * connect  a transport function; code  the match room
 * on       {info({a,b,first,w,n,bet}), fail(message), emoji(e), state(s)}
 * Returns  {kick(k) -> Promise<{kick,dive,seed}>, emoji(e) -> boolean, state, info, close()}
 */
export function createSpectator({connect,code,on={},timers={},now=()=>Date.now()}){
  const T={tick:500,watch:1500,watchLate:10000,none:20000,silence:60000,emoGap:600,...timers};
  const id=randomId();let ch=null,closed=false,state='connecting',info=null,lastWatch=0,lastHeard=now(),lastEmo=0,iv=null,started=now();
  const cs=new Map(),revs=new Map(),done=new Map(),waiters=new Map();   // commitments and reveals by "n:k:sender"; settled kicks; promises for kick k
  const send=m=>{if(ch&&!closed)ch.send({v:PROTOCOL,f:id,...m})};
  const setState=s=>{if(state===s)return;state=s;try{on.state&&on.state(s)}catch(e){console.error(e)}};
  const fail=message=>{if(closed)return;close();try{on.fail&&on.fail(message)}catch(e){console.error(e)}};
  function close(){if(closed)return;closed=true;clearInterval(iv);try{ch&&ch.close()}catch(e){}ch=null;for(const w of waiters.values())w.reject(new Error('closed'));waiters.clear()}
  const kickerOf=k=>k%2===0?info.first:(info.first==='a'?'b':'a');
  function know({n,f,g,a,b,first,w,salt,bet}){if(!a||!b||!f||!g||typeof salt!=='string')return;if(info&&info.n>=n)return;
    info={n,host:f,guest:g,a,b,first:first==='b'?'b':'a',w:String(w||'clear').slice(0,12),salt,bet:cleanBet(bet)};done.clear();revs.clear();setState('watching');try{on.info&&on.info({a,b,first:info.first,w:info.w,n,bet:info.bet})}catch(e){console.error(e)}}
  /** a kick is settled when both reveals are in: the same seed as on the players' phones */
  async function settle(k){if(!info||done.has(k))return;const rk=revs.get(info.n+':'+k+':'+info.host),rg=revs.get(info.n+':'+k+':'+info.guest);if(!rk||!rg)return;
    const kickerIsHost=kickerOf(k)==='a',K=kickerIsHost?rk:rg,G=kickerIsHost?rg:rk;
    if(!validChoice(K.choice,true)||!validChoice(G.choice,false))return;
    const seed=await sha256(K.nonce+'|'+G.nonce+'|'+k+'|'+info.salt);if(closed||done.has(k))return;
    const out={kick:K.choice,dive:G.choice.d,seed};done.set(k,out);const w=waiters.get(k);if(w){waiters.delete(k);w.resolve(out)}}
  async function onMessage(m){if(closed||!m||typeof m!=='object'||m.v!==PROTOCOL||typeof m.f!=='string'||m.f===id)return;
    if(m.t==='emo'){const e=cleanEmoji(m.e);if(e)try{on.emoji&&on.emoji(e,m.f)}catch(x){}return}
    if(m.t==='start'&&m.a&&m.b){lastHeard=now();know({n:+m.n,f:m.f,g:m.to,a:m.a,b:m.b,first:m.first,w:m.w,salt:m.salt,bet:m.bet});return}
    if(m.t==='log'){lastHeard=now();know({n:+m.n,f:m.f,g:m.g,a:m.a,b:m.b,first:m.first,w:m.w,salt:m.salt,bet:m.bet});
      if(info&&+m.n===info.n&&Array.isArray(m.kicks))for(const x of m.kicks){if(!x||!Number.isInteger(x.k)||done.has(x.k)||typeof x.kn!=='string'||typeof x.gn!=='string')continue;
        const kickerIsHost=kickerOf(x.k)==='a';const [hc,gc]=kickerIsHost?[x.kc,x.gc]:[x.gc,x.kc],[hn,gn]=kickerIsHost?[x.kn,x.gn]:[x.gn,x.kn];
        revs.set(info.n+':'+x.k+':'+info.host,{choice:hc,nonce:hn});revs.set(info.n+':'+x.k+':'+info.guest,{choice:gc,nonce:gn});await settle(x.k)}
      return}
    if(!info||(m.f!==info.host&&m.f!==info.guest)||+m.n!==info.n)return;     // only the two players are believed
    lastHeard=now();const k=+m.k;if(!Number.isInteger(k)||k<0)return;
    if(m.t==='c'){const key=info.n+':'+k+':'+m.f;if(!cs.has(key))cs.set(key,String(m.h));return}
    if(m.t==='r'){const key=info.n+':'+k+':'+m.f;if(revs.has(key)||typeof m.nonce!=='string')return;
      const h=cs.get(key);if(h){let d='';try{d=await sha256(encodeChoice(m.choice)+'|'+m.nonce)}catch(e){}if(d!==h)return}      // a reveal that does not match what the player committed to is not shown
      revs.set(key,{choice:m.choice,nonce:m.nonce});await settle(k)}}
  function tick(){if(closed)return;const t=now();
    if(!info){if(t-lastWatch>=T.watch){lastWatch=t;send({t:'watch'})}if(t-started>T.none)fail(WATCH_MSG.none);return}
    if(t-lastWatch>=T.watchLate){lastWatch=t;send({t:'watch'})}
    if(t-lastHeard>T.silence)fail(WATCH_MSG.silent)}
  const api={id,code,get state(){return state},get info(){return info},
    /** the settled kick k: its choices and seed, now or when the players have both revealed */
    kick(k,{signal}={}){if(done.has(k))return Promise.resolve(done.get(k));return new Promise((resolve,reject)=>{if(closed)return reject(new Error('closed'));
      const abort=()=>{waiters.delete(k);reject(Object.assign(new Error('aborted'),{name:'AbortError'}))};if(signal){if(signal.aborted)return abort();signal.addEventListener('abort',abort,{once:true})}
      waiters.set(k,{resolve,reject})})},
    /** a reaction to everybody in the room; at most one in a moment */
    emoji(e){const c=cleanEmoji(e);if(!c||closed||!ch)return false;const t=now();if(t-lastEmo<T.emoGap)return false;lastEmo=t;send({t:'emo',e:c});return true},
    close};
  connect(code,m=>{onMessage(m).catch(e=>console.error(e))}).then(c=>{if(closed){try{c.close()}catch(e){}return}ch=c;setState('waiting');lastWatch=now();started=now();lastHeard=now();send({t:'watch'});iv=setInterval(tick,T.tick)},
    e=>{if(closed)return;console.warn('watch',e);fail(WATCH_MSG.service)});
  return api}
