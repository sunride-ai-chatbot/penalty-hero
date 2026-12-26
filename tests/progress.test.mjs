import test from 'node:test';import assert from 'node:assert/strict';
import {emptyStats,parseStats} from '../src/core/stats.js';
import {xpOf,xpFor,levelOf,titleOf,collect,albumOf} from '../src/core/progress.js';
test('the level grows with what was played and never goes down',()=>{const s=emptyStats();assert.equal(levelOf(xpOf(s)).level,1);let prev=0;
  for(const k of [0,10,60,160,300,480,5000]){const l=levelOf(k).level;assert.ok(l>=prev);prev=l}
  assert.equal(xpFor(2),60);assert.equal(xpFor(3),180);assert.equal(levelOf(59).level,1);assert.equal(levelOf(60).level,2);
  s.shots=40;s.goals=30;s.wins=5;assert.equal(xpOf(s),40+60+50)});
test('level progress is a fraction of the way to the next one',()=>{const l=levelOf(105);assert.equal(l.level,2);assert.ok(l.pct>0&&l.pct<1)});
test('titles',()=>{assert.equal(titleOf(1),'מתחיל');assert.equal(titleOf(10),'צלף');assert.equal(titleOf(99),'אגדה')});
test('the album collects a club once and is kept in the saved stats',()=>{const s=emptyStats();assert.equal(collect(s,'il:mta'),true);assert.equal(collect(s,'il:mta'),false);assert.equal(collect(s,''),false);
  assert.deepEqual(Object.keys(parseStats(JSON.stringify(s)).album),['il:mta']);assert.deepEqual(Object.keys(parseStats(JSON.stringify({album:{'<x>':1,ok1:1}})).album),['ok1'])});
test('album progress per league',()=>{const s=emptyStats();collect(s,'a');collect(s,'b');const cat={countries:[{id:'x',leagues:[{id:'x1',clubs:['a','b']},{id:'x2',clubs:['c','d']}]},{id:'cup',cup:true,leagues:[{id:'c',clubs:['a']}]}]};
  const r=albumOf(s,cat);assert.equal(r.length,2);assert.deepEqual([r[0].have,r[0].total,r[0].done],[2,2,true]);assert.equal(r[1].done,false)});
