// Reactions flying over the arena: the watchers of a match send them, the players and the other watchers see them. They never touch the game.
/** a layer over the arena; show(e) lets one emoji rise from the bottom, at most `max` at once */
export function createReactions(host,{max=14,life=2600,rand=Math.random}={}){
  const layer=document.createElement('div');layer.className='emo-layer';layer.setAttribute('aria-hidden','true');host.append(layer);
  const show=e=>{if(layer.childElementCount>=max)return false;const s=document.createElement('span');s.className='emo-fly';s.textContent=e;
    s.style.setProperty('--x',(8+rand()*80).toFixed(1)+'%');s.style.setProperty('--dx',Math.round((rand()-.5)*70)+'px');s.style.setProperty('--s',(1.5+rand()*1.1).toFixed(2));
    layer.append(s);setTimeout(()=>s.remove(),life);return true};
  return {show,layer,destroy(){layer.remove()}}}
/** the buttons a watcher taps */
export function reactionBar(emojis,onPick){const bar=document.createElement('div');bar.className='emo-bar';bar.setAttribute('role','group');bar.setAttribute('aria-label','תגובות לצופים');
  bar.innerHTML=emojis.map(e=>`<button type="button" data-e="${e}" aria-label="${e}">${e}</button>`).join('');
  bar.addEventListener('click',ev=>{const b=ev.target.closest('[data-e]');if(b)onPick(b.dataset.e)});return bar}
