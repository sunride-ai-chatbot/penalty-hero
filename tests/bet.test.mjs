// A friendly stake: what it is, how it is cleaned, how it travels (host -> guest, watchers, a returning phone), and that it never touches the duel.
import test from 'node:test';import assert from 'node:assert/strict';
import {BET_MAX,BETS,cleanBet,betLine,betResult,betText} from '../src/core/bet.js';
import {emptyStats,parseStats,recordBet,recordDuel} from '../src/core/stats.js';
import {createRoom,cleanResume} from '../src/net/protocol.js';
import {createSpectator} from '../src/net/spectate.js';
import {memoryBus} from '../src/net/transport.js';
import {createDuel,turnOf,recordKick} from '../src/core/duel.js';
import {resolveKick,makeRng} from '../src/core/rules.js';
const tick=(ms=5)=>new Promise(r=>setTimeout(r,ms));const until=async(f,what,ms=4000)=>{const t=Date.now();while(!f()){if(Date.now()-t>ms)throw new Error('timed out: '+what);await tick(3)}};
const TEAMS={'e:psg':'hash-psg','il:mta':'hash-mta'};

/* ---------- the text ---------- */
test('the stakes on offer are short, plain and different from one another',()=>{
  assert.ok(BETS.length>=5);assert.equal(new Set(BETS).size,BETS.length);for(const b of BETS){assert.equal(cleanBet(b),b,b);assert.ok([...b].length<=BET_MAX)}});

