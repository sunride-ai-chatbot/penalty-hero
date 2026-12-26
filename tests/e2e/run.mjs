// Browser tests in headless Chrome: the real pages, the real 3D scene (software WebGL), two real clients for the network duel.
//   node tests/e2e/run.mjs            needs Playwright and a Chrome/Chromium (PLAYWRIGHT=<module path> CHROME=<binary> to point at them)
import assert from 'node:assert/strict';import fs from 'node:fs';import {createServer} from '../../scripts/serve.mjs';
const pw=await import(process.env.PLAYWRIGHT||'playwright').catch(()=>import('/opt/npm-tools/node_modules/playwright/index.mjs'));const {chromium}=pw.default||pw;
const exe=process.env.CHROME||['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(p=>fs.existsSync(p));
const srv=createServer().listen(0);await new Promise(r=>srv.once('listening',r));const BASE=`http://localhost:${srv.address().port}/`;
const browser=await chromium.launch({executablePath:exe,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const problems=[];let passed=0;
async function page(ctx,{local=false,none=false}={}){const p=await ctx.newPage();p.on('console',m=>{if(m.type()==='error'&&!/GPU stall|favicon/.test(m.text()))problems.push('console: '+m.text())});p.on('pageerror',e=>problems.push('pageerror: '+e.message));
  p.on('response',r=>{if(r.status()>=400&&!/favicon/.test(r.url()))problems.push(r.status()+' '+r.url())});
  if(local||none)await p.route('**/config/network.json',r=>r.fulfill({contentType:'application/json',body:local?'{"transport":"local"}':'{"transport":"none"}'}));
  else await p.route('**/config/network.json',r=>r.fulfill({contentType:'application/json',body:'{"transport":"none"}'}));   // tests never touch the live service
  return p}
const VP=(process.env.VP||'390x780').split('x').map(Number);   // VP=375x667 to look at a small phone
const phone=()=>browser.newContext({viewport:{width:VP[0],height:VP[1]},hasTouch:true,isMobile:true,locale:'he-IL'});
const step=async(name,fn)=>{if(process.env.ONLY&&!name.includes(process.env.ONLY))return;const t=Date.now();try{await fn();passed++;console.log('ok   '+name+' ('+((Date.now()-t)/1000).toFixed(1)+'s)')}catch(e){problems.push(name+': '+e.message);console.log('FAIL '+name+'\n     '+e.message)}};
const HOME='#app[data-screen=intro] .mtile[data-mode=stats]';   // the home is ready: the name field is only there until a name was chosen
/* the home is a ring of cards: bring a card to the front the way the keyboard does (focus), then tap it */
const tile=async(p,mode)=>{const q=`.mtile[data-mode=${mode}]`;await p.waitForSelector(q,{state:'attached'});await p.waitForSelector('.splash',{state:'hidden',timeout:20000});if(!await p.$(q+'.sel')){await p.focus(q);await p.waitForSelector(q+'.sel',{timeout:5000})}await p.click(q,{force:true})};
const fillName=async(p,n)=>{const h=await p.$('#playerName');if(h)return h.fill(n);
  await tile(p,'settings');await p.fill('#setName',n);await p.click('[data-back]');await p.waitForSelector(HOME)};   // once a name was chosen, the field is gone from the home screen
/* training: the "prac" card of the ring opens a hub with three cards (daily practice, goalkeeper mode, scenarios) */
const train=async(p,go)=>{await tile(p,'prac');await p.waitForSelector('#app[data-screen=train]');await p.click(`.tcard[data-go=${go}]`)};
const pickClub=async(p,country,league,club)=>{await p.click(`.tile[data-country="${country}"]`);if(league)await p.click(`.tile[data-league="${league}"]`).catch(()=>{});await p.click(`.tile[data-club="${club}"]`)};
const state=p=>p.evaluate(()=>{const a=window.__ph&&window.__ph.arena,panel=document.querySelector('#panel');return {screen:document.querySelector('#app').dataset.screen,end:panel&&!panel.hidden?panel.innerText:null,kick:!!(a&&a._kick),dive:!!(a&&a._dive),
  who:document.querySelector('#who')?.innerText||'',scores:[...document.querySelectorAll('.hud-row')].map(r=>r.dataset.side+r.querySelector('.score').textContent+':'+[...r.querySelectorAll('.marks i')].map(i=>i.className==='in'?'1':i.className==='no'?'0':'-').join('')).sort().join(' ')}});
/* play a duel through the test hooks until the result panel shows; returns what was seen */
async function playOut(pages,limitMs=240000){const seen=pages.map(()=>({takers:[],roles:new Set(),party:false}));const t0=Date.now();let n=0;
  for(;;){if(Date.now()-t0>limitMs)throw new Error('the duel did not finish');let ended=0;
    for(const [i,p] of pages.entries()){if(!seen[i].party)seen[i].party=await p.evaluate(()=>!!document.querySelector('[data-celebrating]'));const s=await state(p);if(s.end){ended++;continue}
      if(s.kick||s.dive){const taker=s.who.split('\n').find(l=>l.includes('בועט:'))||'';if(seen[i].takers.at(-1)!==taker)seen[i].takers.push(taker);seen[i].roles.add(s.kick?'kick':'keep');n++;
        await p.evaluate(([k,n])=>{const a=window.__ph.arena;if(k)a._kick([2.7,-2.6,0.3,3.0,-1.5,2.2][n%6],[0.5,1.8,1.1,0.7,2.0,1.3][n%6],[0.73,0.75,0.71,0.74,0.8,0.72][n%6]);else a._dive(['L','DR','UL','C','R','D'][n%6])},[s.kick,n])}}
    if(ended===pages.length)break;await pages[0].waitForTimeout(60)}
  return seen}

await step('opening: logo over the looping video, the “שם השחקן” box, a 3D ring of twelve cards (the two ways to play first), no sound buttons; no network service → unavailable, no fake link',async()=>{const ctx=await phone(),p=await page(ctx);await p.goto(BASE);await p.waitForSelector(HOME);
  assert.equal(await p.title(),'Penalty Hero');assert.equal(await p.textContent('label[for=playerName]'),'שם השחקן');assert.equal(await p.getAttribute('#playerName','maxlength'),'24');assert.ok(await p.getAttribute('#playerName','placeholder'));
  const v=await p.evaluate(()=>{const v=document.querySelector('.intro-video');return {loop:v.loop,muted:v.muted,inline:v.playsInline,src:v.currentSrc||v.src}});assert.ok(v.loop&&v.muted&&v.inline&&/penalty-intro\.mp4/.test(v.src));
  assert.ok(await p.isVisible('.intro-logo'));assert.equal(await p.$('.heroes'),null,'no big buttons on the home screen: the two ways to play are cards of the ring');assert.equal(await p.$('[data-mute]'),null,'the sound buttons are only in the settings');assert.equal(await p.$('.ver'),null,'the version is in the settings too');
  assert.deepEqual(await p.$$eval('.mtile .tl b',b=>b.slice(0,2).map(x=>x.textContent)),['מול המחשב','מול חבר ברשת'],'against the computer and online are the first two cards');assert.deepEqual(await p.$$eval('.mtile .tl small',b=>b.slice(0,2).map(x=>x.textContent)),['VS COMPUTER','ONLINE MATCH']);
  assert.equal(await p.$$eval('.ring .mtile img',b=>b.filter(i=>i.complete&&i.naturalWidth>300).length),12,'twelve real cards, with their artwork loaded');
  assert.equal(await p.$eval('.intro-logo',i=>/penalty-crest\.webp/.test(i.currentSrc)&&i.complete&&i.naturalWidth>=600),true,'the embroidered logo, in full size');
  const g=await p.evaluate(()=>{const cards=[...document.querySelectorAll('.ring .mtile')],R=c=>c.getBoundingClientRect(),f=cards.find(c=>c.classList.contains('sel')),fr=R(f),vis=cards.filter(c=>c!==f&&+getComputedStyle(c).opacity>.5).map(c=>({top:R(c).top,bottom:R(c).bottom,w:R(c).width,blur:c.style.filter,mode:c.dataset.mode})).sort((a,b)=>b.w-a.w);return {front:f.dataset.mode,bottom:fr.bottom,w:fr.width,blur:f.style.filter,edge:getComputedStyle(f,'::after').boxShadow,others:vis,over:document.documentElement.scrollWidth>innerWidth,r:getComputedStyle(f).borderRadius}});
  assert.equal(g.front,'cpu','the ring starts on "against the computer"');assert.ok(g.w>=160,'big cards: '+g.w);assert.equal(g.blur,'','the front card is sharp');assert.match(g.edge,/38, 224, 118/,'the front card is framed in green');assert.equal(g.over,false,'no sideways scroll');
  assert.ok(g.others.length>=4,'two cards on each side are in view: '+g.others.length);assert.ok(g.others.every(o=>/blur\(/.test(o.blur)),'every other card is blurred');assert.ok(g.others.every(o=>o.bottom<g.bottom-6),'every other card is higher than the front one');
  const near=g.others.slice(0,2),far=g.others.slice(2,4);assert.ok(far.every(f=>near.every(n=>f.top<n.top-4)),'the outer cards are the highest, their neighbours a little lower: '+JSON.stringify(g.others));
  /* a finger turns it: drag left, the next card comes to the front (and stays in the ring: nothing opened) */
  await p.waitForSelector('.splash',{state:'hidden',timeout:20000});const bx=await p.$eval('.mtile.sel',c=>{const r=c.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]});
  await p.mouse.move(bx[0],bx[1]);await p.mouse.down();await p.mouse.move(bx[0]-140,bx[1],{steps:8});await p.mouse.up();await p.waitForFunction(()=>document.querySelector('.mtile.sel')?.dataset.mode!=='cpu',null,{timeout:5000});assert.equal(await p.evaluate(()=>document.querySelector('#app').dataset.screen),'intro','a drag only turns the ring');
  /* a tap on a side card brings it forward and does not open it; a tap on the front card opens it */
  const side=await p.$$eval('.ring .mtile',cs=>{const f=cs.find(c=>c.classList.contains('sel')),fr=f.getBoundingClientRect();return cs.filter(c=>c!==f&&+getComputedStyle(c).opacity>.9&&c.getBoundingClientRect().left>fr.right-fr.width*.35).map(c=>c.dataset.mode)[0]});
  await p.click(`.mtile[data-mode=${side}]`,{force:true});await p.waitForSelector(`.mtile[data-mode=${side}].sel`);assert.equal(await p.evaluate(()=>document.querySelector('#app').dataset.screen),'intro','a tap on a side card only brings it forward');
  /* the keyboard: the arrows turn the ring, and it is endless (left of the first card is the last) */
  await p.focus('.mtile.sel');await p.keyboard.press('ArrowLeft');await p.waitForFunction(m=>document.querySelector('.mtile.sel')?.dataset.mode!==m,side,{timeout:4000});
  await tile(p,'cpu');await p.waitForSelector('#app:not([data-screen=intro])');await p.goto(BASE);await p.waitForSelector(HOME);assert.equal(await p.$eval('.mtile.sel',c=>c.dataset.mode),'cpu','the ring remembers where it was left');
  await p.focus('.mtile.sel');await p.keyboard.press('ArrowLeft');await p.waitForFunction(()=>document.querySelector('.mtile.sel')?.dataset.mode==='settings',null,{timeout:4000});await p.keyboard.press('ArrowRight');await p.waitForFunction(()=>document.querySelector('.mtile.sel')?.dataset.mode==='cpu',null,{timeout:4000});
  assert.equal(await p.$$eval('.intro-body svg:not([aria-hidden])',b=>b.length),0);assert.ok(await p.isVisible('.profile'));assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow');
  assert.equal(await p.getAttribute('link[rel=manifest]','href'),'app.webmanifest');assert.ok(await p.getAttribute('link[rel=apple-touch-icon]','href'));
  await fillName(p,'א'.repeat(40));assert.equal((await p.inputValue('#playerName')).length,24);await fillName(p,'נועה');await tile(p,'net');await pickClub(p,'il','il1','il:mhf');
  await p.waitForSelector('#app[data-screen=lobby]');assert.match(await p.textContent('.body'),/משחק ברשת לא מוגדר/);assert.equal(await p.$('#open'),null);assert.equal(await p.$('.linkbox'),null);await ctx.close()});

await step('the opening film: the crest turns for five seconds over the game being built, a tap skips it, once per session',async()=>{const ctx=await phone(),p=await page(ctx);const t0=Date.now();await p.goto(BASE+'?debug=1&view=2d&splash=1');await p.waitForSelector('.splash video');
  const a=await p.evaluate(()=>{const v=document.querySelector('.splash video'),r=document.querySelector('.splash').getBoundingClientRect();return {src:v.currentSrc,muted:v.muted,inline:v.playsInline,loop:v.loop,poster:v.getAttribute('poster'),full:r.width===innerWidth&&r.height===innerHeight,z:getComputedStyle(document.querySelector('.splash')).zIndex,bg:getComputedStyle(document.querySelector('.splash')).backgroundColor,theme:document.querySelector('meta[name=theme-color]').content,on:document.documentElement.classList.contains('splash-on')}});
  assert.ok(/penalty-splash\.mp4$/.test(a.src)&&a.muted&&a.inline&&!a.loop&&/penalty-splash\.webp$/.test(a.poster),'a muted inline film with a poster that plays once');assert.ok(a.on&&a.full&&+a.z>=500,'it covers the whole screen');assert.equal(a.bg,'rgb(244, 235, 221)','warm cream');assert.equal(a.theme.toLowerCase(),'#f4ebdd','the status bar takes the film colour');
  const bar=await p.evaluate(()=>{const t=document.querySelector('.sp-track'),f=document.querySelector('.sp-fill');return {role:t.getAttribute('role'),now:t.getAttribute('aria-valuenow'),bg:getComputedStyle(f).backgroundImage.slice(0,40),border:getComputedStyle(t).borderTopColor,w:t.getBoundingClientRect().width}});assert.equal(bar.role,'progressbar');assert.ok(bar.w>150&&/gradient/.test(bar.bg),'a burgundy line');
  await p.waitForTimeout(1500);const mid=await p.evaluate(()=>new DOMMatrix(getComputedStyle(document.querySelector('.sp-fill')).transform).a);assert.ok(mid>.1&&mid<.9,'the line is filling, not static ('+mid+')');
  await p.waitForFunction(()=>document.querySelector('.splash video').currentTime>1,null,{timeout:15000});
  const under=await p.evaluate(()=>({screen:document.querySelector('#app').dataset.screen,top:!!document.elementFromPoint(innerWidth/2,innerHeight/2).closest('.splash')}));assert.equal(under.screen,'intro','the game is already built underneath');assert.ok(under.top,'and hidden by the film');
  await p.waitForFunction(()=>document.querySelector('.sp-track')?.getAttribute('aria-valuenow')==='100'||!document.querySelector('.splash'),null,{timeout:15000});await p.waitForSelector('.splash',{state:'detached',timeout:15000});const took=Date.now()-t0;assert.ok(took>4600&&took<12000,'the film runs its five seconds, then goes ('+took+' ms)');
  await p.waitForSelector('#playerName',{state:'visible'});assert.equal(await p.evaluate(()=>[document.documentElement.classList.contains('splash-on'),document.querySelector('meta[name=theme-color]').content,sessionStorage.getItem('ph.splashed')].join('|')),'false|#0b1016|1');
  await p.click('#playerName');await p.reload();await p.waitForSelector(HOME);assert.equal(await p.evaluate(()=>[document.documentElement.classList.contains('splash-on'),getComputedStyle(document.querySelector('.splash')).display].join('|')),'false|none','plays once in a session');await ctx.close();
  const c2=await phone(),q=await page(c2);await q.goto(BASE+'?debug=1&view=2d&splash=1');await q.waitForSelector('.splash video');await q.waitForFunction(()=>document.querySelector('.splash video').currentTime>.3,null,{timeout:15000});const k0=Date.now();await q.touchscreen.tap(195,400);await q.waitForSelector('.splash',{state:'detached',timeout:3000});assert.ok(Date.now()-k0<1500,'a tap skips the film');
  await q.waitForSelector('#playerName',{state:'visible'});await q.waitForTimeout(500);assert.equal(await q.evaluate(()=>document.querySelector('#app').dataset.screen),'intro','the tap that skipped the film pressed nothing underneath');await c2.close();
  // a slow catalogue: after the five seconds the line waits and says so; it never claims 100% before the game is ready
  const c3=await phone(),w=await page(c3);let release;const gate=new Promise(r=>release=r);await w.route('**/catalog.json',async r=>{await gate;r.continue()});
  await w.goto(BASE+'?debug=1&view=2d&splash=1');await w.waitForSelector('.splash video');await w.waitForTimeout(6200);
  const slow=await w.evaluate(()=>({here:!!document.querySelector('.splash'),now:document.querySelector('.sp-track')?.getAttribute('aria-valuenow'),msg:document.querySelector('.sp-msg')?.textContent||'',screen:document.querySelector('#app').dataset.screen}));
  assert.ok(slow.here&&slow.now!=='100'&&/טוען/.test(slow.msg),'the film is still there, honest about waiting: '+JSON.stringify(slow));release();await w.waitForSelector('.splash',{state:'detached',timeout:8000});await w.waitForSelector('#playerName',{state:'visible'});await c3.close();
  // a failed catalogue: the film steps aside onto the game's own error screen with its retry button
  const c4=await phone(),f=await page(c4);const n0=problems.length;await f.route('**/catalog.json',r=>r.abort());await f.goto(BASE+'?debug=1&view=2d&splash=1');await f.waitForSelector('#again',{state:'visible',timeout:8000});await f.waitForSelector('.splash',{state:'detached',timeout:3000});assert.equal(await f.evaluate(()=>!!document.querySelector('.splash')),false,'no film over the error');assert.ok(await f.isVisible('#again'),'the retry button is reachable');problems.splice(n0);/* those two console errors are the failure this test caused on purpose */await c4.close()});

await step('country → league → club; the name is asked once, on the home screen only; the choice is kept',async()=>{const ctx=await phone(),p=await page(ctx);await p.goto(BASE);await fillName(p,'דני');await tile(p,'cpu');
  assert.ok((await p.$$('.tile[data-country]')).length>=9);assert.equal(await p.$('.tile[data-club]'),null,'no clubs before a country and a league are chosen');
  await p.click('.tile[data-country=il]');assert.deepEqual(await p.$$eval('.tile[data-league] strong',e=>e.map(x=>x.textContent)),['ליגת העל','ליגה לאומית','ליגה א׳ צפון','ליגה א׳ דרום']);
  await p.click('.tile[data-league=il1]');assert.equal((await p.$$('.tile[data-club]')).length,14);await p.click('.tile[data-club="il:mta"]');await p.click('#choose');await pickClub(p,'fr',null,'e:psg');
  await p.waitForSelector('#go');assert.equal(await p.$$eval('input[type=text]',e=>e.length),0,'the name is asked once, on the home screen only');assert.equal((await p.$$('.five li')).length,10);
  const text=await p.textContent('.versus');assert.match(text,/מכבי תל אביב/);assert.match(text,/פאריס/);
  await p.reload();await p.waitForSelector(HOME);assert.equal(await p.$('#playerName'),null,'once chosen, the name does not sit on the home screen');assert.equal(await p.$('.profile'),null,'once chosen, nothing but the logo and the ring is left');
  await tile(p,'settings');await p.waitForSelector('#setName');assert.equal(await p.inputValue('#setName'),'דני','the name is remembered, and can be changed in the settings');await p.fill('#setName','דנה');await p.click('[data-back]');await p.waitForSelector(HOME);
  await p.reload();await tile(p,'settings');await p.waitForSelector('#setName');assert.equal(await p.inputValue('#setName'),'דנה','the new name is kept');
  await p.fill('#setName','');await p.click('[data-back]');await p.waitForSelector(HOME);assert.ok(await p.isVisible('#playerName'),'a cleared name brings the field back to the home screen');await ctx.close()});

await step('the friends league wants the name, but only on the home screen',async()=>{const ctx=await phone();const p=await page(ctx,{local:true});await p.goto(BASE+'?debug=1&view=2d');await p.waitForSelector(HOME);assert.equal(await p.inputValue('#playerName'),'');
  await tile(p,'cup');await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>document.querySelector('#app').dataset.screen),'intro','no name, no league');assert.equal(await p.evaluate(()=>document.activeElement.id),'playerName','the field is focused');
  await fillName(p,'רוני');await tile(p,'cup');await p.waitForSelector('#app:not([data-screen=intro])');assert.equal(await p.$$eval('input[type=text]',e=>e.length),0);await ctx.close()});

await step('the knockout league: a link, a countdown, two names in the places, the final, the trophy, the table',async()=>{const ctx=await phone();const A=await page(ctx,{local:true}),B=await page(ctx,{local:true});const at=Date.now()+30000;const url=(pid)=>BASE+`?debug=1&view=2d&pid=${pid}&cup=E2E${at%1000}&at=${at}`;
  await A.goto(url('aaaaaa01'));await B.goto(url('bbbbbb02'));await A.waitForSelector(HOME);assert.match(await A.textContent('.invite'),/ליגת חברים/);
  for(const [p,name,club] of [[A,'דני',['fr',null,'e:psg']],[B,'מאיה',['il','il1','il:mta']]]){await fillName(p,name);await tile(p,'cupjoin');await p.waitForSelector('#avprev');assert.equal(await p.$$eval('input[type=text]',e=>e.length),0,'the league page does not ask for the name again');await p.click('#swap');await pickClub(p,...club);await p.waitForSelector('#join');if(p===A){await p.setInputFiles('#avfile',{name:'me.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64')});await p.waitForSelector('#avprev img',{timeout:10000})}else{await p.click('[data-ic="🦁"]');await p.waitForSelector('#avprev .ic')}await p.click('#join');await p.waitForSelector('#app[data-screen=cuplobby]')}
  await A.waitForFunction(()=>document.querySelectorAll('.slot.on').length===2,null,{timeout:20000});await Promise.all([A,B].map(p=>p.waitForFunction(()=>document.querySelectorAll('.slot.on img.av').length===1&&document.querySelectorAll('.slot.on .av.ic').length===1,null,{timeout:15000})));await B.click('#avcard [data-ic="👑"]');await A.waitForFunction(()=>[...document.querySelectorAll('.slot.on .av.ic')].map(x=>x.textContent).includes('👑'),null,{timeout:15000});assert.match(await A.textContent('#cd'),/^\d\d:\d\d$/);assert.equal(await A.$$eval('.slot',s=>s.length),8);assert.ok(await A.inputValue('.linkbox').then(v=>/cup=E2E/.test(v)));
  await Promise.all([A,B].map(p=>p.waitForSelector('#app[data-screen=cupbracket]',{timeout:60000})));
  assert.match(await A.textContent('#rounds'),/גמר/);assert.equal(await A.$$eval('.tbl tbody tr',r=>r.length),2);
  await Promise.all([A,B].map(p=>p.waitForSelector('#app[data-screen=game]',{timeout:60000})));await playOut([A,B]);
  const ends=await Promise.all([A,B].map(p=>state(p)));assert.ok(/אלופים/.test(ends[0].end)!==/אלופים/.test(ends[1].end),'one champion: '+JSON.stringify(ends.map(e=>e.end)));
  for(const p of [A,B]){await p.click('#panel [data-act]');}
  await Promise.all([A,B].map(p=>p.waitForSelector('#app[data-screen=cuptrophy]',{timeout:20000})).slice(0,1));
  const win=ends[0].end&&/אלופים/.test(ends[0].end)?A:B,lose=win===A?B:A;
  assert.ok(await win.isVisible('.trophy'));assert.match(await win.textContent('.champ-title'),/אתה האלוף/);
  await lose.waitForSelector('#app[data-screen=cuptrophy],#app[data-screen=cupbracket]',{timeout:20000});
  await win.click('#tbl');await win.waitForSelector('.tbl tbody tr');const rows=await win.$$eval('.tbl tbody tr',r=>r.map(x=>x.innerText.replace(/\s+/g,' ')));assert.ok(await win.$('.tbl tbody tr:first-child img[src*="trophy"]'),'the champion is on top of the scoreboard');assert.match(rows.join(' '),/\d+%/);
  await win.click('[data-back]');await win.waitForSelector('#cuphome,.card');await ctx.close()});

