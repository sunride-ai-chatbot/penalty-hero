import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BALLS,FIELDS,MEDALS,askOf,medalsOf} from '../src/core/rewards.js';
import {emptyStats} from '../src/core/stats.js';
import {cabinetFeature,artPath,badgeKey,badgePath} from '../src/ui/cabinet-ui.js';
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
  const {html}=draw({wins:5,prac:{...emptyStats().prac,bestStreak:5}},{ball:'neon',field:'auto'},'balls');const it=items(html);
  assert.deepEqual(it.map(x=>x.id),BALLS.map(b=>b.id));assert.ok(it.every(x=>x.kind==='ball'));
  const by=id=>it.find(x=>x.id===id);
  assert.equal(by('neon').pressed,'true');assert.ok(by('neon').cls.includes(' on')&&by('neon').inner.includes('cab-tick')&&by('neon').inner.includes('נבחר'));
  assert.equal(it.filter(x=>x.pressed==='true').length,1);
  for(const id of ['gold','fire','ice','champ']){assert.ok(by(id).cls.includes('lock'),id);assert.ok(by(id).inner.includes(askOf('ball',id)),id+' shows what opens it');assert.ok(by(id).inner.includes('נעול'),'announced as locked to a screen reader');
    assert.ok(by(id).inner.includes('<strong>???</strong>')&&!by(id).inner.includes(BALLS.find(b=>b.id===id).name),id+' is only a shadow: its name is hidden')}
  assert.match(by('gold').inner,/25 ניצחונות/);assert.match(by('ice').inner,/חמישה ימים ברצף באתגר היומי/);assert.match(by('champ').inner,/אלוף: זכית בגביע או בליגה/);
  for(const id of ['classic','retro']){assert.ok(!by(id).cls.includes('lock'));assert.ok(by(id).inner.includes('לבחירה'))}
  for(const x of it)assert.ok(x.inner.includes(`/assets/cabinet/balls/${x.id}.webp`)&&x.inner.includes('<strong>'),x.id+' picture and live name');
  for(const id of ['classic','neon','retro'])assert.ok(by(id).inner.includes(BALLS.find(b=>b.id===id).name),id+' shows its name once it is open');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html.replace(/<main[\s\S]*?<\/main>/,m=>m)),'no emoji stands in for artwork');
  assert.match(html,/<img class="cab-logo" src="[^"]*cabinet\/medals\/logo\.webp"/);assert.match(html,/<div class="cab-plate"><h1><span>ארון גביעים<\/span><\/h1><\/div>/);assert.match(html,/cabinet\/medals\/showcase\.webp/);assert.ok(!html.includes('laurel'),'the old laurel header is gone');assert.match(html,new RegExp('מדליות מתוך '+MEDALS.length));
});

