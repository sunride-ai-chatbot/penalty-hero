// Stand effects: short clips shot on pure black, laid over the whole screen with `mix-blend-mode: screen`, so black is
// transparent and only the light stays (assets/fx, made with scripts/grok-fx-prompts.md). Presentation only.
// Never in the way: no pointer events, gone after one play, gone when the screen changes, and not at all with "reduce motion",
// on the economy graphics level, or when the browser cannot blend.
export const FX={
  flashes:{src:'fx/flashes.mp4',opacity:.9},       // photographers' flashes: the deciding goal of a shoot-out
  confetti:{src:'fx/confetti.mp4',opacity:.95},     // gold and white foil
  fireworks:{src:'fx/fireworks.mp4',opacity:1}};    // a title: the cup, the championship

export function createStandFx({asset,root,enabled=()=>true,doc=typeof document!=='undefined'?document:null,win=typeof window!=='undefined'?window:null}){
  const live=new Set();
  const calm=()=>{try{return !!win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
  const blends=()=>{try{return !win?.CSS?.supports||win.CSS.supports('mix-blend-mode','screen')}catch(e){return true}};
  const usable=()=>!!doc&&enabled()&&!calm()&&blends();
  function stop(v){if(!live.delete(v))return;try{v.pause()}catch(e){}v.remove()}
  /** Play one clip once. Returns a function that ends it early, or null when effects are off. opts: delay (s), opacity (0..1), screen (stop when the screen changes from this one). */
  function play(name,{delay=0,opacity=null,screen=null,repeat=0}={}){
    const f=FX[name];if(!f||!usable())return null;
    const v=doc.createElement('video');v.className='stand-fx';v.setAttribute('aria-hidden','true');
    v.muted=v.defaultMuted=true;v.playsInline=true;v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');v.preload='auto';v.disablePictureInPicture=true;
    v.src=asset(f.src);const op=opacity??f.opacity;v.style.opacity='0';live.add(v);
    let timer=0,off=null,again=repeat;
    const end=()=>{clearTimeout(timer);off&&off();stop(v)};
    const start=()=>{if(!live.has(v))return;doc.body.append(v);const p=v.play();
      const go=()=>{if(live.has(v))v.style.opacity=String(op)};
      p&&p.then?p.then(go,end):go();
      v.addEventListener('timeupdate',()=>{if(v.duration&&v.duration-v.currentTime<.7)v.style.opacity='0'});   // the last moments fade out, so nothing is cut
      v.addEventListener('ended',()=>{if(again-->0&&live.has(v)){v.currentTime=0;v.style.opacity=String(op);v.play().catch(end)}else end()});v.addEventListener('error',end);
      timer=setTimeout(end,9000*(1+repeat))};
    if(screen&&root&&typeof MutationObserver!=='undefined'){const mo=new MutationObserver(()=>{if(root.dataset.screen!==screen)end()});mo.observe(root,{attributes:true,attributeFilter:['data-screen']});off=()=>mo.disconnect()}
    if(delay>0)timer=setTimeout(start,delay*1000);else start();
    return end}
  /** Fetch a clip ahead of time so the first play does not wait for the network. */
  function warm(...names){if(!usable())return;for(const n of names){const f=FX[n];if(!f||f.warm)continue;f.warm=true;try{doc.createElement('video').preload='auto'}catch(e){}try{win.fetch(asset(f.src),{cache:'force-cache'}).catch(()=>{})}catch(e){}}}
  return {play,warm,stopAll(){for(const v of [...live])stop(v)},get count(){return live.size}};
}