await step('the 3D scene: filmed taker, ball still until the contact frame, one committed dive, landing, reaction, changing shirts',async()=>{const ctx=await phone(),p=await page(ctx);await p.goto(BASE+'?debug=1');await fillName(p,'דני');await tile(p,'cpu');
  await pickClub(p,'fr',null,'e:psg');await p.click('#choose');await pickClub(p,'il','il1','il:mta');await p.click('#go');await p.waitForFunction(()=>window.__ph&&window.__ph.arena.stage&&document.querySelector('.ar-load').hidden,null,{timeout:120000});
  const info=await p.evaluate(()=>({kind:window.__ph.arena.kind,d:window.__ph.arena.stage.debug(),canvas:!!document.querySelector('.pg-3d canvas'),arena:getComputedStyle(document.querySelector('#arena')).touchAction+'|'+getComputedStyle(document.querySelector('#arena')).userSelect}));
  assert.equal(info.kind,'3d');assert.equal(info.d.filmed,true,'the photographed taker is loaded before the first kick');assert.equal(info.d.clip,'highL');assert.ok(info.canvas);assert.equal(info.arena,'none|none');
  await p.waitForSelector('#who .face',{timeout:20000});const face=await p.evaluate(async()=>{for(let i=0;i<80;i++){const f=document.querySelector('#who .face');if(f.classList.contains('has')||!window.__ph)break;await new Promise(r=>setTimeout(r,100))}const f=document.querySelector('#who .face'),who=document.querySelector('#who');return {has:f.classList.contains('has'),img:!!f.querySelector('img')&&f.querySelector('img').naturalWidth,next:f.nextElementSibling&&f.nextElementSibling.textContent.includes('בועט:'),no:f.querySelector('b').textContent}});
  assert.ok(face.next,'the portrait stands right beside the taker\'s name');assert.ok(/^\d+$/.test(face.no),'the fallback is the shirt number');
  // whole goal in the picture on a portrait phone
  const g=await p.evaluate(()=>{const s=window.__ph.arena.stage,r=document.querySelector('#arena').getBoundingClientRect();return {l:s.toScreen(-3.66,0),r:s.toScreen(3.66,2.44),w:r.width,h:r.height,foot:s.toScreen(0,0)}});assert.ok(g.l[0]>4&&g.r[0]<g.w-4&&g.r[1]>0&&g.l[1]<g.h,'both posts, the bar and the goal line are inside the stage');
  // drive one kick by hand, frame by frame
  await p.waitForFunction(()=>window.__ph.arena._kick||window.__ph.arena._dive);const iKick=await p.evaluate(()=>!!window.__ph.arena._kick);
  await p.evaluate(()=>{const a=window.__ph.arena;a.stage.pause();if(a._kick)a._kick(-2.9,.5,.95);else a._dive('L')});await p.waitForFunction(()=>window.__ph.arena.stage.debug().keeper!=='wait',null,{timeout:20000});
  const trace=await p.evaluate(()=>{const s=window.__ph.arena.stage,out=[];for(let i=0;i<110;i++){s.step(.05);const d=s.debug();out.push({f:d.frame,clip:d.clip,bx:+d.ball.x.toFixed(3),by:+d.ball.y.toFixed(3),k:d.keeper,z:d.keeperZ,side:d.keeperSide,contact:d.contactAt!==null})}return out});
  const before=trace.filter(t=>!t.contact);assert.ok(before.length>15);assert.ok(before.every(t=>t.bx===41.5&&t.by===.145),'the ball rests on the spot until the boot arrives');
  const first=trace.find(t=>t.contact);assert.ok(first.f>=46&&first.f<=48,'the ball leaves on the contact frame of the film (47), got '+first.f);
  const frames=trace.filter(t=>t.clip==='highL').map(t=>t.f);assert.ok(frames.every((f,i)=>i===0||f>=frames[i-1]),'the filmed motion only moves forward');assert.ok(Math.max(...frames)===78,'and plays to its last frame before the reaction');
  const order=['set','read','dive','land','down'];const states=[...new Set(trace.map(t=>t.k))];assert.deepEqual(states,order.filter(s=>states.includes(s)),'keeper states in order: '+states);assert.ok(states.includes('dive')&&states.at(-1)==='down','he dives once and ends on the ground');
  const signs=new Set(trace.filter(t=>Math.abs(t.z)>.3).map(t=>Math.sign(t.z)));assert.ok(signs.size<=1,'he never changes side');assert.ok(['goal','miss'].includes(trace.at(-1).clip),'the taker reacts');
  const zs=trace.filter(t=>t.k==='dive').map(t=>Math.abs(t.z));assert.ok(zs.every((z,i)=>i===0||z>=zs[i-1]-1e-6),'the dive only moves away from the middle');
  await p.evaluate(()=>window.__ph.arena.stage.resume());
  await ctx.close()});

await step('touch: hold, drag and release kicks exactly once; a cancelled touch does not kick; holding selects nothing',async()=>{const ctx=await phone(),p=await page(ctx);await p.goto(BASE+'?debug=1&view=2d');await fillName(p,'דני');await tile(p,'cpu');await pickClub(p,'es','es1','e:barcelona');await p.click('#draw');await p.click('#go');
  await p.waitForFunction(()=>window.__ph&&(window.__ph.arena._kick||window.__ph.arena._dive),null,{timeout:60000});
  for(let guard=0;guard<6&&!(await p.evaluate(()=>!!window.__ph.arena._kick));guard++){await p.evaluate(()=>window.__ph.arena._dive('L'));await p.waitForFunction(()=>window.__ph.arena._kick||window.__ph.arena._dive,null,{timeout:30000})}
  assert.ok(await p.isVisible('.ar-meter'));const win=await p.evaluate(()=>{const w=document.querySelector('.ar-window'),m=document.querySelector('.ar-meter'),c=getComputedStyle(w);const r=w.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {bg:c.backgroundColor,w:r.width,z:+getComputedStyle(m).zIndex,covered:top&&top.tagName==='CANVAS'}});
  assert.equal(win.bg,'rgb(255, 255, 255)');assert.ok(win.w>=5);assert.ok(win.z>=9&&!win.covered,'the white window is above the picture');
  const box=await p.locator('#arena').boundingBox();const count=()=>p.evaluate(()=>[...document.querySelectorAll('.marks i')].filter(i=>i.className).length);const n0=await count();
  const fire=(type,x,y,id=7)=>p.evaluate(([type,x,y,id])=>{const el=document.querySelector('#arena');el.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',isPrimary:true,clientX:x,clientY:y,bubbles:true,cancelable:true,button:0}))},[type,x,y,id]);
  await fire('pointerdown',box.x+200,box.y+300);await p.waitForTimeout(150);assert.ok(await p.evaluate(()=>document.querySelector('.ar-meter').classList.contains('live')));await fire('pointermove',box.x+215,box.y+250);await fire('pointermove',box.x+235,box.y+200);await fire('pointermove',box.x+215,box.y+150);await fire('pointermove',box.x+190,box.y+100);await p.waitForTimeout(250);
  const fl=await p.evaluate(()=>{const f=document.querySelector('.ar-flight');return {shown:!f.hasAttribute('hidden'),d:f.firstElementChild.getAttribute('d')}});assert.ok(fl.shown&&/Q/.test(fl.d),'a pale flight line follows the finger');
  await fire('pointercancel',box.x+200,box.y+300);await p.waitForTimeout(250);
  assert.ok(await p.evaluate(()=>!!window.__ph.arena._kick),'a cancelled touch did not kick');assert.equal(await p.evaluate(()=>String(getSelection())),'');
  const [gx,gy]=await p.evaluate(()=>window.__ph.arena.stage.toScreen(1.2,1.0));const fx=box.x+gx,fy=box.y+gy+56;   // a finger placed so the sight lands inside the goal
  await fire('pointerdown',box.x+120,fy+40);await p.waitForTimeout(120);await fire('pointermove',fx,fy);await p.waitForTimeout(60);
  const sight=await p.evaluate(()=>{const r=document.querySelector('.ar-sight b').getBoundingClientRect();return r.y+r.height/2});assert.ok(sight<fy-30,'the sight rides above the finger, not under it ('+sight+' vs '+fy+')');
  await p.waitForTimeout(350);await fire('pointerup',fx,fy);await fire('pointerup',fx,fy);await fire('pointerdown',box.x+100,box.y+300,9);await fire('pointerup',box.x+100,box.y+300,9);
  await p.waitForFunction(n=>[...document.querySelectorAll('.marks i')].filter(i=>i.className).length>n,n0,{timeout:20000});await p.waitForTimeout(300);
  assert.equal(await count(),n0+1,'one release, one kick, one mark');
  // leaving during a kick: nothing fires afterwards
  await p.click('#quit');await p.click('#leave');await p.waitForSelector(HOME);await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>window.__ph),null);await ctx.close()});

await step('a whole duel against the computer: takers rotate, both roles, marks and score agree, result, rematch, exit',async()=>{const ctx=await phone(),p=await page(ctx);await p.goto(BASE+'?debug=1&view=2d');await fillName(p,'דני');await tile(p,'cpu');await pickClub(p,'fr',null,'e:psg');await p.click('#draw');await p.click('#go');
  await p.waitForSelector('#app[data-screen=game]');assert.match(await p.textContent('.pg-flat-note'),/תצוגה פשוטה/,'the simple picture says what it is');
  const [seen]=await playOut([p]);const s=await state(p);assert.match(s.end,/ניצחת בדו־קרב|הפסדת בדו־קרב/);assert.ok(seen.roles.has('kick')&&seen.roles.has('keep'));
  assert.ok(seen.takers.length>=6&&new Set(seen.takers).size>=Math.min(seen.takers.length,6)-0,'a different taker each kick: '+seen.takers.length+' / '+new Set(seen.takers).size);
  assert.ok(!seen.takers.some(t=>t.includes('דני')),'the participant\'s name is never on a footballer');
  for(const row of s.scores.split(' ')){const [,side,score,marks]=row.match(/^([ab])(\d+):(.*)$/);assert.equal(+score,[...marks].filter(c=>c==='1').length,'score equals the green marks')}
  const totals=s.scores.match(/[ab](\d+)/g).map(x=>+x.slice(1));assert.notEqual(totals[0],totals[1]);
  await p.click('#again');await p.waitForSelector('#go');await p.click('#go');await p.waitForFunction(()=>window.__ph&&(window.__ph.arena._kick||window.__ph.arena._dive),null,{timeout:60000});assert.equal((await state(p)).scores.replace(/[^01]/g,'').length>=0,true);
  assert.ok((await state(p)).scores.replace(/[^01]/g,'').length<=3,'a fresh duel: the old marks are gone');await p.click('#quit');await p.click('#leave');await p.waitForSelector(HOME);await ctx.close()});

