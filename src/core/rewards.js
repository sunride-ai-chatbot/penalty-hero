// What playing earns. Medals count what the player has done (from the stats kept on the phone); some of them open a ball or a
// stadium for the look of the duel. Pure functions: the screens only show it, the scene only paints what it is told.
export const BALLS=[
  {id:'classic',name:'קלאסי',skin:{base:'#f4f3e8',patch:'#1a2633',line:'#afb4ac',rough:.65,metal:0,glow:0}},
  {id:'neon',name:'ניאון',skin:{base:'#eef8ee',patch:'#19e65a',line:'#13b8ff',rough:.5,metal:0,glow:.5}},
  {id:'gold',name:'זהב',skin:{base:'#e8c35a',patch:'#6a4710',line:'#fff0a8',rough:.32,metal:.75,glow:.08}},
  {id:'retro',name:'רטרו',skin:{base:'#cf9f70',patch:'#5b3a20',line:'#8c6a44',rough:.85,metal:0,glow:0}},
  {id:'fire',name:'להבה',skin:{base:'#2a1511',patch:'#ff6a1a',line:'#ffd24a',rough:.55,metal:0,glow:.55}},
  {id:'ice',name:'קרח',skin:{base:'#e9f6ff',patch:'#3d9fe6',line:'#c4e8ff',rough:.22,metal:.1,glow:.12}},
  {id:'champ',name:'אלופים',skin:{base:'#f8f3df',patch:'#c9a227',line:'#6a1b9a',rough:.4,metal:.35,glow:.1}}];
/** the look of the stadium; "auto" keeps the old way: each club's ground has its own night */
export const FIELDS=[
  {id:'auto',name:'לפי הקבוצה',title:'מגרש הקבוצה',swatch:['#0a111c','#3a5a7a']},{id:'night',name:'לילה',title:'מגרש הלילה',swatch:['#070c15','#3a5a7a']},{id:'dusk',name:'בין ערביים',title:'מגרש בין ערביים',swatch:['#1a1223','#ff9a62']},
  {id:'mist',name:'ערפל',title:'מגרש הערפל',swatch:['#0e1620','#8aa6bf']},{id:'golden',name:'שקיעה זהובה',title:'מגרש השקיעה הזהובה',swatch:['#3b2410','#ffc27a']},{id:'rain',name:'גשם',title:'המגרש הגשום',swatch:['#0a0f16','#6f8aa6']}];
const FREE={balls:['classic'],fields:['auto','night']};
const dailyStreak=st=>Math.max(st.daily?.bestStreak||0,st.daily?.streak||0);
const scnTotal=st=>Object.values(st.scn||{}).reduce((t,v)=>t+v,0);
const pracStreak=st=>Math.max(st.prac?.bestStreak||0,st.prac?.streak||0);
/** need: the number to reach; of(stats): where the player stands; opens: the prize, if any.
 *  The balls are hard to get: the retro ball asks for five days of daily practice in a row, the ice ball for five days of the daily challenge in a row. */
export const MEDALS=[
  {id:'wins1',title:'ניצחון ראשון',need:1,of:s=>s.wins},
  {id:'wins5',title:'חמישה ניצחונות',need:5,of:s=>s.wins,opens:{ball:'neon'}},
  {id:'wins10',title:'עשרה ניצחונות',need:10,of:s=>s.wins},
  {id:'wins25',title:'25 ניצחונות',need:25,of:s=>s.wins,opens:{ball:'gold'}},
  {id:'wins50',title:'50 ניצחונות',need:50,of:s=>s.wins},
  {id:'goals25',title:'25 שערים',need:25,of:s=>s.goals},
  {id:'goals100',title:'מאה שערים',need:100,of:s=>s.goals},
  {id:'goals250',title:'250 שערים',need:250,of:s=>s.goals},
  {id:'run5',title:'חמישה שערים ברצף',need:5,of:s=>s.bestGoalRun},
  {id:'run8',title:'שמונה שערים ברצף',need:8,of:s=>s.bestGoalRun},
  {id:'saves10',title:'עשר הצלות',need:10,of:s=>s.saves},
  {id:'saves30',title:'30 הצלות',need:30,of:s=>s.saves},
  {id:'keep3',title:'שוער: שלוש הצלות בסבב אחד',need:3,of:s=>s.keepBest},
  {id:'keep5',title:'שוער מעולה: חמש הצלות בסבב אחד',need:5,of:s=>s.keepBest},
  {id:'keep6',title:'חומת ברזל: שש הצלות בסבב אחד',need:6,of:s=>s.keepBest},
  {id:'shutout',title:'ניצחון בלי ספיגה',need:1,of:s=>s.shutouts},
  {id:'shutout3',title:'שלושה ניצחונות בלי ספיגה',need:3,of:s=>s.shutouts,opens:{field:'golden'}},
  {id:'streak3',title:'שלושה ניצחונות ברצף',need:3,of:s=>s.bestStreak},
  {id:'streak5',title:'חמישה ניצחונות ברצף',need:5,of:s=>s.bestStreak},
  {id:'daily3',title:'שלושה ימים ברצף באתגר היומי',need:3,of:dailyStreak,opens:{field:'mist'}},
  {id:'daily5',title:'חמישה ימים ברצף באתגר היומי',need:5,of:dailyStreak,opens:{ball:'ice'}},
  {id:'daily7',title:'שבוע ברצף באתגר היומי',need:7,of:dailyStreak},
  {id:'daily10',title:'אתגר יומי מושלם: 10 מתוך 10',need:10,of:s=>s.daily?.best||0},
  {id:'prac3',title:'שלושה ימים ברצף בתרגול היומי',need:3,of:pracStreak,opens:{field:'dusk'}},
  {id:'prac5',title:'חמישה ימים ברצף בתרגול היומי',need:5,of:pracStreak,opens:{ball:'retro'}},
  {id:'prac7',title:'שבוע ברצף בתרגול היומי',need:7,of:pracStreak},
  {id:'sniper',title:'צלף: חמישה בולים בסבב תרגול אחד',need:5,of:s=>s.pracBestBulls},
  {id:'sniper10',title:'צלף על: עשרה בולים בסבב אחד',need:10,of:s=>s.pracBestBulls},
  {id:'surv5',title:'הישרדות: חמישה שערים',need:5,of:s=>s.survBest},
  {id:'surv7',title:'הישרדות: שבעה שערים',need:7,of:s=>s.survBest,opens:{field:'rain'}},
  {id:'surv10',title:'הישרדות: עשרה שערים',need:10,of:s=>s.survBest,opens:{ball:'fire'}},
  {id:'surv15',title:'הישרדות: חמישה עשר שערים',need:15,of:s=>s.survBest},
  {id:'scn10',title:'האתגר: עשרה כוכבים',need:10,of:scnTotal},
  {id:'scn30',title:'האתגר: שלושים כוכבים',need:30,of:scnTotal},
  {id:'scn60',title:'האתגר: שישים כוכבים',need:60,of:scnTotal},
  {id:'scn90',title:'האתגר המושלם: כל הכוכבים',need:90,of:scnTotal},
  {id:'chest7',title:'שבוע ברצף בכספת היומית',need:7,of:s=>Math.max(s.chest?.best||0,s.chest?.streak||0)},
  {id:'chest30',title:'30 פתיחות של הכספת',need:30,of:s=>s.chest?.total||0},
  {id:'cup1',title:'השתתפת בליגת חברים',need:1,of:s=>s.cupPlayed},
  {id:'champion',title:'אלוף: זכית בגביע או בליגה',need:1,of:s=>s.tourWins+s.cupWins,opens:{ball:'champ'}}];
