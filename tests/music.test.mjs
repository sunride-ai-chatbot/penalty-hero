import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DEFAULTS,MUSIC_LEVELS,parseSettings} from '../src/core/settings.js';

/* a stand-in phone: an audio context with gain nodes that remember their automation, <audio> elements, and a page that can be hidden */
const rig=({playOk=true}={})=>{
  const els=[],buses=[];let now=0;const listeners={};
  class Param{constructor(){this.value=0;this.ev=[]}setValueAtTime(v){this.ev.push(['set',v]);this.value=v}linearRampToValueAtTime(v,t){this.ev.push(['ramp',v,t])}exponentialRampToValueAtTime(){}cancelScheduledValues(){this.ev.push(['cancel'])}setTargetAtTime(v){this.ev.push(['target',v])}
    last(kind){return [...this.ev].reverse().find(e=>e[0]===kind)}}
  class Node{connect(n){return n}disconnect(){}}class Gain extends Node{gain=new Param()}
  class Ctx{state='running';sampleRate=8000;destination=new Node();get currentTime(){return now}createGain(){const g=new Gain();buses.push(g);return g}createMediaElementSource(el){el.sourced=true;return new Node()}
    createBufferSource(){return new Node()}createOscillator(){return new Node()}createDynamicsCompressor(){const c=new Node();for(const k of ['threshold','knee','ratio','attack','release'])c[k]={value:0};return c}createBiquadFilter(){const n=new Node();n.frequency={value:0};n.Q={value:0};n.gain={value:0};return n}
    resume(){return Promise.resolve()}suspend(){return Promise.resolve()}async decodeAudioData(){return {duration:1}}}
  class El{constructor(){this.currentTime=0;this.duration=178.2;this.paused=true;this.plays=0;this.src='';this.l={};els.push(this)}
    play(){this.plays++;if(!playOk)return Promise.reject(new Error('NotAllowedError'));this.paused=false;return Promise.resolve()}pause(){this.paused=true}load(){this.loads=(this.loads||0)+1}setAttribute(){}addEventListener(k,f){this.l[k]=f}}
  globalThis.AudioContext=Ctx;globalThis.Audio=El;globalThis.fetch=async()=>({ok:false});
  globalThis.document={hidden:false,addEventListener:(k,f)=>{listeners[k]=f},createElement:()=>({canPlayType:()=>''})};
  return {els,buses,advance:s=>{now+=s},hide:v=>{document.hidden=v;listeners.visibilitychange?.()},playOk:v=>{playOk=v}}};
const make=async o=>{const r=rig(o);const {createAudio}=await import('../src/audio/audio.js');const a=createAudio({base:'http://x/assets/audio/',storage:null});return {r,a}};

test.beforeEach(()=>mock.timers.enable({apis:['setTimeout','setInterval']}));
test.afterEach(()=>mock.timers.reset());

test('the track is in the project, light, with its credit; the settings carry its switch and its three levels',()=>{
  const root=new URL('../',import.meta.url),f=new URL('assets/audio/menu-music.m4a',root);assert.ok(fs.statSync(f).size>5e5&&fs.statSync(f).size<1.5e6,'a loop of about a minute and a quarter: under 1.5 MB, so it is in before the first tap');
  const c=JSON.parse(fs.readFileSync(new URL('assets/audio/credits.json',root),'utf8'));assert.ok(c['menu-music.m4a'].source.includes('Stadium Surge'));
  assert.equal(DEFAULTS.music,true);assert.ok(MUSIC_LEVELS.some(l=>l.v===DEFAULTS.musicVol));assert.deepEqual(MUSIC_LEVELS.map(l=>l.v),[...MUSIC_LEVELS.map(l=>l.v)].sort((a,b)=>a-b),'weak to strong');
  assert.equal(parseSettings(JSON.stringify({music:false,musicVol:.55})).music,false);assert.equal(parseSettings(JSON.stringify({musicVol:.55})).musicVol,.55);assert.equal(parseSettings(JSON.stringify({musicVol:3})).musicVol,DEFAULTS.musicVol);assert.equal(parseSettings(JSON.stringify({music:'yes'})).music,true);
});

test('nothing plays before the first tap; the first tap in a menu starts the track, quietly faded in, from the right file',async()=>{
  const {r,a}=await make();a.musicOn();assert.equal(r.els.length,0,'no audio context and no element before a tap');assert.equal(a.musicState().playing,false);
  a.unlock();assert.equal(a.musicState().playing,true);assert.equal(r.els.length,2,'two elements for the crossfaded loop');assert.ok(r.els.every(e=>e.sourced&&/\/assets\/audio\/menu-music\.m4a$/.test(e.src)),'through the audio graph, so mute and level work on iPhone');
  assert.equal(r.els.filter(e=>!e.paused).length,1);assert.equal(a.musicState().target,.34);
});

