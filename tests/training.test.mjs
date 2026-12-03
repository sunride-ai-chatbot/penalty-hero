import test from 'node:test';import assert from 'node:assert/strict';
import {SCENARIOS,CHAPTERS,MAX_STARS,ME,byId,inChapter,starsOfCount,starsOfDuel,presetDuel,duelOutcome,tuned,sidesFor,starsText,situationLine,conditionLine,BONUS_TEXT,kindName} from '../src/core/scenarios.js';
import {KEEP_KICKS,HABIT,habitOf,tendKick} from '../src/core/keeper.js';
import {emptyStats,parseStats,recordKeeper,recordScenario,scnStars,recordKick} from '../src/core/stats.js';
import {MEDALS,medalsOf,freshMedals} from '../src/core/rewards.js';
import {CONDITIONS} from '../src/core/weather.js';
import {turnOf,recordKick as recordDuelKick,pressureOf} from '../src/core/duel.js';
import {makeRng,ZONE} from '../src/core/rules.js';
import {runKeeper,runSeries} from '../src/game/solo.js';
import {runDuel} from '../src/game/match.js';
import {PROFILES,playScenario} from '../tools/sim-scenarios.mjs';

/* ---------- the data ---------- */
test('thirty scenarios in four chapters, each with a story, conditions that exist and the numbers its kind needs',()=>{
  assert.equal(SCENARIOS.length,30);assert.equal(MAX_STARS,90);assert.equal(new Set(SCENARIOS.map(s=>s.id)).size,30);assert.deepEqual(CHAPTERS.map(c=>c.id),['w','m','e','g'],'the goalkeeper chapter is the last');
  for(const s of SCENARIOS){assert.match(s.id,/^[a-z]\d{2}$/,s.id);assert.ok(s.id[0]===s.ch||s.id==='e03',s.id+' lives in its chapter (e03 keeps its saved id but is a goalkeeper challenge)');assert.ok(CHAPTERS.some(c=>c.id===s.ch));
    assert.ok(s.title.length>=3&&s.story.length>=20,s.id+' has a title and a story');assert.ok(CONDITIONS[s.wx],s.id+' has a condition that exists');assert.ok(['kick','keep','duel'].includes(s.kind));
    if(s.kind==='duel'){assert.ok(s.kp>=60&&s.sh>=60);assert.ok(BONUS_TEXT[s.bonus],s.id+' bonus');assert.ok(['a','b'].includes(s.first))}
    else{assert.ok(Number.isInteger(s.n)&&s.n>=5&&s.n<=10,s.id+' kicks');assert.equal(s.need.length,3);assert.ok(s.need[0]>=(s.kind==='keep'?0:1)&&s.need[0]<s.need[1]&&s.need[1]<s.need[2]&&s.need[2]<=s.n,s.id+' the stars climb and can be reached: '+s.need);
      assert.ok(s.kind==='kick'?s.kp>=60:s.sh>=60,s.id+' skill')}}
  for(const c of CHAPTERS)assert.ok(inChapter(c.id).length>=3,c.id);assert.deepEqual(CHAPTERS.map(c=>inChapter(c.id).length),[10,10,3,7]);assert.equal(byId('w01').id,'w01');assert.equal(byId('zz'),null);
  assert.ok(inChapter('g').every(s=>s.kind==='keep'),'the goalkeeper chapter is all keeping');assert.ok(inChapter('w').every(s=>s.kind==='kick'));assert.ok(inChapter('m').every(s=>s.kind==='duel'))});
test('all seven goalkeeper challenges are the last of the thirty (saving takes luck), and the iron wall ends the list',()=>{
  const kinds=SCENARIOS.map(s=>s.kind),first=kinds.indexOf('keep');
  assert.equal(first,23,'twenty-three challenges of kicking and shoot-outs come first');assert.ok(kinds.slice(first).every(k=>k==='keep'),'from there on, only keeping');assert.equal(kinds.filter(k=>k==='keep').length,7);
  assert.equal(SCENARIOS.at(-1).id,'e03');assert.deepEqual(SCENARIOS.slice(first).map(s=>s.id),['g01','g02','g03','g04','g05','g06','e03']);
  assert.ok(SCENARIOS.slice(first).every(s=>s.ch==='g'),'one chapter, so the list shows them together');assert.equal(SCENARIOS[first-1].id,'e04','the last of the others opens the first save')});
