import test from 'node:test';import assert from 'node:assert/strict';
import {YEAR,DUE_FROM,DUE_TO,inSeason,hasStory,hintDue,KINDS,kindOf,wrappedData,wrappedText} from '../src/core/wrapped.js';
import {emptyStats,parseStats} from '../src/core/stats.js';
import {WRAP_W,WRAP_H} from '../src/ui/wrapped-card.js';

const st=o=>({...emptyStats(),...o});
const at=(y,m,d)=>new Date(y,m-1,d,12);

test('the season of the summary: the first of December to the end of January, by the local calendar',()=>{
  assert.equal(YEAR,2026);assert.equal(DUE_FROM,'2026-12-01');assert.equal(DUE_TO,'2027-01-31');
  assert.equal(inSeason(at(2026,11,30)),false);assert.equal(inSeason(at(2026,12,1)),true);assert.equal(inSeason(at(2026,12,31)),true);assert.equal(inSeason(at(2027,1,31)),true);assert.equal(inSeason(at(2027,2,1)),false);assert.equal(inSeason(at(2026,6,15)),false);
  assert.equal(inSeason(new Date(2026,11,1,0,0,1)),true,'just after midnight counts');assert.equal(inSeason(new Date(2027,0,31,23,59,59)),true,'the last second counts')});

test('an empty year is not a story: three kicks, saves or games are the least',()=>{
  assert.equal(hasStory(emptyStats()),false);assert.equal(hasStory(st({shots:2})),false);assert.equal(hasStory(st({shots:1,faced:1,played:1})),true);assert.equal(hasStory(st({played:3})),true)});

test('the hint is for the season, with a story, once',()=>{
  const full=st({shots:10,goals:5});
  assert.equal(hintDue(full,null,at(2026,12,2)),true);assert.equal(hintDue(full,'1',at(2026,12,2)),false,'told before');assert.equal(hintDue(full,null,at(2026,10,2)),false,'out of season');assert.equal(hintDue(emptyStats(),null,at(2026,12,2)),false,'nothing to tell');assert.equal(hintDue(full,'',at(2027,1,15)),true)});

test('what kind of player: the first that fits, in the order of the list',()=>{
  assert.deepEqual(KINDS.map(k=>k.id),['cup','wall','sniper','regular','stars','winner','fighter','rookie']);assert.equal(new Set(KINDS.map(k=>k.title)).size,KINDS.length);
  assert.equal(kindOf(emptyStats()).id,'rookie','a fresh phone is a rookie');assert.equal(kindOf(st({shots:3})).id,'rookie');
  assert.equal(kindOf(st({shots:20,goals:17})).id,'sniper','85% of twenty');assert.equal(kindOf(st({shots:20,goals:16})).id,'rookie','80% is not a sniper, and twenty kicks are not thirty');
  assert.equal(kindOf(st({shots:19,goals:19})).id,'rookie','a perfect streak of nineteen is still too few');
  assert.equal(kindOf(st({faced:15,saves:5})).id,'wall','a third of fifteen');assert.equal(kindOf(st({faced:15,saves:4})).id,'rookie');
  assert.equal(kindOf(st({played:8,wins:5})).id,'winner','five of eight is over sixty');assert.equal(kindOf(st({played:8,wins:4})).id,'rookie');assert.equal(kindOf(st({played:7,wins:7})).id,'rookie','seven games are too few');
  assert.equal(kindOf(st({shots:15,faced:15})).id,'fighter');
  assert.equal(kindOf(st({daily:{...emptyStats().daily,bestStreak:5}})).id,'regular');assert.equal(kindOf(st({prac:{...emptyStats().prac,bestStreak:5}})).id,'regular','the practice streak counts too');assert.equal(kindOf(st({daily:{...emptyStats().daily,bestStreak:4}})).id,'rookie');
  assert.equal(kindOf(st({scn:{w01:3,w02:3,w03:3,w04:3,w05:3,w06:3,w07:3,w08:3,w09:3,w10:3}})).id,'stars','thirty stars');
  assert.equal(kindOf(st({cupWins:1})).id,'cup')});

