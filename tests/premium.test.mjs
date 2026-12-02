import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {shareText,shareResult,CARD_W,CARD_H} from '../src/ui/share-card.js';
import {TILES,SIZES,tilesHtml} from '../src/ui/home-tiles.js';
import {ic,ICON_NAMES} from '../src/ui/icons.js';
const root=new URL('../',import.meta.url);

test('the share text carries the real numbers, and the record only when it is true',()=>{
  const base={name:'ליו',points:16,max:30,accuracy:53,bulls:1,avgCm:140};
  const t=shareText(base);assert.ok(t.includes('16/30')&&t.includes('53%')&&t.includes('1 בולים')&&t.includes('140 ס״מ')&&t.includes('ליו'));assert.ok(!t.includes('שיא חדש'));
  assert.ok(shareText({...base,record:true}).includes('שיא חדש'));assert.ok(!shareText({...base,name:''}).startsWith(' ·'));
  assert.equal(CARD_W/CARD_H,.8,'a 4:5 picture');
});

/* a stand-in phone: which of the sharing doors are open */
const FileStub=class{constructor(parts,name,opts){this.parts=parts;this.name=name;this.type=opts.type}};
const phone=o=>{const calls=[];const nav={};if(o.canShare!==undefined)nav.canShare=d=>(calls.push(['canShare',!!d.files]),o.canShare);
  if(o.share)nav.share=async d=>{calls.push(['share',Object.keys(d).sort().join()]);if(o.share==='abort')throw Object.assign(new Error('x'),{name:'AbortError'});if(o.share==='fail')throw new Error('nope');if(o.share==='filesfail'&&d.files)throw new Error('files');};
  if(o.clip)nav.clipboard={writeText:async t=>{calls.push(['clip',t]);if(o.clip==='fail')throw new Error('denied')}};return {nav,calls}};
const doc=()=>{const made=[];return {createElement:()=>{const a={click(){made.push('click')},remove(){}};made.push(a);return a},body:{append(){}},made}};
const data={text:'16/30',url:'https://x.test/'},blob=new Blob(['png'],{type:'image/png'});

test('sharing: the picture through the share sheet when files are supported',async()=>{
  const p=phone({canShare:true,share:true});assert.equal(await shareResult({...data,blob},{nav:p.nav,doc:doc(),FileCtor:FileStub}),'files');
  assert.deepEqual(p.calls.map(c=>c[0]),['canShare','share']);assert.match(p.calls[1][1],/files/);
});
test('sharing: no file support → text and link through the sheet; no sheet → the clipboard; nothing → the picture is saved',async()=>{
  assert.equal(await shareResult({...data,blob},{nav:phone({canShare:false,share:true}).nav,doc:doc(),FileCtor:FileStub}),'text');
  assert.equal(await shareResult({...data,blob},{nav:phone({clip:true}).nav,doc:doc(),FileCtor:FileStub}),'clipboard');
  const d=doc();assert.equal(await shareResult({...data,blob},{nav:phone({}).nav,doc:d,FileCtor:FileStub}),'download');assert.ok(d.made.includes('click'));
  assert.equal(await shareResult({...data,blob:null},{nav:phone({}).nav,doc:doc(),FileCtor:FileStub}),'none');
});
test('sharing: a failing file share falls back to text; a failing sheet to the clipboard; cancelling is harmless and silent',async()=>{
  assert.equal(await shareResult({...data,blob},{nav:phone({canShare:true,share:'filesfail'}).nav,doc:doc(),FileCtor:FileStub}),'text');
  assert.equal(await shareResult({...data,blob},{nav:phone({canShare:true,share:'fail',clip:true}).nav,doc:doc(),FileCtor:FileStub}),'clipboard');
  const p=phone({canShare:true,share:'abort',clip:true});assert.equal(await shareResult({...data,blob},{nav:p.nav,doc:doc(),FileCtor:FileStub}),'cancelled');assert.ok(!p.calls.some(c=>c[0]==='clip'),'a cancelled sheet does not go on to copy');
});

