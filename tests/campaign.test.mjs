import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {STAGES,PASS,stageOpen,stageDone,levelOpen,levelState,stageState,currentStage,passedIn,stagesDone,starsOfStage,nextStage,starsIn,pctOf,journeyPercent,stageSummary,finaleText} from '../src/core/campaign.js';
import {SCENARIOS} from '../src/core/scenarios.js';
import {emptyStats,parseStats,recordScenario,scnStars} from '../src/core/stats.js';

const cat=JSON.parse(fs.readFileSync(new URL('../data/catalog.json',import.meta.url),'utf8'));
const passAll=(st,stage,stars=2)=>{for(const s of SCENARIOS)recordScenario(st,s.id,stars,stage);return st};

test('the stages are the nine countries and then the Champions League, each with its top league from the catalog',()=>{
  assert.equal(STAGES.length,10);assert.equal(STAGES.at(-1).id,'cl');assert.equal(new Set(STAGES.map(s=>s.id)).size,10);
  for(const s of STAGES){const c=cat.countries.find(x=>x.id===s.id);assert.ok(c,s.id+' is a country of the catalog');const l=c.leagues.find(x=>x.id===s.league);assert.ok(l,s.league);assert.ok(l.tier<=1,'only the top league: '+s.league);assert.equal(c.leagues[0].id,s.league,'the first league of the country')}
  assert.equal(PASS,2);assert.equal(SCENARIOS.length,30);
});

test('at the start only the first country is open, and only its first challenge',()=>{
  const st=emptyStats();assert.deepEqual(STAGES.map(s=>stageState(st,s.id)),['open',...Array(9).fill('locked')]);
  assert.equal(currentStage(st),'il');assert.equal(levelOpen(st,'il',0),true);assert.equal(levelOpen(st,'il',1),false);assert.equal(levelOpen(st,'en',0),false,'a locked country has no open challenge');
  assert.deepEqual([0,1,29].map(i=>levelState(st,'il',i)),['open','locked','locked']);assert.equal(levelState(st,'en',0),'locked');
});

test('two stars pass a challenge and open the next; one star does not',()=>{
  const st=emptyStats();recordScenario(st,SCENARIOS[0].id,1,'il');
  assert.equal(levelState(st,'il',0),'tried');assert.equal(levelOpen(st,'il',1),false,'one star is not a pass');
  recordScenario(st,SCENARIOS[0].id,2,'il');assert.equal(levelState(st,'il',0),'passed');assert.equal(levelOpen(st,'il',1),true);assert.equal(levelOpen(st,'il',2),false,'only one step at a time');
  recordScenario(st,SCENARIOS[0].id,3,'il');assert.equal(levelState(st,'il',0),'full');assert.equal(passedIn(st,'il'),1);assert.equal(starsOfStage(st,'il'),3);
  recordScenario(st,SCENARIOS[0].id,1,'il');assert.equal(starsIn(st,'il',SCENARIOS[0].id),3,'a worse try takes nothing away');
});

test('a challenge that already has stars stays open, even when the ones before it were never passed (stars from before the journey)',()=>{
  const old=parseStats(JSON.stringify({scn:{w05:2,g01:3}}));assert.equal(levelOpen(old,'il',4),true,'w05 has its stars');assert.equal(levelOpen(old,'il',5),true,'w06 follows a passed one');assert.equal(levelOpen(old,'il',6),false,'w07 does not');assert.equal(levelState(old,'il',4),'passed');assert.equal(levelOpen(old,'il',10),false);assert.equal(levelOpen(old,'en',4),false,'and only in the first country');
});

test('thirty passed challenges are a V, and the V opens the next country',()=>{
  const st=emptyStats();passAll(st,'il',2);
  assert.equal(stageDone(st,'il'),true);assert.equal(stageState(st,'il'),'done');assert.equal(stageState(st,'en'),'open');assert.equal(stageState(st,'es'),'locked');assert.equal(currentStage(st),'en');assert.equal(stagesDone(st),1);assert.equal(nextStage('il'),'en');assert.equal(nextStage('cl'),null);
  assert.equal(levelOpen(st,'en',0),true);assert.equal(levelOpen(st,'en',1),false,'a new country starts from its first challenge');
  const w=emptyStats();for(const s of SCENARIOS.slice(0,29))recordScenario(w,s.id,3,'il');assert.equal(stageDone(w,'il'),false,'twenty-nine are not thirty');assert.equal(stageOpen(w,'en'),false);
});

test('the Champions League opens only after all nine countries, and the order cannot be skipped',()=>{
  const st=emptyStats();for(const s of STAGES.slice(0,8))passAll(st,s.id);
  assert.equal(stageOpen(st,'cl'),false,'eight countries are not nine');assert.equal(stageState(st,'be'),'open');
  passAll(st,'be');assert.equal(stageOpen(st,'cl'),true);assert.equal(currentStage(st),'cl');passAll(st,'cl');assert.equal(currentStage(st),null,'the whole journey is done');assert.equal(stagesDone(st),10);
  const skip=emptyStats();passAll(skip,'be');assert.equal(stageOpen(skip,'be'),false,'stars in a locked country do not open it');assert.equal(stageOpen(skip,'cl'),false);
});