test('every shoot-out preset is a real state that is not over yet, and the side to move can be played',()=>{
  for(const s of SCENARIOS.filter(x=>x.kind==='duel')){const d=presetDuel(s);assert.equal(d.winner,null,s.id);assert.equal(d.log.length,s.pre.a.length+s.pre.b.length);assert.equal(d.kicks.a.length,s.pre.a.length);assert.equal(d.kicks.b.length,s.pre.b.length);
    assert.ok(/^[01]+$/.test(s.pre.a+s.pre.b));const diff=s.first==='a'?s.pre.a.length-s.pre.b.length:s.pre.b.length-s.pre.a.length;assert.ok(diff===0||diff===1,s.id+' kicks alternate');
    assert.ok(situationLine(s).startsWith('אתה '),s.id);
    /* there is something left to play: the next kick is mine (to take) or theirs (to keep), and the shoot-out can still end both ways */
    const turn=turnOf(d);assert.ok(['a','b'].includes(turn.side),s.id);assert.equal(typeof pressureOf(d),'number')}
  assert.throws(()=>presetDuel({id:'x',first:'a',pre:{a:'1',b:'111'}}),/alternate/);assert.throws(()=>presetDuel({id:'y',first:'a',pre:{a:'111',b:'000'}}),/decided|alternate/);
  assert.throws(()=>presetDuel({id:'z',first:'a',pre:{a:'11111',b:'00000'}}),/decided/)});
test('the skills are the same for everybody: both sides are set by the scenario, never by the club',()=>{
  const side={club:{id:'x'},order:[{id:'p1',shot:90},{id:'p2',shot:50}],keeper:{id:'k',keep:99}};const t=tuned(side,{shot:70,keep:60});
  assert.deepEqual(t.order.map(p=>p.shot),[70,70]);assert.equal(t.keeper.keep,60);assert.equal(side.order[0].shot,90,'the original is untouched');assert.equal(tuned(side,{}).keeper.keep,99);
  const [a,b]=sidesFor(byId('w07'),side,side);assert.equal(a.order[0].shot,ME.shot);assert.equal(a.keeper.keep,ME.keep);assert.equal(b.keeper.keep,86);assert.equal(b.order[0].shot,76,'a default shooter');
  const [,g]=sidesFor(byId('g04'),side,side);assert.equal(g.order[0].shot,84)});

/* ---------- the stars ---------- */
test('stars: goals or saves against the three marks; a won shoot-out is a star, a clean one two, and the bonus three',()=>{
  assert.deepEqual([0,2,3,4,5].map(n=>starsOfCount([3,4,5],n)),[0,0,1,2,3]);assert.equal(starsOfCount([1,2,3],9),3);
  const base={won:true,misses:0,conceded:1,saves:0,kicks:11};
  assert.equal(starsOfDuel({bonus:'save'},{...base,won:false}),0);assert.equal(starsOfDuel({bonus:'save'},{...base,misses:1,saves:3}),1,'a miss keeps it at one star');
  assert.equal(starsOfDuel({bonus:'save'},base),2);assert.equal(starsOfDuel({bonus:'save'},{...base,saves:1}),3);
  assert.equal(starsOfDuel({bonus:'clean'},base),2);assert.equal(starsOfDuel({bonus:'clean'},{...base,conceded:0}),3);
  assert.equal(starsOfDuel({bonus:'quick'},base),2,'a sudden death is not quick');assert.equal(starsOfDuel({bonus:'quick'},{...base,kicks:10}),3)});
test('after a preset the outcome counts only what I did from there: my misses, the goals I conceded, how many kicks in all',()=>{
  const s=byId('m02'),d=presetDuel(s);assert.deepEqual(duelOutcome(s,d),{won:false,misses:0,conceded:0,kicks:6});   // not over: no winner yet, nothing counted
  recordDuelKick(d,6,'goal');recordDuelKick(d,7,'miss');recordDuelKick(d,8,'goal');
  const o=duelOutcome(s,d);assert.equal(o.kicks,9);assert.equal(o.misses,0);assert.equal(o.conceded,0);assert.equal(d.winner,'a');assert.equal(o.won,true);
  assert.equal(starsOfDuel(s,{...o,saves:0}),3,'won inside the ten kicks, none missed: the quick bonus')});
