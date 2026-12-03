// The challenge as a journey: ten stages (nine countries, then the Champions League), thirty challenges in each.
// Only the first stage is open at the start. A challenge is passed with two stars or more, and a passed challenge opens the next one.
// Thirty passed challenges put a green V on the stage and open the next stage; the Champions League opens after all nine countries.
// One club is enough: the progress belongs to the stage, not to the club that was played. Pure functions over the stats object.
import {SCENARIOS,MAX_STARS} from './scenarios.js';

/** the stages in the order they open. `id` is the country id in the catalog and `league` its top league (the only one played). */
export const STAGES=[
  {id:'il',league:'il1'},{id:'en',league:'en1'},{id:'es',league:'es1'},{id:'it',league:'it1'},{id:'de',league:'de1'},
  {id:'fr',league:'fr1'},{id:'nl',league:'nl1'},{id:'pt',league:'pt1'},{id:'be',league:'be1'},
  {id:'cl',league:'cl1'}];
/** the stars that count as passing */
export const PASS=2;
export const stageIndex=id=>STAGES.findIndex(s=>s.id===id);
export const stageById=id=>STAGES.find(s=>s.id===id)||null;

const map=(st,stage)=>(st.camp&&st.camp[stage])||{};
/** the stars I have in a challenge of a stage */
export const starsIn=(st,stage,id)=>map(st,stage)[id]||0;
export const isPassed=(st,stage,id)=>starsIn(st,stage,id)>=PASS;
/** how many challenges of the stage are passed (0..30) */
export const passedIn=(st,stage)=>SCENARIOS.reduce((n,s)=>n+(isPassed(st,stage,s.id)?1:0),0);
export const stageDone=(st,stage)=>passedIn(st,stage)===SCENARIOS.length;
/** the stars of a stage (0..90) */
export const starsOfStage=(st,stage)=>SCENARIOS.reduce((n,s)=>n+starsIn(st,stage,s.id),0);
/** a stage is open when every stage before it has its V; the first is always open */
export const stageOpen=(st,stage)=>{const i=stageIndex(stage);return i>=0&&STAGES.slice(0,i).every(s=>stageDone(st,s.id))};
/** the first stage that is open and not done yet (null when the whole journey is done) */
export const currentStage=st=>STAGES.find(s=>stageOpen(st,s.id)&&!stageDone(st,s.id))?.id||null;
/** the number of the stages with a V */
export const stagesDone=st=>STAGES.filter(s=>stageDone(st,s.id)).length;
/** a challenge is open when it is the first of the stage, or the one before it is passed, or it already has stars (it was open when they were won: stars from before the journey, scattered over the list, stay playable). Only inside an open stage. */
export const levelOpen=(st,stage,index)=>stageOpen(st,stage)&&index>=0&&index<SCENARIOS.length&&(index===0||isPassed(st,stage,SCENARIOS[index-1].id)||starsIn(st,stage,SCENARIOS[index].id)>0);
/** the state of one challenge for the list: 'locked' · 'open' (never played) · 'tried' (some stars, not passed) · 'passed' (2 stars) · 'full' (3 stars) */
export function levelState(st,stage,index){if(!levelOpen(st,stage,index))return 'locked';const k=starsIn(st,stage,SCENARIOS[index].id);return k>=3?'full':k>=PASS?'passed':k>0?'tried':'open'}
/** the state of one stage: 'locked' · 'open' · 'done' */
export const stageState=(st,stage)=>stageDone(st,stage)?'done':stageOpen(st,stage)?'open':'locked';
/** the stage that opens right after this one (null after the last) */
export const nextStage=stage=>STAGES[stageIndex(stage)+1]?.id||null;

/** a share of the best possible, as a whole percent (only a perfect score is 100) */
export const pctOf=(stars,max)=>max>0?Math.round(stars/max*100):0;
/** the stars of the whole journey as a percent of three stars in every challenge of every stage */
export const journeyPercent=st=>pctOf(STAGES.reduce((n,g)=>n+starsOfStage(st,g.id),0),MAX_STARS*STAGES.length);
/** what the finale of a stage shows and draws: the score out of the best possible, and every challenge with its stars, in list order */
export function stageSummary(st,stage){const stars=starsOfStage(st,stage);
  return {stage,stars,max:MAX_STARS,pct:pctOf(stars,MAX_STARS),left:MAX_STARS-stars,perfect:stars===MAX_STARS,done:stageDone(st,stage),
    tiles:SCENARIOS.map((s,i)=>({n:i+1,id:s.id,title:s.title,stars:starsIn(st,stage,s.id)}))}}
/** the line that travels with the picture */
export const finaleText=(who,country,sum)=>`${who?who+' · ':''}סיימתי את ${country} ב־Penalty Hero עם ${sum.pct}% מהציון המקסימלי (${sum.stars} מתוך ${sum.max} כוכבים). תנסו לנצח אותי.`;