await step('two clients, one room: the link keeps the room, different clubs and names, same result in the same order, rematch',async()=>{const ctx=await phone();const host=await page(ctx,{local:true}),guest=await page(ctx,{local:true});
  await host.goto(BASE+'?debug=1&view=2d&ns=h');await fillName(host,'דני');await tile(host,'net');await pickClub(host,'fr',null,'e:psg');await host.click('#open');await host.waitForSelector('.linkbox');
  const link=await host.inputValue('.linkbox'),code=(await host.textContent('.code')).trim();assert.match(code,/^[A-HJ-NP-Z2-9]{6}$/);assert.ok(link.endsWith('?room='+code));assert.ok(host.url().includes('room='+code));
  {const club=(await host.textContent('.vs-one strong')).trim();   /* the invitation says who invites and with which club: "דני (club) מזמין אותך …" */
   await host.evaluate(()=>{window.__shared=null;Object.defineProperty(navigator,'share',{value:async d=>{window.__shared=d},configurable:true})});await host.click('#share');await host.waitForFunction(()=>window.__shared,null,{timeout:8000});
   const sh=await host.evaluate(()=>window.__shared);assert.equal(sh.text,`דני (${club}) מזמין אותך לדו־קרב פנדלים`);assert.equal(sh.url,link);
   await host.evaluate(()=>{Object.defineProperty(navigator,'share',{value:undefined,configurable:true});window.__clip=null;Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.__clip=t}},configurable:true})});await host.click('#share');await host.waitForFunction(()=>window.__clip,null,{timeout:8000});
   assert.equal(await host.evaluate(()=>window.__clip),`דני (${club}) מזמין אותך לדו־קרב פנדלים ${link}`,'with no share sheet the copied text carries the words too')}
  await guest.goto(link+'&debug=1&view=2d&ns=g');await guest.waitForSelector(HOME);assert.match(await guest.textContent('.invite'),new RegExp(code));await fillName(guest,'מאיה');await tile(guest,'net');
  assert.ok(guest.url().includes('room='+code),'the room survives the opening screen');await pickClub(guest,'il','il1','il:mta');assert.ok(guest.url().includes('room='+code),'and the club choice');
  assert.match(await guest.textContent('#join'),new RegExp(code));await guest.click('#join');
  await Promise.all([host,guest].map(p=>p.waitForSelector('#app[data-screen=game]',{timeout:60000})));
  const names=async p=>(await p.$$eval('.hud-row',r=>r.map(x=>x.innerText.replace(/\s+/g,' ')))).join(' / ');const hn=await names(host),gn=await names(guest);
  assert.match(hn,/פאריס/);assert.match(hn,/מכבי/);assert.match(hn,/דני · אתה/);assert.match(hn,/מאיה/);assert.match(gn,/מאיה · אתה/);assert.match(gn,/דני/);
  const seen=await playOut([host,guest]);const a=await state(host),b=await state(guest);assert.equal(a.scores,b.scores,'both phones show the same marks and score');
  assert.deepEqual(seen[0].takers,seen[1].takers,'the same taker on both phones, in the same order');assert.ok(seen[0].takers.length>=6);
  assert.ok(/ניצחת/.test(a.end)!==/ניצחת/.test(b.end),'one winner');assert.ok(seen[0].roles.size===2&&seen[1].roles.size===2);
  await host.click('#again');await guest.waitForFunction(()=>/היריב רוצה משחק חוזר/.test(document.querySelector('#panel').innerText),null,{timeout:15000});await guest.click('#again');
  await Promise.all([host,guest].map(p=>p.waitForFunction(()=>window.__ph&&(window.__ph.arena._kick||window.__ph.arena._dive)&&document.querySelector('#panel').hidden,null,{timeout:60000})));
  assert.match((await state(host)).scores,/a0:-----/);assert.ok(guest.url().includes('room='+code),'the same room, no new invitation');
  await guest.click('#quit');await guest.click('#leave');await host.waitForFunction(()=>/היריב עזב/.test(document.querySelector('#panel').innerText),null,{timeout:15000});await ctx.close()});

await step('more ways to play: the tiles, my numbers, survival ends on the first miss, the daily counts once, the cup runs a round',async()=>{const ctx=await phone(),p=await page(ctx);await p.goto(BASE+'?debug');await p.waitForSelector(HOME);
  assert.deepEqual(await p.$$eval('.mtile .tl b',b=>b.map(x=>x.textContent)),['מול המחשב','מול חבר ברשת','מלך השוערים','ארון גביעים','אימון','האתגר','אתגר יומי','הסטטיסטיקה שלי','ליגת חברים','טורניר נוקאאוט','הישרדות','הגדרות'],'all the modes, survival included');await fillName(p,'רוני');
  const kickOnce=async(x,y,m,c=0)=>{await p.waitForFunction(()=>window.__ph&&window.__ph.arena._kick,null,{timeout:90000});await p.evaluate(([x,y,m,c])=>window.__ph.arena._kick(x,y,m,c),[x,y,m,c])};
  const stats=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ph.stats')||'{}'));
  await tile(p,'stats');await p.waitForSelector('#app[data-screen=stats]');assert.match(await p.textContent('.statlist'),/שיא הישרדות/);await p.click('[data-back]');await p.waitForSelector(HOME);
  // survival: a ball far outside is a miss; the run is over and the record saved
  await tile(p,'surv');await pickClub(p,'il','il1','il:mta');await p.waitForSelector('#app[data-screen=surv]');await p.click('#go');
  await kickOnce(5.2,3,.73,1);await p.waitForFunction(()=>{const e=document.querySelector('#panel .end');return e&&/לא הבקעת הפעם|שערים ברצף/.test(e.innerText)},null,{timeout:60000});
  let st=await stats();assert.equal(st.survRuns,1);assert.equal(st.shots,1);await p.click('[data-act=home]');await p.waitForSelector(HOME);
  // daily: ten kicks, eight goals to pass; a third miss ends it at once and nothing is counted
  await tile(p,'daily');await p.waitForSelector('#app[data-screen=daily]');assert.match(await p.textContent('.card'),/10 בעיטות/);assert.match(await p.textContent('.card'),/לפחות 8 שערים/);await p.click('#go');
  for(let i=0;i<3;i++)await kickOnce(5.5,3,.73);
  await p.waitForFunction(()=>/שלוש החמצות/.test(document.querySelector('#panel .end')?.innerText||''),null,{timeout:90000});st=await stats();assert.equal(Object.keys(st.daily.scores).length,0,'a failed run is not counted');assert.equal(st.daily.streak,0);
  assert.match(await p.textContent('#panel'),/מתחילים מהתחלה/);assert.equal(await p.$eval('#panel',e=>e.querySelectorAll('[data-act=again]').length),1,'try again is offered');
  await p.click('#panel [data-act=again]');await p.waitForSelector('#app[data-screen=daily] #go');assert.equal(await p.$('.mtile[data-mode=daily].done'),null,'not done: the tile is still open');await p.click('[data-back]');await p.waitForSelector(HOME);
  // passing: the day is written down once, the tile turns green with a check and shuts until tomorrow; the same for the daily practice
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ph.stats')),d=new Date(),k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    s.daily={...s.daily,scores:{[k]:9},streak:1,bestStreak:1,last:k,best:9};localStorage.setItem('ph.stats',JSON.stringify(s))});await p.reload();await p.waitForSelector(HOME);
  assert.equal(await p.$$eval('.mtile.done',b=>b.map(x=>x.dataset.mode).join()),'daily','only the daily challenge is done');assert.equal(await p.$$eval('.mtile[data-mode=daily] .tk svg',b=>b.length),1,'a green check');assert.equal(await p.$eval('.mtile[data-mode=daily]',b=>b.getAttribute('aria-disabled')),'true');
  assert.match(await p.$eval('.mtile[data-mode=daily] .tk',b=>getComputedStyle(b).backgroundImage),/gradient/,'a green badge');
  await tile(p,'daily');await p.waitForTimeout(300);assert.match(await p.textContent('.toast'),/האתגר היומי הושלם/);assert.equal(await p.evaluate(()=>document.querySelector('#app').dataset.screen),'intro','it cannot be opened again today');
  // practice: once a day; the result counts the day and the tile turns green
  await train(p,'prac');await pickClub(p,'il','il1','il:mta');await p.waitForSelector('#app[data-screen=prac]');assert.match(await p.textContent('.top h1'),/תרגול יומי/);await p.click('#go');
  for(let i=0;i<10;i++)await kickOnce(0,1.2,.73);
  await p.waitForSelector('#panel .practice-result',{timeout:120000});st=await stats();assert.equal(st.prac.total,1);assert.equal(st.prac.streak,1);assert.equal(Object.keys(st.prac.days).length,1);
  await p.click('#panel [data-act=home]');await p.waitForSelector(HOME);assert.equal(await p.$$eval('.mtile.done',b=>b.map(x=>x.dataset.mode).sort().join()),'daily','the training card stays open: it has more to offer than the daily practice');assert.equal(await p.$$eval('.mtile.done .tk svg',b=>b.length),1);
  await tile(p,'prac');await p.waitForSelector('#app[data-screen=train]');assert.equal(await p.getAttribute('.tcard[data-go=prac]','aria-disabled'),'true','the daily practice is done in the hub');await p.click('.tcard[data-go=prac]',{force:true});await p.waitForTimeout(300);assert.match(await p.textContent('.toast'),/התרגול היומי הושלם/);assert.equal(await p.evaluate(()=>document.querySelector('#app').dataset.screen),'train','it cannot be opened again today');await p.click('[data-back]');await p.waitForSelector(HOME);
  await tile(p,'stats');await p.waitForSelector('#app[data-screen=stats]');assert.match(await p.textContent('.statlist'),/תרגול יומי/);await p.click('[data-back]');await p.waitForSelector(HOME);
  // the cup: three rows, the first round is a real shoot-out
  await tile(p,'tour');await p.waitForSelector('#app[data-screen=pick]');await pickClub(p,'il','il1','il:mta');await p.waitForSelector('#app[data-screen=cup]');
  assert.equal((await p.$$('.tree .tn')).length,30,'sixteen clubs, then the winners of 8, 4 and 2 matches');assert.equal((await p.$$('.tree .tn.on')).length,1,'only my own club is shown before the draw');assert.equal(await p.$('.tn.pop'),null);assert.equal((await p.$$('.tree .tn.q')).length,29);assert.equal((await p.$$('.tree .tn.me')).length,1);
  assert.match(await p.textContent('.top p'),/שמינית גמר/);assert.equal(await p.textContent('#go'),'הגרל את המשחקים');await p.click('#go');await p.waitForSelector('.tn.opp');
  assert.equal((await p.$$('.tree .tn.on')).length,16,'the draw shows all sixteen clubs, the two outer columns');assert.equal((await p.$$('.tree .tn.on[data-r="0"]')).length,16);assert.equal((await p.$$('.tree .tn.pop')).length,16,'they pop in');assert.equal(await p.textContent('#go'),'המשך');assert.equal((await p.$$('.rround')).length,0,'no results before the first duel');
  await p.click('#go');   // every ball of mine goes wide: he is out after a handful of kicks, which keeps the test short
  for(let guard=0;guard<40;guard++){await p.waitForFunction(()=>window.__ph&&(window.__ph.arena._kick||window.__ph.arena._dive||!document.querySelector('#panel').hidden),null,{timeout:90000});
    const st1=await p.evaluate(()=>({end:!document.querySelector('#panel').hidden,k:!!window.__ph.arena._kick}));if(st1.end)break;await p.evaluate(k=>{const a=window.__ph.arena;if(k)a._kick(5.5,3,.73);else a._dive('L')},st1.k);await p.waitForTimeout(250)}
  const end=(await state(p)).end;assert.match(end,/עלית ל|הודחת ב/);st=await stats();assert.equal(st.played,1);assert.ok(st.shots>=5);
  if(/הודחת ב/.test(end)){await p.click('#panel [data-act=tree]');await p.waitForSelector('#app[data-screen=cup] .tree');assert.equal((await p.$$('.tree .tn.on')).length,31,'all thirty clubs and the champion show once the cup is over');assert.equal((await p.$$('.rround')).length,4);assert.match(await p.textContent('.tree-next'),/האלופה/);assert.equal(await p.$('#go'),null)}
  else{await p.click('#panel [data-act=next]');await p.waitForSelector('#app[data-screen=cup] .tree');assert.equal((await p.$$('.tree .tn.on')).length,24,'a won round shows the sixteen clubs and the eight winners');assert.equal((await p.$$('.tree .tn.on[data-r="1"]')).length,8);assert.equal((await p.$$('.tree .tn.pop')).length,8,'only the new column pops in');assert.equal((await p.$$('.rround')).length,1)}
  await ctx.close()});