test('stadiums: the same states, "מגרש הקבוצה" keeps its note, and a locked field shows its original requirement',()=>{
  const {html}=draw({survBest:7},{ball:'classic',field:'rain'},'fields');const it=items(html);
  assert.deepEqual(it.map(x=>x.id),FIELDS.map(f=>f.id));
  const by=id=>it.find(x=>x.id===id);
  assert.equal(by('rain').pressed,'true');assert.ok(by('auto').inner.includes('לבחירה')&&by('night').inner.includes('לבחירה'));
  assert.match(by('mist').inner,/שלושה ימים ברצף באתגר היומי/);assert.match(by('golden').inner,/שלושה ניצחונות בלי ספיגה/);assert.match(by('dusk').inner,/שלושה ימים ברצף בתרגול היומי/);
  assert.match(html,/״מגרש הקבוצה״: לכל קבוצה הלילה שלה, כמו קודם\./);
  for(const x of it)assert.ok(x.inner.includes(`/assets/cabinet/stadiums/${x.id}.webp`));
  /* every open stadium says what it is, in words: "מגרש הערפל", "המגרש הגשום"; a locked one stays a secret */
  assert.match(by('rain').inner,/<strong>המגרש הגשום<\/strong>/);assert.match(by('night').inner,/<strong>מגרש הלילה<\/strong>/);assert.match(by('auto').inner,/<strong>מגרש הקבוצה<\/strong>/);
  assert.match(by('mist').inner,/<strong>\?\?\?<\/strong>/);assert.ok(!by('mist').inner.includes('מגרש הערפל'));
  const all=draw({daily:{bestStreak:3,streak:3},shutouts:3,prac:{bestStreak:3,streak:3},survBest:7},{ball:'classic',field:'auto'},'fields').html;
  for(const t of ['מגרש הערפל','המגרש הגשום','מגרש השקיעה הזהובה','מגרש בין ערביים'])assert.ok(all.includes('<strong>'+t+'</strong>'),t);
});
test('the cards keep their name plates: the title plate of the header is a separate style, and the chosen card is neon green',()=>{
  const css=fs.readFileSync(new URL('../src/premium.css',import.meta.url),'utf8');
  assert.ok(/\n\.cabh \.cab-plate\{position:absolute/.test(css)&&!/\n\.cab-plate\{position:absolute/.test(css),'the header plate is scoped to the header, so it cannot move the name plate of a card');
  const on=css.match(/\n\.cab-item\.on\{[^\n]*/)[0];assert.ok(on.includes('#26e076')&&on.includes('38,224,118')&&!/#ffc83c|255,186,48/.test(on),'the chosen card is framed in neon green, not gold');
  const onPlate=css.match(/\n\.cab-item\.on \.cab-plate\{[^\n]*/)[0];assert.ok(onPlate.includes('#26e076')&&!/#ffc83c/.test(onPlate));
});

test('the medals tab: every medal with its own badge, progress bar, prize and the count',()=>{
  const {html}=draw({wins:25},{ball:'classic',field:'auto'},'medals');
  assert.equal((html.match(/class="medal/g)||[]).length,MEDALS.length);assert.match(html,/ניצחון ראשון/);assert.match(html,/פרס: כדור זהב/);assert.match(html,/פרס: \?\?\?/,'a prize that is not open is a question mark');assert.ok(!html.includes('כדור קרח'));assert.match(html,/10\/10/);assert.ok(!html.includes('cab-item'));
  assert.equal((html.match(/class="medal done"/g)||[]).length,medalsOf({...emptyStats(),wins:25}).filter(m=>m.done).length,'done rows are marked');
  assert.equal((html.match(/role="progressbar"/g)||[]).length,MEDALS.length);assert.equal((html.match(/class="mst"[ >]/g)||[]).length,MEDALS.length);
  assert.ok(/class="mst" aria-hidden="true"><svg/.test(html),'a finished medal shows the gold check');assert.ok(html.includes('class="ring"'),'an unfinished one shows an empty ring');
});

test('every medal has its own badge picture on disk, and nothing else stands in for it',()=>{
  for(const m of MEDALS){const k=badgeKey(m.id);assert.ok(fs.existsSync(new URL('../assets/cabinet/medals/b-'+k+'.webp',import.meta.url)),m.id+' has a badge b-'+k+'.webp');assert.equal(badgePath(m.id),'cabinet/medals/b-'+k+'.webp');}
  for(const f of ['bg','logo','showcase','grass'])assert.ok(fs.existsSync(new URL('../assets/cabinet/medals/'+f+'.webp',import.meta.url)),f+'.webp exists');
});

test('the progress bar is the real, capped value: never a hard-coded example',()=>{
  const none=draw({},{ball:'classic',field:'auto'},'medals').html,some=draw({wins:7},{ball:'classic',field:'auto'},'medals').html;
  assert.match(none,/--p:0%/);assert.match(some,/--p:70%/,'7 of 10 wins is 70%');assert.match(some,/7\/10/);assert.ok(!/class="medal done"/.test(none),'nobody has finished anything');
});

test('a saved choice that is not open any more falls back; open prizes are kept',()=>{
  assert.equal(draw({},{ball:'gold',field:'rain'},'balls').look.ball,'classic');assert.equal(draw({},{ball:'gold',field:'rain'},'balls').look.field,'auto');
  assert.equal(draw({wins:25},{ball:'gold',field:'night'},'balls').look.ball,'gold');
});

test('a prize that is open but was not shown yet is still a shadow, and the cabinet knows it is waiting',()=>{
  let html='';const store={m:{look:'{}',revealed:'[]'},get(k){return this.m[k]??null},set(k,v){this.m[k]=v}};
  const C={S:{stats:{...emptyStats(),wins:5}},show:(n,h)=>{html=h},top:(t,b,sub)=>`<header class="top"><div><h1>${t}</h1><p>${sub}</p></div></header>`,store,intro(){},toast(){},asset:p=>'/assets/'+p};
  const cab=cabinetFeature(C);assert.deepEqual(cab.pending(),['ball:neon']);assert.equal(cab.shown('ball','neon'),false);cab.screen('balls');
  const neon=items(html).find(x=>x.id==='neon');assert.ok(neon.cls.includes('lock')&&neon.inner.includes('<strong>???</strong>'),'still hidden until the reveal');
  assert.doesNotMatch(cab.lines([{id:'wins5',title:'חמישה ניצחונות',opens:{ball:'neon'}}]).join(' '),/ניאון/,'the news does not spoil the prize');
});
test('a player who had prizes before the reveal existed gets none of them as news; a reset starts the count again',()=>{
  const store={m:{},get(k){return this.m[k]??null},set(k,v){this.m[k]=v}};
  const C={S:{stats:{...emptyStats(),wins:25}},show(){},top:()=>'',store,intro(){},toast(){},asset:p=>p};
  const cab=cabinetFeature(C);assert.deepEqual(cab.pending(),[],'open prizes count as shown the first time');assert.deepEqual(JSON.parse(store.m.revealed).sort(),['ball:gold','ball:neon']);
  C.S.stats.wins=50;C.S.stats.prac={...emptyStats().prac,bestStreak:5};assert.deepEqual(cab.pending(),['field:dusk','ball:retro'],'what opens after that is news, in the order of the medals');
  cab.reset();assert.deepEqual(JSON.parse(store.m.revealed),[]);
});

test('a medal is news only when a game earns it: what the player had already earned when the app opened is known, never announced after another game',()=>{
  const store={m:{},get(k,d=''){return this.m[k]??d},set(k,v){this.m[k]=v}};
  const S={stats:{...emptyStats(),wins:5,goals:3}};
  const cab=cabinetFeature({S,show(){},top:()=>'',store,intro(){},toast(){},asset:p=>'/assets/'+p});
  assert.deepEqual(cab.fresh().map(m=>m.id),[],'five wins were earned in earlier games: not announced after this one');
  assert.deepEqual(JSON.parse(store.m.seen),['wins1','wins5'],'they count as known from the start');
  S.stats.wins=10;assert.deepEqual(cab.fresh().map(m=>m.id),['wins10'],'a medal this game earns is told');
  assert.deepEqual(cab.fresh().map(m=>m.id),[],'and only once');
});

test('the medals a game earned are drawn as cabinet-style rows with their own badge, no emoji, the prize not named, three at most',()=>{
  const store={m:{},get(k,d=''){return this.m[k]??d},set(k,v){this.m[k]=v}};
  const S={stats:{...emptyStats()}};const cab=cabinetFeature({S,show(){},top:()=>'',store,intro(){},toast(){},asset:p=>'/assets/'+p});
  assert.equal(cab.rows([]),'','no medals, no block');
  S.stats={...emptyStats(),wins:25,goals:100,saves:30,shutouts:3};const f=cab.fresh();assert.ok(f.length>3,'enough news to need the "and more" line');
  const html=cab.rows(f);assert.equal((html.match(/class="medal done res-medal unlock"/g)||[]).length,3);assert.match(html,new RegExp('ועוד '+(f.length-3)+' מדליות'));
  assert.ok(html.includes('/assets/cabinet/medals/b-'+badgeKey(f[0].id)+'.webp'),'the badge of the medal');assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html),'no emoji');
  assert.ok(!/כדור (ניאון|זהב)/.test(html),'the prize is shown in the cabinet, not spoiled here');assert.match(html,/נפתח פרס חדש בארון הגביעים/);assert.ok(html.includes('id="mdCoin"'),'the gold check is drawn with its own gradients');
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(cab.lines(f).join(' ')),'the toast text has no emoji either');
});
