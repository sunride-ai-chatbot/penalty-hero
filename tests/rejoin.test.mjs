// A phone that went to another app, or was refreshed, comes back to the same room and the same kick.
import test from 'node:test';import assert from 'node:assert/strict';
import {createRoom,cleanResume,MSG,TIMERS} from '../src/net/protocol.js';
import {memoryBus} from '../src/net/transport.js';
import {resolveKick,makeRng} from '../src/core/rules.js';
import {createDuel,turnOf,recordKick} from '../src/core/duel.js';
const tick=(ms=5)=>new Promise(r=>setTimeout(r,ms));const until=async(f,what,ms=4000)=>{const t=Date.now();while(!f()){if(Date.now()-t>ms)throw new Error('timed out: '+what);await tick(3)}};
const TEAMS={'e:psg':'hash-psg','il:mta':'hash-mta'};
function phone(bus,code,host,team,name,{resume=null,now,tm={},connect}={}){const p={starts:[],fails:[],saves:[],peers:[],team,connects:0};const inner=connect||bus.transport();
  const conn=async(c,cb)=>{p.connects++;return inner(c,cb)};
  p.room=createRoom({connect:conn,code,host,me:()=>({team:p.team,name,hash:TEAMS[p.team]}),catalog:'cat1',resolveTeam:async id=>TEAMS[id]||null,resume,...(now?{now}:{}),
    timers:{retry:25,silence:400,away:1500,resume:300,revive:50,lobby:5000,...tm},on:{state:()=>{},start:s=>p.starts.push(s),fail:m=>p.fails.push(m),again:()=>{},save:s=>p.saves.push(s),peer:x=>p.peers.push(x)}});
  p.saved=()=>{const s=[...p.saves].reverse().find(x=>x);return s?JSON.parse(JSON.stringify(s)):null};return p}
const SK=80,GK=75;
async function kickOnce(H,G,dh,k,{only=null}={}){const t=turnOf(dh);const hostKicks=t.side==='a';
  const hc=hostKicks?{x:2.31+k*.01,y:.8,m:.74}:{d:{x:-2.4,y:1.2}},gc=hostKicks?{d:{x:2.4,y:.5}}:{x:-2.5,y:1.4,m:.7};
  const [rh,rg]=await Promise.all([H.room.exchange(k,hc,hostKicks),G.room.exchange(k,gc,!hostKicks)]);assert.deepEqual(rh,rg,'the same choices and seed on both phones');
  const r=resolveKick({aim:{x:rh.kick.x,y:rh.kick.y},meter:rh.kick.m,shotSkill:SK,keeperSkill:GK,dive:rh.dive,rng:makeRng(rh.seed)});recordKick(dh,k,r.out);return rh}
const start=async(code,extra={})=>{const bus=memoryBus();const H=phone(bus,code,true,'e:psg','דני',extra.h||{}),G=phone(bus,code,false,'il:mta','מאיה',extra.g||{});await until(()=>H.starts.length&&G.starts.length,'start');return {bus,H,G,dh:createDuel(H.starts[0].first)}};

test('a refreshed guest comes back mid-duel: the same id, the settled kicks rebuilt, and the duel goes on to the same end',async()=>{
  const {bus,H,G,dh}=await start('ROOM3A');const seen=[];for(let k=0;k<3;k++)seen.push(await kickOnce(H,G,dh,k));
  const saved=G.saved();assert.ok(saved);assert.equal(saved.kicks.length,3);assert.ok(saved.kicks.every(x=>x.done&&x.seed));assert.equal(saved.peer,H.room.id);assert.equal(saved.id,G.room.id);assert.equal(saved.n,1);
  G.room.detach();
  const G2=phone(bus,'ROOM3A',false,'il:mta','מאיה',{resume:saved});await until(()=>G2.starts.length,'the resumed room starts the match again');
  assert.equal(G2.starts[0].resumed,true);assert.equal(G2.starts[0].mine,'b');assert.equal(G2.starts[0].a.team,'e:psg');assert.equal(G2.starts[0].first,H.starts[0].first);assert.equal(G2.room.id,G.room.id);
  assert.deepEqual(G2.room.resumedKicks,[0,1,2]);for(let k=0;k<3;k++){const x=G2.room.known(k);assert.ok(x.done);assert.equal(x.seed,seen[k].seed);assert.deepEqual(x.dive,seen[k].dive);assert.deepEqual(x.kick,seen[k].kick)}
  assert.equal(G2.room.known(3),null);
  let k=3;while(!dh.winner){await kickOnce(H,G2,dh,k);k++}
  assert.ok(dh.winner);assert.deepEqual(H.fails,[]);assert.deepEqual(G2.fails,[]);H.room.close();G2.room.close()});