test('a stake is one short line of plain text, whatever was typed or sent',()=>{
  assert.equal(cleanBet('  פיצה   גדולה  '),'פיצה גדולה','spaces are tidied');assert.equal(cleanBet('פיצה\nוקולה\tגדולה'),'פיצה וקולה גדולה','one line');
  assert.equal(cleanBet(''),'');assert.equal(cleanBet('   '),'');for(const x of [null,undefined,5,{},[],true,['פיצה']])assert.equal(cleanBet(x),'',String(x));
  assert.equal(cleanBet('קפה <b>x</b> & "y"').includes('<'),false);assert.equal(/[<>&"`\\]/.test(cleanBet('a<b>&"c`\\d')),false,'nothing that markup or a quote could use');
  assert.equal(cleanBet('בואו https://evil.example/x?y=1 עכשיו'),'בואו עכשיו','a link is not a stake');assert.equal(cleanBet('www.evil.example'),'');
  assert.equal(cleanBet('‮פיצה‬'),'פיצה','a hidden direction mark cannot flip the line');assert.equal(cleanBet('פי​צה'),'פי צה');assert.equal(cleanBet('\u0000\u0007'),'');
  assert.equal([...cleanBet('א'.repeat(100))].length,BET_MAX);assert.equal([...cleanBet('😀'.repeat(100))].length,BET_MAX,'counted as people count: an emoji is one');assert.ok(!/[\ud800-\udbff]$/.test(cleanBet('😀'.repeat(100))),'never cut in the middle of a character');
  assert.equal(cleanBet(cleanBet('  קפה  ')),'קפה','cleaning twice changes nothing')});

test('the lines of the result fit any stake and name the one who owes',()=>{
  assert.equal(betLine('פיצה'),'על הפרק: פיצה');assert.equal(betLine(''),'');
  const w=betResult({bet:'פיצה',won:true,otherName:'מאיה'});assert.match(w.title,/ניצחת/);assert.deepEqual(w.lines,['על הפרק: פיצה','מאיה חייב לך את זה']);
  const l=betResult({bet:'שוטף כלים שבוע',won:false,otherName:'דני'});assert.match(l.title,/הפסדת/);assert.deepEqual(l.lines,['על הפרק: שוטף כלים שבוע','אתה חייב את זה ל־דני']);
  assert.match(betResult({bet:'קפה',won:true,otherName:''}).lines[1],/^היריב חייב לך/);assert.equal(betText({winner:'דני',loser:'מאיה',gw:4,gl:3,bet:'פיצה'}),'דני ניצח את מאיה 4:3 בדו־קרב פנדלים. על הפרק היה: פיצה');
  assert.equal(betText({winner:'דני',loser:'מאיה',gw:4,gl:3,bet:''}),'דני ניצח את מאיה 4:3 בדו־קרב פנדלים')});

/* ---------- the numbers ---------- */
test('the stats count the stakes won and owed, keep them through a save, and a damaged save falls back to zero',()=>{
  const st=emptyStats();assert.deepEqual([st.betsWon,st.betsLost],[0,0]);recordBet(st,true);recordBet(st,true);recordBet(st,false);assert.deepEqual([st.betsWon,st.betsLost],[2,1]);
  const back=parseStats(JSON.stringify(st));assert.deepEqual([back.betsWon,back.betsLost],[2,1]);
  for(const raw of ['{"betsWon":"x","betsLost":-3}','{"betsWon":1e99}',null,'{']){const s=parseStats(raw);assert.ok(Number.isFinite(s.betsWon)&&s.betsWon>=0&&Number.isFinite(s.betsLost)&&s.betsLost>=0,String(raw))}
  const d=emptyStats();recordDuel(d,{won:true,conceded:2});assert.deepEqual([d.betsWon,d.betsLost],[0,0],'a duel on its own is not a stake')});

/* ---------- the road ---------- */
function phone(bus,code,host,team,name,bet){const p={starts:[],fails:[],emoji:[],team,bet:bet||''};
  p.room=createRoom({connect:bus.transport(),code,host,me:()=>({team,name,hash:TEAMS[team]}),catalog:'cat1',resolveTeam:async id=>TEAMS[id]||null,bet:()=>p.bet,timers:{retry:25,silence:2000,lobby:5000},on:{state:()=>{},start:s=>p.starts.push(s),fail:m=>p.fails.push(m),again:()=>{},emoji:()=>{}}});return p}
function watcher(bus,code){const w={infos:[],fails:[]};w.spec=createSpectator({connect:bus.transport(),code,timers:{tick:20,watch:40,watchLate:300,none:600,silence:900},on:{info:i=>w.infos.push(i),fail:m=>w.fails.push(m)}});return w}
async function kickOnce(H,G,dh,k){const t=turnOf(dh),hostKicks=t.side==='a';
  const [rh,rg]=await Promise.all([H.room.exchange(k,hostKicks?{x:2.31+k*.01,y:.8,m:.74}:{d:{x:-2.4,y:1.2}},hostKicks),G.room.exchange(k,hostKicks?{d:{x:2.4,y:.5}}:{x:-2.5,y:1.4,m:.7},!hostKicks)]);
  assert.deepEqual(rh,rg);const r=resolveKick({aim:{x:rh.kick.x,y:rh.kick.y},meter:rh.kick.m,shotSkill:80,keeperSkill:75,dive:rh.dive,rng:makeRng(rh.seed)});recordKick(dh,k,r.out);return rh}

test('the host\'s stake reaches the guest with the start of the duel, on the wire and in the callback of both phones',async()=>{
  const bus=memoryBus();const H=phone(bus,'BET001',true,'e:psg','דני','פיצה'),G=phone(bus,'BET001',false,'il:mta','מאיה');await until(()=>H.starts.length&&G.starts.length,'start');
  assert.equal(H.starts[0].bet,'פיצה');assert.equal(G.starts[0].bet,'פיצה');const start=bus.sent.find(m=>m.t==='start');assert.equal(start.bet,'פיצה');
  assert.deepEqual(H.fails,[]);assert.deepEqual(G.fails,[]);H.room.close();G.room.close()});

test('with no stake the start message is exactly what it was before, and the callbacks say "no stake"',async()=>{
  const bus=memoryBus();const H=phone(bus,'BET002',true,'e:psg','דני',''),G=phone(bus,'BET002',false,'il:mta','מאיה');await until(()=>H.starts.length&&G.starts.length,'start');
  const start=bus.sent.find(m=>m.t==='start');assert.equal('bet' in start,false);assert.equal(H.starts[0].bet,'');assert.equal(G.starts[0].bet,'');assert.deepEqual(Object.keys(start).sort(),['a','b','f','first','n','salt','t','to','v','w']);H.room.close();G.room.close()});

test('only the host decides: a guest\'s own stake is never sent, and a dirty stake is cleaned on arrival even from a modified host',async()=>{
  const bus=memoryBus();const H=phone(bus,'BET003',true,'e:psg','דני','‮'+'א'.repeat(60)+' https://evil.example'),G=phone(bus,'BET003',false,'il:mta','מאיה','גלידה');await until(()=>H.starts.length&&G.starts.length,'start');
  assert.equal(G.starts[0].bet,H.starts[0].bet);assert.equal([...G.starts[0].bet].length,BET_MAX);assert.ok(!/evil|‮/.test(G.starts[0].bet));assert.ok(!bus.sent.some(m=>m.f===G.room.id&&'bet' in m),'the guest never sends one');
  H.room.close();G.room.close()});

test('a start message made by hand with junk in the stake is cleaned by the guest, and one with a stake that is not text means no stake',async()=>{
  for(const [code,bet,want] of [['BETDRT','\u202e<script>x</script> '+'ב'.repeat(50)+' https://evil.example/a',null],['BETNUM',42,''],['BETOBJ',{x:1},''],['BETARR',['פיצה'],'']]){
    const bus=memoryBus();const G=phone(bus,code,false,'il:mta','מאיה');
    const ch=await bus.transport()(code,m=>{if(m.t==='hi')ch.send({v:3,f:'hosthosthost',t:'start',to:m.f,n:1,a:{team:'e:psg',name:'דני',hash:'hash-psg'},b:{team:'il:mta',name:'מאיה',hash:'hash-mta'},first:'a',salt:'s',w:'clear',bet})});
    await until(()=>G.starts.length,'start '+code);const got=G.starts[0].bet;
    if(want===null){assert.ok([...got].length<=BET_MAX);assert.ok(!/[<>\u202e]|evil/.test(got),got)}else assert.equal(got,want,code);G.room.close();ch.close()}});

test('the same stake follows the room into a rematch, and the host may change it between duels',async()=>{
  const bus=memoryBus();const H=phone(bus,'BET005',true,'e:psg','דני','קפה'),G=phone(bus,'BET005',false,'il:mta','מאיה');await until(()=>H.starts.length&&G.starts.length,'start');
  const dh=createDuel(H.starts[0].first);let k=0;while(!dh.winner){await kickOnce(H,G,dh,k);k++}H.room.finish();G.room.finish();
  H.bet='ארוחת צהריים';H.room.again();G.room.again();await until(()=>H.starts.length===2&&G.starts.length===2,'rematch');
  assert.equal(H.starts[1].bet,'ארוחת צהריים');assert.equal(G.starts[1].bet,'ארוחת צהריים');assert.equal(H.starts[0].bet,'קפה');H.room.close();G.room.close()});

test('a duel that is left and rejoined keeps its stake: it is in the saved session, cleaned when read back',async()=>{
  const bus=memoryBus();let saved=null;const H=phone(bus,'BETSIX',true,'e:psg','דני','סבב שתייה'),G=phone(bus,'BETSIX',false,'il:mta','מאיה');await until(()=>H.starts.length&&G.starts.length,'start');
  const s=G.room.session();assert.equal(s.bet,'סבב שתייה');const back=cleanResume(JSON.parse(JSON.stringify(s)));assert.equal(back.bet,'סבב שתייה');saved=back;void saved;
  assert.equal(cleanResume({...JSON.parse(JSON.stringify(s)),bet:'<b>'+'x'.repeat(80)}).bet.length<=BET_MAX,true);assert.equal(cleanResume({...JSON.parse(JSON.stringify(s)),bet:42}).bet,'');
  assert.equal(H.room.session().bet,'סבב שתייה');
  /* the phone that comes back says the same stake in its start callback */
  const back2=phone(bus,'BETSIX',false,'il:mta','מאיה');back2.room.close();
  const rejoin=[];const R=createRoom({connect:bus.transport(),code:'BETSIX',host:false,resume:JSON.parse(JSON.stringify(s)),me:()=>({team:'il:mta',name:'מאיה',hash:'hash-mta'}),catalog:'cat1',resolveTeam:async id=>TEAMS[id]||null,timers:{retry:25,silence:2000,resume:2000},on:{state:()=>{},start:x=>rejoin.push(x),fail:()=>{},again:()=>{},emoji:()=>{}}});
  await until(()=>rejoin.length,'resumed');assert.equal(rejoin[0].bet,'סבב שתייה');assert.equal(rejoin[0].resumed,true);R.close();H.room.close();G.room.close()});

test('watchers know the stake too: from the start message, and from the log when they come in late',async()=>{
  const bus=memoryBus(),W1=watcher(bus,'BET007');const H=phone(bus,'BET007',true,'e:psg','דני','פיצה'),G=phone(bus,'BET007',false,'il:mta','מאיה');await until(()=>H.starts.length&&G.starts.length&&W1.infos.length,'start');
  assert.equal(W1.infos[0].bet,'פיצה');const dh=createDuel(H.starts[0].first);for(let k=0;k<2;k++)await kickOnce(H,G,dh,k);
  const W2=watcher(bus,'BET007');await until(()=>W2.infos.length,'the log');assert.equal(W2.infos[0].bet,'פיצה','a late watcher is told in the log');
  const bus2=memoryBus(),W3=watcher(bus2,'BET008');const H2=phone(bus2,'BET008',true,'e:psg','דני',''),G2=phone(bus2,'BET008',false,'il:mta','מאיה');await until(()=>W3.infos.length,'start');assert.equal(W3.infos[0].bet,'','no stake, none shown');
  assert.deepEqual(W1.fails,[]);for(const r of [H,G,H2,G2])r.room.close();W1.spec.close();W2.spec.close();W3.spec.close()});

test('the stake changes nothing in the duel: the same kinds of messages, the same keys, and both phones agree on every kick',async()=>{
  const shape=async(code,bet)=>{const bus=memoryBus();const H=phone(bus,code,true,'e:psg','דני',bet),G=phone(bus,code,false,'il:mta','מאיה');await until(()=>H.starts.length&&G.starts.length,'start');
    const dh=createDuel(H.starts[0].first);let k=0;while(!dh.winner&&k<4){await kickOnce(H,G,dh,k);k++}      // kickOnce checks that both phones got the same kick and seed
    const keys={};for(const m of bus.sent)if(m.t!=='start'&&m.t!=='log')keys[m.t]=Object.keys(m).sort().join(',');H.room.close();G.room.close();return keys};
  const a=await shape('BETAAA','');const b=await shape('BETBBB','פיצה');
  for(const t of ['c','r'])assert.equal(a[t],b[t],'message '+t);assert.deepEqual(Object.keys(a).filter(t=>t!=='p').sort(),Object.keys(b).filter(t=>t!=='p').sort())});