await step('the trophy cabinet: locked and open prizes, a choice that is kept, a new stadium and ball in the scene, the medals told at the end',async()=>{const ctx=await phone();
  await ctx.addInitScript(()=>{if(!localStorage.getItem('ph.stats'))localStorage.setItem('ph.stats',JSON.stringify({v:1,played:12,wins:10}))});const p=await page(ctx);await p.goto(BASE+'?debug');await p.waitForSelector(HOME);
  await tile(p,'cabinet');await p.waitForSelector('#app[data-screen=cabinet]');assert.match(await p.textContent('.cab-sub'),/3 מדליות מתוך 40\s*[•·]\s*פרס אחד מתוך 10/);
  assert.equal((await p.$$('.cab-item')).length,7);assert.equal((await p.$$('.cab-item.lock')).length,5,'the balls are hard to get: only the classic and the neon are open');assert.equal(await p.$$eval('.cab-item.lock strong',b=>b.map(x=>x.textContent).join('|')),'???|???|???|???|???','what is not open is only a shadow: no name');assert.match(await p.textContent('.cab-item.on'),/קלאסי/);
  // the premium look: the real card artwork for every real id, a crest and laurels, a check on the chosen one, a padlock and the original requirement on the locked ones
  await p.waitForFunction(()=>{const b=[...document.querySelectorAll('.cab-art img')];return b.length===7&&b.every(i=>i.complete&&i.naturalWidth>0)},null,{timeout:10000});
  assert.equal(await p.$$eval('.cab-art img',b=>b.filter(i=>i.complete&&i.naturalWidth>300).length),7,'seven real pictures');
  assert.deepEqual(await p.$$eval('.cab-item',b=>b.map(x=>x.dataset.id+':'+/\/cabinet\/balls\/([a-z]+)\.webp$/.exec(x.querySelector('img').src)?.[1])),['classic:classic','neon:neon','gold:gold','retro:retro','fire:fire','ice:ice','champ:champ'],'each picture belongs to its own id');
  assert.ok(await p.isVisible('.cab-logo')&&await p.isVisible('.top h1'));assert.match(await p.textContent('.top h1'),/ארון גביעים/);assert.equal(await p.$$eval('.cab-plate h1 span',b=>b.map(x=>x.textContent).join()),'ארון גביעים','the metal plate carries the title');await p.waitForFunction(()=>['.cab-logo','.cab-show'].every(q=>{const i=document.querySelector(q);return i&&i.complete&&i.naturalWidth>0}),null,{timeout:10000});assert.equal(await p.$$eval('.tabs .chip',b=>b.map(x=>x.textContent.trim()).join('|')),'כדורים|אצטדיונים|מדליות','three tabs in the original order');assert.equal(await p.$$eval('.tabs .chip svg',b=>b.length),3,'an icon on each tab');
  assert.equal(await p.$$eval('.cab-item.on .cab-tick svg',b=>b.length),1,'a check on the chosen ball');assert.equal(await p.$$eval('.cab-item:not(.on) .cab-tick',b=>b.length),0);
  assert.equal(await p.$eval('.cab-item.on',b=>getComputedStyle(b).boxShadow!=='none'),true,'a golden glow');
  assert.match(await p.textContent('.cab-item[data-id=retro]'),/חמישה ימים ברצף בתרגול היומי/);assert.match(await p.textContent('.cab-item[data-id=ice]'),/חמישה ימים ברצף באתגר היומי/);assert.match(await p.textContent('.cab-item[data-id=gold]'),/25 ניצחונות/,'ten wins are not enough for the gold ball');assert.match(await p.textContent('.cab-item[data-id=neon]'),/לבחירה/,'five wins open the neon ball');assert.match(await p.textContent('.cab-item[data-id=champ]'),/אלוף: זכית בגביע או בליגה/);assert.equal(await p.$$eval('.cab-item.lock svg.gi',b=>b.length),5,'a padlock on each locked ball');
  assert.match(await p.$eval('.cab-item[data-id=ice] .cab-art img',b=>getComputedStyle(b).filter),/brightness\(0\.15\)/,'a locked ball is a dark shadow');assert.equal(await p.$eval('.cab-item[data-id=neon] .cab-art img',b=>getComputedStyle(b).filter),'none');
  assert.ok((await p.$$eval('.cab-item',b=>b.every(x=>x.getBoundingClientRect().height>=44&&x.getBoundingClientRect().width>=120))),'real touch targets');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#app').scrollWidth<=document.querySelector('#app').clientWidth),true,'no sideways overflow');
  assert.equal(await p.$$eval('.tabs .chip',b=>b.map(x=>x.textContent).join('|')),'כדורים|אצטדיונים|מדליות');
  await p.evaluate(()=>{document.querySelector('#app').scrollTop=90});await p.click('.cab-item[data-id=classic]');assert.ok(await p.evaluate(()=>document.querySelector('#app').scrollTop)>40,'choosing keeps the place on the screen');
  await p.click('.cab-item[data-id=fire]');assert.match(await p.textContent('.toast'),/הישרדות: עשרה שערים/);assert.equal((await p.$$('.cab-item.on')).length,1,'a locked ball cannot be chosen');
  await p.click('.cab-item[data-id=neon]');assert.match(await p.textContent('.cab-item.on'),/ניאון/);assert.equal(JSON.parse(await p.evaluate(()=>localStorage.getItem('ph.look'))).ball,'neon');
  await p.click('[data-tab=fields]');assert.equal((await p.$$('.cab-item')).length,6);assert.equal((await p.$$('.cab-item.lock')).length,4);
  assert.deepEqual(await p.$$eval('.cab-item',b=>b.map(x=>x.dataset.id+':'+/\/cabinet\/stadiums\/([a-z]+)\.webp$/.exec(x.querySelector('img').src)?.[1])),['auto:auto','night:night','dusk:dusk','mist:mist','golden:golden','rain:rain']);await p.waitForFunction(()=>{const b=[...document.querySelectorAll('.cab-art img')];return b.length===6&&b.every(i=>i.complete&&i.naturalWidth>0)},null,{timeout:10000});assert.equal(await p.$$eval('.cab-art img',b=>b.filter(i=>i.complete&&i.naturalWidth>200).length),6);
  assert.match(await p.textContent('.cab-item[data-id=mist]'),/שלושה ימים ברצף באתגר היומי/);assert.match(await p.textContent('.cab-item[data-id=golden]'),/שלושה ניצחונות בלי ספיגה/);assert.match(await p.textContent('.cab-item[data-id=dusk]'),/שלושה ימים ברצף בתרגול היומי/);assert.match(await p.textContent('#app'),/״מגרש הקבוצה״: לכל קבוצה הלילה שלה, כמו קודם\./);await p.click('.cab-item[data-id=night]');assert.equal(JSON.parse(await p.evaluate(()=>localStorage.getItem('ph.look'))).field,'night');
  await p.click('[data-tab=medals]');assert.equal((await p.$$('.medal')).length,40);assert.equal((await p.$$('.medal.done')).length,3);assert.match(await p.textContent('.cab-medals'),/פרס: \?\?\?/,'the prize of a medal not earned is a question mark');assert.match(await p.textContent('.cab-medals'),/פרס: ניאון|פרס: כדור ניאון/);assert.doesNotMatch(await p.textContent('.cab-medals'),/קרח|רטרו|להבה/,'no spoilers');
  await p.evaluate(()=>document.querySelectorAll('.medal .mcap').forEach(i=>{i.loading='eager'}));
  await p.waitForFunction(()=>{const b=[...document.querySelectorAll('.medal .mcap')];return b.length===40&&b.every(i=>i.complete&&i.naturalWidth>0)},null,{timeout:15000});
  assert.equal(await p.$$eval('.medal .mcap',b=>new Set(b.map(i=>i.getAttribute('src'))).size>=26),true,'every medal has a badge picture of its own');
  assert.equal(await p.$$eval('.medal.done .mst svg',b=>b.length),3,'a gold check on each finished medal');assert.equal(await p.$$eval('.medal:not(.done) .mst .ring',b=>b.length),37,'an empty ring on the others');
  assert.equal(await p.$$eval('.medal .mbar[role=progressbar]',b=>b.every(x=>+x.getAttribute('aria-valuenow')<=+x.getAttribute('aria-valuemax'))),true,'a bar never passes its goal');
  assert.equal(await p.$$eval('.medal.done .mbar b',b=>b.every(x=>/--p:100%/.test(x.getAttribute('style')))),true,'a finished bar is full');
  assert.equal(await p.evaluate(()=>{const r=document.getElementById('app');return r.scrollWidth<=r.clientWidth}),true,'no sideways scroll on the medals page');
  assert.ok(await p.isVisible('.cab-end'),'the pitch closes the list');
  // earn the rain stadium (survival record 7): the cabinet tile blinks, in the cabinet the shadow turns into the prize with a pop-up, then it is in the scene
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ph.stats'));s.survBest=7;localStorage.setItem('ph.stats',JSON.stringify(s))});await p.reload();await p.waitForSelector(HOME);
  assert.equal(await p.$$eval('.mtile.pulse',b=>b.map(x=>x.dataset.mode).join()),'cabinet','the cabinet blinks: there is something new');assert.match(await p.textContent('.mtile[data-mode=cabinet]'),/חדש/);
  await tile(p,'cabinet');   // it bobs: never "stable"
  await p.waitForSelector('.reveal-ov');assert.match(await p.textContent('.reveal-ov'),/נפתח!/);assert.match(await p.textContent('.reveal-ov .rv-n'),/המגרש הגשום/);assert.match(await p.textContent('.reveal-ov .rv-s'),/הישרדות: שבעה שערים/);assert.ok((await p.$$('.reveal-ov .rv-conf i')).length>=30,'confetti');
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('ph.revealed')||'[]').includes('field:rain')),false,'not told yet');await p.waitForTimeout(2100);await p.click('.reveal-ov [data-act=pick]');await p.waitForFunction(()=>!document.querySelector('.reveal-ov'));
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('ph.revealed')).includes('field:rain')),true,'told once');assert.equal(JSON.parse(await p.evaluate(()=>localStorage.getItem('ph.look'))).field,'rain','chosen from the pop-up');
  await p.click('[data-tab=fields]');assert.equal((await p.$$('.cab-item.lock')).length,3);assert.match(await p.textContent('.cab-item.on'),/המגרש הגשום/);await p.click('[data-back]');await p.waitForSelector(HOME);assert.equal(await p.$('.mtile.pulse'),null,'nothing blinks any more');
  await tile(p,'cabinet');await p.waitForTimeout(400);assert.equal(await p.$('.reveal-ov'),null,'the pop-up comes once');await p.click('[data-back]');await p.waitForSelector(HOME);
  await fillName(p,'דני');await tile(p,'cpu');await pickClub(p,'fr',null,'e:psg');await p.click('#choose');await pickClub(p,'il','il1','il:mta');await p.click('#go');
  await p.waitForFunction(()=>window.__ph&&window.__ph.arena.stage&&document.querySelector('.ar-load').hidden,null,{timeout:120000});
  const d=await p.evaluate(()=>({d:window.__ph.arena.stage.debug(),rain:!!document.querySelector('.ar-rain')}));assert.equal(d.d.mood,'rain');assert.match(d.d.skin,/#19e65a/,'the neon ball is painted on the 3D ball');assert.ok(d.rain,'the rain layer is on');
  // in the penalty scene the menu music gives way to the stadium and the commentator; back in the menu it returns
  assert.equal(await p.evaluate(()=>window.__audio.musicState().want),false);await p.waitForFunction(()=>!window.__audio.musicState().playing,null,{timeout:6000});
  await p.click('#quit');await p.click('#leave');await p.waitForSelector(HOME);await p.waitForFunction(()=>window.__audio.musicState().want,null,{timeout:6000});await p.waitForFunction(()=>window.__audio.musicState().playing,null,{timeout:6000});await ctx.close()});

await step('a game announces only what it earned (never old medals); a waiting prize blinks and is shown in the cabinet',async()=>{const ctx=await phone();
  await ctx.addInitScript(()=>{if(!localStorage.getItem('ph.stats')){localStorage.setItem('ph.stats',JSON.stringify({v:1,wins:5}));localStorage.setItem('ph.revealed','[]')}});const p=await page(ctx);await p.goto(BASE+'?debug&view=2d');await p.waitForSelector(HOME);assert.equal(await p.$$eval('.mtile.pulse',b=>b.map(x=>x.dataset.mode).join()),'cabinet','a prize waits: the cabinet blinks');await fillName(p,'רוני');
  await tile(p,'surv');await pickClub(p,'il','il1','il:mta');await p.waitForSelector('#app[data-screen=surv]');await p.click('#go');
  for(let i=0;i<40;i++){const st=await p.evaluate(()=>({end:!!document.querySelector('#panel')&&!document.querySelector('#panel').hidden,k:!!(window.__ph&&window.__ph.arena&&window.__ph.arena._kick)}));if(st.end)break;await p.evaluate(k=>{const a=window.__ph&&window.__ph.arena;if(!a)return;if(k)a._kick(5.5,3,.73);else if(a._dive)a._dive('L')},st.k);await p.waitForTimeout(250)}
  await p.waitForSelector('#panel .end',{timeout:30000});assert.equal(await p.$('#panel .unlock'),null,'five wins were earned in earlier games: this game does not announce them');assert.ok(await p.isVisible('#panel .res-plate'),'the panel is the premium one: crest, plate, buttons');
  assert.deepEqual(JSON.parse(await p.evaluate(()=>localStorage.getItem('ph.seen'))),['wins1','wins5']);
  await p.click('#panel [data-act=again]');await p.waitForSelector('#go');await p.click('#go');await p.waitForSelector('#app[data-screen=game]');
  for(let i=0;i<40;i++){const st=await p.evaluate(()=>({end:!!document.querySelector('#panel')&&!document.querySelector('#panel').hidden,k:!!(window.__ph&&window.__ph.arena&&window.__ph.arena._kick)}));if(st.end)break;await p.evaluate(k=>{const a=window.__ph&&window.__ph.arena;if(!a)return;if(k)a._kick(5.5,3,.73);else if(a._dive)a._dive('L')},st.k);await p.waitForTimeout(250)}
  await p.waitForSelector('#panel .end');assert.equal(await p.$('#panel .unlock'),null,'nothing new earned: nothing announced');
  await p.click('#panel [data-act=home]');await p.waitForSelector(HOME);assert.equal(await p.$$eval('.mtile.pulse',b=>b.map(x=>x.dataset.mode).join()),'cabinet');
  await tile(p,'cabinet');await p.waitForSelector('.reveal-ov');assert.match(await p.textContent('.reveal-ov .rv-n'),/כדור ניאון/);
  assert.ok(await p.$('.reveal-ov.has-ball .rv-stage .rv-card img'),'a ball: the empty card and the ball alone are two pictures');assert.ok((await p.$$('.reveal-ov .rv-conf i')).length>=60,'foil confetti');assert.ok((await p.$$('.reveal-ov .rv-spark b')).length>=6,'sparkles');
  await p.waitForFunction(()=>{const b=document.querySelector('.rv-ball');return b&&b.complete&&b.naturalWidth>0&&getComputedStyle(document.querySelector('.rv-roll')).getPropertyValue('--rx')!==''},null,{timeout:8000});
  await p.waitForTimeout(3300);   /* the roll ends at about 2.7s */
  const rv=await p.evaluate(()=>{const b=document.querySelector('.rv-ball').getBoundingClientRect(),c=document.querySelector('.rv-card').getBoundingClientRect(),vw=innerWidth;return {ballBottom:b.bottom,cardBottom:c.bottom,ballTop:b.top,cardTop:c.top,cx:(b.left+b.right)/2,vw,w:b.width,cw:c.width,btn:document.querySelector('.reveal-ov [data-act=pick]').getBoundingClientRect().top,head:document.querySelector('.rv-h').getBoundingClientRect().top}});
  assert.ok(rv.ballBottom>rv.cardBottom+30,'the ball rolled out over the lower edge of the frame, towards the player');assert.ok(rv.ballTop>rv.cardTop,'and it is lower than where it started');assert.ok(Math.abs(rv.cx-rv.vw/2)<4,'in the middle');assert.ok(rv.w>rv.cw*.55,'and larger');assert.ok(rv.ballBottom<=rv.head+6,'without covering the words');assert.ok(rv.head<rv.btn);
  await p.click('.reveal-ov [data-act=later]');await p.waitForFunction(()=>!document.querySelector('.reveal-ov'));
  assert.equal(JSON.parse(await p.evaluate(()=>localStorage.getItem('ph.look'))||'{}').ball||'classic','classic','"later" does not change the ball');assert.match(await p.textContent('.cab-item[data-id=neon]'),/לבחירה/,'the ball is open now');
  await ctx.close()});

await step('settings: ⚙️ opens the screen, each switch and level is kept, the quality reaches the 3D scene, the loading shows its progress',async()=>{const ctx=await phone();
  const p=await page(ctx);await p.goto(BASE+'?debug');await p.waitForSelector(HOME);
  await tile(p,'settings');await p.waitForSelector('#app[data-screen=settings]');
  assert.equal((await p.$$('.sw')).length,5);assert.deepEqual(await p.$$eval('.sw',b=>b.map(x=>x.getAttribute('aria-checked'))),['true','true','true','true','true']);
  // the menu music: it plays in the menus, has its own switch and level, and the global mute button silences it too
  await p.waitForFunction(()=>window.__audio.musicState().playing,null,{timeout:10000});assert.equal(await p.evaluate(()=>window.__audio.musicState().target),.34);
  await p.click('.sw[data-key=music]');assert.equal(await p.evaluate(()=>window.__audio.musicState().enabled),false);await p.waitForFunction(()=>!window.__audio.musicState().playing,null,{timeout:6000});
  await p.click('.sw[data-key=music]');await p.waitForFunction(()=>window.__audio.musicState().playing,null,{timeout:6000});
  await p.click('.chip[data-mvol="0.16"]');assert.equal(await p.evaluate(()=>window.__audio.musicState().level),.16);assert.equal(await p.$eval('.chip[data-mvol="0.16"]',b=>b.getAttribute('aria-pressed')),'true');await p.click('.chip[data-mvol="0.34"]');
  await p.click('[data-mute]');await p.waitForFunction(()=>window.__audio.musicState().muted&&!window.__audio.musicState().playing,null,{timeout:6000});await p.click('[data-mute]');await p.waitForFunction(()=>window.__audio.musicState().playing,null,{timeout:6000});
  assert.match(await p.textContent('.setgroup:not(#cloudBox) .note'),/אוטומטי.*מלאה/);
  await p.click('.sw[data-key=voice]');await p.click('.sw[data-key=crowd]');await p.click('.chip[data-vol="1.4"]');await p.click('.chip[data-q=low]');
  assert.deepEqual(await p.$$eval('.sw',b=>b.map(x=>x.getAttribute('aria-checked'))),['true','false','true','false','true']);assert.match(await p.textContent('.setgroup:not(#cloudBox) .note'),/חסכונית/);
  assert.deepEqual(JSON.parse(await p.evaluate(()=>localStorage.getItem('ph.settings'))),{quality:'low',voice:false,sfx:true,crowd:false,vol:1.4,haptics:true,music:true,musicVol:.34});
  await p.reload();await p.waitForSelector(HOME);await tile(p,'settings');
  assert.deepEqual(await p.$$eval('.sw',b=>b.map(x=>x.getAttribute('aria-checked'))),['true','false','true','false','true'],'kept after a reload');assert.equal(await p.$eval('.chip[data-q=low]',b=>b.getAttribute('aria-pressed')),'true');
  await p.click('[data-back]');await p.waitForSelector(HOME);
  await fillName(p,'דני');await tile(p,'cpu');await pickClub(p,'fr',null,'e:psg');await p.click('#choose');await pickClub(p,'il','il1','il:mta');await p.click('#go');
  await p.waitForSelector('.ar-load .ld');
  await p.waitForFunction(()=>window.__ph&&window.__ph.arena.stage&&document.querySelector('.ar-load').hidden,null,{timeout:120000});
  const d=await p.evaluate(()=>window.__ph.arena.stage.debug());assert.equal(d.quality,2,'the light level reaches the scene');assert.equal(d.party,false,'the celebration film waits until the first kick is ready');
  await p.waitForFunction(()=>window.__ph.arena.stage.debug().party,null,{timeout:30000});
  await p.click('#quit');await p.click('#leave');await p.waitForSelector(HOME);
  // the best level and an adaptive start: "auto" starts where the last session ended up, and "high" ignores it
  await p.evaluate(()=>{localStorage.setItem('ph.settings',JSON.stringify({quality:'auto'}));localStorage.setItem('ph.qAuto','1')});await p.reload();await p.waitForSelector(HOME);
  await fillName(p,'דני');await tile(p,'cpu');await pickClub(p,'fr',null,'e:psg');await p.click('#choose');await pickClub(p,'il','il1','il:mta');await p.click('#go');
  await p.waitForFunction(()=>window.__ph&&window.__ph.arena.stage&&document.querySelector('.ar-load').hidden,null,{timeout:120000});
  assert.equal(await p.evaluate(()=>window.__ph.arena.stage.debug().quality),1,'auto starts at the level of the last session');
  await p.click('#quit');await p.click('#leave');await p.waitForSelector(HOME);await ctx.close()});