test('a refreshed host too: the guest does not notice, and a late "hi" would get the start again',async()=>{
  const {bus,H,G,dh}=await start('ROOM32');await kickOnce(H,G,dh,0);await kickOnce(H,G,dh,1);
  const saved=H.saved();H.room.detach();const H2=phone(bus,'ROOM32',true,'e:psg','דני',{resume:saved});await until(()=>H2.starts.length,'host resumed');
  assert.equal(H2.starts[0].mine,'a');assert.deepEqual(H2.room.resumedKicks,[0,1]);let k=2;while(!dh.winner){await kickOnce(H2,G,dh,k);k++}
  assert.deepEqual(G.fails,[]);assert.deepEqual(H2.fails,[]);assert.equal(G.starts.length,1,'the guest started the duel once');H2.room.close();G.room.close()});

test('a kick I had answered but they had not: it goes on from my stored commitment, the hash still matches',async()=>{
  const {bus,H,G,dh}=await start('ROOM33');await kickOnce(H,G,dh,0);const k=1,t=turnOf(dh),hostKicks=t.side==='a';
  const gc=hostKicks?{d:{x:2.4,y:.5}}:{x:-2.5,y:1.4,m:.7};const pending=G.room.exchange(k,gc,!hostKicks);pending.catch(()=>{});
  await until(()=>G.saved()?.kicks.some(x=>x.k===k),'the commitment is saved before it is sent');const saved=G.saved();const mine=saved.kicks.find(x=>x.k===k);assert.equal(mine.done,false);
  const sentH=bus.sent.find(m=>m.t==='c'&&m.k===k&&m.f===G.room.id);G.room.detach();
  const G2=phone(bus,'ROOM33',false,'il:mta','מאיה',{resume:saved});await until(()=>G2.starts.length,'resumed');
  const known=G2.room.known(k);assert.ok(known.pending);assert.deepEqual(known.choice,mine.mine.choice);assert.equal(G2.room.known(0).done,true);
  const hc=hostKicks?{x:2.31+k*.01,y:.8,m:.74}:{d:{x:-2.4,y:1.2}};
  const [rh,rg]=await Promise.all([H.room.exchange(k,hc,hostKicks),G2.room.resumeKick(k)]);assert.deepEqual(rh,rg);
  assert.ok(bus.sent.filter(m=>m.t==='c'&&m.k===k&&m.f===G.room.id).every(m=>m.h===sentH.h),'the same commitment went out every time');assert.deepEqual(H.fails,[]);assert.deepEqual(G2.fails,[]);
  assert.equal(G2.room.known(k).done,true);H.room.close();G2.room.close()});

test('both phones refreshed at the same moment: both come back and finish',async()=>{
  const {bus,H,G,dh}=await start('ROOM34');for(let k=0;k<2;k++)await kickOnce(H,G,dh,k);const sh=H.saved(),sg=G.saved();H.room.detach();G.room.detach();
  const H2=phone(bus,'ROOM34',true,'e:psg','דני',{resume:sh}),G2=phone(bus,'ROOM34',false,'il:mta','מאיה',{resume:sg});await until(()=>H2.starts.length&&G2.starts.length,'both resumed');
  let k=2;while(!dh.winner){await kickOnce(H2,G2,dh,k);k++}assert.deepEqual(H2.fails,[]);assert.deepEqual(G2.fails,[]);H2.room.close();G2.room.close()});

