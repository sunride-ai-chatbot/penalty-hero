// "Your 2026": the year in one picture, told from the numbers this phone keeps (stats.js, rewards.js). Pure; the card is drawn in ui/wrapped-card.js.
// The numbers are for as long as the game has been on this phone, which is the whole of the year it was played in; the card says "2026" and nothing about months.
import {scnStars} from './stats.js';
export const YEAR=2026;
/** from the first of December of the year to the end of January */
export const DUE_FROM='2026-12-01',DUE_TO='2027-01-31';
const dayOf=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
/** is it the season of the summary? */
export const inSeason=(d=new Date())=>{const k=dayOf(d);return k>=DUE_FROM&&k<=DUE_TO};
/** is there enough to tell? (three kicks or games; an empty year is not a story) */
export const hasStory=st=>st.shots+st.faced+st.played>=3;
/** the hint on the home screen: in season, with a story to tell, and not told before */
export const hintDue=(st,seen,d=new Date())=>!seen&&inSeason(d)&&hasStory(st);

const pct=(a,b)=>b?a/b:0;
/** What kind of player the year made: the first that fits, in this order. */
export const KINDS=[
  {id:'cup',title:'אלוף הליגה',tagline:'זכית בגביע עם חברים. ככה מנצחים.',fits:s=>s.cupWins>=1},
  {id:'wall',title:'החומה',tagline:'קשה מאוד להבקיע נגדך.',fits:s=>s.faced>=15&&pct(s.saves,s.faced)>=.3},
  {id:'sniper',title:'הצלף',tagline:'כמעט כל בעיטה שלך נכנסת.',fits:s=>s.shots>=20&&pct(s.goals,s.shots)>=.85},
  {id:'regular',title:'הקבוע',tagline:'חזרת שוב ושוב, יום אחרי יום.',fits:s=>Math.max(s.daily.bestStreak,s.prac.bestStreak)>=5},
  {id:'stars',title:'אספן הכוכבים',tagline:'לא עוצר לפני שלושה כוכבים.',fits:s=>scnStars(s)>=30},
  {id:'winner',title:'המנצח',tagline:'ניצחת יותר ממה שהפסדת.',fits:s=>s.played>=8&&pct(s.wins,s.played)>=.6},
  {id:'fighter',title:'הלוחם',tagline:'לא ויתרת על אף בעיטה.',fits:s=>s.shots+s.faced>=30},
  {id:'rookie',title:'בתחילת הדרך',tagline:'השנה רק התחילה. יש עוד הרבה פנדלים.',fits:()=>true}];
export const kindOf=st=>KINDS.find(k=>k.fits(st));

/** everything the card and the screen show, from the stats; `medals`: {done,total} */
export function wrappedData(st,{name='',clubName='',medals={done:0,total:0},maxStars=90}={}){
  const k=kindOf(st),acc=st.shots?Math.round(100*st.goals/st.shots):0;
  const rows=[
    {id:'goals',v:st.goals,l:'שערים',sub:st.shots?`מתוך ${st.shots} · ${acc}%`:''},
    {id:'saves',v:st.saves,l:'הצלות',sub:st.faced?`מתוך ${st.faced} בעיטות`:''},
    {id:'wins',v:st.wins,l:'ניצחונות',sub:st.played?`מתוך ${st.played} דו־קרבים`:''},
    {id:'streak',v:st.bestStreak,l:'רצף ניצחונות',sub:'השיא שלך'},
    {id:'medals',v:medals.done,l:'מדליות',sub:medals.total?`מתוך ${medals.total}`:''},
    {id:'stars',v:scnStars(st),l:'כוכבים',sub:`מתוך ${maxStars} בתרחישים`}];
  return {year:YEAR,name:String(name||'').slice(0,24),clubName:String(clubName||'').slice(0,40),kind:k.id,title:k.title,tagline:k.tagline,rows,story:hasStory(st)}}
/** the words that travel with the picture */
export function wrappedText(d){const who=d.name?`${d.name} · `:'',g=d.rows.find(r=>r.id==='goals').v,s=d.rows.find(r=>r.id==='saves').v,w=d.rows.find(r=>r.id==='wins').v;
  return `${who}הסיכום שלי ל־${d.year} ב־Penalty Hero: ${g} שערים, ${s} הצלות, ${w} ניצחונות. ${d.title}.`}