export const ballById=id=>BALLS.find(b=>b.id===id)||BALLS[0];
export const fieldById=id=>FIELDS.find(f=>f.id===id)||FIELDS[0];
/** every medal with where the player stands on it */
export function medalsOf(st){return MEDALS.map(m=>{const value=Math.max(0,Math.floor(+m.of(st)||0));return {...m,value:Math.min(value,m.need),done:value>=m.need,pct:Math.min(1,value/m.need)}})}
/** the balls and fields that are open */
export function ownedOf(st){const balls=new Set(FREE.balls),fields=new Set(FREE.fields);for(const m of medalsOf(st))if(m.done&&m.opens){if(m.opens.ball)balls.add(m.opens.ball);if(m.opens.field)fields.add(m.opens.field)}return {balls,fields}}
/** what the medal that opens this prize asks for, in words */
export const askOf=(kind,id)=>{const m=MEDALS.find(m=>m.opens&&m.opens[kind]===id);return m?m.title:''};
export const prizeName=m=>m.opens?(m.opens.ball?'כדור '+ballById(m.opens.ball).name:fieldById(m.opens.field).title):'';
/** the medals earned that the player was not told about yet */
export const freshMedals=(st,seen)=>medalsOf(st).filter(m=>m.done&&!seen.includes(m.id));
export function parseSeen(raw){try{const a=JSON.parse(raw||'[]');return Array.isArray(a)?a.filter(x=>MEDALS.some(m=>m.id===x)):[]}catch(e){return[]}}
/** the saved choice, kept only if it is still open (stats can be reset) */
export function parseLook(raw,own){let o={};try{o=JSON.parse(raw||'{}')||{}}catch(e){}return {ball:own.balls.has(o.ball)?o.ball:'classic',field:own.fields.has(o.field)?o.field:'auto'}}
/** prizes are told once, with a reveal: the key of a prize is "ball:retro" or "field:dusk" */
export const prizeKey=(kind,id)=>kind+':'+id;
export const allPrizes=own=>[...[...own.balls].filter(id=>!FREE.balls.includes(id)).map(id=>prizeKey('ball',id)),...[...own.fields].filter(id=>!FREE.fields.includes(id)).map(id=>prizeKey('field',id))];
/** the prizes that are open and were not shown to the player yet, in the order of the medals */
export function pendingPrizes(own,revealed){const open=new Set(allPrizes(own));return MEDALS.filter(m=>m.opens).map(m=>m.opens.ball?prizeKey('ball',m.opens.ball):prizeKey('field',m.opens.field)).filter(k=>open.has(k)&&!revealed.includes(k))}
/** null means "never stored": everything that is open then counts as already shown (a player who had prizes before this existed gets no flood of pop-ups) */
export function parseRevealed(raw,own){if(raw==null)return allPrizes(own);try{const a=JSON.parse(raw);return Array.isArray(a)?a.filter(x=>typeof x==='string'&&/^(ball|field):\w+$/.test(x)):allPrizes(own)}catch(e){return allPrizes(own)}}
