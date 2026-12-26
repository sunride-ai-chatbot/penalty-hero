// What the player has done, kept on this phone only. Pure functions over a plain object; the screens decide when to save.
/** the daily challenge: ten kicks, eight goals to pass; a day is done only when it was passed */
export const DAILY_KICKS=10,DAILY_PASS=8;
/** the stage ids of the challenge journey (see core/campaign.js; kept here so the saved numbers are checked without importing the scenarios) */
const CAMP_STAGES=['il','en','es','it','de','fr','nl','pt','be','cl'];
export const emptyStats=()=>({v:1,played:0,wins:0,streak:0,bestStreak:0,shots:0,goals:0,faced:0,saves:0,survRuns:0,survBest:0,tourPlayed:0,tourWins:0,tourBest:0,goalRun:0,bestGoalRun:0,shutouts:0,cupPlayed:0,cupWins:0,pracRuns:0,pracKicks:0,pracPoints:0,pracBulls:0,pracBest:0,pracBestBulls:0,keepRuns:0,keepBest:0,betsWon:0,betsLost:0,
  scn:{},camp:{},
  daily:{last:'',streak:0,bestStreak:0,best:0,total:0,scores:{}},
  prac:{last:'',streak:0,bestStreak:0,total:0,days:{}},
  chest:{last:'',streak:0,best:0,total:0,joker:0},
  rivals:{},album:{}});
export function parseStats(raw){try{const o=JSON.parse(raw||'null');if(!o||typeof o!=='object')return emptyStats();const e=emptyStats();const out={...e};
  for(const k of Object.keys(e))if(typeof e[k]==='number'&&Number.isFinite(+o[k])&&+o[k]>=0)out[k]=Math.floor(+o[k]);
  const d=o.daily&&typeof o.daily==='object'?o.daily:{};out.daily={...e.daily};for(const k of ['streak','bestStreak','best','total'])if(Number.isFinite(+d[k])&&+d[k]>=0)out.daily[k]=Math.floor(+d[k]);
  if(typeof d.last==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d.last))out.daily.last=d.last;
  out.daily.scores={};if(d.scores&&typeof d.scores==='object')for(const [k,v] of Object.entries(d.scores).slice(-60))if(/^\d{4}-\d{2}-\d{2}$/.test(k)&&Number.isFinite(+v))out.daily.scores[k]=Math.max(0,Math.min(DAILY_KICKS,Math.floor(+v)));
  const P=o.prac&&typeof o.prac==='object'?o.prac:{};out.prac={...e.prac,days:{}};for(const k of ['streak','bestStreak','total'])if(Number.isFinite(+P[k])&&+P[k]>=0)out.prac[k]=Math.floor(+P[k]);
  if(typeof P.last==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(P.last))out.prac.last=P.last;
  if(P.days&&typeof P.days==='object')for(const k of Object.keys(P.days).slice(-60))if(/^\d{4}-\d{2}-\d{2}$/.test(k))out.prac.days[k]=1;
  const H=o.chest&&typeof o.chest==='object'?o.chest:{};out.chest={...e.chest};for(const k of ['streak','best','total'])if(Number.isFinite(+H[k])&&+H[k]>=0)out.chest[k]=Math.floor(+H[k]);
  out.chest.joker=H.joker>0?1:0;if(typeof H.last==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(H.last))out.chest.last=H.last;
  out.album={};if(o.album&&typeof o.album==='object')for(const k of Object.keys(o.album).slice(0,400))if(/^[A-Za-z0-9:_.-]{2,40}$/.test(k))out.album[k]=1;
  out.rivals={};if(o.rivals&&typeof o.rivals==='object')for(const [k,v] of Object.entries(o.rivals).slice(0,30)){if(!v||typeof v!=='object'||typeof v.name!=='string'||!k||k.length>24)continue;const w=Math.floor(+v.w),l=Math.floor(+v.l);if(w>=0&&l>=0&&Number.isFinite(w+l))out.rivals[k]={name:v.name.replace(/[\u0000-\u001f<>]/g,'').slice(0,24),w,l,t:Number.isFinite(+v.t)?Math.floor(+v.t):0}}
  out.scn={};const C=o.scn&&typeof o.scn==='object'?o.scn:{};for(const k of Object.keys(C).slice(0,80))if(/^[a-z]\d{2}$/.test(k)&&Number.isFinite(+C[k])&&+C[k]>0)out.scn[k]=Math.min(3,Math.floor(+C[k]));
  /* the journey: stars per stage and challenge. A phone from before the journey keeps its stars as the first stage (Israel). */
  out.camp={};const K=o.camp&&typeof o.camp==='object'?o.camp:{};
  for(const stage of CAMP_STAGES){const m=K[stage];if(!m||typeof m!=='object')continue;const c={};
    for(const k of Object.keys(m).slice(0,40))if(/^[a-z]\d{2}$/.test(k)&&Number.isFinite(+m[k])&&+m[k]>0)c[k]=Math.min(3,Math.floor(+m[k]));
    if(Object.keys(c).length)out.camp[stage]=c}
  if(!o.camp&&Object.keys(out.scn).length)out.camp.il={...out.scn};
  return out}catch(e){return emptyStats()}}
