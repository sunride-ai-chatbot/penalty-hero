// A third phone watches a match room: it rebuilds every kick from what the two players reveal, catches up when it comes late, and can send reactions.
import test from 'node:test';import assert from 'node:assert/strict';
import {createRoom,sha256,encodeChoice,EMOJIS,cleanEmoji,PROTOCOL} from '../src/net/protocol.js';
import {createSpectator,WATCH_MSG} from '../src/net/spectate.js';
import {memoryBus} from '../src/net/transport.js';
import {resolveKick,makeRng} from '../src/core/rules.js';
import {createDuel,turnOf,recordKick} from '../src/core/duel.js';
const tick=(ms=5)=>new Promise(r=>setTimeout(r,ms));const until=async(f,what,ms=4000)=>{const t=Date.now();while(!f()){if(Date.now()-t>ms)throw new Error('timed out: '+what);await tick(3)}};
const TEAMS={'e:psg':'hash-psg','il:mta':'hash-mta'};
function phone(bus,code,host,team,name){const p={starts:[],fails:[],emoji:[],team};
  p.room=createRoom({connect:bus.transport(),code,host,me:()=>({team,name,hash:TEAMS[team]}),catalog:'cat1',resolveTeam:async id=>TEAMS[id]||null,timers:{retry:25,silence:2000,lobby:5000},on:{state:()=>{},start:s=>p.starts.push(s),fail:m=>p.fails.push(m),again:()=>{},emoji:(e,fromPeer)=>p.emoji.push([e,fromPeer])}});return p}
function watcher(bus,code,tm={}){const w={infos:[],fails:[],emoji:[],states:[]};
  w.spec=createSpectator({connect:bus.transport(),code,timers:{tick:20,watch:40,watchLate:300,none:600,silence:900,emoGap:60,...tm},on:{info:i=>w.infos.push(i),fail:m=>w.fails.push(m),emoji:(e,f)=>w.emoji.push([e,f]),state:s=>w.states.push(s)}});return w}
async function kickOnce(H,G,dh,k){const t=turnOf(dh),hostKicks=t.side==='a';
  const [rh,rg]=await Promise.all([H.room.exchange(k,hostKicks?{x:2.31+k*.01,y:.8,m:.74}:{d:{x:-2.4,y:1.2}},hostKicks),G.room.exchange(k,hostKicks?{d:{x:2.4,y:.5}}:{x:-2.5,y:1.4,m:.7},!hostKicks)]);
  assert.deepEqual(rh,rg);const r=resolveKick({aim:{x:rh.kick.x,y:rh.kick.y},meter:rh.kick.m,shotSkill:80,keeperSkill:75,dive:rh.dive,rng:makeRng(rh.seed)});recordKick(dh,k,r.out);return rh}

test('a watcher in the room before the duel sees who plays, and every kick with the same choices and seed as the players',async()=>{
  const bus=memoryBus(),W=watcher(bus,'ROOM51');const H=phone(bus,'ROOM51',true,'e:psg','דני'),G=phone(bus,'ROOM51',false,'il:mta','מאיה');await until(()=>H.starts.length&&G.starts.length&&W.infos.length,'start');
  assert.equal(W.infos[0].a.team,'e:psg');assert.equal(W.infos[0].b.name,'מאיה');assert.equal(W.infos[0].first,H.starts[0].first);assert.equal(W.infos[0].n,1);
  const dh=createDuel(H.starts[0].first);let k=0;const got=[];while(!dh.winner){const x=await kickOnce(H,G,dh,k);const y=await W.spec.kick(k);assert.deepEqual(y,{kick:x.kick,dive:x.dive,seed:x.seed},'kick '+k);got.push(y);k++}
  assert.ok(got.length>=6);assert.deepEqual(H.fails,[]);assert.deepEqual(G.fails,[]);assert.deepEqual(W.fails,[]);assert.equal(W.infos.length,1,'told once');
  assert.ok(!bus.sent.some(m=>m.f===W.spec.id&&m.t!=='watch'&&m.t!=='emo'),'the watcher says nothing but watch and reactions');H.room.close();G.room.close();W.spec.close()});

test('a watcher who comes in the middle gets the settled kicks at once and goes on live',async()=>{
  const bus=memoryBus();const H=phone(bus,'ROOM52',true,'e:psg','דני'),G=phone(bus,'ROOM52',false,'il:mta','מאיה');await until(()=>H.starts.length&&G.starts.length,'start');
  const dh=createDuel(H.starts[0].first);const seen=[];for(let k=0;k<3;k++)seen.push(await kickOnce(H,G,dh,k));
  const W=watcher(bus,'ROOM52');await until(()=>W.infos.length,'the host answered with the log');
  for(let k=0;k<3;k++){const y=await W.spec.kick(k);assert.deepEqual(y,{kick:seen[k].kick,dive:seen[k].dive,seed:seen[k].seed})}
  const live=await kickOnce(H,G,dh,3);assert.deepEqual(await W.spec.kick(3),{kick:live.kick,dive:live.dive,seed:live.seed});assert.deepEqual(H.fails,[]);assert.deepEqual(G.fails,[]);H.room.close();G.room.close();W.spec.close()});

