// The scenarios: thirty hand-made situations, each with three stars. Pure data and pure functions; the screens only show it and the runners play it.
// Every scenario fixes the skills of both sides (the club only decides the shirts and the names), so a star means the same thing for everybody.
// Three kinds:
//   kick  me kicking `n` kicks against a keeper of skill `kp`, in the given conditions; the stars are goal counts: need = [★, ★★, ★★★].
//   keep  the computer kicking `n` kicks at my keeper; the stars are save counts.
//   duel  a shoot-out that has already begun (`pre`: the kicks taken so far, '1' goal and '0' miss, per side; 'a' is me); I play it to the end.
//         ★ win · ★★ win and none of my kicks missed · ★★★ and the scenario's bonus (`bonus`): save (a save of mine), clean (no more goals against), quick (done within the ten regular kicks).
import {createDuel,recordKick,turnOf,scoreOf} from './duel.js';
import {weatherOf,weatherLine} from './weather.js';

export const CHAPTERS=[
  {id:'w',name:'מזג אוויר',sub:'רוח, גשם וערפל · אתה בועט'},
  {id:'m',name:'ברגע האמת',sub:'דו־קרב שכבר התחיל · אתה מכריע'},
  {id:'e',name:'מומחים',sub:'שוער ענק ותנאים קשים'},
  {id:'g',name:'בין הקורות',sub:'אתה בשער · ניחוש ומזל, לכן בסוף'}];

/* the skills that are the same for everybody: my takers, my keeper */
export const ME={shot:78,keep:78};

