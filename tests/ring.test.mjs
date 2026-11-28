import test from 'node:test';
import assert from 'node:assert/strict';
import {ringPose,ringDist,POSE,VISIBLE} from '../src/ui/ring.js';

test('the front card is lowest, sharp, full size and framed: nothing is moved or dimmed',()=>{
  const o=ringPose(0);assert.equal(o.x,0);assert.equal(o.scale,1);assert.equal(o.turn,0);assert.equal(o.lift,0);assert.equal(o.blur,0);assert.equal(o.light,1);assert.equal(o.alpha,1);assert.ok(o.show);
});

test('the further from the front, the higher, smaller, more turned, blurrier and darker: the outer cards are the highest, their neighbours a little lower, the front the lowest',()=>{
  const a=[0,1,2].map(k=>ringPose(k));
  for(const key of ['x','lift','turn','blur']){assert.ok(a[0][key]<a[1][key]&&a[1][key]<a[2][key],key+' grows with the distance')}
  assert.ok(a[0].scale>a[1].scale&&a[1].scale>a[2].scale);assert.ok(a[0].light>a[1].light&&a[1].light>a[2].light);
  assert.ok(a[2].lift-a[1].lift>a[1].lift-a[0].lift*1,'the outer pair is raised more than the middle pair');
  assert.ok(a[1].blur>0.5&&a[2].blur>a[1].blur,'the others are blurred');
});

test('the two sides mirror each other: the cards turn towards the front from both sides',()=>{
  for(const k of [.3,1,1.7,2.4]){const r=ringPose(k),l=ringPose(-k);assert.equal(l.x,-r.x);assert.equal(l.turn,-r.turn);assert.equal(l.lift,r.lift);assert.equal(l.scale,r.scale);assert.equal(l.blur,r.blur)}
});

test('it is smooth: the look changes without jumps while a finger turns the ring',()=>{
  let prev=ringPose(0);for(let k=.01;k<=VISIBLE;k+=.01){const o=ringPose(k);for(const key of ['x','scale','turn','lift','blur','light'])assert.ok(Math.abs(o[key]-prev[key])<(key==='turn'?2.2:key==='blur'?.15:.06)*1.5,key+' jumps at '+k);prev=o}
});

test('a card further than the visible stretch is not drawn and cannot be tapped; the last visible ones fade out',()=>{
  assert.equal(ringPose(VISIBLE+.01).show,false);assert.equal(ringPose(VISIBLE-.01).show,true);assert.equal(ringPose(4).alpha,0);assert.equal(ringPose(-4).alpha,0);assert.ok(ringPose(2).alpha>.9);
  assert.equal(POSE.alpha.at(-1),0);
});

test('the ring is endless: the way to a card is the short way round',()=>{
  assert.equal(ringDist(0,0,11),0);assert.equal(ringDist(1,0,11),1);assert.equal(ringDist(10,0,11),-1,'the last card is just before the first');assert.equal(ringDist(0,10,11),1);
  assert.equal(ringDist(5,0,11),5);assert.equal(ringDist(6,0,11),-5);assert.ok(Math.abs(ringDist(3,9.4,11))<=5.5);
  assert.ok(Math.abs(ringDist(2,.5,11)-1.5)<1e-9,'a ring turned half way');
});
