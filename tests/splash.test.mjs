import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {wantsSplash,runSplash,SPLASH_KEY,SPLASH_MS,SPLASH_CAP,SPLASH_BG} from '../src/ui/splash.js';

test('the film plays on a plain launch, once per session, never under the automated tests',()=>{
  assert.equal(wantsSplash({search:''}),true);
  assert.equal(wantsSplash({search:'?cup=X&at=1'}),true,'an invitation link still opens with the film');
  assert.equal(wantsSplash({search:'',seen:true}),false);
  assert.equal(wantsSplash({search:'',reduced:true}),false,'reduced motion skips it');
  assert.equal(wantsSplash({search:'?debug=1&view=2d'}),false);
  assert.equal(wantsSplash({search:'?debug=1&splash=1'}),true,'the tests can ask for it');
  assert.equal(wantsSplash({search:'?nosplash'}),false);
});

test('the rule inlined in index.html (before the first paint) agrees with wantsSplash',()=>{
  const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const code=html.match(/<script>\s*\/\*[^*]*\*\/([\s\S]*?)<\/script>/)[1];
  for(const search of ['','?cup=X','?debug=1','?debug=1&splash=1','?nosplash','?x=nosplash']){
    for(const seen of [false,true])for(const reduced of [false,true]){
      const cls=new Set(),meta={content:'#0b1016',dataset:{}};
      const ctx={location:{search},sessionStorage:{getItem:()=>seen?'1':null},matchMedia:()=>({matches:reduced}),document:{documentElement:{classList:{add:c=>cls.add(c)}},querySelector:()=>meta}};
      vm.runInNewContext(code,ctx);
      assert.equal(cls.has('splash-on'),wantsSplash({search,seen,reduced}),`${search} seen=${seen} reduced=${reduced}`);
      if(cls.has('splash-on'))assert.equal(meta.dataset.was,'#0b1016','the status-bar colour is remembered to be restored');
    }}
});

/* a tiny stand-in for the page: just enough DOM and a clock we can step */
function rig({play='ok',on=true}={}){
  const cls=new Set(on?['splash-on']:[]),timers=[];let now=0,removed=false;const listeners={},vl={};
  const video={loop:true,muted:false,paused:false,poster:'first',dataset:{final:'assets/end.webp'},pause(){this.paused=true},addEventListener:(k,f)=>vl[k]=f,play:()=>play==='ok'?Promise.resolve():play==='reject'?Promise.reject(new Error('blocked')):undefined};
  const anim={playState:'running',paused:0,played:0,finished:0,pause(){this.playState='paused';this.paused++},play(){this.playState='running';this.played++},finish(){this.playState='finished';this.finished++}};
  const fill={animate:(frames,opts)=>{fill.opts=opts;return anim}},msg={textContent:''},track={v:null,setAttribute(k,x){if(k==='aria-valuenow')this.v=x}};
  const parts={video,'.sp-fill':fill,'.sp-msg':msg,'.sp-track':track};
  const el={classList:{add:c=>cls.add('el:'+c),has:c=>cls.has('el:'+c)},addEventListener:(k,f)=>listeners[k]=f,querySelector:q=>parts[q==='video'?'video':q]||null,remove:()=>{removed=true}};
  const meta={content:'#F4EBDD',dataset:{was:'#0b1016'}};
  const doc={documentElement:{classList:{contains:c=>cls.has(c),remove:c=>cls.delete(c)}},querySelector:()=>meta};
  const win={setTimeout:(fn,t)=>{timers.push({fn,at:now+t,id:timers.length+1,live:true});return timers.length},clearTimeout:id=>{const t=timers[id-1];if(t)t.live=false}};
  const store={};const storage={setItem:(k,v)=>store[k]=v};
  const advance=ms=>{const end=now+ms;for(;;){const next=timers.filter(t=>t.live&&t.at<=end).sort((a,b)=>a.at-b.at)[0];if(!next)break;now=next.at;next.live=false;next.fn()}now=end};
  return {el,doc,win,storage,store,video,vl,listeners,cls,meta,advance,anim,fill,msg,track,get removed(){return removed}};
}
const flush=()=>new Promise(r=>setImmediate(r));

