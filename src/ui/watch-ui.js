// Watching a friend's duel from a link (?watch=CODE): the same listener as the league's (net/spectate.js) on the room of any duel, a screen that
// waits for it, the match drawn kick by kick as the two players reveal them, and reactions that fly over both phones. A watcher is nobody in the room.
import {createSpectator} from '../net/spectate.js';
import {MSG} from '../net/protocol.js';
import {runWatch} from '../game/match.js';
import {weatherOf} from '../core/weather.js';
import {betLine} from '../core/bet.js';

export function watchFeature(C){
  const {S,show,top,esc,toast,clubById,loadSquad,buildSide,cleanName,game,intro,getTransport,forgetLink}=C;
  let spec=null;
  const close=()=>{if(spec){try{spec.close()}catch(e){}spec=null}};
  const leave=()=>{close();forgetLink();intro()};
  const waiting=(code,text,err)=>show('watch',top('צפייה בדו־קרב',true)+`<main class="body center"><p class="code" aria-label="קוד החדר"><bdi dir="ltr">${esc(code)}</bdi></p>${err?`<p class="err" role="alert">${esc(err)}</p>`:`<p class="note" role="status">${esc(text)}</p><div class="spinner" aria-hidden="true"></div>`}<button type="button" class="btn ghost" id="back">חזרה למסך הבית</button></main>`,el=>{
    el.querySelector('[data-back]').onclick=el.querySelector('#back').onclick=leave});   // no cleanup here: the game that follows must keep the listener
  /** join the room of a duel as a watcher; resolves nothing: the screens take over from here */
  async function start(code){close();waiting(code,'מתחבר לדו־קרב…');
    const t=await getTransport();if(!t.available){return waiting(code,'','משחק ברשת לא מוגדר בגרסה הזו, אז אי אפשר לצפות.')}
    let started=false;const emo={show:null,send:e=>!!spec&&spec.emoji(e)};
    const mine=createSpectator({connect:t.connect,code,on:{emoji:e=>emo.show?.(e),fail:message=>{if(spec!==mine||started)return;waiting(code,'',message)},
      info:async({a,b,first,w,bet})=>{if(started||spec!==mine)return;started=true;
        try{const [ca,cb]=[clubById(a.team),clubById(b.team)];if(!ca||!cb)throw new Error('club');const [sa,sb]=await Promise.all([loadSquad(ca.id),loadSquad(cb.id)]);if(spec!==mine)return;
          const A=buildSide(ca,sa,{participant:cleanName(a.name)||'שחקן'}),B=buildSide(cb,sb,{twin:cb.id===ca.id,participant:cleanName(b.name)||'שחקן'}),sides={a:A,b:B};
          game({sides,me:'a',first,watch:true,bet,wx:weatherOf(w,true),emo,exit:leave,
            runner:({arena,audio,hud,signal,wx})=>runWatch({arena,audio,sides,first,spec:mine,hud,signal,wx}),
            custom:{end:res=>({good:true,title:'הדו־קרב נגמר',lines:[`${esc(A.participant)} ${res.score.a} : ${res.score.b} ${esc(B.participant)}`,`המנצח: ${esc(res.winner==='a'?A.participant:B.participant)}`,...(bet?[esc(betLine(bet))]:[])],
              buttons:[['again','לצפות בסיבוב הבא',()=>start(code)],['home','חזרה למסך הבית',leave,'ghost']]})}})}
        catch(e){console.error(e);if(spec===mine){started=false;waiting(code,'',MSG.version)}}}}});
    spec=mine}
  return {start,close};
}
