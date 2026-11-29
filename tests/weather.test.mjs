import test from 'node:test';import assert from 'node:assert/strict';
import {CONDITIONS,CLEAR,IDS,weatherOf,fieldWeather,dailyWeather,weatherLine,driftCm,driftSide} from '../src/core/weather.js';
import {resolveKick,timingWindow,aiKick,aiDive,makeRng,RULES_VERSION} from '../src/core/rules.js';

test('the conditions: clear changes nothing; rain narrows the window; mist shakes the sight; wind carries the ball',()=>{
  assert.deepEqual([CLEAR.window,CLEAR.sway,CLEAR.drift],[1,1,0]);
  assert.ok(CONDITIONS.rain.window<1&&CONDITIONS.rain.window>=.7);assert.ok(CONDITIONS.mist.sway>1&&CONDITIONS.mist.sway<=1.6);
  for(const id of ['wind-l','wind-r','gale-l','gale-r'])assert.ok(Math.abs(CONDITIONS[id].drift)>=.25&&Math.abs(CONDITIONS[id].drift)<=.7,id+' is felt but not absurd');
  assert.ok(CONDITIONS['gale-r'].drift>0&&CONDITIONS['gale-l'].drift<0,'+ is to the right of the screen');assert.ok(Math.abs(CONDITIONS['gale-r'].drift)>Math.abs(CONDITIONS['wind-r'].drift));
  assert.deepEqual(IDS.sort(),['clear','gale-l','gale-r','mist','rain','wind-l','wind-r']);
  assert.equal(weatherOf('nope').id,'clear');assert.equal(weatherOf(undefined).id,'clear')});

test('where a condition comes from: the stadium (rain, mist), the date, the host; "force" only when a picture matches',()=>{
  assert.equal(fieldWeather('rain').id,'rain');assert.equal(fieldWeather('mist').id,'mist');for(const f of ['auto','night','dusk','golden','',undefined])assert.equal(fieldWeather(f).id,'clear',String(f));
  assert.equal(fieldWeather('rain').force,false,'the player\'s own stadium already is the picture');
  assert.equal(weatherOf('rain',true).force,true);assert.equal(weatherOf('clear',true).force,false);assert.equal(weatherOf('gale-l',true).field,'dusk');
  assert.equal(dailyWeather('2026-11-29').id,dailyWeather('2026-11-29').id,'the same for everybody');assert.equal(dailyWeather('2026-11-29').force,true);
  const seen=new Map();for(let d=0;d<366;d++){const id=dailyWeather(`2026-${String(1+d%12).padStart(2,'0')}-${String(1+d%28).padStart(2,'0')}#${d}`).id;seen.set(id,(seen.get(id)||0)+1)}
  assert.ok(!seen.has('clear'),'every day has a twist');for(const id of ['rain','mist','wind-l','wind-r','gale-l','gale-r'])assert.ok(seen.get(id)>=20,id+' comes up now and then: '+seen.get(id));
  const week=new Set(Array.from({length:14},(_,i)=>dailyWeather('2026-12-'+String(1+i).padStart(2,'0')).id));assert.ok(week.size>=3,'not the same weather every day')});

test('the words: the wind says how far and which way; rain and mist say what they do',()=>{
  assert.equal(driftCm(weatherOf('gale-l')),60);assert.equal(driftSide(weatherOf('gale-l')),'שמאלה');assert.equal(driftSide(weatherOf('wind-r')),'ימינה');
  assert.equal(weatherLine(weatherOf('gale-l')),'רוח חזקה ← הכדור סוטה 60 ס״מ שמאלה');assert.equal(weatherLine(weatherOf('wind-r')),'רוח קלה → הכדור סוטה 30 ס״מ ימינה');
  assert.equal(weatherLine(weatherOf('rain')),'גשם · האזור הלבן צר יותר');assert.equal(weatherLine(weatherOf('mist')),'ערפל · הכוונת מתנדנדת יותר');assert.equal(weatherLine(CLEAR),'');assert.equal(weatherLine(null),'')});