test('five seconds in all: the line runs 0 to 100% over five seconds, then the film fades, marks the session and returns the status-bar colour',async()=>{
  const r=rig();const s=runSplash(r.el,{...r,ready:Promise.resolve('ok')});await flush();
  assert.equal(r.fill.opts.duration,SPLASH_MS);assert.equal(r.fill.opts.easing,'linear');assert.equal(r.video.loop,false);assert.equal(r.video.muted,true);
  r.advance(SPLASH_MS-200);assert.equal(r.el.classList.has('out'),false,'not a moment before the five seconds are over');
  r.advance(200);assert.equal(r.track.v,'100');r.advance(200);assert.ok(r.el.classList.has('out'),'it fades');
  r.advance(600);assert.equal(r.removed,true);assert.equal(r.cls.has('splash-on'),false);assert.equal(r.store[SPLASH_KEY],'1');assert.equal(r.meta.content,'#0b1016');await s.done;
});

test('a slow catalogue: the line waits at 90% and says so; it fills only when the game is truly ready',async()=>{
  const r=rig();let ok;const ready=new Promise(res=>ok=res);runSplash(r.el,{...r,ready});await flush();
  r.advance(SPLASH_MS*.9+10);assert.equal(r.anim.playState,'paused');assert.match(r.msg.textContent,/טוען/);
  r.advance(SPLASH_MS);assert.equal(r.el.classList.has('out'),false,'five seconds are over but the game is not: no false 100%');assert.notEqual(r.track.v,'100');
  ok('ok');await flush();assert.equal(r.track.v,'100');assert.equal(r.msg.textContent,'');assert.equal(r.anim.finished,1);r.advance(250);assert.ok(r.el.classList.has('out'));r.advance(600);assert.equal(r.removed,true);
});

test('a failed load: the film steps aside at once, onto the game\'s own error screen',async()=>{
  const r=rig();runSplash(r.el,{...r,ready:Promise.resolve('error')});await flush();assert.ok(r.el.classList.has('out'));r.advance(600);assert.equal(r.removed,true);assert.equal(r.store[SPLASH_KEY],'1');
});

test('a hanging connection ends the film after the cap so the real loading screen can show',()=>{
  const r=rig();runSplash(r.el,{...r,ready:new Promise(()=>{})});r.advance(SPLASH_CAP-1);assert.equal(r.el.classList.has('out'),false);r.advance(2);assert.ok(r.el.classList.has('out'));
});

test('a tap skips it at once (a click, so the tap is not also a press on the button underneath)',async()=>{
  const r=rig();const s=runSplash(r.el,{...r,ready:Promise.resolve('ok')});r.advance(1200);assert.equal(r.removed,false);
  assert.equal(r.listeners.pointerdown,undefined,'not on pointerdown: that tap would also press the button underneath');r.listeners.click();r.advance(600);assert.equal(r.removed,true);await s.done;
});

test('when autoplay is refused the still, front-facing crest is shown and the five seconds still count',async()=>{
  const r=rig({play:'reject'});runSplash(r.el,{...r,ready:Promise.resolve('ok')});await flush();assert.equal(r.video.poster,'assets/end.webp');
  r.advance(SPLASH_MS-100);assert.equal(r.el.classList.has('out'),false);r.advance(400);assert.ok(r.el.classList.has('out'));
});

test('finishing twice does nothing the second time; no film, no work',async()=>{
  const r=rig();const s=runSplash(r.el,{...r,ready:Promise.resolve('ok')});s.finish();s.finish();r.advance(600);assert.equal(r.removed,true);
  const off=rig({on:false});const n=runSplash(off.el,{...off});await n.done;assert.equal(off.removed,false);assert.equal(off.el.classList.has('out'),false);
});

test('the film is in the project: five seconds, no sound track, cream like the screen, posters, listed in the README',()=>{
  const root=new URL('../',import.meta.url);
  assert.ok(fs.statSync(new URL('assets/penalty-splash.mp4',root)).size<450e3,'light enough to arrive before the film should start');
  assert.ok(fs.existsSync(new URL('assets/penalty-splash.webp',root))&&fs.existsSync(new URL('assets/penalty-splash-end.webp',root)));
  assert.match(fs.readFileSync(new URL('README.md',root),'utf8'),/penalty-splash/);
  assert.equal(SPLASH_BG,'#F4EBDD');const css=fs.readFileSync(new URL('src/styles.css',root),'utf8'),html=fs.readFileSync(new URL('index.html',root),'utf8');
  assert.ok(css.includes('background:#F4EBDD')&&html.includes("m.content='#F4EBDD'"),'the screen and the status bar take the film colour');
});
