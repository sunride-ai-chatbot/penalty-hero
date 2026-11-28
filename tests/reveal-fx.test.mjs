import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {BALL_BOX,revealArt,ballPercent,confettiHtml,sparklesHtml} from '../src/ui/reveal-fx.js';
import {BALLS,MEDALS} from '../src/core/rewards.js';
const root=new URL('../',import.meta.url);
const seq=()=>{let s=7;return()=>(s=(s*16807)%2147483647)/2147483647};   /* a fixed "random" so the test is repeatable */

test('every ball that is a prize has its two pictures (empty card, ball alone) and a place in the card',()=>{
  const prizes=MEDALS.filter(m=>m.opens?.ball).map(m=>m.opens.ball);assert.ok(prizes.length>=6);
  for(const id of prizes){const a=revealArt(id);assert.ok(a,id+' has reveal art');
    for(const f of [a.bg,a.ball])assert.ok(fs.existsSync(new URL('assets/'+f,root)),f+' exists');
    const p=ballPercent(id);assert.ok(p.left>0&&p.top>=0&&p.width>20&&p.width<60,id+' the ball sits inside the picture');assert.ok(p.left+p.width<100,id+' and does not run out of it');assert.ok(p.aspect>1.5&&p.aspect<2.6)}
  assert.equal(revealArt('auto'),null,'a stadium has no ball to roll');assert.equal(ballPercent('nope'),null);
  for(const b of BALLS.filter(b=>b.id!=='classic'))assert.ok(BALL_BOX[b.id],b.id+' is placed')});

test('the picture of the card and the picture of the ball are small enough for a phone',()=>{
  let total=0;for(const f of fs.readdirSync(new URL('assets/cabinet/reveal/',root))){total+=fs.statSync(new URL('assets/cabinet/reveal/'+f,root)).size}
  assert.ok(total<330*1024,'reveal pictures together '+Math.round(total/1024)+'KB')});

test('the confetti: enough pieces, foil, ribbons and sequins, shot from both lower corners and moved with transform only',()=>{
  const h=confettiHtml(72,seq());assert.equal((h.match(/<i /g)||[]).length,72);
  for(const k of ['fl','sq','rb'])assert.ok(h.includes(`class="${k}"`),k+' pieces exist');
  const xs=[...h.matchAll(/left:([\d.]+)%/g)].map(m=>+m[1]);assert.ok(xs.some(x=>x<25)&&xs.some(x=>x>75),'two cannons');assert.ok(xs.every(x=>x<100&&x>0));
  const by=[...h.matchAll(/--by:(-?\d+)px/g)].map(m=>+m[1]);assert.ok(by.every(v=>v<=-230),'every piece flies up first');
  const bx=[...h.matchAll(/--bx:(-?\d+)px/g)].map(m=>+m[1]);assert.ok(bx.some(v=>v>0)&&bx.some(v=>v<0),'one cannon shoots right, the other left');
  assert.equal(confettiHtml(72,seq()),h,'the same random gives the same confetti');assert.notEqual(confettiHtml(72,Math.random),confettiHtml(72,Math.random));
  assert.ok(!/top:|margin|width:\s*[\d.]+%/.test(h.replace(/left:[\d.]+%;width:\d+px;height:\d+px/g,'')),'only left/size per piece; the motion is in the CSS variables')});

test('the sparkles are inside the screen',()=>{
  const h=sparklesHtml(9,seq());assert.equal((h.match(/<b /g)||[]).length,9);
  for(const m of h.matchAll(/left:([\d.]+)%;top:([\d.]+)%/g)){assert.ok(+m[1]>=8&&+m[1]<=92&&+m[2]>=4&&+m[2]<=74)}});

test('the reveal style: the ball rolls out and has a quiet version for those who asked for less motion',()=>{
  const css=fs.readFileSync(new URL('src/premium.css',root),'utf8'),i=css.indexOf('PRIZE REVEAL'),blk=css.slice(i);
  for(const k of ['@keyframes rvRoll','@keyframes rvPopC','.rv-roll','.rv-ball','.rv-spark'])assert.ok(blk.includes(k),k);
  assert.match(blk,/prefers-reduced-motion:reduce\)\{[^]*\.rv-roll\{animation:none;transform:translate3d\(var\(--rx/,'without motion the ball is simply placed in front');
  assert.ok(!/@keyframes rvPopC[^]*?\b(top|left|width|height):/.test(blk.slice(blk.indexOf('@keyframes rvPopC'),blk.indexOf('.rv-spark{'))),'the confetti animates transform and opacity only')});