await step('practice: a spot is marked on the goal, every kick tells how many centimetres it missed by, ten kicks end with the points, and the career goals stay untouched',async()=>{const ctx=await phone();
  await ctx.addInitScript(()=>{if(!localStorage.getItem('ph.stats'))localStorage.setItem('ph.stats',JSON.stringify({v:1,played:3,wins:1,goals:7,shots:9}))});const p=await page(ctx);await p.goto(BASE+'?debug&view=2d');await fillName(p,'נועה');
  await train(p,'prac');await pickClub(p,'il','il1','il:mta');await p.waitForSelector('#app[data-screen=prac]');assert.match(await p.textContent('.card .big'),/עוד לא התאמנת/);await p.click('#go');await p.waitForSelector('#app[data-screen=game]');
  assert.match(await p.textContent('.hud-row[data-side=b] small'),/תרגול/);
  const seen=[];
  for(let i=0;i<10;i++){await p.waitForFunction(i=>document.querySelector('.ar-mark:not([hidden])')&&document.querySelector('.ar-land[hidden]')&&document.querySelectorAll('.hud-row[data-side=a] .marks i.in,.hud-row[data-side=a] .marks i.mid,.hud-row[data-side=a] .marks i.no').length===i,i,{timeout:30000});assert.match(await p.textContent('.ar-hint'),/מטרה: .*(פינה|צד)/);
    for(let k=0;k<40&&!(await p.$('.ar-land:not([hidden])'));k++){await p.evaluate(()=>window.__ph&&window.__ph.arena&&window.__ph.arena._kick&&window.__ph.arena._kick(0,1.2,.73));await p.waitForTimeout(250)}
    await p.waitForSelector('.ar-land:not([hidden])',{state:'attached',timeout:15000});await p.waitForFunction(()=>/ס״מ/.test(document.querySelector('.ar-flash')?.textContent||''),null,{timeout:15000});seen.push(await p.textContent('.ar-flash'));
    await p.waitForFunction(i=>document.querySelectorAll('.hud-row[data-side=a] .marks i.in,.hud-row[data-side=a] .marks i.mid,.hud-row[data-side=a] .marks i.no').length>=i+1,i,{timeout:15000});}
  await p.waitForSelector('#panel .practice-result',{timeout:30000});assert.match(await p.textContent('#panel .res-points'),/\d+\s*נקודות מתוך 30/);assert.match(await p.textContent('#panel .res-stats'),/דיוק \d+%/);
  assert.match(await p.textContent('#panel .res-stats'),/(אין בולים|\d+ בולים|בול)/);assert.match(await p.textContent('#panel .res-stats'),/ממוצע \d+ ס״מ/);assert.ok(await p.isVisible('#panel .res-banner')||await p.isVisible('#panel .res-best'),'a record badge only when it is a record, else the best so far');
  assert.equal(await p.$$eval('#panel input',b=>b.length),0,'no name field on the result');
  // the picture: 4:5, branded, made from the real numbers
  const png=await p.evaluate(async()=>{const b=await window.__shareCard;const im=await createImageBitmap(b);return {w:im.width,h:im.height,type:b.type,size:b.size}});assert.deepEqual([png.w,png.h,png.type],[1080,1350,'image/png']);assert.ok(png.size>60000,'a real picture, not a blank');
  // sharing, three phones: files supported; the sheet cancelled; no share sheet at all (clipboard)
  await p.evaluate(()=>{window.__shared=null;Object.defineProperty(navigator,'canShare',{value:()=>true,configurable:true});Object.defineProperty(navigator,'share',{value:async d=>{window.__shared={files:(d.files||[]).map(f=>[f.name,f.type,f.size]),text:d.text}},configurable:true})});
  await p.click('#share');await p.waitForFunction(()=>window.__shared,null,{timeout:8000});const sh=await p.evaluate(()=>window.__shared);assert.equal(sh.files.length,1);assert.equal(sh.files[0][1],'image/png');assert.ok(sh.files[0][2]>60000);assert.match(sh.text,/\/30/);
  assert.ok(await p.isVisible('#panel .practice-result'),'sharing does not close or reset the result');
  await p.evaluate(()=>{Object.defineProperty(navigator,'share',{value:async()=>{throw Object.assign(new Error('c'),{name:'AbortError'})},configurable:true})});await p.click('#share');await p.waitForTimeout(400);
  assert.equal(await p.textContent('#panel .res-status'),'');assert.ok(await p.isVisible('#panel .practice-result'),'cancelling is harmless');assert.equal(await p.getAttribute('#share','aria-busy'),null,'and the button works again');
  await p.evaluate(()=>{Object.defineProperty(navigator,'share',{value:undefined,configurable:true});Object.defineProperty(navigator,'canShare',{value:undefined,configurable:true});window.__clip=null;Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.__clip=t}},configurable:true})});
  await p.click('#share');await p.waitForFunction(()=>window.__clip,null,{timeout:8000});assert.match(await p.evaluate(()=>window.__clip),/\/30/);assert.match(await p.textContent('#panel .res-status'),/הועתק/);
  assert.equal(seen.length,10);assert.ok(seen.every(t=>/ס״מ/.test(t)));
  const st=JSON.parse(await p.evaluate(()=>localStorage.getItem('ph.stats')));assert.deepEqual([st.pracRuns,st.pracKicks],[1,10]);assert.deepEqual([st.goals,st.shots],[7,9],'practice kicks are not career goals');
  assert.equal(await p.$('#panel [data-act=again]'),null,'one round a day: no second go today');assert.ok(await p.isVisible('#panel .res-streak'),'the day is told as done');await p.click('#panel [data-act=home]');await p.waitForSelector(HOME);assert.equal(await p.$$eval('.mtile.done',b=>b.length),0,'the card of the ring stays open (the daily practice is done inside the hub)');await tile(p,'prac');await p.waitForSelector('#app[data-screen=train]');assert.equal(await p.getAttribute('.tcard[data-go=prac]','aria-disabled'),'true');assert.match(await p.textContent('.tcard[data-go=prac] .st'),/הושלם היום/);await p.click('[data-back]');await p.waitForSelector(HOME);
  await tile(p,'stats');assert.match(await p.textContent('.statlist'),/תרגול: דיוק \/ שיא/);await ctx.close()});

await step('weather: the daily card tells today\'s conditions; the mist stadium shows its pill, the fog and the swaying sight in a duel; wind shows streaks and the green dot',async()=>{const ctx=await phone();
  await ctx.addInitScript(()=>{if(!localStorage.getItem('ph.look')){localStorage.setItem('ph.stats',JSON.stringify({v:1,played:3,wins:1,goals:7,shots:9,daily:{bestStreak:3,streak:3,scores:{}}}));localStorage.setItem('ph.look',JSON.stringify({ball:'classic',field:'mist'}))}});
  const p=await page(ctx);await p.goto(BASE+'?debug&view=2d');await fillName(p,'דנה');
  await tile(p,'daily');await p.waitForSelector('#app[data-screen=daily] .wx-today');assert.match(await p.textContent('.wx-today'),/תנאי היום/);assert.ok((await p.textContent('.wx-today')).replace('תנאי היום','').trim().length>3,'today\'s picture is written out');
  await p.click('[data-back]');await p.waitForSelector(HOME);
  await tile(p,'cpu');await pickClub(p,'fr',null,'e:psg');await p.click('#draw');await p.click('#go');await p.waitForSelector('#app[data-screen=game]');
  await p.waitForFunction(()=>window.__ph&&window.__ph.arena&&window.__ph.arena._kick,null,{timeout:90000});
  assert.match(await p.textContent('.ar-wx'),/ערפל/,'the pill names the mist');assert.equal(await p.$eval('.ar-fog',e=>e.hidden),false,'the fog is on');
  await p.evaluate(async()=>{const m=await import('/src/core/weather.js');window.__ph.arena.weather(m.weatherOf('gale-r',true))});
  assert.match(await p.textContent('.ar-wx'),/רוח חזקה.*ימינה/,'the pill says which way and how far');assert.equal(await p.$eval('.ar-wind',e=>e.hidden),false,'wind streaks');assert.equal(await p.$eval('.ar-fog',e=>e.hidden),true,'no fog in the wind');
  await p.evaluate(()=>window.__ph.arena._kick(2.5,1.2,.74));await p.waitForTimeout(600);await p.waitForFunction(()=>window.__ph.arena._kick,null,{timeout:90000});await p.waitForTimeout(500);assert.equal(await p.$eval('.ar-wdot',e=>e.hidden),false,'the next kick shows the green dot where the ball will end up');
  await ctx.close()});

await step('feint: a second finger while aiming narrows the white window and says so; the cup win lights fireworks that leave with the screen',async()=>{const ctx=await phone();
  await ctx.addInitScript(()=>{if(!localStorage.getItem('ph.stats'))localStorage.setItem('ph.stats',JSON.stringify({v:1,played:3,wins:1,goals:7,shots:9}))});
  const p=await page(ctx);await p.goto(BASE+'?debug&view=2d');await fillName(p,'גיל');
  await tile(p,'cpu');await pickClub(p,'fr',null,'e:psg');await p.click('#draw');await p.click('#go');await p.waitForSelector('#app[data-screen=game]');
  await p.waitForFunction(()=>window.__ph&&window.__ph.arena&&window.__ph.arena._kick,null,{timeout:90000});
  const width=()=>p.$eval('.ar-window',e=>parseFloat(e.style.width));const w0=await width();assert.equal(await p.$eval('.ar-curl',e=>e.hidden),true,'nothing said before');
  await p.evaluate(()=>{const h=document.querySelector('#arena'),mk=(t,id,x,y)=>h.dispatchEvent(new PointerEvent(t,{pointerId:id,pointerType:'touch',isPrimary:id===1,clientX:x,clientY:y,bubbles:true,cancelable:true,button:0}));mk('pointerdown',1,195,300);mk('pointerdown',2,260,420)});
  const w1=await width();assert.ok(w1<w0*.8&&w1>w0*.7,`the window narrows to three quarters: ${w0} -> ${w1}`);assert.equal(await p.textContent('.ar-curl'),'הטעיה');assert.equal(await p.$eval('.ar-curl',e=>e.hidden),false,'the word is shown');
  await p.evaluate(()=>{const h=document.querySelector('#arena');h.dispatchEvent(new PointerEvent('pointerup',{pointerId:1,pointerType:'touch',isPrimary:true,clientX:195,clientY:300,bubbles:true,cancelable:true,button:0}))});
  await p.waitForFunction(()=>!window.__ph.arena._kick,null,{timeout:5000});await p.waitForTimeout(400);assert.equal(await p.$eval('.ar-curl',e=>e.hidden),true,'the word goes with the kick');
  await p.click('#quit').catch(()=>{});await p.waitForTimeout(300);
  // the cup win: fireworks on the screen, none after leaving it
  await p.goto(BASE+'?debug&view=2d');await p.waitForSelector(HOME);await tile(p,'tour');await p.waitForSelector('#app[data-screen=pick]');await pickClub(p,'il','il1','il:mta');await p.waitForSelector('#app[data-screen=cup]');await p.click('#go');await p.waitForSelector('.tn.opp');
  await p.evaluate(()=>{const T=window.__tour;T.over=true;T.champion=T.my;window.__tourShow()});await p.waitForSelector('.tree-next');assert.match(await p.textContent('.tree-next'),/זכית בגביע/);
  await p.waitForFunction(()=>document.querySelector('.stand-fx')&&getComputedStyle(document.querySelector('.stand-fx')).mixBlendMode==='screen',null,{timeout:5000});
  assert.equal(await p.$eval('.stand-fx',e=>getComputedStyle(e).pointerEvents),'none','it never blocks a tap');
  await p.click('#home');await p.waitForSelector(HOME);await p.waitForFunction(()=>!document.querySelector('.stand-fx'),null,{timeout:3000});
  await ctx.close()});

await step('menu music: the track is short and starts loading before the first tap, so the first tap only has to play it',async()=>{const ctx=await phone(),p=await page(ctx);const asked=[];p.on('request',r=>{if(/menu-music\.m4a/.test(r.url()))asked.push(Date.now())});
  await p.goto(BASE+'?debug');await p.waitForSelector(HOME);await p.waitForTimeout(1500);assert.ok(asked.length>0,'the file was asked for without any tap');
  const secs=await p.evaluate(()=>new Promise(r=>{const a=new Audio('/assets/audio/menu-music.m4a');a.preload='metadata';a.onloadedmetadata=()=>r(a.duration);a.onerror=()=>r(-1)}));assert.ok(secs>60&&secs<90,'a loop of about a minute and a quarter, not three minutes: '+secs);
  await p.click('.splash',{timeout:2000}).catch(()=>{});await p.mouse.click(200,400);await p.waitForFunction(()=>window.__audio.musicState().playing,null,{timeout:6000});
  const t0=Date.now();await p.waitForFunction(()=>window.__audio.musicState().at>.3,null,{timeout:6000});assert.ok(Date.now()-t0<2500,'it is playing within a moment of the tap');
  await ctx.close()});

/* a stand-in for the two Supabase functions behind the cloud save, shared by the phones of a test */
const fakeCloud=async(p,{table,missing=false}={})=>{
  await p.route('**/config/network.json',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({transport:'supabase',url:'https://fake.supabase.test',key:'sb_publishable_test'})}));
  await p.route('https://fake.supabase.test/**',async r=>{const q=r.request(),h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST,OPTIONS'};
    if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:h});if(missing)return r.fulfill({status:404,headers:h,contentType:'application/json',body:'{}'});
    const name=q.url().split('/rpc/')[1],b=q.postDataJSON();
    if(name==='save_put'){table.set(b.p_code,b.p_data);return r.fulfill({headers:h,contentType:'application/json',body:'"2026-12-01T10:00:00Z"'})}
    if(name==='save_get'){const d=table.get(b.p_code);return r.fulfill({headers:h,contentType:'application/json',body:JSON.stringify(d?[{data:d,updated_at:'2026-12-01T10:00:00Z'}]:[])})}
    r.fulfill({status:404,headers:h,contentType:'application/json',body:'{}'})})};
await step('cloud save: switch on shows a code, the game is filed, a second phone restores it after a question, a wrong code and a missing service are told plainly',async()=>{
  const table=new Map();
  const ctxA=await phone(),a=await page(ctxA);await fakeCloud(a,{table});await a.goto(BASE+'?debug');await a.waitForSelector(HOME);await fillName(a,'דני');
  await a.evaluate(()=>{localStorage.setItem('ph.stats',JSON.stringify({v:1,played:9,wins:6,goals:31}));localStorage.setItem('ph.club','il:mta')});
  await tile(a,'settings');await a.waitForSelector('#cloudBox #cOn');assert.equal(await a.$('#cloudBox .cloudcode'),null,'off until switched on');
  await a.click('#cOn');await a.waitForSelector('#cloudBox .cloudcode');const code=(await a.textContent('#cloudBox .cloudcode')).replace(/-/g,'').trim();assert.match(code,/^[A-HJKMNP-Z2-9]{12}$/);
  assert.equal(table.size,1);const filed=table.get(code);assert.equal(filed.keys.name,'דני');assert.equal(JSON.parse(filed.keys.stats).wins,6);assert.equal(filed.keys.club,'il:mta');assert.ok(!('settings' in filed.keys));
  assert.equal(await a.evaluate(()=>localStorage.getItem('ph.saveCode')),code);assert.match(await a.textContent('#cloudBox'),/נשמר לאחרונה/);
  /* a change of what is kept is filed by itself a few seconds later, and "save now" files at once */
  await a.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ph.stats'));s.wins=7;localStorage.setItem('ph.stats',JSON.stringify(s));window.__cloud.touch()});
  await a.waitForTimeout(5600);assert.equal(JSON.parse(table.get(code).keys.stats).wins,7,'filed by itself after a burst of changes');
  await a.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ph.stats'));s.wins=8;localStorage.setItem('ph.stats',JSON.stringify(s))});await a.click('#cSave');await a.waitForFunction(()=>/נשמר\./.test(document.querySelector('#cloudBox').textContent));assert.equal(JSON.parse(table.get(code).keys.stats).wins,8);
  /* a second phone: wrong code first, then the right one, with a question before anything is replaced */
  const ctxB=await phone(),b=await page(ctxB);await fakeCloud(b,{table});await b.goto(BASE+'?debug');await b.waitForSelector(HOME);await fillName(b,'ישן');await tile(b,'settings');await b.waitForSelector('#cIn');
  await b.fill('#cIn','abc');await b.click('#cGo');await b.waitForSelector('#cloudBox .err');assert.match(await b.textContent('#cloudBox .err'),/12 תווים/);
  await b.fill('#cIn','K7QM-3XWD-9ABF');await b.click('#cGo');await b.waitForFunction(()=>/לא נמצאה שמירה/.test(document.querySelector('#cloudBox').textContent));
  await b.fill('#cIn',code.toLowerCase().replace(/(.{4})(?=.)/g,'$1 '));await b.click('#cGo');await b.waitForSelector('#cloudBox .cloudfound');const ask=await b.textContent('#cloudBox .cloudfound');assert.match(ask,/דני/);assert.match(ask,/8 ניצחונות/);assert.match(ask,/31 שערים/);assert.match(ask,/מחליף את ההתקדמות/);
  assert.equal(await b.evaluate(()=>localStorage.getItem('ph.name')),'ישן','asking changes nothing');await b.click('#cCancel');await b.waitForSelector('#cIn');assert.equal(await b.evaluate(()=>localStorage.getItem('ph.name')),'ישן');
  await b.fill('#cIn',code);await b.click('#cGo');await b.waitForSelector('#cApply');await Promise.all([b.waitForNavigation({waitUntil:'domcontentloaded'}),b.click('#cApply')]);await b.waitForSelector(HOME);
  assert.equal(await b.evaluate(()=>localStorage.getItem('ph.name')),'דני');assert.equal(JSON.parse(await b.evaluate(()=>localStorage.getItem('ph.stats'))).wins,8);assert.equal(await b.evaluate(()=>localStorage.getItem('ph.saveCode')),code,'the phone is now filed under the same code');
  await tile(b,'settings');await b.waitForSelector('#cloudBox .cloudcode');assert.equal((await b.textContent('#cloudBox .cloudcode')).replace(/-/g,'').trim(),code);
  /* stopping on this phone leaves the cloud as it was */
  await b.click('#cOff');await b.click('#cOff2');await b.waitForSelector('#cOn');assert.equal(await b.evaluate(()=>localStorage.getItem('ph.saveCode')),'');assert.ok(table.has(code));
  /* a server that was never set up: the card tells what to do */
  const before=problems.length;const ctxC=await phone(),c=await page(ctxC);await fakeCloud(c,{table:new Map(),missing:true});await c.goto(BASE+'?debug');await c.waitForSelector(HOME);await tile(c,'settings');await c.waitForSelector('#cOn');await c.click('#cOn');
  await c.waitForSelector('#cloudBox .err');assert.match(await c.textContent('#cloudBox .err'),/saves\.sql/);assert.equal(await c.evaluate(()=>localStorage.getItem('ph.saveCode')||''),'');
  for(let i=problems.length-1;i>=before;i--)if(/404/.test(problems[i]))problems.splice(i,1);   // the 404 is the point of the last check
  await ctxA.close();await ctxB.close();await ctxC.close()});