test('a phone that said "away" is waited for much longer than one that just went quiet',async()=>{
  const a=await start('ROOM35');a.H.room.away();await until(()=>a.G.peers.includes('away'),'the guest was told');assert.equal(a.G.room.peerAway,true);a.H.room.detach();   // frozen: no more beats
  await tick(800);assert.deepEqual(a.G.fails,[],'800 ms of silence is more than the 400 ms limit, but the host said away');await until(()=>a.G.fails.length,'the grace ends',3000);assert.equal(a.G.fails[0],MSG.silent);
  const b=await start('ROOM36');b.H.room.detach();await until(()=>b.G.fails.length,'silence without a word of warning',1500);assert.equal(b.G.fails[0],MSG.silent)});

test('back from away: the other is told, and any message from the other phone ends the wait',async()=>{
  const {H,G,dh}=await start('ROOM37');H.room.away();await until(()=>G.peers.includes('away'),'away');await tick(120);H.room.back();await until(()=>G.peers.includes('back'),'back');assert.deepEqual(G.peers,['away','back']);assert.equal(G.room.peerAway,false);
  assert.ok(H.connects>=2,'the host was idle for longer than the revive time, so its connection was built anew');await kickOnce(H,G,dh,0);assert.deepEqual(H.fails,[]);assert.deepEqual(G.fails,[]);H.room.close();G.room.close()});

test('a frozen phone (its own clock jumped) does not count the gap as the other phone\'s silence, and rebuilds the connection',async()=>{
  let clock=Date.now();const {bus,H,G,dh}=await start('ROOM38',{g:{now:()=>clock}});await kickOnce(H,G,dh,0);const before=G.connects;
  clock+=120000;await until(()=>G.connects>before,'the beat noticed the gap and revived',2000);assert.deepEqual(G.fails,[]);await kickOnce(H,G,dh,1);assert.deepEqual(G.fails,[]);assert.deepEqual(H.fails,[]);H.room.close();G.room.close()});

test('the saved session is plain data: it follows each step, and is gone when the duel ends or the room is left',async()=>{
  const {H,G,dh}=await start('ROOM39');const first=G.saved();assert.ok(first&&first.kicks.length===0);assert.equal(JSON.stringify(first),JSON.stringify(JSON.parse(JSON.stringify(first))));
  await kickOnce(H,G,dh,0);assert.equal(G.saved().kicks.length,1);while(!dh.winner)await kickOnce(H,G,dh,dh.log.length);
  H.room.finish();G.room.finish();assert.equal(G.saves.at(-1),null,'finished: nothing to come back to');assert.equal(H.saves.at(-1),null);H.room.close();G.room.close();
  const x=await start('ROOM4B');assert.ok(x.G.saves.at(-1));x.G.room.close();assert.equal(x.G.saves.at(-1),null,'leaving clears it');x.H.room.close()});

test('a returning phone whose friend has gone gives up after the resume wait, not the full silence',async()=>{
  const {bus,H,G,dh}=await start('ROOM4A');await kickOnce(H,G,dh,0);const saved=G.saved();H.room.detach();G.room.detach();
  const t0=Date.now();const G2=phone(bus,'ROOM4A',false,'il:mta','מאיה',{resume:saved,tm:{silence:5000,resume:250}});await until(()=>G2.fails.length,'gives up',2500);
  assert.equal(G2.fails[0],MSG.silent);assert.ok(Date.now()-t0<1500,'about the resume wait')});