test('the rules of the stars are told in words, and the situation of a shoot-out in a line',()=>{
  const t=starsText(byId('w01'));assert.deepEqual(t.map(x=>x.stars),[1,2,3]);assert.match(t[0].text,/3 שערים מתוך 5/);assert.equal(starsText(byId('g01'))[0].text,'סיימת את כל הבעיטות');assert.match(starsText(byId('g01'))[1].text,/1 הצלה מתוך 5/);assert.match(starsText(byId('g01'))[2].text,/2 הצלות/);assert.match(starsText(byId('g05'))[0].text,/1 הצלה מתוך 8/);
  const m=starsText(byId('m01'));assert.match(m[0].text,/ניצחון/);assert.match(m[2].text,/הצלה/);assert.equal(situationLine(byId('m01')),'אתה 3 · הם 4 · בעיטות 4+5');assert.equal(situationLine(byId('w01')),'5 בעיטות');
  assert.match(conditionLine(byId('w05')),/רוח חזקה/);assert.equal(conditionLine({wx:'clear'}),'מזג אוויר בהיר');assert.deepEqual([byId('w01'),byId('g01'),byId('m01')].map(kindName),['אתה בועט','אתה בשער','דו־קרב'])});

/* ---------- are the stars fair? a model of a player plays every scenario ---------- */
test('by simulation: one star is within reach of a casual player, three stars are not a gift to a good one, and the stars climb',()=>{
  const trials=160,table={};
  for(const name of ['casual','decent']){table[name]={};for(const s of SCENARIOS){const c=[0,0,0,0];for(let i=0;i<trials;i++)c[playScenario(s,PROFILES[name],`${name}:${s.id}:${i}`)]++;
    const p=k=>c.slice(k).reduce((a,b)=>a+b,0)/trials;table[name][s.id]=[p(1),p(2),p(3)];
    assert.ok(p(1)>=p(2)&&p(2)>=p(3),s.id+' the stars climb');}}
  for(const s of SCENARIOS){const [c1]=table.casual[s.id],[d1,d2,d3]=table.decent[s.id];
    assert.ok(c1>=.10,`${s.id} one star is out of reach of a casual player (${(c1*100).toFixed(0)}%)`);assert.ok(d1>=.25,`${s.id} a good player gets one star only ${(d1*100).toFixed(0)}% of the time`);
    assert.ok(d3<=.6,`${s.id} three stars are too easy for a good player (${(d3*100).toFixed(0)}%)`);assert.ok(d3>=.015,`${s.id} three stars are almost impossible (${(d3*100).toFixed(0)}%)`)}
  const avg=k=>Object.values(table.decent).reduce((t,v)=>t+v[k],0)/30;assert.ok(avg(0)>.5&&avg(0)<.95,'on average a good player passes most of them: '+avg(0));assert.ok(avg(2)<.3,'and three stars stay rare: '+avg(2))});

/* ---------- goalkeeper mode ---------- */
test('a taker has one habit, the same everywhere, and nobody announces it',()=>{
  for(const id of ['a','b','c','il:x:1','p77'])assert.equal(habitOf(id),habitOf(id));const seen=new Set();for(let i=0;i<80;i++)seen.add(habitOf('p'+i));assert.ok(seen.size>=5,'the habits vary: '+[...seen]);
  for(const z of seen)assert.ok(ZONE[z],z);assert.equal(KEEP_KICKS,10)});
test('the computer follows the habit with the chance it is given: always, never, and about as often as HABIT in between',()=>{
  const taker={id:'p9',shot:76},z=habitOf('p9'),rng=makeRng('tend');
  for(let i=0;i<40;i++){assert.equal(tendKick(taker,rng,null,1).zone,z);assert.equal(tendKick(taker,rng,null,0).habit,false)}
  let n=0;const N=2000;for(let i=0;i<N;i++)if(tendKick(taker,rng,null).habit)n++;assert.ok(Math.abs(n/N-HABIT)<.05,'about '+HABIT+': '+n/N);
  const k=tendKick(taker,makeRng('x'),null,1);assert.ok(Math.abs(k.aim.x-ZONE[z][0])<1.8&&k.aim.y>.1&&k.aim.y<2.6,'the ball is aimed near his corner');
  assert.deepEqual(tendKick(taker,makeRng('same'),null),tendKick(taker,makeRng('same'),null),'the same dice, the same kick')});
test('wind is allowed for in the habit kick, as in the computer\'s ordinary kick',()=>{
  const taker={id:'p4',shot:80},r=makeRng('w');let a=0,b=0;for(let i=0;i<300;i++){a+=tendKick(taker,r,null,1).aim.x;b+=tendKick(taker,r,{drift:.6},1).aim.x}assert.ok(b/300<a/300-.3,'a wind that carries right is aimed into: '+a/300+' vs '+b/300)});