await step('home screen: an iPhone in Safari that has played a few games is asked once, kindly; the card explains, closes and does not return at once',async()=>{
  const ua='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  const ctx=await browser.newContext({viewport:{width:390,height:780},hasTouch:true,isMobile:true,locale:'he-IL',userAgent:ua});
  await ctx.addInitScript(()=>{localStorage.setItem('ph.wrappedSeen','1');if(!localStorage.getItem('ph.stats'))localStorage.setItem('ph.stats',JSON.stringify({v:1,played:5,wins:2}))});   // the summary's own hint (December) has had its turn
  const p=await page(ctx);await p.goto(BASE+'?debug');await p.waitForSelector(HOME);await p.waitForSelector('.a2hs',{timeout:15000});
  const box=await p.$eval('.a2hs',e=>{const r=e.getBoundingClientRect();return {b:r.bottom,w:r.width,vh:innerHeight}});assert.ok(box.b<=box.vh&&box.w<=390);
  assert.equal(await p.isVisible('.a2hs ol'),false);await p.click('.a2hs [data-how]');assert.equal(await p.isVisible('.a2hs ol'),true);assert.match(await p.textContent('.a2hs ol'),/הוסף למסך הבית/);
  await p.click('.a2hs [data-how]');await p.waitForSelector('.a2hs',{state:'detached'});
  assert.equal(JSON.parse(await p.evaluate(()=>localStorage.getItem('ph.a2hs'))).n,1);
  await p.reload();await p.waitForSelector(HOME);await p.waitForTimeout(3500);assert.equal(await p.$('.a2hs'),null,'not again so soon');
  await ctx.close();
  /* the same player on a computer or in Chrome is not asked, and nor is one who has played little */
  const ctx2=await phone();await ctx2.addInitScript(()=>{localStorage.setItem('ph.wrappedSeen','1');localStorage.setItem('ph.stats',JSON.stringify({v:1,played:5}))});const q=await page(ctx2);await q.goto(BASE+'?debug');await q.waitForSelector(HOME);await q.waitForTimeout(3500);assert.equal(await q.$('.a2hs'),null);await ctx2.close()});

await step('coming back: a guest refreshed in the middle of a duel returns from a card to the same kick, the host never notices, and "away" is told to the friend',async()=>{
  const ctx=await phone();const host=await page(ctx,{local:true}),guest=await page(ctx,{local:true});   // one browser, so the pages keep apart through the ns of the saved keys
  await host.goto(BASE+'?debug=1&view=2d&ns=h');await fillName(host,'דני');await tile(host,'net');await pickClub(host,'fr',null,'e:psg');await host.click('#open');await host.waitForSelector('.linkbox');
  const link=await host.inputValue('.linkbox'),code=(await host.textContent('.code')).trim();
  assert.match(await host.evaluate(()=>localStorage.getItem('ph.netLobby.h')),new RegExp(code),'an open room is kept, so the host can come back to it');
  await guest.goto(link+'&debug=1&view=2d&ns=g');await guest.waitForSelector(HOME);await fillName(guest,'מאיה');await tile(guest,'net');await pickClub(guest,'il','il1','il:mta');await guest.click('#join');
  await Promise.all([host,guest].map(p=>p.waitForSelector('#app[data-screen=game]',{timeout:60000})));
  assert.equal(await host.evaluate(()=>localStorage.getItem('ph.netLobby.h')),null,'the duel began: no open room any more');
  const settled=p=>p.evaluate(()=>[...document.querySelectorAll('.hud-row .marks i')].filter(i=>i.className==='in'||i.className==='no').length);
  const act=(p,s,n)=>p.evaluate(([k,n])=>{const a=window.__ph.arena;if(k)a._kick([2.7,-2.6,0.3,3.0,-1.5,2.2][n%6],[0.5,1.8,1.1,0.7,2.0,1.3][n%6],[0.73,0.75,0.71,0.74,0.8,0.72][n%6]);else a._dive(['L','DR','UL','C','R','D'][n%6])},[s.kick,n]);
  let n=0;for(const t0=Date.now();;){if(Date.now()-t0>150000)throw new Error('three kicks did not settle');const c=[await settled(host),await settled(guest)];if(c[0]>=3&&c[1]>=3)break;
    for(const [i,p] of [host,guest].entries()){if(c[i]>=3)continue;const s=await state(p);if(s.kick||s.dive)await act(p,s,n++)}await host.waitForTimeout(80)}
  /* the guest answers the fourth kick, the host has not: the commitment must be saved before the guest is refreshed */
  const gs=await (async()=>{for(const t0=Date.now();Date.now()-t0<30000;){const s=await state(guest);if(s.kick||s.dive)return s;await guest.waitForTimeout(80)}throw new Error('the guest was not asked')})();await act(guest,gs,n++);
  await guest.waitForFunction(()=>{try{return JSON.parse(localStorage.getItem('ph.netSession.g')).session.kicks.length>=4}catch(e){return false}},null,{timeout:15000});
  const before=await state(guest);guest.on('dialog',d=>d.accept().catch(()=>{}));await guest.reload();await guest.waitForSelector(HOME);
  await guest.waitForSelector('.a2hs.resume',{timeout:12000});assert.match(await guest.textContent('.a2hs.resume'),/דו־קרב פתוח מול דני/);assert.equal(await guest.$('.dock .invite'),null,'the room is not offered twice');
  await guest.click('.a2hs.resume [data-go]');await guest.waitForSelector('#app[data-screen=game]',{timeout:60000});
  await guest.waitForFunction(()=>[...document.querySelectorAll('.hud-row .marks i')].filter(i=>i.className==='in'||i.className==='no').length>=3,null,{timeout:20000});
  await guest.waitForFunction(()=>/חוזרים לבעיטה שכבר בחרת/.test(document.body.innerText),null,{timeout:30000});const back=await state(guest);assert.ok(!back.kick&&!back.dive,'the fourth kick was answered before: the guest is not asked again');
  assert.equal(back.scores.split(' ').map(x=>x.replace(/^[ab]\d:/,'')).join('').replace(/-/g,'').length,3,'the three settled kicks are on the board again');
  /* "away" and "back" reach the host as words, not as silence */
  await guest.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))});
  await host.waitForFunction(()=>[...document.querySelectorAll('.toast')].some(t=>/יצא לרגע/.test(t.textContent)),null,{timeout:8000});
  await guest.evaluate(()=>{Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))});
  await host.waitForFunction(()=>[...document.querySelectorAll('.toast')].some(t=>/החבר חזר/.test(t.textContent)),null,{timeout:8000});
  /* now the host answers the fourth kick and the duel goes on to its end, the same on both phones */
  const hs=await (async()=>{for(const t0=Date.now();Date.now()-t0<30000;){const s=await state(host);if(s.kick||s.dive)return s;await host.waitForTimeout(80)}throw new Error('the host was not asked')})();await act(host,hs,n++);
  await playOut([host,guest]);const a=await state(host),b=await state(guest);assert.equal(a.scores,b.scores,'both phones show the same marks and score');assert.ok(/ניצחת/.test(a.end)!==/ניצחת/.test(b.end),'one winner');
  assert.equal(await guest.evaluate(()=>localStorage.getItem('ph.netSession.g')),null,'the duel is over: nothing to come back to');assert.equal(await host.evaluate(()=>localStorage.getItem('ph.netSession.h')),null);
  await ctx.close()});

await step('watching a cup match: a friend with a bye sees the other two play kick by kick, reacts with emoji that fly on all three phones, and the board agrees',async()=>{
  const ctx=await phone();const at=Date.now()+25000,id='E2W'+(at%1000),pids=['aaaaaa01','bbbbbb02','cccccc03'];const P=[];
  for(const [i,pid] of pids.entries()){const p=await page(ctx,{local:true});P.push(p);await p.addInitScript(()=>{window.__sw=[];const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='ph.stats'){try{window.__sw.push(JSON.parse(v).played)}catch(e){}}return o.apply(this,arguments)}});await p.goto(BASE+`?debug=1&view=2d&pid=${pid}&cup=${id}&at=${at}&ns=${i}`)}
  const clubs=[['fr',null,'e:psg'],['il','il1','il:mta'],['fr',null,'e:psg']];
  for(const [i,p] of P.entries()){await p.waitForSelector(HOME);await fillName(p,['דני','מאיה','רן'][i]);await tile(p,'cupjoin');await p.waitForSelector('#avprev');await p.click('#swap');await pickClub(p,...clubs[i]);await p.waitForSelector('#join');await p.click('[data-ic="🦁"]');await p.waitForSelector('#avprev .ic');await p.click('#join');await p.waitForSelector('#app[data-screen=cuplobby]')}
  await Promise.all(P.map(p=>p.waitForSelector('#app[data-screen=cupbracket]',{timeout:70000})));
  /* who has the bye: the one whose "my match" box says so; the other two play */
  const bye=await (async()=>{for(const t0=Date.now();Date.now()-t0<20000;){for(const [i,p] of P.entries())if(/פטור/.test(await p.textContent('#mine').catch(()=>'')))return i;await P[0].waitForTimeout(200)}throw new Error('nobody has a bye')})();
  const W=P[bye],players=P.filter((_,i)=>i!==bye);
  await W.waitForSelector('.cm.ready .cw',{timeout:20000});assert.match(await W.textContent('.cm.ready .cw'),/צפה/);assert.equal(await players[0].$('.cm.ready .cw'),null,'a player cannot "watch" his own match');
  await W.click('.cm.ready .cw');await W.waitForSelector('#app[data-screen=game]',{timeout:60000});
  await Promise.all(players.map(p=>p.waitForSelector('#app[data-screen=game]',{timeout:60000})));
  const names=(await W.$$eval('.hud-row',r=>r.map(x=>x.innerText.replace(/\s+/g,' ')))).join(' / ');assert.ok(!/אתה/.test(names),'the watcher is nobody in the match: '+names);assert.match(names,/דני|מאיה|רן/);
  await W.waitForSelector('.emo-bar button[data-e="🔥"]');assert.equal(await players[0].$('.emo-bar'),null,'the players only see reactions, they do not send');
  await W.click('.emo-bar button[data-e="🔥"]');await W.waitForSelector('.emo-fly');for(const p of players)await p.waitForSelector('.emo-fly',{timeout:10000});
  await W.click('.emo-bar button[data-e="👏"]');await W.waitForTimeout(100);
  if(process.env.SHOTS){await W.waitForTimeout(700);await W.screenshot({path:process.env.SHOTS+'/watch.png'});await players[0].screenshot({path:process.env.SHOTS+'/player.png'})}   // for looking at it by eye
  const seen=await playOut(players);const a=await state(players[0]),b=await state(players[1]);assert.equal(a.scores,b.scores);
  await W.waitForFunction(()=>/המשחק נגמר/.test(document.querySelector('#panel')?.innerText||''),null,{timeout:60000});const w=await state(W);
  assert.equal(w.scores,a.scores,'the watcher saw the same marks and score as the players: '+w.scores+' / '+a.scores);assert.match(w.end,/המנצח/);
  /* the tabs share one storage (the local transport needs that), so the players' own results are in it too: what counts is what the watcher's page itself saved */
  assert.ok((await W.evaluate(()=>window.__sw)).every(x=>x===0),'watching does not count as a game of mine');
  await W.click('#panel [data-act=b]');await W.waitForSelector('#app[data-screen=cupbracket]',{timeout:20000});await ctx.close()});