test('the global mute button silences it and the next tap brings it back; its own switch and level work in the settings',async()=>{
  const {r,a}=await make();a.musicOn();a.unlock();assert.equal(a.musicState().playing,true);
  a.setMuted(true);assert.equal(a.musicState().target,0,'fading out');mock.timers.tick(1600);assert.equal(a.musicState().playing,false);assert.ok(r.els.every(e=>e.paused),'rests when muted: no battery, no data');
  a.setMuted(false);assert.equal(a.musicState().playing,true);assert.equal(a.musicState().target,.34);
  a.configure({musicVol:.16});assert.equal(a.musicState().target,.16,'lowered');a.configure({vol:1.4});assert.equal(a.musicState().target,.16,'the effects volume does not move the music');
  a.configure({music:false});mock.timers.tick(1600);assert.equal(a.musicState().playing,false);assert.equal(a.opts.music,false);a.configure({music:true});assert.equal(a.musicState().playing,true);
});

test('the track starts loading before the first tap, and that same element is the one that plays',async()=>{
  const {r,a}=await make();a.musicWarm();assert.equal(r.els.length,1,'one element, loading, with no audio context yet');assert.equal(r.els[0].loads,1);assert.match(r.els[0].src,/menu-music\.m4a$/);assert.equal(r.els[0].paused,true);assert.equal(a.musicState().playing,false);
  a.musicWarm();assert.equal(r.els.length,1,'asking again changes nothing');
  a.musicOn();a.unlock();assert.equal(r.els.length,2,'the second element is the crossfade partner');assert.equal(r.els[0].sourced,true,'the loading element is the one in the audio graph');assert.equal(r.els[0].paused,false,'and it is the one that plays');assert.equal(a.musicState().playing,true);
  const fade=r.buses.map(b=>b.gain.last('target')).filter(Boolean).find(e=>e[1]===.34);assert.ok(fade,'faded in to the chosen level');
});

test('a duel takes the stage: the music fades out when the penalty scene opens and returns, from where it was, in the menus',async()=>{
  const {r,a}=await make();a.musicOn();a.unlock();const el=r.els.find(e=>!e.paused);el.currentTime=42;
  a.musicOff();assert.equal(a.musicState().target,0);mock.timers.tick(1600);assert.equal(a.musicState().playing,false);assert.ok(el.paused);
  a.bedOn();assert.equal(a.musicState().playing,false,'the crowd bed is not the music');
  a.musicOn();assert.equal(a.musicState().playing,true);assert.equal(el.currentTime,42,'it picks up where it was');assert.equal(a.musicState().target,.34);
  a.musicOff();a.musicOn();mock.timers.tick(1600);assert.equal(a.musicState().playing,true,'a quick back-and-forth does not leave it stopped');
});

test('the loop has no seam: near the end the second element starts from the top while the first fades; then they swap',async()=>{
  const {r,a}=await make();a.musicOn();a.unlock();const [A,B]=r.els;A.currentTime=100;mock.timers.tick(300);assert.equal(B.plays,0,'not yet');
  A.currentTime=176;mock.timers.tick(300);assert.equal(B.plays,1,'the second starts');assert.equal(B.currentTime,0);assert.equal(B.paused,false);assert.equal(A.paused,false,'both play during the overlap');
  mock.timers.tick(3500);assert.equal(A.paused,true);assert.equal(A.currentTime,0);B.currentTime=176;mock.timers.tick(300);assert.equal(A.plays,2,'and back again');
});

test('if the phone refuses to play without a tap, the next tap tries again; a missing file stays silent and harmless',async()=>{
  const {r,a}=await make({playOk:false});a.musicOn();a.unlock();await Promise.resolve();await Promise.resolve();assert.equal(a.musicState().playing,false,'refused');
  r.playOk(true);a.unlock();assert.equal(a.musicState().playing,true,'the next tap starts it');
  const m=await make();m.a.musicOn();m.a.unlock();m.r.els[0].l.error();m.a.setMuted(true);mock.timers.tick(1600);m.a.setMuted(false);assert.equal(m.a.musicState().broken,true);
});

test('when the page goes to the background the music stops at once, and returns when the page does',async()=>{
  const {r,a}=await make();a.musicOn();a.unlock();assert.equal(a.musicState().playing,true);
  r.hide(true);assert.equal(a.musicState().playing,false);assert.ok(r.els.every(e=>e.paused));r.hide(false);assert.equal(a.musicState().playing,true);
});