/* ---------- stats and medals ---------- */
test('keeper sessions and scenario stars are kept: a record is told once, a worse try takes nothing away, the stars are read back safely',()=>{
  const s=emptyStats();assert.deepEqual([s.keepRuns,s.keepBest,s.scn],[0,0,{}]);assert.equal(recordKeeper(s,{saves:3}),true);assert.equal(recordKeeper(s,{saves:2}),false);assert.equal(recordKeeper(s,{saves:3}),false);assert.deepEqual([s.keepRuns,s.keepBest],[3,3]);
  assert.deepEqual(recordScenario(s,'w01',2),{first:true,gained:2});assert.deepEqual(recordScenario(s,'w01',1),{first:false,gained:0});assert.equal(s.scn.w01,2);assert.deepEqual(recordScenario(s,'w01',3),{first:false,gained:1});assert.deepEqual(recordScenario(s,'m01',0),{first:false,gained:0});assert.equal(s.scn.m01,undefined,'no star, no entry');
  assert.equal(scnStars(s),3);const back=parseStats(JSON.stringify(s));assert.deepEqual(back.scn,{w01:3});assert.equal(back.keepBest,3);
  const junk=parseStats(JSON.stringify({scn:{w01:9,'zz':2,m02:'x',g01:-1,e04:1.9,bad_id:3},keepBest:-4}));assert.deepEqual(junk.scn,{w01:3,e04:1},'bad ids and numbers are dropped, stars are at most three');assert.equal(junk.keepBest,0);
  assert.deepEqual(parseStats(JSON.stringify({wins:2})).scn,{},'old saved stats have no scenarios yet');assert.deepEqual(parseStats('nonsense').scn,{})});
test('keeping goal in a scenario or a session counts as keeping: saves and shots faced, and never as kicks of mine',()=>{
  const st=emptyStats();for(const how of ['save','goal','save','off'])recordKick(st,{iKick:false,how});assert.deepEqual([st.faced,st.saves,st.shots],[4,2,0])});
test('medals: the keeper ones follow the best session, the scenario ones follow the stars, and the last needs every star',()=>{
  const st=emptyStats();const by=id=>medalsOf(st).find(m=>m.id===id);for(const id of ['keep3','keep5','keep6','scn10','scn30','scn60','scn90'])assert.ok(by(id),id);
  assert.equal(by('scn90').need,MAX_STARS);recordKeeper(st,{saves:4});assert.ok(by('keep3').done&&!by('keep5').done&&by('keep5').value===4);assert.deepEqual(freshMedals(st,[]).map(m=>m.id),['keep3']);
  for(const s of SCENARIOS.slice(0,4))recordScenario(st,s.id,3);assert.equal(by('scn10').value,10);assert.ok(by('scn10').done&&!by('scn30').done);
  for(const s of SCENARIOS)recordScenario(st,s.id,3);assert.ok(by('scn90').done,'all thirty at three stars');assert.equal(MEDALS.filter(m=>m.opens).length,10,'no new prizes: these are medals only')});

/* ---------- the runners, with a stand-in for the picture ---------- */
function stage({dive={x:-2.6,y:1.2},kick=null}={}){const log={flash:[],hints:[],scenes:0,marks:[],last:[],solo:[]};
  const arena={weather(){},async scene(){log.scenes++;return true},info(){},pressure(){},role(){},roleOff(){},hint(t){log.hints.push(t)},flash(t,g){log.flash.push([t,g])},cheer(){},
    async askDive(){return {d:dive,auto:false}},async askKick(){return kick||{aim:{x:2.6,y:1.9},meter:.73,curl:0,feint:false}},async play(r,{onResult}){onResult&&onResult()},async replay(){},async celebrate(){}};
  const hud={turn(){},solo(x){log.solo.push(x)},last(x){log.last.push(x)},marks(d){log.marks.push(d.log.length)}};return {arena,hud,log,audio:null}}