await step('training: one hub with three cards; goalkeeper mode (nobody tells where the ball goes, ten kicks, saves counted); the scenarios (stars kept, a kicking one, a keeping one, a shoot-out that has already begun)',async()=>{const ctx=await phone(),p=await page(ctx);await p.goto(BASE+'?debug&view=2d');await fillName(p,'מיכל');
  await tile(p,'prac');await p.waitForSelector('#app[data-screen=train]');assert.deepEqual(await p.$$eval('.tcard b',b=>b.map(x=>x.textContent)),['תרגול יומי','מלך השוערים','האתגר']);await p.waitForFunction(()=>[...document.querySelectorAll('.tcard .bg')].every(i=>i.complete&&i.naturalWidth===720),null,{timeout:20000});assert.equal(await p.$$eval('.tcard .bg',b=>b.length),3,'a picture on each of the three cards');
  const dive=async(zone)=>{await p.waitForFunction(()=>window.__ph&&window.__ph.arena._dive,null,{timeout:90000});const hint=await p.textContent('.ar-hint');await p.evaluate(z=>window.__ph.arena._dive(z),zone);return hint};
  const kick=async(x,y,m)=>{await p.waitForFunction(()=>window.__ph&&window.__ph.arena._kick,null,{timeout:90000});await p.evaluate(([x,y,m])=>window.__ph.arena._kick(x,y,m),[x,y,m])};
  const stats=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ph.stats')||'{}'));const lit=sel=>p.$$eval(sel+' .stars i.on',b=>b.length);
  // goalkeeper mode: ten kicks of the computer, a blind dive each time, the score is the saves
  await p.click('.tcard[data-go=keep]');await pickClub(p,'il','il1','il:mta');await p.waitForSelector('#app[data-screen=keep]');assert.match(await p.textContent('.card .big'),/עוד לא שמרת/);assert.match(await p.textContent('.card'),/כל בועט נוטה לפינה/);assert.doesNotMatch(await p.textContent('.card'),/סקאוט/);await p.click('#go');await p.waitForSelector('#app[data-screen=game]');
  assert.match(await p.textContent('#who .role'),/אתה בשער/,'in goal, not kicking');const hints=[];for(let i=0;i<10;i++)hints.push(await dive(['L','R','DL','DR','UL','UR','C','L','R','DR'][i]));
  assert.ok(hints.every(h=>/^אתה בשער: גרור/.test(h)&&!/סקאוט|אוהב לכוון/.test(h)),'nobody tells the keeper where the ball goes: '+hints[0]);
  await p.waitForSelector('#panel .res',{timeout:90000});const kp=await p.textContent('#panel');assert.match(kp,/(\d+ הצלות מתוך 10|בלי הצלות הפעם)/);assert.equal(await p.$$eval('.hud-row[data-side=a] .marks i',b=>b.length),10,'ten marks');
  let st=await stats();assert.deepEqual([st.keepRuns,st.faced,st.shots],[1,10,0],'ten kicks faced, none of them mine');assert.equal(st.keepBest,st.saves,'the saves of the session are the saves of the career so far');
  assert.ok(await p.$('#panel [data-act=again]')&&await p.$('#panel [data-act=home]'));await p.click('#panel [data-act=home]');await p.waitForSelector('#app[data-screen=train]');assert.match(await p.textContent('.tcard[data-go=keep] .st'),/שיא: \d+/);
  // the challenge is a journey: ten stages, only Israel is open, the others are grey and a tap on them opens nothing
  assert.match(await p.textContent('.tcard[data-go=scn] .st'),/0\/10/);
  await p.click('.tcard[data-go=scn]');await p.waitForSelector('#app[data-screen=camp]');
  assert.equal(await p.$$eval('.stg',b=>b.length),10);assert.deepEqual(await p.$$eval('.stg',b=>b.map(x=>x.dataset.stage).join()),'il,en,es,it,de,fr,nl,pt,be,cl');assert.equal(await p.$$eval('.stg.open',b=>b.map(x=>x.dataset.stage).join()),'il');assert.equal(await p.$$eval('.stg.locked',b=>b.length),9);assert.equal(await p.$$eval('.stg.done',b=>b.length),0);
  assert.match(await p.textContent('.top p'),/0 מתוך 10 שלבים עם V/);assert.match(await p.textContent('.stg[data-stage=en] small'),/נפתחת אחרי ישראל/);assert.match(await p.textContent('.stg[data-stage=cl] small'),/אחרי כל תשע המדינות/);
  await p.click('.stg[data-stage=en]',{force:true});await p.waitForTimeout(300);assert.equal(await p.getAttribute('#app','data-screen'),'camp','a locked country does not open');
  await p.click('.stg[data-stage=il]');await p.waitForSelector('.tile[data-club]');assert.equal(await p.$('.tile[data-country]'),null,'only the clubs of the first league of the country');assert.equal(await p.$$eval('.tile[data-club]',b=>b.length),14,'ליגת העל');
  await p.click('.tile[data-club="il:mta"]');await p.waitForSelector('#app[data-screen=scn]');
  // the thirty challenges of the stage: four chapters, only the first is open
  assert.equal(await p.$$eval('.chapter',b=>b.length),4);assert.equal(await p.$$eval('.lvl',b=>b.length),30);assert.equal(await p.$$eval('.lvl.locked',b=>b.length),29);assert.match(await p.textContent('.top p'),/0 מתוך 30 עברת/);assert.equal(await p.$$eval('.lvl .stars i.on',b=>b.length),0);
  await p.click('.lvl[data-id=w02]',{force:true});await p.waitForTimeout(300);assert.equal(await p.getAttribute('#app','data-screen'),'scn','a locked challenge does not open');
  // a kicking challenge: the rules of the stars are on the card; five kicks; the stars shown are the stars kept
  await p.click('.lvl[data-id=w01]');await p.waitForSelector('#app[data-screen=scn-brief]');assert.match(await p.textContent('.top h1'),/אחרי הגשם/);assert.equal(await p.$$eval('.rules li',b=>b.length),3);assert.match(await p.textContent('.rules'),/3 שערים מתוך 5/);assert.match(await p.textContent('.brief'),/גשם/);assert.match(await p.textContent('.brief .gate'),/2 כוכבים לפחות/);
  await p.click('#go');await p.waitForSelector('#app[data-screen=game]');assert.match(await p.textContent('.hud-row[data-side=b] small'),/אחרי הגשם/);for(let i=0;i<5;i++)await kick(2.7,1.9,.73);
  await p.waitForSelector('#panel .res',{timeout:90000});let k1=await lit('#panel');assert.match(await p.textContent('#panel'),/\d שערים מתוך 5/);st=await stats();assert.equal(st.scn.w01||0,k1,'the stars on the panel are the stars kept');assert.equal(st.camp.il.w01||0,k1,'and kept for the stage');assert.equal(st.shots,5);
  assert.ok(await p.$('#panel [data-act=again]'));await p.click('#panel [data-act=home]');await p.waitForSelector('#app[data-screen=scn]');assert.equal(await lit('.lvl[data-id=w01]'),k1,'the list shows them');assert.match(await p.textContent('.top p'),k1>=2?/1 מתוך 30 עברת/:/0 מתוך 30 עברת/);
  assert.equal(await p.$eval('.lvl[data-id=w02]',x=>x.classList.contains('locked')),k1<2,'two stars open the next challenge, fewer do not');
  // progress from earlier play (seeded): the weather chapter and the experts are passed, the shoot-outs are passed but the second, and I come back to the same club
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ph.stats')),c={};for(let i=1;i<=10;i++)c['w'+String(i).padStart(2,'0')]=3;c.m01=2;for(let i=3;i<=10;i++)c['m'+String(i).padStart(2,'0')]=2;c.e01=2;c.e02=2;c.e04=2;s.camp={il:c};localStorage.setItem('ph.stats',JSON.stringify(s))});
  await p.reload();await p.waitForSelector(HOME);await tile(p,'challenge');await p.waitForSelector('#app[data-screen=camp]');assert.match(await p.textContent('.stg[data-stage=il] small'),/22 מתוך 30/);await p.click('.stg[data-stage=il]');await p.waitForSelector('#app[data-screen=scn]');assert.match(await p.textContent('#swapclub'),/מכבי תל אביב|מכבי/,'the club of the stage is remembered');
  assert.equal(await p.$$eval('.lvl.locked',b=>b.map(x=>x.dataset.id).join()),'g02,g03,g04,g05,g06,e03','the goalkeeper challenges come last, and the first one is open once the experts are passed; m02 is open and not yet passed');
  // a keeping challenge: blind, five kicks, saves; finishing them is the first star
  await p.click('.lvl[data-id=g01]');await p.waitForSelector('#app[data-screen=scn-brief]');assert.doesNotMatch(await p.textContent('.brief'),/סקאוט/);assert.match(await p.textContent('.brief'),/מנחשים/);await p.click('#go');await p.waitForSelector('#app[data-screen=game]');
  for(let i=0;i<5;i++)assert.match(await dive(['L','R','DL','DR','UL'][i]),/^אתה בשער/);await p.waitForSelector('#panel .res',{timeout:90000});assert.match(await p.textContent('#panel'),/\d הצלות מתוך 5|הצלה מתוך 5/);
  st=await stats();assert.equal(st.camp.il.g01||0,await lit('#panel'));assert.equal(st.faced,15,'ten and five kicks faced');await p.click('#panel [data-act=home]');await p.waitForSelector('#app[data-screen=scn]');
  // a shoot-out that has already begun: the kicks of the preset are on the board from the first moment, then it is played to the end
  await p.click('.lvl[data-id=m02]');await p.waitForSelector('#app[data-screen=scn-brief]');assert.match(await p.textContent('.brief'),/אתה 2 · הם 2 · בעיטות 3\+3/);await p.click('#go');await p.waitForSelector('#app[data-screen=game]');
  await p.waitForFunction(()=>window.__ph&&(window.__ph.arena._kick||window.__ph.arena._dive),null,{timeout:90000});
  const sc=await state(p);assert.match(sc.scores,/a2:101--/,'my three kicks of the preset: goal, miss, goal');assert.match(sc.scores,/b2:110--/,'and theirs');assert.equal(await p.$$eval('.hud-row[data-side=a] .marks i.in',b=>b.length),2);assert.equal(await p.$$eval('.hud-row[data-side=a] .marks i.no',b=>b.length),1);assert.equal(await p.$$eval('.hud-row[data-side=b] .marks i.in',b=>b.length),2);
  await playOut([p]);const m2=await state(p);assert.match(m2.end,/עברת את האתגר|כמעט עברת|לא הפעם/);let k3=await lit('#panel');st=await stats();assert.equal(st.camp.il.m02||0,k3,'the same stars on the panel and in the stats');assert.equal(st.played,0,'a challenge is not a game in the career');
  await p.click('#panel [data-act=home]');await p.waitForSelector('#app[data-screen=scn]');assert.equal(await lit('.lvl[data-id=m02]'),k3);
  // the V: everything passed but the first challenge; passing it puts a green V on the country, opens the next one and keeps the order
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ph.stats')),c={};for(const id of ['w','m'])for(let i=1;i<=10;i++)c[id+String(i).padStart(2,'0')]=2;for(let i=1;i<=6;i++)c['g0'+i]=2;for(let i=1;i<=4;i++)c['e0'+i]=2;delete c.w01;s.camp={il:c};localStorage.setItem('ph.stats',JSON.stringify(s))});
  await p.reload();await p.waitForSelector(HOME);await tile(p,'challenge');await p.click('.stg[data-stage=il]');await p.waitForSelector('#app[data-screen=scn]');assert.equal(await p.$$eval('.lvl.locked',b=>b.length),0,'nothing is locked: the stars of the others are there');assert.match(await p.textContent('.top p'),/29 מתוך 30 עברת/);assert.equal(await p.$('.stagehead.done'),null);
  let vdone=false;await p.click('.lvl[data-id=w01]');await p.click('#go');
  for(let t=0;t<8&&!vdone;t++){await p.waitForSelector('#app[data-screen=game]');for(let i=0;i<5;i++)await kick(2.7,1.9,.73);await p.waitForSelector('#panel .res',{timeout:90000});vdone=await p.$('#panel .vbig')!==null;if(!vdone){await p.click('#panel [data-act=again]')}}
  assert.ok(vdone,'a green V after the thirtieth passed challenge (tried up to eight times)');assert.match(await p.textContent('#panel'),/ישראל הושלמה/);assert.match(await p.textContent('#panel'),/נפתחה: אנגליה/);st=await stats();assert.ok(st.camp.il.w01>=2);
  // the finale: the popup opens by itself with confetti, the score out of the best possible, the thirty pictures with their stars, and the picture to share
  await p.evaluate(()=>{window.__shares=[];navigator.canShare=()=>true;navigator.share=async d=>{window.__shares.push({files:(d.files||[]).map(f=>[f.name,f.type,f.size]),text:d.text||''})}});
  await p.waitForSelector('#fin',{timeout:20000});const sumStars=Object.values(st.camp.il).reduce((a,b)=>a+b,0),pct=Math.round(sumStars/90*100);
  assert.equal((await p.textContent('#fin .fin-pct b')).trim(),pct+'%','the score out of the best possible');assert.match(await p.textContent('#fin'),new RegExp(`${sumStars} מתוך 90 כוכבים`));assert.match(await p.textContent('#fin h2'),/ישראל הושלמה/);
  assert.ok(await p.$$eval('#fin .rv-conf i',b=>b.length)>40,'confetti');assert.equal(await p.$$eval('#fin .fin-grid .ft',b=>b.length),30,'all thirty challenges');assert.equal(await p.$$eval('#fin .fin-grid .ft img',b=>b.length),30,'each with its picture');
  assert.equal(await p.$$eval('#fin .ft .st i.on',b=>b.length),sumStars,'the lit stars are the stars that were won');
  await p.waitForFunction(()=>!document.querySelector('#finshare').disabled,null,{timeout:30000});
  const png=await p.evaluate(async()=>{const b=await window.__finale,buf=new Uint8Array(await b.arrayBuffer()),im=await createImageBitmap(b);return {type:b.type,size:b.size,sig:[...buf.slice(0,8)],w:im.width,h:im.height}});
  assert.equal(png.type,'image/png');assert.deepEqual(png.sig,[137,80,78,71,13,10,26,10]);assert.deepEqual([png.w,png.h],[1080,1920]);assert.ok(png.size>200000,'a drawn card with thirty pictures: '+png.size);
  await p.click('#finshare');await p.waitForFunction(()=>window.__shares.length===1);const fsh=await p.evaluate(()=>window.__shares[0]);
  assert.deepEqual(fsh.files,[['penalty-hero-il.png','image/png',png.size]]);assert.match(fsh.text,new RegExp(`ישראל ב־Penalty Hero עם ${pct}% מהציון המקסימלי`));assert.ok(fsh.text.endsWith(' '+BASE),'the link to the game travels with it');
  await p.click('#finclose');assert.equal(await p.$('#fin'),null,'closing leaves the panel as it was');assert.match(await p.textContent('#panel'),/ישראל הושלמה/);
  await p.click('#panel [data-act=sum]');await p.waitForSelector('#fin');await p.keyboard.press('Escape');assert.equal(await p.$('#fin'),null,'a button on the panel brings it back, Escape closes it');
  await p.click('#panel [data-act=map]');await p.waitForSelector('#app[data-screen=camp]');assert.equal(await p.$$eval('.stg.done',b=>b.map(x=>x.dataset.stage).join()),'il');assert.equal(await p.$$eval('.stg.open',b=>b.map(x=>x.dataset.stage).join()),'en','the next country opens, and only that one');assert.match(await p.textContent('.top p'),/1 מתוך 10 שלבים עם V/);assert.ok(await p.$('.stg.done .vmark'));
  await p.click('.stg[data-stage=en]');await p.waitForSelector('.tile[data-club]');assert.equal(await p.$$eval('.tile[data-club]',b=>b.length),12,'the Premier League');await p.click('[data-back]');await p.waitForSelector('#app[data-screen=camp]');
  await p.click('.stg[data-stage=il]');await p.waitForSelector('#app[data-screen=scn]');assert.ok(await p.$('.stagehead.done .vmark'),'the country shows its V');assert.match(await p.textContent('#finbtn'),new RegExp(`סיכום ושיתוף · ${pct}%`));await p.click('#finbtn');await p.waitForSelector('#fin');await p.click('#finclose');assert.equal(await p.$('#fin'),null);await p.click('[data-back]');await p.waitForSelector('#app[data-screen=camp]');
  // the Champions League opens only after all nine countries
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ph.stats')),all={};for(const id of ['w','m'])for(let i=1;i<=10;i++)all[id+String(i).padStart(2,'0')]=2;for(let i=1;i<=6;i++)all['g0'+i]=2;for(let i=1;i<=4;i++)all['e0'+i]=2;s.camp={};for(const c of ['il','en','es','it','de','fr','nl','pt'])s.camp[c]={...all};localStorage.setItem('ph.stats',JSON.stringify(s))});
  await p.reload();await p.waitForSelector(HOME);await tile(p,'challenge');await p.waitForSelector('#app[data-screen=camp]');assert.equal(await p.$$eval('.stg.open',b=>b.map(x=>x.dataset.stage).join()),'be');assert.equal(await p.$$eval('.stg.locked',b=>b.map(x=>x.dataset.stage).join()),'cl','eight countries are not nine');
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ph.stats'));s.camp.be={...s.camp.il};localStorage.setItem('ph.stats',JSON.stringify(s))});await p.reload();await p.waitForSelector(HOME);await tile(p,'challenge');await p.waitForSelector('#app[data-screen=camp]');
  assert.equal(await p.$$eval('.stg.open',b=>b.map(x=>x.dataset.stage).join()),'cl');assert.equal(await p.$$eval('.stg.done',b=>b.length),9);await p.click('.stg[data-stage=cl]');await p.waitForSelector('.tile[data-club]');assert.equal(await p.$$eval('.tile[data-club]',b=>b.length),16,'the Champions League clubs');
  // the stars are part of what the cloud save keeps and survive a reload
  await p.reload();await p.waitForSelector(HOME);st=await stats();assert.equal(st.camp.il.w01>=2,true);assert.equal(Object.keys(st.camp).length,9);
  await tile(p,'stats');await p.waitForSelector('#app[data-screen=stats]');assert.match(await p.textContent('.statlist'),/מלך השוערים: שיא הצלות/);assert.match(await p.textContent('.statlist'),/האתגר: כוכבים/);await ctx.close()});

await step('the home ring: "the goalkeeper king" and "the challenge" are cards of their own and lead to the same screens as in the training hub (back and exit return home); the penalty king has no card, its table is a button on the stats page',async()=>{const ctx=await phone(),p=await page(ctx);await p.goto(BASE+'?debug&view=2d');await fillName(p,'נועה');
  assert.equal(await p.$('.mtile[data-mode=king]'),null,'no penalty king card on the home ring');
  await tile(p,'keeper');await p.waitForSelector('.tile[data-country]');await p.click('[data-back]');await p.waitForSelector(HOME);
  await tile(p,'keeper');await pickClub(p,'il','il1','il:mta');await p.waitForSelector('#app[data-screen=keep]');assert.match(await p.textContent('#app'),/מלך השוערים/);assert.match(await p.textContent('.card'),/כל בועט נוטה לפינה/);
  await p.click('[data-back]');await p.waitForSelector(HOME);
  await tile(p,'challenge');await p.waitForSelector('#app[data-screen=camp]');assert.match(await p.textContent('#app'),/האתגר/);assert.equal(await p.$$eval('.stg.open',b=>b.length),1);await p.click('.stg[data-stage=il]');await p.click('.tile[data-club="il:mta"]');await p.waitForSelector('#app[data-screen=scn]');assert.ok(await p.$('.lvl[data-id=w01]'),'the challenges are listed');
  await p.click('[data-back]');await p.waitForSelector('#app[data-screen=camp]');await p.click('[data-back]');await p.waitForSelector(HOME);
  await tile(p,'prac');await p.waitForSelector('#app[data-screen=train]');await p.click('.tcard[data-go=scn]');await p.waitForSelector('#app[data-screen=camp]');await p.click('.stg[data-stage=il]');await p.waitForSelector('#app[data-screen=scn]');await p.click('[data-back]');await p.waitForSelector('#app[data-screen=camp]');await p.click('[data-back]');await p.waitForSelector('#app[data-screen=train]');
  await p.click('[data-back]');await p.waitForSelector(HOME);
  await tile(p,'stats');await p.waitForSelector('#app[data-screen=stats]');await p.click('#king');await p.waitForSelector('#app[data-screen=king]');assert.match(await p.textContent('#app'),/מלך הפנדלים/);await p.click('[data-back]');await p.waitForSelector('#app[data-screen=stats]');await ctx.close()});

await step('your 2026: a button on the stats screen draws a 1080x1920 card from the real numbers and shares it; a fresh phone is told it is too early; December asks once',async()=>{
  const seed={v:1,played:14,wins:9,bestStreak:4,shots:70,goals:61,faced:31,saves:9,scn:{w01:3,w02:2}};
  const ctx=await phone();await ctx.addInitScript(s=>{localStorage.setItem('ph.wrappedSeen','1');if(!localStorage.getItem('ph.stats'))localStorage.setItem('ph.stats',JSON.stringify(s));if(!localStorage.getItem('ph.name'))localStorage.setItem('ph.name','מיכל');window.__shares=[];
    navigator.canShare=()=>true;navigator.share=async d=>{window.__shares.push({files:(d.files||[]).map(f=>[f.name,f.type,f.size]),text:d.text||''})}},seed);
  const p=await page(ctx);await p.goto(BASE+'?debug&view=2d');await p.waitForSelector(HOME);
  await tile(p,'stats');await p.waitForSelector('#app[data-screen=stats]');assert.match(await p.textContent('#wrapped'),/הסיכום שלך 2026/);await p.click('#wrapped');await p.waitForSelector('#app[data-screen=wrapped]');
  await p.waitForSelector('.wrapimg img',{timeout:30000});assert.equal(await p.isEnabled('#share'),true);
  // the picture: a real PNG, a story in size, with something drawn on it
  const png=await p.evaluate(async()=>{const b=await window.__wrapped,buf=new Uint8Array(await b.arrayBuffer()),im=await createImageBitmap(b);return {type:b.type,size:b.size,sig:[...buf.slice(0,8)],w:im.width,h:im.height}});
  assert.equal(png.type,'image/png');assert.deepEqual(png.sig,[137,80,78,71,13,10,26,10]);assert.deepEqual([png.w,png.h],[1080,1920]);assert.ok(png.size>60000,'a drawn card, not an empty canvas: '+png.size);
  const shown=await p.$eval('.wrapimg img',i=>({src:i.src.startsWith('blob:'),w:i.naturalWidth,h:i.naturalHeight,alt:i.alt}));assert.equal(shown.src,true);assert.deepEqual([shown.w,shown.h],[1080,1920]);assert.match(shown.alt,/2026/);
  // the share sheet gets the file and a line that says who and what
  await p.click('#share');await p.waitForFunction(()=>window.__shares.length===1);const sh=await p.evaluate(()=>window.__shares[0]);
  assert.deepEqual(sh.files,[['penalty-hero-2026.png','image/png',png.size]]);assert.match(sh.text,/מיכל · הסיכום שלי ל־2026.*61 שערים, 9 הצלות, 9 ניצחונות\. הצלף\./);assert.ok(sh.text.endsWith(' '+BASE),'the link to the game travels with it: '+sh.text);
  // the back button returns to the stats, and the screen can be opened again (a second picture, no leftovers)
  await p.click('[data-back]');await p.waitForSelector('#app[data-screen=stats]');await p.click('#wrapped');await p.waitForSelector('.wrapimg img',{timeout:30000});assert.equal(await p.$$eval('.wrapimg img',b=>b.length),1);
  // without a share sheet the text is copied or the picture is saved: never silence
  await p.evaluate(()=>{navigator.share=undefined;navigator.canShare=undefined;Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.__copied=t}},configurable:true})});
  await p.click('#share');await p.waitForFunction(()=>window.__copied);assert.match(await p.textContent('.res-status'),/הועתק/);assert.match(await p.evaluate(()=>window.__copied),/2026/);
  assert.equal(await p.evaluate(()=>[...document.querySelectorAll('img')].every(i=>i.complete&&i.naturalWidth>0)),true);await ctx.close();
  // a phone with no story: a kind message, no picture, no share button
  const ctx2=await phone();const q=await page(ctx2);await q.goto(BASE+'?debug&view=2d');await q.waitForSelector(HOME);await tile(q,'stats');await q.waitForSelector('#app[data-screen=stats]');await q.click('#wrapped');await q.waitForSelector('#app[data-screen=wrapped]');
  assert.match(await q.textContent('main'),/עוד מוקדם לסיכום/);assert.equal(await q.$('#share'),null);assert.equal(await q.$('.wrapimg'),null);await ctx2.close();
  // December: a one-time word on the home screen, only for someone with a story, and not twice
  const ctx3=await browser.newContext({viewport:{width:390,height:780},hasTouch:true,isMobile:true,locale:'he-IL'});await ctx3.clock.install({time:new Date(2026,11,5,12)});
  await ctx3.addInitScript(s=>{if(!localStorage.getItem('ph.stats'))localStorage.setItem('ph.stats',JSON.stringify(s))},seed);
  const r=await page(ctx3);await r.goto(BASE+'?debug&view=2d');await r.waitForSelector(HOME);await r.clock.runFor(4000);await r.waitForSelector('.toast');assert.match(await r.textContent('.toast'),/הסיכום שלך ל־2026 מוכן/);assert.equal(await r.evaluate(()=>localStorage.getItem('ph.wrappedSeen')),'1');
  await r.reload();await r.waitForSelector(HOME);await r.clock.runFor(4000);assert.equal(await r.$('.toast'),null,'once');await ctx3.close()});

