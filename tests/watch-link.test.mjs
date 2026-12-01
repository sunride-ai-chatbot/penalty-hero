import test from 'node:test';import assert from 'node:assert/strict';
import {watchLinkOf,watchCodeOf,watchText} from '../src/core/watch-link.js';
import {newRoomCode,cleanCode} from '../src/net/transport.js';

test('the watch link carries the room code and nothing else: no test query, no invitation to play',()=>{
  const l=watchLinkOf('https://sunride-ai-chatbot.github.io/penalty-hero/?debug=1&view=2d&ns=h&room=ABC234#x','ABC234');
  assert.equal(l,'https://sunride-ai-chatbot.github.io/penalty-hero/?watch=ABC234');
  const u=new URL(l);assert.equal(u.searchParams.get('room'),null);assert.equal(u.hash,'');assert.deepEqual([...u.searchParams.keys()],['watch']);
  assert.equal(watchLinkOf('http://localhost:8080/','abc 234!'),'http://localhost:8080/?watch=ABC234','a code is cleaned the way a room code is')});

test('the code is read back only when it is a whole room code',()=>{
  const code=newRoomCode();assert.equal(watchCodeOf('?watch='+code),code);assert.equal(watchCodeOf('?watch='+code.toLowerCase()),code,'lower case is fine');
  for(const bad of ['','?watch=','?watch=ABC','?watch=OIL01!','?room=ABC234','?foo=ABC234','?watch'])assert.equal(watchCodeOf(bad),'',JSON.stringify(bad));
  assert.equal(watchCodeOf('?watch=ABCDEF&debug=1'),'ABCDEF','other parameters do not matter');assert.equal(watchCodeOf('?watch=ABCDEFG'),'ABCDEF','a code is six characters, as in an invitation to play')});

test('a link that invites to play is a game, never a watch, whichever the order',()=>{
  assert.equal(watchCodeOf('?watch=ABCDEF&room=ABCDEF'),'');assert.equal(watchCodeOf('?room=ABCDEF&watch=ABCDEF'),'');assert.equal(watchCodeOf('?pen=ABCDEF&watch=GHJKLM'),'')});

test('the round trip: every code the game makes survives a link',()=>{
  for(let i=0;i<200;i++){const c=newRoomCode(),back=watchCodeOf(new URL(watchLinkOf('https://x.test/penalty-hero/',c)).search);assert.equal(back,c);assert.equal(cleanCode(c),c)}});

test('the words that travel with the link say who plays, as the invitation does',()=>{
  const t=watchText('דני (פאריס סן ז׳רמן)');assert.ok(t.startsWith('דני (פאריס סן ז׳רמן) משחק עכשיו'));assert.ok(t.includes('לצפות'));assert.ok(!t.includes('\n'))});