test('the stars of a stage are its own, the best of any stage goes to scn (the medals read that)',()=>{
  const st=emptyStats();recordScenario(st,'w01',3,'il');const r=recordScenario(st,'w01',2,'en');
  assert.equal(st.camp.il.w01,3);assert.equal(st.camp.en.w01,2);assert.equal(st.scn.w01,3);assert.deepEqual(r,{first:true,gained:2},'a first time in this country counts as new');assert.equal(scnStars(st),3,'one challenge, its best');
  assert.deepEqual(recordScenario(st,'w01',2,'en'),{first:false,gained:0});
});

test('saved numbers: they survive a round trip, junk is dropped, and a phone from before the journey keeps its stars as Israel',()=>{
  const st=emptyStats();recordScenario(st,'w01',3,'il');recordScenario(st,'m02',2,'en');
  const back=parseStats(JSON.stringify(st));assert.deepEqual(back.camp,{il:{w01:3},en:{m02:2}});assert.equal(back.scn.w01,3);
  const junk=parseStats(JSON.stringify({scn:{w01:2},camp:{xx:{w01:3},il:{w01:9,Z1:2,w02:'x',w03:-1,m01:2},en:'no'}}));
  assert.deepEqual(junk.camp,{il:{w01:3,m01:2}},'unknown stage, bad ids and bad numbers are gone; stars are at most three');
  const old=parseStats(JSON.stringify({scn:{w01:3,w02:2}}));assert.deepEqual(old.camp,{il:{w01:3,w02:2}},'stars from before the journey are Israel\'s');assert.equal(levelOpen(old,'il',2),true);
  assert.deepEqual(emptyStats().camp,{});assert.deepEqual(parseStats('garbage').camp,{});
});

test('every challenge has its picture: a real, light webp in assets/challenges',()=>{
  for(const s of SCENARIOS){const f=new URL(`../assets/challenges/${s.id}.webp`,import.meta.url),buf=fs.readFileSync(f);
    assert.equal(buf.slice(0,4).toString(),'RIFF',s.id);assert.equal(buf.slice(8,12).toString(),'WEBP',s.id);assert.ok(buf.length>8000&&buf.length<90000,s.id+' is a picture, and light: '+buf.length)}
  assert.equal(fs.readdirSync(new URL('../assets/challenges/',import.meta.url)).length,SCENARIOS.length,'no stray files');
});

test('the finale: the score is a share of three stars everywhere, only a perfect one is 100, and the thirty tiles are in the order of the list',()=>{
  assert.equal(pctOf(0,90),0);assert.equal(pctOf(60,90),67);assert.equal(pctOf(89,90),99,'one star short is not 100');assert.equal(pctOf(90,90),100);assert.equal(pctOf(5,0),0,'no division by nothing');
  const st=emptyStats();passAll(st,'il',2);let sum=stageSummary(st,'il');
  assert.equal(sum.stars,60);assert.equal(sum.max,90);assert.equal(sum.pct,67,'passing everything with two stars is two thirds');assert.equal(sum.left,30);assert.equal(sum.perfect,false);assert.equal(sum.done,true);
  assert.deepEqual(sum.tiles.map(t=>t.id),SCENARIOS.map(s=>s.id));assert.deepEqual(sum.tiles.map(t=>t.n),SCENARIOS.map((_,i)=>i+1));assert.ok(sum.tiles.every(t=>t.stars===2));
  recordScenario(st,'w03',3,'il');recordScenario(st,'g02',3,'il');sum=stageSummary(st,'il');assert.equal(sum.stars,62);assert.equal(sum.pct,69);assert.equal(sum.tiles.find(t=>t.id==='w03').stars,3);
  passAll(st,'il',3);sum=stageSummary(st,'il');assert.equal(sum.pct,100);assert.equal(sum.perfect,true);assert.equal(sum.left,0);
  assert.equal(stageSummary(emptyStats(),'en').pct,0,'a country that was not played');assert.equal(stageSummary(emptyStats(),'en').done,false);
  const other=emptyStats();passAll(other,'il',2);passAll(other,'en',3);assert.equal(stageSummary(other,'il').pct,67,'a country keeps its own stars');assert.equal(stageSummary(other,'en').pct,100)});
test('the whole journey as a percent, and the line that travels with the picture',()=>{
  const st=emptyStats();assert.equal(journeyPercent(st),0);for(const g of STAGES)passAll(st,g.id,2);assert.equal(journeyPercent(st),67);
  passAll(st,'cl',3);assert.equal(journeyPercent(st),70,'630 of 900');
  const line=finaleText('נועה','ישראל',stageSummary(st,'il'));assert.equal(line,'נועה · סיימתי את ישראל ב־Penalty Hero עם 67% מהציון המקסימלי (60 מתוך 90 כוכבים). תנסו לנצח אותי.');
  assert.ok(!/^ · /.test(finaleText('','ישראל',stageSummary(st,'il'))),'no name, no dangling dot')});
test('the three cards of the training hub have their pictures: light webp banners in assets/hub',()=>{
  for(const id of ['prac','keep','scn']){const buf=fs.readFileSync(new URL(`../assets/hub/${id}.webp`,import.meta.url));
    assert.equal(buf.slice(0,4).toString(),'RIFF',id);assert.equal(buf.slice(8,12).toString(),'WEBP',id);assert.ok(buf.length>8000&&buf.length<90000,id+' is a picture, and light: '+buf.length)}
  assert.deepEqual(fs.readdirSync(new URL('../assets/hub/',import.meta.url)).sort(),['keep.webp','prac.webp','scn.webp'],'no stray files')});
