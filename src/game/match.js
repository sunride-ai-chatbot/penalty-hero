// One shoot-out, start to finish, in any mode. The only difference between the modes is where the other side's
// choice and the random seed come from: the computer (aiKick/aiDive + a local seed) or the other phone (commit–reveal).
// The kick itself always goes through resolveKick(), and the picture only draws its result.
import {resolveKick,aiKick,aiDive,makeRng,resultWord,overTheBar,makeCallBag,leftFooted,moodOf} from '../core/rules.js';
import {createDuel,turnOf,recordKick,scoreOf,takerIndex,pressureOf,endsDuel} from '../core/duel.js';
import {kitsFor,shirtName} from '../data/catalog.js';
const sleep=(ms,signal)=>new Promise((res,rej)=>{if(signal?.aborted)return rej(Object.assign(new Error('aborted'),{name:'AbortError'}));const t=setTimeout(()=>{signal?.removeEventListener('abort',stop);res()},ms);const stop=()=>{clearTimeout(t);rej(Object.assign(new Error('aborted'),{name:'AbortError'}))};signal?.addEventListener('abort',stop,{once:true})});
/** the words over the goal: after a goal the broadcast caption (the taker's name and the power of the kick); every other result keeps its one word */
const captionOf=(word,result,taker)=>result.how==='goal'&&taker?.he?[word.text,word.good,`${taker.he} · עוצמה ${result.power}%`]:[word.text,word.good];
const callBag=makeCallBag();   // one bag for the whole visit: ten different goal calls before any repeats

/**
 * sides     {a, b} from buildSide()
 * me        'a' | 'b' — the side this phone plays
 * first     who kicks first
 * net       null against the computer, else {exchange(k, choice, iKick)}
 * hud       {turn(info), marks(duel), wait(text)}
 * wx        the conditions on the pitch (weather.js): null is clear
 * preset    a shoot-out that has already begun (a scenario): the duel to go on from, instead of a new one
 * Resolves {winner, score, won}. Rejects with AbortError when left, or with the network's message.
 */
