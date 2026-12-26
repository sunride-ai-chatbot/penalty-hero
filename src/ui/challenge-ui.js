// A challenge sent as a link: five kicks that are the same for everyone, no server. Who sends plays first, the friend sees the score and tries to beat it.
import {challengeQuery,parseChallenge,newSeed,keyOf,verdict,KICKS} from '../core/challenge.js';
import {runDaily} from '../game/solo.js';
import {recordRival,rivalLine,rivalOf} from '../core/rivals.js';
import {shareResult} from './share-card.js';
import {esc} from './crest.js';
import {kickMarks} from './gold-icons.js';
export {parseChallenge};
export function challengeFeature(C){const {S,show,top,crestOf,toast,clubById,loadSquad,buildSide,similarOpponent,game,intro,saveStats,nameOrDefault,pickMine,collect}=C;
  const base=()=>new URL('../../',import.meta.url).href;
  const linkOf=spec=>base()+'?'+challengeQuery(spec);
  const row=marks=>kickMarks([...marks.map(v=>v?'g':'k'),...Array(Math.max(0,KICKS-marks.length)).fill('')]);
  /** the screen before the kicks. spec: a received challenge, or null to make a new one (with the player's own club) */
  function start(spec=null){const mine=!spec;
    if(mine&&!clubById(S.my))return pickMine();
    const seed=spec?spec.seed:newSeed(),myId=spec?spec.my:S.my,opId=spec?spec.opp:similarOpponent(S.my).id,my=clubById(myId),op=clubById(opId);if(!my||!op)return intro();
    show('challenge',top(mine?'אתגר לחבר':'אתגר מחבר',true)+`<main class="body center"><div class="versus one"><div>${crestOf(my)}<strong>${esc(my.name)}</strong></div><b class="vs">נגד</b><div>${crestOf(op)}<strong>${esc(op.name)}</strong></div></div>
      <div class="card">${spec?`<p class="note"><b>${esc(spec.name||'חבר')}</b> קלע <b>${spec.goals}</b> מתוך ${KICKS}. תנצח אותו.</p>`:`<p class="note">${KICKS} בעיטות. אחר כך שולחים לחבר קישור עם התוצאה, והוא בועט את אותן ${KICKS} בעיטות מול אותו שוער.</p>`}
      <p class="note">אותם בועטים, אותו שוער ואותן קוביות לשניכם.</p><button type="button" class="btn big" id="go">התחל</button></div></main>`,el=>{
      el.querySelector('[data-back]').onclick=intro;
      el.querySelector('#go').onclick=async()=>{const b=el.querySelector('#go');b.disabled=true;b.textContent='טוען…';let sa,sb;
        try{[sa,sb]=await Promise.all([loadSquad(my.id),loadSquad(op.id)])}catch(e){b.disabled=false;b.textContent='התחל';return toast('לא הצלחנו לטעון את הסגלים. בדקו את החיבור.')}
        const A=buildSide(my,sa,{participant:nameOrDefault()}),B=buildSide(op,sb,{participant:'המחשב'});
        game({sides:{a:A,b:B},me:'a',first:'a',exit:intro,wx:null,runner:({arena,audio,hud,signal,wx})=>runDaily({arena,audio,sides:{a:A,b:B},hud,signal,key:keyOf(seed),kicks:KICKS,need:0,wx}),custom:{end:res=>finish({res,spec,seed,myId,opId})}})}})}
  /** the result panel: for the sender, the link to send; for the friend, who won, and a new challenge back */
  function finish({res,spec,seed,myId,opId}){const marks=res.marks,goals=res.goals;
    if(!spec){const url=linkOf({seed,my:myId,opp:opId,goals,name:nameOrDefault()}),text=`${nameOrDefault()} קלע ${goals} מתוך ${KICKS} בפנדלים. תנצח אותי?`;
      return {good:goals>=3,title:`${goals} מתוך ${KICKS}`,lines:[row(marks),'שלח את הקישור לחבר ותראה אם הוא מנצח אותך'],buttons:[['send','שלח לחבר',async()=>{const how=await shareResult({text,url});if(how==='clipboard')toast('הקישור הועתק, אפשר להדביק');else if(how==='none')toast('השיתוף לא נתמך כאן')},'big',true],['home','יציאה',intro,'ghost']]}}
    const v=verdict(goals,spec.goals,spec.name||'החבר');if(v.won!==null){recordRival(S.stats,spec.name,v.won)}else recordRival(S.stats,spec.name,false);
    if(v.won&&collect)collect(S.stats,opId);saveStats();
    const back=linkOf({seed:newSeed(),my:myId,opp:opId,goals,name:nameOrDefault()}),text=`${v.text} בפנדלים. עכשיו תורך:`;
    return {good:v.won===true,title:v.won?'ניצחת!':v.won===false?'הפסדת':'תיקו',lines:[row(marks),esc(v.text),esc(rivalLine(rivalOf(S.stats,spec.name)))].filter(Boolean),
      buttons:[['send','שלח אתגר חזרה',async()=>{const how=await shareResult({text,url:back});if(how==='clipboard')toast('הקישור הועתק, אפשר להדביק')},'big',true],['home','יציאה',intro,'ghost']]}}
  return {start}}