test('watching changes nothing for the players: no "full", no "hi", the duel finishes the same',async()=>{
  const bus=memoryBus();const H=phone(bus,'ROOM53',true,'e:psg','דני'),G=phone(bus,'ROOM53',false,'il:mta','מאיה');await until(()=>H.starts.length&&G.starts.length,'start');
  const W1=watcher(bus,'ROOM53'),W2=watcher(bus,'ROOM53');await until(()=>W1.infos.length&&W2.infos.length,'both watchers know');
  const dh=createDuel(H.starts[0].first);let k=0;while(!dh.winner){await kickOnce(H,G,dh,k);k++}
  assert.deepEqual(H.fails,[]);assert.deepEqual(G.fails,[]);assert.equal(G.starts.length,1);assert.ok(!bus.sent.some(m=>m.t==='full'),'a watcher is not a third player');H.room.close();G.room.close();W1.spec.close();W2.spec.close()});

test('reactions: the players and the other watchers get them; unknown ones and a flood do not',async()=>{
  const bus=memoryBus();const H=phone(bus,'ROOM54',true,'e:psg','דני'),G=phone(bus,'ROOM54',false,'il:mta','מאיה');await until(()=>H.starts.length&&G.starts.length,'start');
  const W1=watcher(bus,'ROOM54'),W2=watcher(bus,'ROOM54');await until(()=>W1.infos.length&&W2.infos.length,'know');
  assert.equal(W1.spec.emoji('🔥'),true);assert.equal(W1.spec.emoji('😱'),false,'a second one at once is held back');await tick(80);assert.equal(W1.spec.emoji('😱'),true);assert.equal(W1.spec.emoji('💩'),false,'not on the list');
  await until(()=>H.emoji.length>=2&&G.emoji.length>=2&&W2.emoji.length>=2,'delivered');assert.deepEqual(H.emoji.map(x=>x[0]),['🔥','😱']);assert.equal(H.emoji[0][1],false,'not from the other player');assert.deepEqual(W2.emoji.map(x=>x[0]),['🔥','😱']);assert.equal(W1.emoji.length,0,'not echoed to the sender');
  /* a strange value on the wire is dropped on arrival */
  const raw=await bus.transport()('ROOM54',()=>{});raw.send({v:PROTOCOL,f:'zz',t:'emo',e:'<script>'});raw.send({v:PROTOCOL,f:'zz',t:'emo',e:'👏'});await until(()=>H.emoji.length>=3,'the good one');assert.equal(H.emoji.length,3);assert.equal(H.emoji[2][0],'👏');
  assert.deepEqual(EMOJIS.map(cleanEmoji),EMOJIS);assert.equal(cleanEmoji('x'),'');assert.deepEqual(H.fails,[]);H.room.close();G.room.close();W1.spec.close();W2.spec.close()});

test('only the two players are believed, and a reveal that does not match its commitment is not shown',async()=>{
  let cb;const sent=[];const conn=async(c,f)=>{cb=f;return {send:m=>sent.push(m),close(){}}};const infos=[];
  const spec=createSpectator({connect:conn,code:'ROOM55',timers:{tick:1000000},on:{info:i=>infos.push(i)}});await tick(5);
  const salt='salt1',first='a',n=1,host='hhhhhhhhhhhh',guest='gggggggggggg';const put=m=>cb({v:PROTOCOL,...m});
  put({t:'start',f:host,to:guest,n,a:{team:'e:psg',name:'a'},b:{team:'il:mta',name:'b'},first,salt,w:'clear'});await tick(5);assert.equal(infos.length,1);
  const kc={x:1,y:1,m:.7,c:0,f:0},gc={d:{x:-2,y:1}},kn='nonceKick',gn='nonceKeep';
  const hK=await sha256(encodeChoice(kc)+'|'+kn),hG=await sha256(encodeChoice(gc)+'|'+gn);put({t:'c',f:host,n,k:0,h:hK});put({t:'c',f:guest,n,k:0,h:hG});
  const p0=spec.kick(0);let settled=false;p0.then(()=>settled=true);
  put({t:'r',f:'intruder1234',n,k:0,choice:kc,nonce:kn});await tick(10);assert.equal(settled,false,'a third id is not believed');
  put({t:'r',f:host,n,k:0,choice:{...kc,x:-1},nonce:kn});await tick(10);assert.equal(settled,false,'a reveal that does not match the commitment is not shown');
  put({t:'r',f:host,n,k:0,choice:kc,nonce:kn});put({t:'r',f:guest,n,k:0,choice:gc,nonce:gn});const r=await p0;assert.deepEqual(r.kick,kc);assert.deepEqual(r.dive,gc.d);assert.equal(r.seed,await sha256(kn+'|'+gn+'|0|'+salt));
  put({t:'r',f:host,n:2,k:1,choice:kc,nonce:kn});await tick(5);assert.equal(spec.info.n,1,'another duel number is not mixed in');spec.close()});

test('nothing to watch: it says so; a watched match that goes silent is reported; a kick that is waited for stops when told to',async()=>{
  const bus=memoryBus();const W=watcher(bus,'ROOM56');await until(()=>W.fails.length,'no duel here',2000);assert.equal(W.fails[0],WATCH_MSG.none);
  const H=phone(bus,'ROOM57',true,'e:psg','דני'),G=phone(bus,'ROOM57',false,'il:mta','מאיה');await until(()=>H.starts.length&&G.starts.length,'start');
  const W2=watcher(bus,'ROOM57');await until(()=>W2.infos.length,'know');H.room.detach();G.room.detach();await until(()=>W2.fails.length,'silence',3000);assert.equal(W2.fails[0],WATCH_MSG.silent);
  const W3=watcher(bus,'ROOM58',{none:60000});const ctl=new AbortController();const p=W3.spec.kick(5,{signal:ctl.signal});ctl.abort();await assert.rejects(p,{name:'AbortError'});W3.spec.close()});