const K={aim:{x:2.1,y:1.0},meter:.74,shotSkill:75,keeperSkill:70,dive:{x:-1.9,y:.9},curl:0};
test('the kick: no condition, "clear" and a missing condition give exactly the same kick as before',()=>{
  const a=resolveKick({...K,rng:makeRng('w1')}),b=resolveKick({...K,rng:makeRng('w1'),wx:null}),c=resolveKick({...K,rng:makeRng('w1'),wx:weatherOf('clear')});
  assert.deepEqual(a,b);assert.deepEqual(a,c);assert.ok(RULES_VERSION>=13,'a phone with the old rules cannot meet a phone with weather');
  assert.equal(timingWindow(75,70,0).width,timingWindow(75,70,0,null).width)});

test('rain: the white window is 20% narrower, in the picture of the meter and in the kick itself',()=>{
  const w0=timingWindow(75,70,0),w1=timingWindow(75,70,0,weatherOf('rain'));assert.ok(Math.abs(w1.width/w0.width-.8)<1e-9);assert.equal(w1.center,w0.center);
  const late={...K,meter:.74+.04};   // a release at the edge of the clear window: tolerated in the clear, wilder in the rain
  const e0=resolveKick({...late,rng:makeRng('w2')}).timing.error,e1=resolveKick({...late,rng:makeRng('w2'),wx:weatherOf('rain')}).timing.error;assert.ok(e1>=e0)});

test('wind: the ball ends where it was aimed plus the drift, the dice are not disturbed, and the keeper reads the real end point',()=>{
  for(const id of ['wind-r','gale-r','wind-l','gale-l']){const wx=weatherOf(id),a=resolveKick({...K,rng:makeRng('w3')}),b=resolveKick({...K,rng:makeRng('w3'),wx});
    assert.ok(Math.abs((b.x-a.x)-wx.drift)<=.011,id+': '+(b.x-a.x));assert.equal(b.y,a.y,'the wind does not lift the ball');assert.equal(b.power,a.power)}
  const post=resolveKick({...K,aim:{x:3.2,y:1},rng:makeRng('w4'),wx:weatherOf('gale-r')});assert.ok(post.how==='off'||post.how==='post','pushed against the frame or past it')});

test('the computer aims into the wind (not all the way), so the wind is not a free gift against it',()=>{
  const wx=weatherOf('gale-r'),a=aiKick(78,makeRng('w5')),b=aiKick(78,makeRng('w5'),wx);assert.ok(Math.abs((b.aim.x-a.aim.x)-(-.6*.85))<=.011);assert.equal(b.aim.y,a.aim.y);assert.equal(b.meter,a.meter)});

test('fairness, by a thousand kicks: a player who aims into the wind loses almost nothing; one who ignores a gale loses a lot; the others cost a few per cent',()=>{
  const N=5000,rate=(id,comp)=>{const wx=weatherOf(id),rng=makeRng('fair:'+id+comp);let g=0;for(let i=0;i<N;i++){const k=aiKick(75,rng,comp?wx:null),r=resolveKick({aim:k.aim,meter:k.meter,shotSkill:75,keeperSkill:70,dive:aiDive(70,rng),curl:k.curl,rng:makeRng('f'+i),wx});if(r.how==='goal')g++}return g/N*100};
  const clear=rate('clear',true),rain=rate('rain',true),mist=rate('mist',true),galeAim=rate('gale-r',true),galeIgnore=rate('gale-r',false);
  assert.ok(clear-rain>0&&clear-rain<8,'rain costs '+(clear-rain).toFixed(1));assert.ok(clear-mist>=0&&clear-mist<8,'mist costs '+(clear-mist).toFixed(1));
  assert.ok(Math.abs(clear-galeAim)<3,'aiming into the wind: '+(clear-galeAim).toFixed(1));assert.ok(clear-galeIgnore>8,'ignoring a gale costs '+(clear-galeIgnore).toFixed(1))});