/** n: kicks · need: goals (kick) or saves (keep) for 1, 2, 3 stars · kp: the keeper in front of me · sh: the takers in front of my keeper · hard: the marker runs faster from this kick on */
export const SCENARIOS=[
  /* ---- w: the weather ---- */
  {id:'w01',ch:'w',kind:'kick',title:'אחרי הגשם',story:'המגרש רטוב והאזור הלבן צר יותר. חמש בעיטות, שוער רגיל.',wx:'rain',kp:68,n:5,need:[3,4,5]},
  {id:'w02',ch:'w',kind:'kick',title:'ערפל בבוקר',story:'אי אפשר לראות את הקורות והכוונת מתנדנדת. מחכים לרגע הנכון.',wx:'mist',kp:68,n:5,need:[3,4,5]},
  {id:'w03',ch:'w',kind:'kick',title:'רוח מימין',story:'רוח קלה דוחפת את הכדור שמאלה. מכוונים קצת ימינה.',wx:'wind-r',kp:70,n:5,need:[3,4,5]},
  {id:'w04',ch:'w',kind:'kick',title:'רוח משמאל',story:'הפעם הרוח דוחפת ימינה. מי שמכוון ישר מחטיא.',wx:'wind-l',kp:70,n:5,need:[3,4,5]},
  {id:'w05',ch:'w',kind:'kick',title:'סערה מימין',story:'רוח חזקה. הכדור סוטה חצי מטר, וצריך לקחת אותה בחשבון.',wx:'gale-r',kp:70,n:5,need:[3,4,5]},
  {id:'w06',ch:'w',kind:'kick',title:'סערה משמאל',story:'אותה סערה, הצד השני. הפינה הרחוקה קשה במיוחד.',wx:'gale-l',kp:70,n:5,need:[3,4,5]},
  {id:'w07',ch:'w',kind:'kick',title:'גשם ושוער חזק',story:'הקרקע חלקה והשוער מהטובים בליגה. שש בעיטות.',wx:'rain',kp:86,n:6,need:[3,5,6]},
  {id:'w08',ch:'w',kind:'kick',title:'ערפל ושוער חזק',story:'בערפל קשה לכוון לפינה, והשוער לא מחכה. שש בעיטות.',wx:'mist',kp:86,n:6,need:[3,5,6]},
  {id:'w09',ch:'w',kind:'kick',title:'סערה ושוער ענק',story:'רוח חזקה מול שוער שכמעט לא מפספס. שש בעיטות.',wx:'gale-r',kp:92,n:6,need:[3,4,6]},
  {id:'w10',ch:'w',kind:'kick',title:'הסערה והלחץ',story:'חמש בעיטות בסערה, והסמן מהיר יותר מהבעיטה השלישית.',wx:'gale-l',kp:78,n:5,hard:2,need:[3,4,5]},
  /* ---- m: a shoot-out that has begun (a is me, b is them; '1' a goal, '0' a miss) ---- */
  {id:'m01',ch:'m',kind:'duel',title:'הבעיטה האחרונה',story:'הם סיימו חמש בעיטות ומובילים בשער. אם לא תבקיע, זה נגמר.',wx:'clear',kp:72,sh:76,first:'b',pre:{a:'1110',b:'11011'},bonus:'save'},
  {id:'m02',ch:'m',kind:'duel',title:'שער ושער',story:'שוויון אחרי שלוש בעיטות לכל צד. מי שיטעה פחות ינצח.',wx:'clear',kp:72,sh:76,first:'a',pre:{a:'101',b:'110'},bonus:'quick'},
  {id:'m03',ch:'m',kind:'duel',title:'בפיגור בסערה',story:'פיגור של שער ורוח חזקה. שלוש בעיטות לך ושתיים להם.',wx:'gale-r',kp:72,sh:76,first:'b',pre:{a:'10',b:'110'},bonus:'save'},
  {id:'m04',ch:'m',kind:'duel',title:'המהפך',story:'הם בעטו שלוש ואתה שתיים, ואתה מפגר בשער. מנסים להשלים.',wx:'clear',kp:70,sh:74,first:'b',pre:{a:'01',b:'101'},bonus:'quick'},
  {id:'m05',ch:'m',kind:'duel',title:'בגשם עד הסוף',story:'המגרש רטוב ושוויון אחרי ארבע בעיטות. מכריעים בבעיטה החמישית.',wx:'rain',kp:72,sh:76,first:'a',pre:{a:'1101',b:'1110'},bonus:'quick'},
  {id:'m06',ch:'m',kind:'duel',title:'ערפל בנקודה הלבנה',story:'אתה מוביל בשער ובערפל, והם בועטים עכשיו. תחזיק.',wx:'mist',kp:70,sh:74,first:'a',pre:{a:'011',b:'10'},bonus:'save'},
  {id:'m07',ch:'m',kind:'duel',title:'הם חייבים לקלוע',story:'אתה מוביל 4:3, והם בועטים את הבעיטה האחרונה. אתה בשער.',wx:'clear',kp:72,sh:78,first:'a',pre:{a:'11101',b:'1110'},bonus:'save'},
  {id:'m08',ch:'m',kind:'duel',title:'הארכה בסערה',story:'שוויון 3:3 אחרי חמש לכל צד, ואתה פותח את ההכרעה. הרוח לא עוזרת.',wx:'gale-l',kp:74,sh:78,first:'a',pre:{a:'11010',b:'01110'},bonus:'clean'},
  {id:'m09',ch:'m',kind:'duel',title:'שוער רציני',story:'שוויון אחרי ארבע בעיטות לכל צד, מול שוער חזק. מכריעים בחמישית.',wx:'clear',kp:88,sh:76,first:'a',pre:{a:'1101',b:'1101'},bonus:'quick'},
  {id:'m10',ch:'m',kind:'duel',title:'הקרב על העליונה',story:'שוויון אחרי שלוש בעיטות, בערפל ומול שוער חזק.',wx:'mist',kp:84,sh:78,first:'a',pre:{a:'110',b:'101'},bonus:'quick'},
  /* ---- e: experts: the kickers and the shoot-out ---- */
  {id:'e01',ch:'e',kind:'kick',title:'השוער הכי טוב בעולם',story:'שש בעיטות מול שוער שקשה לעבור.',wx:'clear',kp:96,n:6,need:[4,5,6]},
  {id:'e02',ch:'e',kind:'kick',title:'כל בעיטה על האש',story:'שבע בעיטות בגשם, והסמן מהיר מהבעיטה הראשונה.',wx:'rain',kp:84,n:7,hard:0,need:[5,6,7]},
  {id:'e04',ch:'e',kind:'duel',title:'ברגע האחרון של הכול',story:'הם מובילים בשער, בסערה ומול שוער ענק. אל תפספס.',wx:'gale-r',kp:92,sh:80,first:'b',pre:{a:'1110',b:'11011'},bonus:'save'},
  /* ---- g: in goal: nobody tells where the ball goes (each taker leans to one corner), so a save is hard to come by: the first star of the short ones is just taking the kicks, and one save passes ---- */
  {id:'g01',ch:'g',kind:'keep',title:'ההצלה הראשונה',story:'חמש בעיטות של מחשב. מנחשים לאן כל אחד יבעט. הצלה אחת מספיקה כדי לעבור.',wx:'clear',sh:66,n:5,need:[0,1,2]},
  {id:'g02',ch:'g',kind:'keep',title:'קשה לראות',story:'שש בעיטות בערפל. אי אפשר לראות, אז מנחשים.',wx:'mist',sh:66,n:6,need:[0,1,2]},
  {id:'g03',ch:'g',kind:'keep',title:'הרוח מסתירה',story:'הכדור נוטה לצד. מי שזוכר לקחת אותה בחשבון, מציל.',wx:'gale-r',sh:70,n:6,need:[0,1,2]},
  {id:'g04',ch:'g',kind:'keep',title:'חלוצים מקצוענים',story:'שש בעיטות של חלוצים טובים. כל הצלה היא הישג.',wx:'clear',sh:84,n:6,need:[0,1,2]},
  {id:'g05',ch:'g',kind:'keep',title:'גשם בשער',story:'שמונה בעיטות על הקרקע הרטובה.',wx:'rain',sh:72,n:8,need:[1,2,3]},
  {id:'g06',ch:'g',kind:'keep',title:'עשר בעיטות',story:'סבב שלם מול חלוצים חזקים. הצלות לא באות בקלות.',wx:'clear',sh:78,n:10,need:[1,2,3]},
  /* the last of the thirty: the id stays e03 (stars are saved under it) but it is a goalkeeper challenge, so it ends the list with the others */
  {id:'e03',ch:'g',kind:'keep',title:'חומת הברזל',story:'עשר בעיטות של הטובים ביותר, בסערה.',wx:'gale-l',sh:86,n:10,need:[1,2,3]}];