/** one kick, seen from this phone: I kicked (goal or not) or I kept (saved or not) */
export function recordKick(st,{iKick,how}){if(iKick){st.shots++;if(how==='goal'){st.goals++;st.goalRun++;st.bestGoalRun=Math.max(st.bestGoalRun,st.goalRun)}else st.goalRun=0}else{st.faced++;if(how==='save')st.saves++}return st}
/** conceded: the goals the other side scored; a win without conceding is a shutout */
export function recordDuel(st,{won,conceded=1}){st.played++;st.goalRun=0;if(won){if(conceded===0)st.shutouts++;st.wins++;st.streak++;st.bestStreak=Math.max(st.bestStreak,st.streak)}else st.streak=0;return st}
/** a friendly stake that was decided: I won it or I owe it */
export function recordBet(st,won){if(won)st.betsWon++;else st.betsLost++;return st}
export function recordSurvival(st,goals){st.survRuns++;st.goalRun=0;const record=goals>st.survBest;st.survBest=Math.max(st.survBest,goals);return record}
/** a practice session: kicks, points (of 3 a kick) and bulls; true when the points are my best. It does not touch the goal run. */
export function recordPractice(st,{kicks,points,bulls}){st.pracRuns++;st.pracKicks+=kicks;st.pracPoints+=points;st.pracBulls+=bulls;const record=points>st.pracBest;st.pracBest=Math.max(st.pracBest,points);st.pracBestBulls=Math.max(st.pracBestBulls,bulls);return record}
/** a goalkeeper session: the computer takes the kicks, I keep. True when the saves are my best. */
export function recordKeeper(st,{saves}){st.keepRuns++;const record=saves>st.keepBest;st.keepBest=Math.max(st.keepBest,saves);return record}
/** a scenario was played: the stars are kept at their best (a worse try never takes a star away). Returns {first, gained}: first time with a star, and the stars that were added. */
export function recordScenario(st,id,stars,stage='il'){const s=Math.max(0,Math.min(3,Math.floor(+stars||0)));
  st.camp=st.camp||{};const m=st.camp[stage]=st.camp[stage]||{},prev=m[id]||0;if(s>prev)m[id]=s;if(s>(st.scn[id]||0))st.scn[id]=s;   // scn: the best of any stage (the medals and the summary read it); camp: this stage's own stars
  return {first:prev===0&&s>0,gained:Math.max(0,s-prev)}}
export const scnStars=st=>Object.values(st.scn||{}).reduce((t,v)=>t+v,0);
/** a knockout league (the friends' cup) came to its end; won: I am the champion */
export function recordCup(st,won){st.cupPlayed++;if(won)st.cupWins++;return st}
/** rounds: how many shoot-outs were won (0..4); the cup (round of 16 to the final) is won at 4 */
export function recordTournament(st,rounds){st.tourPlayed++;st.tourBest=Math.max(st.tourBest,rounds);if(rounds>=4)st.tourWins++;return st}
export const dayKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export function dayBefore(key){const [y,m,d]=key.split('-').map(Number);return dayKey(new Date(y,m-1,d-1))}
/** Only the first try of a day counts. Returns true when this one was counted. */
export function recordDaily(st,key,score){const D=st.daily;st.goalRun=0;if(D.scores[key]!==undefined)return false;D.scores[key]=score;D.total+=score;D.streak=D.last===dayBefore(key)?D.streak+1:1;D.bestStreak=Math.max(D.bestStreak,D.streak);D.last=key;D.best=Math.max(D.best,score);
  const keys=Object.keys(D.scores).sort();while(keys.length>60)delete D.scores[keys.shift()];return true}

/** can the player still reach the pass mark, after `played` kicks with `goals` goals? (when not, the run ends and starts again) */
export const canStillPass=(goals,played,kicks=DAILY_KICKS,need=DAILY_PASS)=>goals+(kicks-played)>=need;
/** a day of the daily challenge counts only when it was passed (old five-kick scores are below the pass mark, so they never count) */
export const dailyDone=(st,key)=>(st.daily.scores[key]??-1)>=DAILY_PASS;
/** the daily practice: finishing the ten kicks once a day; consecutive days build the streak that opens prizes. True when this one was counted. */
export function recordPracticeDay(st,key){const P=st.prac;if(P.days[key])return false;P.days[key]=1;P.total++;P.streak=P.last===dayBefore(key)?P.streak+1:1;P.bestStreak=Math.max(P.bestStreak,P.streak);P.last=key;
  const keys=Object.keys(P.days).sort();while(keys.length>60)delete P.days[keys.shift()];return true}
export const practiceDone=(st,key)=>!!st.prac.days[key];
