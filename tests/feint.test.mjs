import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveKick,timingWindow,aiKick,aiDive,makeRng,withFeint,feintFooled,FEINT,RULES_VERSION,METER_CENTER} from '../src/core/rules.js';
import {encodeChoice,validChoice} from '../src/net/protocol.js';

const kick=(o={})=>resolveKick({aim:{x:2.4,y:1.4},meter:METER_CENTER,shotSkill:80,keeperSkill:80,dive:{x:-2.4,y:1.2},rng:makeRng('f1'),...o});

test('the feint: a narrower window and a shakier aim, nothing else changes without it',()=>{
  assert.equal(withFeint(null,false),null);assert.deepEqual(withFeint({window:.8,sway:1.1,drift:.3},false),{window:.8,sway:1.1,drift:.3});
  const f=withFeint({window:.8,drift:.3},true);assert.equal(f.drift,.3,'the weather stays');assert.ok(Math.abs(f.window-.8*FEINT.window)<1e-9);assert.ok(f.sway>1);
  assert.ok(timingWindow(80,80,0,withFeint(null,true)).width<timingWindow(80,80,0,null).width);
  assert.ok(RULES_VERSION>=14,'a phone with the old rules cannot meet one with the feint');
});

test('the feint is part of the kick: the same seed gives the same result on both phones, and it shows in the run-up',()=>{
  const a=kick({feint:true}),b=kick({feint:true});assert.deepEqual(a,b);
  assert.equal(a.feint,true);assert.equal(a.style.stutter,true,'the film stutters when the taker feints');assert.equal(typeof a.fooled,'boolean');
  const p=kick();assert.equal(p.feint,false);assert.equal(p.fooled,false);
});

test('the keeper falls for it (a beat late) or reads it (a beat early), and a better keeper reads it more often',()=>{
  const plain=kick().keeper.delay;let fooled=0,read=0;
  for(let i=0;i<400;i++){const r=kick({feint:true,rng:makeRng('s'+i)});const d=r.keeper.delay;
    if(r.fooled){fooled++;assert.ok(Math.abs(d-(plain+FEINT.fooled))<.002,'late: '+d)}else{read++;assert.ok(Math.abs(d-(plain+FEINT.ready))<.002,'early: '+d)}}
  assert.ok(fooled>40&&read>40,'both happen '+fooled+'/'+read);
  assert.ok(feintFooled(95)<feintFooled(60),'a strong keeper is fooled less');assert.ok(feintFooled(1)<=.75&&feintFooled(100)>=.2);
});

test('a feint is a gamble with a small edge for a clean strike, not a sure thing',()=>{
  const goals=(feint,sd,aim)=>{let g=0;const r=makeRng('sim'+feint+sd);const gs=()=>(r()+r()+r()+r()-2)*1.732;
    for(let i=0;i<6000;i++){const res=resolveKick({aim:{x:aim.x+gs()*.15,y:aim.y+gs()*.1},meter:Math.min(1,Math.max(.3,METER_CENTER+gs()*sd)),shotSkill:80,keeperSkill:80,dive:aiDive(80,makeRng('d'+i)),rng:makeRng('k'+i),feint});if(res.how==='goal')g++}return g/6000};
  const edge=goals(true,.02,{x:2.7,y:.55})-goals(false,.02,{x:2.7,y:.55});assert.ok(edge>0&&edge<.12,'a clean corner shot gains a little: '+edge);
  const sloppy=goals(true,.08,{x:2.6,y:1.9})-goals(false,.08,{x:2.6,y:1.9});assert.ok(sloppy<.03,'a sloppy one does not: '+sloppy);
  const centre=goals(true,.02,{x:0,y:1.1})-goals(false,.02,{x:0,y:1.1});assert.ok(Math.abs(centre)<.02,'down the middle nothing changes: '+centre);
});

test('the computer feints now and then, as part of its own kick',()=>{
  let n=0;const N=3000;for(let i=0;i<N;i++){if(aiKick(80,makeRng('ai'+i)).feint)n++}
  assert.ok(n/N>.1&&n/N<.2,'about one kick in seven: '+n/N);
});

test('the feint travels with the choice over the network: it changes the commitment and is validated',()=>{
  const base={x:1.2,y:1.1,m:.74,c:0};
  assert.notEqual(encodeChoice({...base,f:1}),encodeChoice({...base,f:0}),'a hidden feint cannot be added after the commitment');
  assert.equal(encodeChoice(base),encodeChoice({...base,f:0}),'no feint = f 0');
  assert.ok(validChoice({...base,f:1},true));assert.ok(validChoice({...base,f:0},true));assert.ok(validChoice(base,true));assert.equal(validChoice({...base,f:2},true),false);assert.equal(validChoice({...base,f:'x'},true),false);
});