test('the home tiles: every mode has its real artwork, a Hebrew name and an English one, and all modes the app routes are present',()=>{
  const modes=TILES.map(t=>t.mode).sort();assert.deepEqual(modes,['cabinet','challenge','cpu','cup','daily','keeper','net','prac','settings','stats','surv','tour']);assert.ok(!modes.includes('king'),'the penalty king lives in the stats page now');assert.deepEqual(TILES.slice(0,2).map(t=>t.mode),['cpu','net'],'the two ways to start a game are the first two tiles');
  for(const t of TILES){assert.ok(/[א-ת]/.test(t.he)&&/^[A-Z ]+$/.test(t.en),t.mode);const f=new URL(`assets/tiles/${t.img}.webp`,root);assert.ok(fs.statSync(f).size>5000&&fs.statSync(f).size<60000,t.img+' is real artwork, lightweight');assert.ok(SIZES[t.img])}
  const html=tilesHtml(p=>'assets/'+p);assert.equal((html.match(/<button/g)||[]).length,12);assert.ok(!/<svg/.test(html),'no vector stand-ins: the tiles are the supplied pictures');assert.equal((html.match(/<img /g)||[]).length,12);assert.ok(html.includes('data-mode="surv"'),'survival is kept');
  assert.ok(/aria-label="מול המחשב · VS COMPUTER"/.test(html));assert.ok(/aria-label="מול חבר ברשת · ONLINE MATCH"/.test(html));assert.ok(/aria-label="אימון · TRAINING"/.test(html));assert.ok(/aria-label="אתגר יומי · DAILY CHALLENGE"/.test(html));assert.ok(/aria-label="מלך השוערים · KEEPER KING"/.test(html));assert.ok(/aria-label="האתגר · THE CHALLENGE"/.test(html));
});
test('the daily tiles turn green and shut when done today; the cabinet blinks while a prize waits; nothing else changes',()=>{
  const plain=tilesHtml(p=>'assets/'+p),st=tilesHtml(p=>'assets/'+p,{done:new Set(['daily','prac']),pulse:new Set(['cabinet'])});
  const tile=(h,m)=>h.match(new RegExp('<button[^>]*data-mode="'+m+'"[\\s\\S]*?</button>'))[0];
  for(const m of ['daily','prac']){const t=tile(st,m);assert.match(t,/class="mtile done"/);assert.match(t,/aria-disabled="true"/);assert.match(t,/class="tk"/);assert.match(t,/חוזרים מחר/);assert.ok(!tile(plain,m).includes('class="tk"'))}
  const c=tile(st,'cabinet');assert.match(c,/class="mtile pulse"/);assert.match(c,/class="tn"/);assert.match(c,/חדש/);assert.ok(!/aria-disabled/.test(c),'the cabinet stays open');
  assert.equal(tile(st,'surv'),tile(plain,'surv'),'a tile with no news is unchanged');
  assert.ok(!tile(tilesHtml(p=>p,{done:new Set(['daily']),pulse:new Set(['daily'])}),'daily').includes('pulse'),'a finished tile does not blink');
});

test('the tile art has transparent corners (it sits over a video) and the trophy sprite exists',()=>{
  for(const n of ['keeper','challenge','cpu','settings']){const buf=fs.readFileSync(new URL(`assets/tiles/${n}.webp`,root));assert.equal(buf.slice(0,4).toString(),'RIFF',n);assert.ok(buf.includes(Buffer.from('ALPH')),n+' has an alpha channel')}
  assert.equal(fs.existsSync(new URL('assets/tiles/king.webp',root)),false,'the retired tile is not shipped');
  assert.ok(fs.statSync(new URL('assets/trophy-cup.webp',root)).size>5000);
});

test('icons: no emoji in the interface code that draws the home, results, tree and bars',()=>{
  for(const f of ['src/ui/home-tiles.js','src/ui/tree-ui.js','src/ui/share-card.js']){const src=fs.readFileSync(new URL(f,root),'utf8');assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(src),f+' has no emoji')}
  for(const n of ['user','gamepad','globe','play','share','exit','close','back','gauge','ball','target','sound','mute','note','people'])assert.ok(ICON_NAMES.includes(n),n);
  assert.ok(ic('play').includes('<svg'));
});

test('an invitation: the league invitation is a tile of its own at the front, the duel invitation renames "online"; nothing else moves',()=>{
  const a=p=>'assets/'+p,plain=tilesHtml(a);
  const league=tilesHtml(a,{extra:[{mode:'cupjoin',img:'cup',he:'הצטרף לליגה',en:'JOIN THE LEAGUE'}]});
  assert.equal((league.match(/<button/g)||[]).length,13);assert.ok(league.indexOf('data-mode="cupjoin"')<league.indexOf('data-mode="cpu"'),'the invitation comes first');assert.match(league,/aria-label="הצטרף לליגה · JOIN THE LEAGUE"/);
  const duel=tilesHtml(a,{rename:{net:{he:'הצטרף לדו־קרב',en:'JOIN THE DUEL'}}});
  assert.equal((duel.match(/<button/g)||[]).length,12);assert.match(duel,/data-mode="net"[^>]*aria-label="הצטרף לדו־קרב · JOIN THE DUEL"|aria-label="הצטרף לדו־קרב · JOIN THE DUEL"[^>]*data-mode="net"/);assert.ok(!duel.includes('מול חבר ברשת'));
  assert.ok(plain.includes('מול חבר ברשת'));
});