test('a session that is not ours, or belongs to another room, is not used',()=>{
  const ok={v:1,code:'ROOM42',host:false,id:'abc',peer:'def',peerTeam:'',peerName:'x',n:1,mine:'b',salt:'s',a:{team:'e:psg'},b:{team:'il:mta'},first:'a',w:'clear',kicks:[]};
  assert.ok(cleanResume(ok));for(const bad of [null,{},{...ok,v:2},{...ok,n:0},{...ok,mine:'c'},{...ok,code:'room1'},{...ok,peer:''},{...ok,kicks:'x'},{...ok,a:null}])assert.equal(cleanResume(bad),null);
  assert.equal(cleanResume({...ok,kicks:[{k:0,mine:{nonce:'n',h:'h',choice:{x:1}},done:true}]}).kicks.length,0,'a settled kick without the other half or the seed is dropped');
  const bus=memoryBus();const p=phone(bus,'ROOM43',false,'il:mta','x',{resume:ok});assert.equal(p.room.state,'connecting','another room: an ordinary join, not a resume');p.room.close();
  const q=phone(bus,'ROOM42',true,'il:mta','x',{resume:ok});assert.equal(q.room.id.length,12);assert.notEqual(q.room.id,'abc','the host flag differs: not a resume');q.room.close()});

test('the default timers keep the old behaviour for the idle lobby and give a duel a longer breath',()=>{assert.equal(TIMERS.lobby,600000);assert.ok(TIMERS.silence>=30000&&TIMERS.silence<=60000);assert.ok(TIMERS.away>TIMERS.silence*3);assert.ok(TIMERS.resume<TIMERS.silence)});

import {wrap,wrapLobby,readSession,readLobby,resumable,MAX_AGE} from '../src/ui/net-resume.js';
const SESS={v:1,code:'ROOM42',host:false,id:'abc',peer:'def',peerTeam:'',peerName:'דני',n:1,mine:'b',salt:'s',a:{team:'e:psg',name:'דני'},b:{team:'il:mta',name:'מאיה'},first:'a',w:'clear',
  kicks:[{k:0,iKick:true,mine:{nonce:'n',h:'h',choice:{x:1,y:1,m:.7}},done:true,their:{choice:{d:{x:1,y:1}},nonce:'m'},seed:'sd'},{k:1,iKick:false,mine:{nonce:'n2',h:'h2',choice:{d:{x:1,y:1}}},done:false}]};
const CTX={rules:14,cat:'cat1'},T0=1_700_000_000_000;
test('what is kept for coming back: good for ten minutes, and only for the same rules and game data',()=>{
  const raw=wrap(SESS,CTX,T0);const r=readSession(raw,T0+60000,CTX);assert.ok(r);assert.equal(r.kind,'duel');assert.equal(r.code,'ROOM42');assert.equal(r.peerName,'דני');assert.equal(r.team,'il:mta');assert.equal(r.kicks,1);assert.equal(r.host,false);
  assert.equal(readSession(raw,T0+MAX_AGE+1,CTX),null,'too old: the friend has given up');assert.equal(readSession(raw,T0-120000,CTX),null,'a clock that went backwards a lot');
  assert.equal(readSession(raw,T0,{rules:15,cat:'cat1'}),null,'the rules changed: the kicks would not resolve the same');assert.equal(readSession(raw,T0,{rules:14,cat:'cat2'}),null);
  for(const bad of [null,'','x','{}','{"v":2}'])assert.equal(readSession(bad,T0,CTX),null)});
test('a room I opened is offered for ten minutes; a duel wins over it',()=>{
  const l=wrapLobby('ABCD23',T0);assert.deepEqual(readLobby(l,T0+1000),{kind:'lobby',at:T0,code:'ABCD23',host:true});assert.equal(readLobby(l,T0+MAX_AGE+1),null);assert.equal(readLobby(wrapLobby('abc',T0),T0),null);
  assert.equal(resumable(wrap(SESS,CTX,T0),l,T0,CTX).kind,'duel');assert.equal(resumable(null,l,T0,CTX).kind,'lobby');assert.equal(resumable(null,null,T0,CTX),null)});
