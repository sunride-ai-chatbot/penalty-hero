import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BALLS,FIELDS,MEDALS,askOf} from '../src/core/rewards.js';
import {emptyStats} from '../src/core/stats.js';
import {cabinetFeature,artPath} from '../src/ui/cabinet-ui.js';
const root=new URL('../',import.meta.url);

test('every real ball and stadium id has its own card picture (no invented or renamed ids)',()=>{
  for(const [kind,list] of [['ball',BALLS],['field',FIELDS]])for(const x of list){
    const f=new URL('assets/'+artPath(kind,x.id),root);assert.ok(fs.existsSync(f),x.id);const b=fs.readFileSync(f);
    assert.equal(b.slice(0,4).toString(),'RIFF');assert.equal(b.slice(8,12).toString(),'WEBP');assert.ok(b.length>5000&&b.length<60000,x.id+' is light enough for a phone: '+b.length)}
  assert.equal(artPath('ball','fire'),'cabinet/balls/fire.webp');assert.equal(artPath('field','golden'),'cabinet/stadiums/golden.webp');
  const have=d=>fs.readdirSync(new URL('assets/cabinet/'+d+'/',root)).map(f=>f.replace('.webp','')).sort();
  assert.deepEqual(have('balls'),BALLS.map(b=>b.id).sort(),'no stray pictures');assert.deepEqual(have('stadiums'),FIELDS.map(f=>f.id).sort());
});

/* the screen drawn with a stand-in page: what is shown for each state */
function draw(stats,look,tab){
  let html='';const store={m:{look:JSON.stringify(look)},get(k){return this.m[k]??null},set(k,v){this.m[k]=v}};
  const C={S:{stats:{...emptyStats(),...stats}},show:(n,h)=>{html=h},top:(t,b,sub)=>`<header class="top"><div><h1>${t}</h1><p>${sub}</p></div></header>`,store,intro(){},toast(){},asset:p=>'/assets/'+p};
  const cab=cabinetFeature(C);cab.screen(tab);return {html,look:C.S.look};
}
const items=html=>[...html.matchAll(/<button type="button" class="cab-item([^"]*)" data-kind="(\w+)" data-id="(\w+)" aria-pressed="(\w+)">(.*?)<\/button>/g)].map(m=>({cls:m[1],kind:m[2],id:m[3],pressed:m[4],inner:m[5]}));

test('balls: the chosen one has the check, the locked ones the padlock and their original requirement; the rest are plain',()=>{
  const {html}=draw({wins:3,goals:25},{ball:'neon',field:'auto'},'balls');const it=items(html);
  assert.deepEqual(it.map(x=>x.id),BALLS.map(b=>b.id));assert.ok(it.every(x=>x.kind==='ball'));
  const by=id=>it.find(x=>x.id===id);
  assert.equal(by('neon').pressed,'true');assert.ok(by('neon').cls.includes(' on')&&by('neon').inner.includes('cab-tick')&&by('neon').inner.includes('נבחר'));
  assert.equal(it.filter(x=>x.pressed==='true').length,1);
  for(const id of ['gold','fire','ice','champ']){assert.ok(by(id).cls.includes('lock'),id);assert.ok(by(id).inner.includes(askOf('ball',id)),id+' shows what opens it');assert.ok(by(id).inner.includes('נעול'),'announced as locked to a screen reader')}
  assert.match(by('gold').inner,/עשרה ניצחונות/);assert.match(by('champ').inner,/אלוף: זכית בגביע או בליגה/);
  for(const id of ['classic','retro']){assert.ok(!by(id).cls.includes('lock'));assert.ok(by(id).inner.includes('לבחירה'))}
  for(const x of it)assert.ok(x.inner.includes(`/assets/cabinet/balls/${x.id}.webp`)&&x.inner.includes('<strong>'),x.id+' picture and live name');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html.replace(/<main[\s\S]*?<\/main>/,m=>m)),'no emoji stands in for artwork');
  assert.match(html,/<img class="cab-logo"/);assert.equal((html.match(/class="laurel"/g)||[]).length,2);assert.match(html,/3 מדליות מתוך 19|\d+ מדליות מתוך 19/);
});

test('stadiums: the same states, "לפי הקבוצה" keeps its note, and a locked field shows its original requirement',()=>{
  const {html}=draw({survBest:5},{ball:'classic',field:'rain'},'fields');const it=items(html);
  assert.deepEqual(it.map(x=>x.id),FIELDS.map(f=>f.id));
  const by=id=>it.find(x=>x.id===id);
  assert.equal(by('rain').pressed,'true');assert.ok(by('auto').inner.includes('לבחירה')&&by('night').inner.includes('לבחירה'));
  assert.match(by('mist').inner,/שלושה ימים ברצף באתגר היומי/);assert.match(by('golden').inner,/ניצחון בלי ספיגה/);assert.match(by('dusk').inner,/שלושה ניצחונות/);
  assert.match(html,/״לפי הקבוצה״: לכל קבוצה הלילה שלה, כמו קודם\./);
  for(const x of it)assert.ok(x.inner.includes(`/assets/cabinet/stadiums/${x.id}.webp`));
});

test('the medals tab is unchanged: every medal with its progress, the prize it opens, and the count',()=>{
  const {html}=draw({wins:12},{ball:'classic',field:'auto'},'medals');
  assert.equal((html.match(/class="medal/g)||[]).length,MEDALS.length);assert.match(html,/ניצחון ראשון/);assert.match(html,/פרס: כדור זהב/);assert.match(html,/10\/10/);assert.ok(!html.includes('cab-item'));
});

test('a saved choice that is not open any more falls back; open prizes are kept',()=>{
  assert.equal(draw({},{ball:'gold',field:'rain'},'balls').look.ball,'classic');assert.equal(draw({},{ball:'gold',field:'rain'},'balls').look.field,'auto');
  assert.equal(draw({wins:10},{ball:'gold',field:'night'},'balls').look.ball,'gold');
});