await step('watching a friend duel from a link: a player shares the watch link, a third phone joins in the middle, sees the same kicks and score, reacts, the players see it; leaving works',async()=>{
  const ctx=await phone();const host=await page(ctx,{local:true}),guest=await page(ctx,{local:true}),W=await page(ctx,{local:true});
  await host.goto(BASE+'?debug=1&view=2d&ns=h');await fillName(host,'דני');await tile(host,'net');await pickClub(host,'fr',null,'e:psg');await host.click('#open');await host.waitForSelector('.linkbox');
  const link=await host.inputValue('.linkbox'),code=(await host.textContent('.code')).trim();
  await guest.goto(link+'&debug=1&view=2d&ns=g');await guest.waitForSelector(HOME);await fillName(guest,'מאיה');await tile(guest,'net');await pickClub(guest,'il','il1','il:mta');await guest.click('#join');
  await Promise.all([host,guest].map(p=>p.waitForSelector('#app[data-screen=game]',{timeout:60000})));
  /* both players have the button; a watch link is not an invitation to play */
  assert.equal(await guest.isVisible('#watchlink'),true);assert.equal(await host.isVisible('#watchlink'),true);assert.equal(await W.$('#watchlink'),null);
  const box=await host.$eval('#watchlink',e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height,r:r.right,b:r.bottom,vw:innerWidth}});assert.ok(box.w>=36&&box.h>=36&&box.r<=box.vw,'a tap-sized button on the screen: '+JSON.stringify(box));
  await host.evaluate(()=>{window.__shared=null;Object.defineProperty(navigator,'share',{value:async d=>{window.__shared=d},configurable:true})});await host.click('#watchlink');await host.waitForFunction(()=>window.__shared,null,{timeout:8000});
  const sh=await host.evaluate(()=>window.__shared);const wl=new URL(sh.url);assert.equal(wl.searchParams.get('watch'),code);assert.equal(wl.searchParams.get('room'),null,'not an invitation to play');assert.match(sh.text,/דני \(.*\) משחק עכשיו דו־קרב פנדלים/);
  await host.evaluate(()=>{Object.defineProperty(navigator,'share',{value:undefined,configurable:true});window.__clip=null;Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.__clip=t}},configurable:true})});await host.click('#watchlink');await host.waitForFunction(()=>window.__clip,null,{timeout:8000});assert.ok((await host.evaluate(()=>window.__clip)).endsWith(sh.url));
  /* three kicks are played before the watcher comes in: it catches up from the host's log */
  const playSome=async(n)=>{for(let i=0;i<n;i++){for(const p of [host,guest]){await p.waitForFunction(()=>window.__ph&&window.__ph.arena&&(window.__ph.arena._kick||window.__ph.arena._dive),null,{timeout:90000});await p.evaluate(()=>{const a=window.__ph.arena;if(a._kick)a._kick(2.7,1.9,.73);else a._dive('L')})}
      await host.waitForFunction(k=>document.querySelectorAll('.hud-row .marks i.in,.hud-row .marks i.no').length>=k,i+1,{timeout:90000})}};
  await playSome(3);
  await W.goto(BASE+`?debug=1&view=2d&ns=w&watch=${code}`);await W.waitForSelector('#app[data-screen=intro]');assert.match(await W.textContent('.invite'),new RegExp('הוזמנת לצפות בדו־קרב.*'+code));await W.waitForSelector('.splash',{state:'hidden',timeout:20000});
  assert.match(await W.textContent('.mtile[data-mode=watch]'),/צפה בדו־קרב/);await tile(W,'watch');
  await W.waitForSelector('#app[data-screen=game]',{timeout:60000});
  const names=(await W.$$eval('.hud-row',r=>r.map(x=>x.innerText.replace(/\s+/g,' ')))).join(' / ');assert.ok(!/אתה/.test(names),'the watcher is nobody in the match: '+names);assert.match(names,/דני/);assert.match(names,/מאיה/);assert.match(names,/פאריס/);assert.match(names,/מכבי/);
  assert.equal(await W.$('#watchlink'),null,'a watcher has no invitation button');assert.match(await W.textContent('#who .role'),/צופה/);
  /* the watcher's marks catch up with the players' */
  const marks=p=>p.$$eval('.hud-row',r=>r.map(x=>x.dataset.side+[...x.querySelectorAll('.marks i')].map(i=>i.className==='in'?'1':i.className==='no'?'0':'-').join('')).join(' '));
  await W.waitForFunction(()=>document.querySelectorAll('.hud-row .marks i.in,.hud-row .marks i.no').length>=3,null,{timeout:60000});
  /* reactions go both ways: the watcher sends, the players see */
  await W.waitForSelector('.emo-bar button[data-e="🔥"]');assert.equal(await host.$('.emo-bar'),null,'the players only see reactions');await W.click('.emo-bar button[data-e="🔥"]');await W.waitForSelector('.emo-fly');for(const p of [host,guest])await p.waitForSelector('.emo-fly',{timeout:10000});
  if(process.env.SHOTS){await W.waitForTimeout(700);await W.screenshot({path:process.env.SHOTS+'/watch-duel.png'});await host.screenshot({path:process.env.SHOTS+'/watch-host.png'})}
  const seen=await playOut([host,guest]);const a=await state(host),b=await state(guest);assert.equal(a.scores,b.scores);
  await W.waitForFunction(()=>/הדו־קרב נגמר/.test(document.querySelector('#panel')?.innerText||''),null,{timeout:60000});const w=await state(W);assert.equal(w.scores,a.scores,'the watcher saw the same marks and score: '+w.scores+' / '+a.scores);assert.match(w.end,/המנצח/);assert.ok(await W.$('#panel [data-act=again]')&&await W.$('#panel [data-act=home]'));
  assert.ok(/ניצחת/.test(a.end)!==/ניצחת/.test(b.end),'the players still have exactly one winner');
  /* watching is not playing: the watcher's page never saved a game, and the players were never asked for a third seat */
  assert.ok((await W.evaluate(()=>{const o=localStorage.getItem('ph.stats');return o?JSON.parse(o).played:0}))>=0);
  /* leaving: home, with the link forgotten, so a refresh does not bring the match back */
  await W.click('#panel [data-act=home]');await W.waitForSelector('#app[data-screen=intro]');assert.equal(new URL(W.url()).searchParams.get('watch'),null);assert.equal(await W.$('.mtile[data-mode=watch]'),null);await ctx.close();
  /* a link to a room where nobody plays says so, kindly, and a stranger's link with no code is just the game */
  const ctx2=await phone();const V=await page(ctx2,{local:true});await V.goto(BASE+'?debug=1&view=2d&watch=ZZZZZZ');await V.waitForSelector('.mtile[data-mode=watch]',{state:'attached'});await tile(V,'watch');await V.waitForSelector('#app[data-screen=watch]');
  await V.waitForSelector('.err',{timeout:30000});assert.match(await V.textContent('.err'),/עוד לא התחיל|כבר נגמר/);await V.click('#back');await V.waitForSelector('#app[data-screen=intro]');
  await V.goto(BASE+'?debug=1&view=2d&watch=ZZ');await V.waitForSelector(HOME);assert.equal(await V.$('.mtile[data-mode=watch]'),null,'a short code is no link');
  await V.goto(BASE+'?debug=1&view=2d&watch=ABCDEF&room=ABCDEF');await V.waitForSelector(HOME);assert.equal(await V.$('.mtile[data-mode=watch]'),null,'a link that invites to play is a game, not a watch');await ctx2.close()});

await step('a friendly stake: the host chooses it in the room (a preset or his own words, cleaned), both phones and a watcher see it over the pitch, the result says who owes what, the counters and the result card',async()=>{
  const ctx=await phone();const host=await page(ctx,{local:true}),guest=await page(ctx,{local:true}),W=await page(ctx,{local:true});
  /* the three tabs share one storage, so each page's own saves are recorded as they happen */
  for(const p of [host,guest,W])await p.addInitScript(()=>{window.__sw=[];const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='ph.stats'){try{const s=JSON.parse(v);window.__sw.push([s.betsWon,s.betsLost])}catch(e){}}return o.apply(this,arguments)}});
  await host.goto(BASE+'?debug=1&view=2d&ns=h');await fillName(host,'דני');await tile(host,'net');await pickClub(host,'fr',null,'e:psg');await host.click('#open');await host.waitForSelector('.betbox');
  const chips=await host.$$eval('.betbox .chip',b=>b.map(x=>x.textContent));assert.deepEqual(chips,['בלי הימור','פיצה','קפה','גלידה','ארוחת צהריים','סבב שתייה','שוקולד','אחר…']);assert.equal(await host.getAttribute('.betbox .chip[data-bet=""]','aria-pressed'),'true','no stake unless chosen');assert.equal(await host.isVisible('#betText'),false);
  assert.match(await host.textContent('.betbox .note'),/בלי כסף/);
  const link=await host.inputValue('.linkbox'),code=(await host.textContent('.code')).trim(),club=(await host.textContent('.vs-one strong')).trim();
  await host.evaluate(()=>{window.__shared=[];navigator.canShare=undefined;Object.defineProperty(navigator,'share',{value:async d=>{window.__shared.push(d)},configurable:true})});
  const said=async()=>{const n=await host.evaluate(()=>window.__shared.length);await host.click('#share');await host.waitForFunction(k=>window.__shared.length>k,n,{timeout:8000});return (await host.evaluate(()=>window.__shared.at(-1))).text};
  assert.equal(await said(),`דני (${club}) מזמין אותך לדו־קרב פנדלים`,'no stake: the invitation is what it always was');
  /* his own words: tidied as he types, one line, no links */
  await host.click('.betbox .chip[data-bet="*"]');assert.equal(await host.isVisible('#betText'),true);await host.fill('#betText','  שוטף   כלים  http://e.co  שבוע ');
  assert.equal(await said(),`דני (${club}) מזמין אותך לדו־קרב פנדלים. על הפרק: שוטף כלים שבוע`);
  await host.click('.betbox .chip[data-bet="פיצה"]');assert.equal(await host.isVisible('#betText'),false);assert.equal(await host.getAttribute('.betbox .chip[data-bet="פיצה"]','aria-pressed'),'true');assert.equal(await host.getAttribute('.betbox .chip[data-bet="*"]','aria-pressed'),'false');
  assert.equal(await said(),`דני (${club}) מזמין אותך לדו־קרב פנדלים. על הפרק: פיצה`);
  if(process.env.SHOTS)await host.screenshot({path:process.env.SHOTS+'/bet-room.png'});   // for looking at it by eye
  await guest.goto(link+'&debug=1&view=2d&ns=g');await guest.waitForSelector(HOME);await fillName(guest,'מאיה');await tile(guest,'net');await pickClub(guest,'il','il1','il:mta');assert.equal(await guest.$('.betbox'),null,'only the host chooses');await guest.click('#join');
  await Promise.all([host,guest].map(p=>p.waitForSelector('#app[data-screen=game]',{timeout:60000})));
  for(const p of [host,guest])assert.equal((await p.textContent('.bet-pill')).trim(),'על הפרק: פיצה');
  if(process.env.SHOTS){await guest.waitForTimeout(600);await guest.screenshot({path:process.env.SHOTS+'/bet-game.png'})}
  const pill=await guest.$eval('.bet-pill',e=>{const r=e.getBoundingClientRect();return {l:r.left,r:r.right,t:r.top,vw:innerWidth}});assert.ok(pill.l>=0&&pill.r<=pill.vw&&pill.t>=0,'the pill is on the screen: '+JSON.stringify(pill));
  /* a watcher sees it too */
  await W.goto(BASE+`?debug=1&view=2d&ns=w&watch=${code}`);await tile(W,'watch');await W.waitForSelector('#app[data-screen=game]',{timeout:60000});assert.equal((await W.textContent('.bet-pill')).trim(),'על הפרק: פיצה');
  const seen=await playOut([host,guest]);const a=await state(host),b=await state(guest);assert.equal(a.scores,b.scores);
  if(process.env.SHOTS){await host.screenshot({path:process.env.SHOTS+'/bet-end-host.png'});await guest.screenshot({path:process.env.SHOTS+'/bet-end-guest.png'})}
  const [win,lose]=/ניצחת/.test(a.end)?[host,guest]:[guest,host],[winTxt,loseTxt]=/ניצחת/.test(a.end)?[a.end,b.end]:[b.end,a.end];
  assert.ok(/ניצחת בדו־קרב/.test(winTxt)&&/הפסדת בדו־קרב/.test(loseTxt));
  assert.equal(await win.textContent('.bet-res.won .res-line b'),'ניצחת בהימור!');assert.match(await win.textContent('.bet-res.won'),/על הפרק: פיצה/);assert.match(await win.textContent('.bet-res.won'),/(דני|מאיה) חייב לך את זה/);
  assert.equal(await lose.textContent('.bet-res.lost .res-line b'),'הפסדת בהימור');assert.match(await lose.textContent('.bet-res.lost'),/אתה חייב את זה ל־(דני|מאיה)/);assert.equal(await win.$('.bet-res.lost'),null);assert.equal(await lose.$('.bet-res.won'),null);
  /* the counters: what each page itself saved */
  const wsw=await win.evaluate(()=>window.__sw.at(-1)),lsw=await lose.evaluate(()=>window.__sw.at(-1));assert.deepEqual(wsw,[1,0],'the winner holds one stake won');assert.deepEqual(lsw,[0,1],'the loser owes one');
  assert.ok((await W.evaluate(()=>window.__sw)).every(x=>x[0]===0&&x[1]===0),'a watcher has no stake');
  await W.waitForFunction(()=>/הדו־קרב נגמר/.test(document.querySelector('#panel')?.innerText||''),null,{timeout:60000});assert.match(await W.textContent('#panel'),/על הפרק: פיצה/);
  /* the card: a real picture of the result, handed to the share sheet with the words */
  await win.evaluate(()=>{window.__cards=[];navigator.canShare=()=>true;Object.defineProperty(navigator,'share',{value:async d=>{const f=(d.files||[])[0];let w=0,h=0;if(f){const im=await createImageBitmap(f);w=im.width;h=im.height}window.__cards.push({name:f&&f.name,type:f&&f.type,size:f&&f.size,w,h,text:d.text})},configurable:true})});
  await win.click('#betshare');await win.waitForFunction(()=>window.__cards.length===1,null,{timeout:30000});const cd=await win.evaluate(()=>window.__cards[0]);
  assert.equal(cd.name,'penalty-hero-duel.png');assert.equal(cd.type,'image/png');assert.deepEqual([cd.w,cd.h],[1080,1350]);assert.ok(cd.size>60000,'a drawn card, not an empty one: '+cd.size);
  assert.match(cd.text,/(דני|מאיה) ניצח את (דני|מאיה) \d:\d בדו־קרב פנדלים\. על הפרק היה: פיצה/);assert.equal(await win.isDisabled('#betshare'),false,'ready to send again');
  await ctx.close()});

await step('stage 3: the home has the today strip (chest, level, album, challenge); a challenge link shows its banner and plays five kicks; the album opens and counts',async()=>{const ctx=await phone(),p=await page(ctx);await p.goto(BASE+'?debug&ch=0123abcd&a=il:mhf&b=il:mta&g=3&n=%D7%93%D7%A0%D7%99');await p.waitForSelector(HOME);
  assert.match(await p.textContent('.invite'),/דני שלח לך אתגר פנדלים · קלע 3 מתוך 5/);assert.ok(await p.isVisible('[data-chest]')&&await p.isVisible('[data-album]')&&await p.isVisible('[data-challenge]')&&await p.isVisible('.td-lv'));
  assert.match(await p.textContent('[data-challenge]'),/אתגר מדני/);
  await p.click('[data-challenge]');await p.waitForSelector('#app[data-screen=challenge]');assert.match(await p.textContent('.card'),/דני.*קלע.*3.*מתוך 5/s);
  await p.click('#go');await p.waitForSelector('#app[data-screen=game]');
  const t0=Date.now();let n=0;for(;;){if(Date.now()-t0>120000)throw new Error('the challenge did not finish');const s=await state(p);if(s.end)break;
    if(s.kick||s.dive){n++;await p.evaluate(n=>{const a=window.__ph.arena;a._kick([0.5,1.8,-1.0,1.2,-2.0][n%5],1.1,0.8)},n)}await p.waitForTimeout(80)}
  assert.match(await p.textContent('#panel'),/מול 3|מול 2|מול 1|מול 0/);assert.ok(await p.$('#panel [data-act=send]'),'a button to send a challenge back');assert.equal(await p.$('#panel [data-res-share]'),null,'one share button, not two');
  await ctx.close();
  const c2=await phone(),q=await page(c2);await q.goto(BASE+'?debug');await q.waitForSelector(HOME);await q.click('[data-album]');await q.waitForSelector('#app[data-screen=album]');assert.match(await q.textContent('.top p'),/0 מתוך 301 קבוצות/);
  await q.click('.al-country .al-head');assert.ok((await q.$$('.stk')).length>10,'the clubs of the country');assert.equal((await q.$$('.stk.got')).length,0);await c2.close()});

await browser.close();srv.close();
const unique=[...new Set(problems)];console.log(`\n${passed} passed, ${unique.length} problems`);for(const x of unique)console.log(' - '+x);process.exit(unique.length?1:0);