export const byId=id=>SCENARIOS.find(s=>s.id===id)||null;
export const inChapter=ch=>SCENARIOS.filter(s=>s.ch===ch);
export const MAX_STARS=SCENARIOS.length*3;
export const kindName=s=>s.kind==='kick'?'אתה בועט':s.kind==='keep'?'אתה בשער':'דו־קרב';

/** the stars for a count of goals (kick) or saves (keep) */
export const starsOfCount=(need,count)=>need.filter(t=>count>=t).length;
/** the stars of a shoot-out played to its end: ★ win · ★★ and no miss of mine · ★★★ and the bonus */
export function starsOfDuel(s,{won,misses,conceded,saves,kicks}){if(!won)return 0;if(misses>0)return 1;
  const bonus=s.bonus==='save'?saves>=1:s.bonus==='clean'?conceded===0:kicks<=10;return bonus?3:2}
export const BONUS_TEXT={save:'והצלה אחת לפחות',clean:'ובלי לספוג עוד שער',quick:'בלי הארכה, בעשר הבעיטות הרגילות'};

/** the shoot-out as it stood before I touched it. Throws on a state that cannot be (a test checks all of them). */
export function presetDuel(s){const pre=s.pre,d=createDuel(s.first),src={a:[...pre.a],b:[...pre.b]},total=pre.a.length+pre.b.length;
  for(let k=0;k<total;k++){const side=turnOf(d).side,f=src[side].shift();if(f===undefined)throw new Error(s.id+': the kicks do not alternate');if(!recordKick(d,k,f==='1'?'goal':'miss'))throw new Error(s.id+': decided before it begins')}
  if(d.winner||src.a.length||src.b.length)throw new Error(s.id+': the shoot-out is already decided, or has kicks left over');return d}
/** what happened after the preset: from the finished duel, how many of my kicks were missed, how many goals I conceded */
export function duelOutcome(s,duel){const L=duel.log.slice(s.pre.a.length+s.pre.b.length);
  return {won:duel.winner==='a',misses:L.filter(e=>e.side==='a'&&!e.goal).length,conceded:L.filter(e=>e.side==='b'&&e.goal).length,kicks:duel.log.length}}

/** both sides at the skill of the scenario (the club's own ratings do not count here) */
export function tuned(side,{shot,keep}){return {...side,keeper:keep?{...side.keeper,keep}:side.keeper,order:shot?side.order.map(p=>({...p,shot})):side.order}}
/** [my side, their side] with the scenario's skills */
export const sidesFor=(s,mine,theirs)=>[tuned(mine,{shot:ME.shot,keep:ME.keep}),tuned(theirs,{shot:s.sh||76,keep:s.kp||72})];

/** the rules of the stars, in words */
export function starsText(s){const star=n=>'★'.repeat(n);
  if(s.kind==='duel')return [[1,'ניצחון בדו־קרב'],[2,'ניצחון בלי להחטיא אף בעיטה'],[3,'ואחרי זה: '+BONUS_TEXT[s.bonus]]].map(([n,t])=>({stars:n,text:t}));
  const unit=s.kind==='kick'?'שערים':'הצלות';return s.need.map((g,i)=>({stars:i+1,text:g===0?'סיימת את כל הבעיטות':`${g} ${g===1?(s.kind==='kick'?'שער':'הצלה'):unit} מתוך ${s.n}`}))}
/** the situation of a shoot-out in a line: the score and how many kicks each side has taken */
export function situationLine(s){if(s.kind!=='duel')return `${s.n} בעיטות`;const d=presetDuel(s),sc=scoreOf(d);return `אתה ${sc.a} · הם ${sc.b} · בעיטות ${d.kicks.a.length}+${d.kicks.b.length}`}
export const conditionLine=s=>weatherLine(weatherOf(s.wx))||'מזג אוויר בהיר';