export async function runDuel({arena,audio,sides,me,first,net=null,hud,signal,timeKick=10000,timeDive=net?10000:4500,wx=null,preset=null}){
  const duel=preset||createDuel(first),local=makeRng((Math.random()*2**32)>>>0);arena.weather&&arena.weather(wx);if(preset)hud.marks(duel);   // a scenario starts from a shoot-out that has already begun (scenarios.js)   // the same condition on both phones (weather.js)
  /* back from another app or a refresh: the kicks that were settled before are rebuilt from the saved choices, without a picture (the same resolveKick, the same seeds) */
  if(net&&net.resumedKicks&&net.resumedKicks.length){
    for(const k of net.resumedKicks){const turn=turnOf(duel);if(duel.winner||turn.k!==k)break;const x=net.known(k);if(!x||!x.done)break;
      const T=sides[turn.side],G=sides[turn.keeperSide],taker=T.order[takerIndex(T.order.length,turn.index)],keeper=G.keeper,iKick=turn.side===me;
      const result=resolveKick({aim:{x:x.kick.x,y:x.kick.y},meter:x.kick.m,shotSkill:taker.shot,keeperSkill:keeper.keep,dive:x.dive,curl:x.kick.c||0,feint:!!x.kick.f,rng:makeRng(String(x.seed)),wx});
      recordKick(duel,k,result.out);hud.last&&hud.last({turn,result,iKick})}
    hud.marks(duel)}
  while(!duel.winner){
    const turn=turnOf(duel),T=sides[turn.side],G=sides[turn.keeperSide],iKick=turn.side===me;
    const taker=T.order[takerIndex(T.order.length,turn.index)],keeper=G.keeper,kits=kitsFor(T,G);
    hud.turn({turn,taker,keeper,iKick,duel,takerSide:T,keeperSide:G});
    const ok=await arena.scene({...kits,name:shirtName(taker),number:taker.no,gkNumber:keeper.no,pid:taker.id,left:leftFooted(taker.id),mood:moodOf(sides.a.club.id)});
    if(signal?.aborted)throw Object.assign(new Error('aborted'),{name:'AbortError'});if(!ok)throw new Error('התמונה לא נטענה');
    const pressure=pressureOf(duel);arena.pressure(pressure);
    arena.info({taker:`${taker.he} #${taker.no} (${taker.shot})`,dive:'',how:''});audio?.whistle();
    arena.role({iKick,keeperTag:iKick?`בשער: ${G.participant||keeper.he}`:'אתה בשער'});
    let kick,dive,seed;
    if(net){
      const pending=net.known&&net.known(turn.k);
      if(pending&&pending.pending){arena.hint('חוזרים לבעיטה שכבר בחרת…');const x=await net.resumeKick(turn.k);kick={aim:{x:x.kick.x,y:x.kick.y},meter:x.kick.m,curl:x.kick.c,feint:!!x.kick.f};dive=x.dive;seed=x.seed}   // my choice for this kick was made before: it goes on, it is never chosen again
      else if(iKick){arena.hint('החזק, כוון ושחרר כשהסמן באזור הלבן. קשת מעקלת · אצבע שנייה מטעה');const c=await arena.askKick({shotSkill:taker.shot,keeperSkill:keeper.keep,pressure,timeMs:timeKick,signal});
        arena.hint('ממתין לשוער…');const x=await net.exchange(turn.k,{x:c.aim.x,y:c.aim.y,m:c.meter,c:c.curl,f:c.feint?1:0},true);kick={aim:{x:x.kick.x,y:x.kick.y},meter:x.kick.m,curl:x.kick.c,feint:!!x.kick.f};dive=x.dive;seed=x.seed}
      else{arena.hint('אתה בשער: גרור את העיגול למקום הזינוק ושחרר');const c=await arena.askDive({timeMs:timeDive,signal});
        arena.hint('ממתין לבעיטה…');const x=await net.exchange(turn.k,{d:c.d},false);kick={aim:{x:x.kick.x,y:x.kick.y},meter:x.kick.m,curl:x.kick.c,feint:!!x.kick.f};dive=x.dive;seed=x.seed}
    }else{seed='cpu:'+Math.floor(local()*2**32).toString(16)+':'+turn.k;
      if(iKick){arena.hint('החזק, כוון ושחרר כשהסמן באזור הלבן. קשת מעקלת · אצבע שנייה מטעה');const c=await arena.askKick({shotSkill:taker.shot,keeperSkill:keeper.keep,pressure,timeMs:timeKick,signal});kick={aim:c.aim,meter:c.meter,curl:c.curl,feint:!!c.feint};dive=aiDive(keeper.keep,local)}
      else{arena.hint('אתה בשער: גרור את העיגול למקום הזינוק ושחרר');const c=await arena.askDive({timeMs:timeDive,signal});dive=c.d;const k=aiKick(taker.shot,local,wx);kick={aim:k.aim,meter:k.meter,curl:k.curl,feint:!!k.feint};await sleep(250,signal)}}
    if(signal?.aborted)throw Object.assign(new Error('aborted'),{name:'AbortError'});
    const result=resolveKick({aim:kick.aim,meter:kick.meter,shotSkill:taker.shot,keeperSkill:keeper.keep,dive,curl:kick.curl||0,feint:kick.feint,rng:makeRng(String(seed)),wx});
    const ends=endsDuel(duel,result.out==='goal');
    arena.hint('');arena.roleOff();arena.info({dive:result.keeper.dir,how:`${result.how} x${result.x} y${result.y} p${result.power}`});
    const settle=()=>{if(!recordKick(duel,turn.k,result.out))return;            // once: a second callback, a replayed frame or a repeated message changes nothing
      const word=resultWord(result.how,iKick,result.catch,callBag);hud.marks(duel);arena.flash(...captionOf(word,result,taker));arena.cheer(word.good?1:.3);
      if(result.how==='goal')audio?.goal(iKick);else if(result.how==='save')audio?.save(result.catch);else if(result.how==='post')audio?.post();else audio?.miss(overTheBar(result));};
    await arena.play(result,{onContact:()=>audio?.kick(result.power),onResult:settle,signal,decisive:ends});settle();
    if(ends&&!signal?.aborted)await arena.replay(result,{signal});
    if(ends&&!signal?.aborted)await arena.celebrate({signal,goal:result.how==='goal',win:iKick===(result.out==='goal')});
    hud.last&&hud.last({turn,result,iKick});
    await sleep(duel.winner?500:700,signal);
  }
  const score=scoreOf(duel);return {winner:duel.winner,score,won:duel.winner===me,duel}}

