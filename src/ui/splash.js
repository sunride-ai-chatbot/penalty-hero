/* The opening film: the crest turns on its own axis, holds still, and the game underneath is revealed after five seconds in all.
   The markup lives in index.html so the first thing painted is the film's own first frame, not a dark page.
   A burgundy line fills from 0 to 100% over those five seconds. It reaches 100% only when the game really is ready: if the catalogue
   is still loading it waits at 90% and says so; if loading failed the film steps aside at once and the game's own error screen,
   with its retry button, is what the player sees. A tap skips; reduced motion skips; it plays once per session. */
export const SPLASH_MS=5000,SPLASH_FADE=450,SPLASH_CAP=15000,SPLASH_KEY='ph.splashed',SPLASH_BG='#F4EBDD';

/** Whether the film plays at all. The same rule is inlined in index.html (before the first paint); keep the two in step. */
export function wantsSplash({search='',seen=false,reduced=false}={}){
  if(/[?&]nosplash\b/.test(search))return false;
  if(/[?&]debug\b/.test(search)&&!/[?&]splash\b/.test(search))return false;   // the automated tests go straight to the game
  return !seen&&!reduced}

/** Runs the film in `el`. `ready` resolves 'ok' when the game is built, or 'error' when it could not load.
 *  Returns {finish, done}; `done` resolves once the film is gone. */
export function runSplash(el,{doc=document,win=window,storage=win.sessionStorage,ms=SPLASH_MS,fade=SPLASH_FADE,cap=SPLASH_CAP,ready=Promise.resolve('ok')}={}){
  const root=doc.documentElement;
  if(!el||!root.classList.contains('splash-on'))return {finish(){},done:Promise.resolve()};
  const v=el.querySelector('video'),fill=el.querySelector('.sp-fill'),msg=el.querySelector('.sp-msg'),track=el.querySelector('.sp-track');
  let over=false,timeUp=false,app=null;const timers=[];let resolve;const done=new Promise(r=>resolve=r);
  const later=(fn,t)=>{const id=win.setTimeout(fn,t);timers.push(id);return id};
  const say=t=>{if(msg)msg.textContent=t};
  /* the line: one linear run from 0 to 1 over the five seconds; it can be held and finished */
  let run=null;if(fill&&fill.animate){try{run=fill.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:ms,easing:'linear',fill:'forwards'})}catch(e){}}
  const setBar=n=>{if(track)track.setAttribute('aria-valuenow',String(n))};setBar(0);
  const finish=()=>{if(over)return;over=true;timers.forEach(win.clearTimeout);
    try{storage&&storage.setItem(SPLASH_KEY,'1')}catch(e){}
    el.classList.add('out');
    const theme=doc.querySelector('meta[name=theme-color]');if(theme&&theme.dataset.was)theme.content=theme.dataset.was;
    later(()=>{try{v&&v.pause()}catch(e){}el.remove();root.classList.remove('splash-on');resolve()},fade+60)};
  const settle=()=>{if(over)return;
    if(app==='error')return finish();                                   // the game's own error screen (with its retry) is underneath
    if(timeUp&&app==='ok'){if(run)try{run.finish()}catch(e){}setBar(100);say('');later(finish,160)}};   // 100% only when it is true
  Promise.resolve(ready).then(s=>{app=s==='error'?'error':'ok';if(app==='ok'&&run&&run.playState==='paused'){try{run.play()}catch(e){}}settle()},()=>{app='error';settle()});
  later(()=>{if(!app){if(run)try{run.pause()}catch(e){}say('טוען את נתוני המשחק…')}},ms*.9);   // still loading at 90%: wait there, and say so
  later(()=>{timeUp=true;settle()},ms);
  later(finish,cap);                                                      // a hanging connection: let the real loading screen show
  el.addEventListener('click',finish);               // 'click', not 'pointerdown': a tap that skips the film must not also land on the button underneath
  if(!v)return {finish,done};
  v.loop=false;v.muted=true;
  const poster=v.dataset.final;const stuck=()=>{if(poster)v.poster=poster};                       // autoplay refused: the crest, still and front-facing, stays
  v.addEventListener('error',stuck);
  try{const p=v.play();if(p&&p.catch)p.catch(stuck)}catch(e){stuck()}
  return {finish,done}}