test('priority: a cup win beats everything, the wall beats the sniper, the sniper beats the winner',()=>{
  const all={cupWins:1,faced:20,saves:10,shots:30,goals:30,played:10,wins:10};
  assert.equal(kindOf(st(all)).id,'cup');assert.equal(kindOf(st({...all,cupWins:0})).id,'wall');assert.equal(kindOf(st({...all,cupWins:0,saves:0})).id,'sniper');assert.equal(kindOf(st({...all,cupWins:0,saves:0,goals:0})).id,'winner')});

test('the six numbers come straight from the stats and tell the truth when there is nothing to divide',()=>{
  const d=wrappedData(st({shots:70,goals:61,faced:31,saves:9,played:14,wins:9,bestStreak:4,scn:{w01:3,w02:2}}),{name:'מיכל',clubName:'מכבי תל אביב',medals:{done:5,total:38},maxStars:90});
  assert.equal(d.year,2026);assert.equal(d.name,'מיכל');assert.equal(d.clubName,'מכבי תל אביב');assert.equal(d.story,true);assert.deepEqual(d.rows.map(r=>r.id),['goals','saves','wins','streak','medals','stars']);
  const by=id=>d.rows.find(r=>r.id===id);assert.equal(by('goals').v,61);assert.equal(by('goals').sub,'מתוך 70 · 87%');assert.equal(by('saves').v,9);assert.equal(by('saves').sub,'מתוך 31 בעיטות');assert.equal(by('wins').sub,'מתוך 14 דו־קרבים');assert.equal(by('streak').v,4);
  assert.equal(by('medals').v,5);assert.equal(by('medals').sub,'מתוך 38');assert.equal(by('stars').v,5);assert.equal(by('stars').sub,'מתוך 90 בתרחישים');
  const e=wrappedData(emptyStats());assert.equal(e.story,false);assert.equal(e.name,'');assert.equal(e.kind,'rookie');for(const r of e.rows)assert.ok(Number.isFinite(r.v)&&!/NaN|undefined|Infinity/.test(r.sub),r.id);
  assert.equal(e.rows[0].sub,'','no kicks, no percentage');assert.equal(e.rows[4].sub,'','no medal total, no "out of"')});

test('a long or odd name never breaks the card, and the data is made of plain text',()=>{
  const d=wrappedData(st({shots:5}),{name:'א'.repeat(80),clubName:'ב'.repeat(90)});assert.equal(d.name.length,24);assert.equal(d.clubName.length,40);
  assert.equal(wrappedData(st({shots:5}),{name:null,clubName:undefined}).name,'');assert.equal(wrappedData(st({shots:5}),{name:123}).name,'123')});

test('the numbers hold up on stats that came from a damaged save',()=>{
  for(const raw of [null,'','{','[]','{"goals":"x","shots":-4}','{"scn":{"w01":99,"zz":3}}','{"played":1e99}']){const s=parseStats(raw),d=wrappedData(s);assert.ok(d.title&&d.tagline,String(raw));for(const r of d.rows)assert.ok(Number.isFinite(r.v)&&r.v>=0,raw+' '+r.id)}});

test('the words that travel with the picture say who, what and the title, in one line',()=>{
  const d=wrappedData(st({shots:70,goals:61,faced:31,saves:9,played:14,wins:9}),{name:'מיכל'});const t=wrappedText(d);
  assert.ok(t.startsWith('מיכל · '));assert.ok(t.includes('2026')&&t.includes('61 שערים')&&t.includes('9 הצלות')&&t.includes('9 ניצחונות')&&t.includes(d.title));assert.ok(!t.includes('\n'));
  assert.ok(!wrappedText(wrappedData(st({shots:5}))).startsWith(' ·'),'no name, no dangling dot');assert.ok(wrappedText(wrappedData(st({shots:5}))).startsWith('הסיכום שלי'))});

test('the card is a story: 9 by 16',()=>{assert.equal(WRAP_W,1080);assert.equal(WRAP_H,1920);assert.equal(WRAP_W/WRAP_H,9/16)});