/**
 * Watching two others (a cup match between friends): no choice to make, nothing to send. spec.kick(k) gives the choices and the seed once both
 * players have revealed; the picture is the same resolveKick as on their phones. Side 'a' is "us" for the words and the cheers.
 * Resolves {winner, score, won, duel}. Rejects with AbortError when left. Stats are not touched: it is not my game.
 */
export async function runWatch({arena,audio,sides,first,spec,hud,signal,wx=null}){
  const duel=createDuel(first);arena.weather&&arena.weather(wx);
  while(!duel.winner){
    const turn=turnOf(duel),T=sides[turn.side],G=sides[turn.keeperSide],iKick=turn.side==='a';
    const taker=T.order[takerIndex(T.order.length,turn.index)],keeper=G.keeper,kits=kitsFor(T,G);
    hud.turn({turn,taker,keeper,iKick,duel,takerSide:T,keeperSide:G});
    const ok=await arena.scene({...kits,name:shirtName(taker),number:taker.no,gkNumber:keeper.no,pid:taker.id,left:leftFooted(taker.id),mood:moodOf(sides.a.club.id)});
    if(signal?.aborted)throw Object.assign(new Error('aborted'),{name:'AbortError'});if(!ok)throw new Error('התמונה לא נטענה');
    const pressure=pressureOf(duel);arena.pressure(pressure);
    arena.info({taker:`${taker.he} #${taker.no} (${taker.shot})`,dive:'',how:''});audio?.whistle();arena.roleOff();arena.hint('צופים: ממתינים לבעיטה');
    const x=await spec.kick(turn.k,{signal});
    if(signal?.aborted)throw Object.assign(new Error('aborted'),{name:'AbortError'});
    const result=resolveKick({aim:{x:x.kick.x,y:x.kick.y},meter:x.kick.m,shotSkill:taker.shot,keeperSkill:keeper.keep,dive:x.dive,curl:x.kick.c||0,feint:!!x.kick.f,rng:makeRng(String(x.seed)),wx});
    const ends=endsDuel(duel,result.out==='goal');
    arena.hint('');arena.info({dive:result.keeper.dir,how:`${result.how} x${result.x} y${result.y} p${result.power}`});
    const settle=()=>{if(!recordKick(duel,turn.k,result.out))return;
      const word=resultWord(result.how,iKick,result.catch,callBag);hud.marks(duel);arena.flash(...captionOf(word,result,taker));arena.cheer(word.good?1:.3);
      if(result.how==='goal')audio?.goal(iKick);else if(result.how==='save')audio?.save(result.catch);else if(result.how==='post')audio?.post();else audio?.miss(overTheBar(result))};
    await arena.play(result,{onContact:()=>audio?.kick(result.power),onResult:settle,signal,decisive:ends});settle();
    if(ends&&!signal?.aborted)await arena.replay(result,{signal});
    if(ends&&!signal?.aborted)await arena.celebrate({signal,goal:result.how==='goal',win:iKick===(result.out==='goal')});
    await sleep(duel.winner?500:700,signal)}
  return {winner:duel.winner,score:scoreOf(duel),won:duel.winner==='a',duel}}