const fakeSides=()=>{const mk=(id,shot,keep)=>({club:{id},order:Array.from({length:11},(_,i)=>({id:id+i,he:'שחקן '+i,no:i+1,shot})),keeper:{id:id+'k',he:'שוער',no:1,keep}});return {a:mk('a',78,78),b:mk('b',72,72)}};
test('goalkeeper runner: ten kicks by the computer, no scout; the marks are saves, goals and balls that missed by themselves',async()=>{
  const {arena,hud,log}=stage();const sides=fakeSides();const res=await runKeeper({arena,audio:null,sides,hud,seed:'k1',n:KEEP_KICKS,wx:null});
  assert.equal(res.kicks,10);assert.equal(res.marks.length,10);assert.ok(res.marks.every(v=>[0,1,2].includes(v)));assert.equal(res.saves,res.marks.filter(v=>v===1).length);
  assert.equal(log.scenes,10);assert.equal(log.hints.filter(h=>/הסקאוט|אוהב לכוון/.test(h)).length,0,'nobody tells the keeper where the ball will go');assert.equal(log.hints.filter(h=>h.startsWith('אתה בשער')).length,10,'only the instruction, before every kick');
  assert.equal(log.last.length,10);assert.ok(log.last.every(x=>x.iKick===false),'every kick is one I keep');assert.equal(log.solo.at(-1).score,res.saves);assert.equal(log.solo.at(-1).total,10);
  const again=await runKeeper({arena:stage().arena,audio:null,sides,hud:stage().hud,seed:'k1',n:KEEP_KICKS});assert.deepEqual(again.marks,res.marks,'the same seed, the same ten kicks')});
test('a keeper challenge whose first star is just taking the kicks says so; the others count saves',()=>{
  const g=byId('g01');assert.deepEqual(g.need,[0,1,2]);const t=starsText(g);assert.equal(t[0].text,'סיימת את כל הבעיטות');assert.equal(t[1].text,'1 הצלה מתוך 5');assert.equal(t[2].text,'2 הצלות מתוך 5');
  assert.equal(starsOfCount(g.need,0),1,'no save: one star');assert.equal(starsOfCount(g.need,1),2,'one save passes');assert.equal(starsOfCount(g.need,2),3);
  for(const id of ['g01','g02','g03','g04','g05','g06','e03']){const k=byId(id);assert.ok(!/סקאוט/.test(k.story),id+' mentions no scout')}
});
test('series runner: n kicks of mine, the pressure from the chosen kick on, a fixed keeper',async()=>{
  const {arena,hud,log}=stage();const sides=fakeSides();const pressures=[];const a2={...arena,pressure(v){pressures.push(v)}};
  const res=await runSeries({arena:a2,audio:null,sides,hud,seed:'s1',n:5,label:'x',hard:2});assert.equal(res.kicks,5);assert.equal(res.marks.length,5);assert.equal(res.goals,res.marks.filter(Boolean).length);
  assert.ok(log.last.every(x=>x.iKick===true));assert.equal(log.solo.at(-1).label,'x');assert.equal(pressures.filter(v=>v===1).length>=3,true,'from the third kick the marker runs faster');
  const calm=[];await runSeries({arena:{...stage().arena,pressure(v){calm.push(v)}},audio:null,sides,hud:stage().hud,seed:'s2',n:5});assert.ok(calm.every(v=>!v),'no pressure unless the scenario asks')});
test('a shoot-out from a preset starts from its kicks, shows them at once, and plays on to a winner',async()=>{
  const s=byId('m02'),{arena,hud,log}=stage({kick:{aim:{x:2.6,y:1.9},meter:.73,curl:0,feint:false}});const sides=fakeSides();
  const res=await runDuel({arena,audio:null,sides,me:'a',first:s.first,hud,wx:null,preset:presetDuel(s)});
  assert.equal(log.marks[0],6,'the six kicks of the preset are on the board before the first new one');assert.ok(res.duel.log.length>6);assert.ok(res.winner==='a'||res.winner==='b');
  assert.deepEqual(res.duel.log.slice(0,6).map(e=>e.goal),[...s.pre.a].flatMap((v,i)=>[+v,+(s.pre.b[i]||0)]).filter((_,i)=>i<6),'the preset kicks are kept as they were');
  const o=duelOutcome(s,res.duel);assert.equal(o.won,res.winner==='a');assert.ok(o.kicks>=7)});
test('a preset does not change the ordinary shoot-out: without it a duel starts empty',async()=>{
  const {arena,hud,log}=stage();const res=await runDuel({arena,audio:null,sides:fakeSides(),me:'a',first:'a',hud,wx:null});assert.equal(log.marks[0],1,'the board is first drawn after the first kick, not from a preset');assert.ok(res.duel.log.length>=5)});
