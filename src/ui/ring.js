// The home screen's 3D ring of cards. One card is in front (selected, lowest, framed in neon green and sharp); the others curve away
// to both sides: angled, smaller, higher the further they are, and blurrier. Swipe or drag to turn it, tap a side card to bring it
// to the front, tap the front card to open it. The ring is endless: after the last card comes the first.

/* what a card looks like at distance a (in cards) from the front: x (px, in cards' own width), scale, turn (deg), lift (px, in cards' own
   height), blur (px), brightness, opacity. Between whole numbers the values ease (smoothstep), so a settled ring has no kinks. */
export const POSE={
  x:    [0, .58, .93, 1.14],
  scale:[1, .84, .70, .58],
  turn: [0, 24,  38,  46],
  lift: [0, .16, .42, .58],
  blur: [0, 2.0, 3.6, 5],
  light:[1, .70, .50, .36],
  alpha:[1, 1,   .96, 0]};
export const VISIBLE=2.6;   /* further away than this a card is not drawn (and cannot be tapped) */

const ease=t=>t*t*(3-2*t);
function along(list,a){const i=Math.min(list.length-2,Math.floor(a)),t=ease(Math.min(1,a-i));return list[i]+(list[i+1]-list[i])*t}

/** signed shortest distance, in cards, from the front position p to card i in a ring of n */
export function ringDist(i,p,n){let d=(i-p)%n;if(d>n/2)d-=n;if(d<-n/2)d+=n;return d}

/** the look of the card at signed distance k from the front; unit-free parts are multiplied by the card's size by the caller */
export function ringPose(k){const a=Math.min(Math.abs(k),3),s=k<0?-1:1;
  return {a:Math.abs(k),x:s*along(POSE.x,a),scale:along(POSE.scale,a),turn:s*along(POSE.turn,a),lift:along(POSE.lift,a),blur:along(POSE.blur,a),light:along(POSE.light,a),alpha:Math.abs(k)>=VISIBLE+.2?0:along(POSE.alpha,a),show:Math.abs(k)<VISIBLE}}

/** mounts the ring on a container whose children are the cards (buttons with data-mode).
 *  onOpen(mode): the front card was tapped. onTurn(mode): another card came to the front. start: the mode to show first. */
export function mountRing(root,{onOpen=()=>{},onTurn=()=>{},start=null,reduced=false}={}){
  const cards=[...root.querySelectorAll('.mtile')],n=cards.length;if(!n)return {to(){},front(){return null},destroy(){}};
  let p=Math.max(0,cards.findIndex(c=>c.dataset.mode===start)),raf=0,drag=null,size=cardSize();
  const modeAt=i=>cards[((Math.round(i)%n)+n)%n].dataset.mode;
  function cardSize(){const c=cards[0];return {w:c.offsetWidth||160,h:c.offsetHeight||142}}
  function paint(){const {w,h}=size;let best=0,bd=9;
    cards.forEach((c,i)=>{const k=ringDist(i,p,n),o=ringPose(k);
      if(Math.abs(k)<bd){bd=Math.abs(k);best=i}
      c.style.transform=`translate3d(${(o.x*w).toFixed(1)}px,${(-o.lift*h).toFixed(1)}px,0) perspective(760px) rotateY(${o.turn.toFixed(1)}deg) scale(${o.scale.toFixed(3)})`;
      c.style.zIndex=String(200-Math.round(o.a*20));
      c.style.opacity=o.alpha.toFixed(3);
      c.style.filter=o.blur<.05&&o.light>.99?'':`blur(${o.blur.toFixed(2)}px) brightness(${o.light.toFixed(3)})`;
      c.style.setProperty('--sel',Math.max(0,1-o.a*1.6).toFixed(3));
      c.style.pointerEvents=o.show?'auto':'none'});
    return best}
  let frontIdx=-1;
  function settle(){const i=((Math.round(p)%n)+n)%n;cards.forEach((c,j)=>{const on=j===i;c.classList.toggle('sel',on);c.tabIndex=on?0:-1;c.setAttribute('aria-current',on?'true':'false')});
    if(i!==frontIdx){frontIdx=i;onTurn(cards[i].dataset.mode)}}
  function go(target,ms=340){cancelAnimationFrame(raf);const from=p,to=target;if(reduced||ms<=0||Math.abs(to-from)<.001){p=to;paint();settle();return}
    const t0=performance.now();const step=now=>{const t=Math.min(1,(now-t0)/ms),e=1-Math.pow(1-t,3);p=from+(to-from)*e;paint();if(t<1)raf=requestAnimationFrame(step);else{p=to;paint();settle()}};raf=requestAnimationFrame(step)}
  /** shortest way round to a card index */
  const turnTo=(i,ms)=>{const k=ringDist(i,p,n);go(p+k,ms)};
  const indexOfMode=m=>cards.findIndex(c=>c.dataset.mode===m);

  /* touch and mouse: a drag turns the ring; a tap on a side card brings it forward; a tap on the front card opens it */
  const STEP=()=>Math.max(60,size.w*.62);   /* px of finger travel for one card */
  const down=e=>{if(e.button>0||drag)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,p0:p,t:performance.now(),moved:false,last:e.clientX,lt:performance.now(),v:0};cancelAnimationFrame(raf)};
  const move=e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved){if(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy)*1.1)return;drag.moved=true;try{root.setPointerCapture(e.pointerId)}catch(x){}root.classList.add('turning')}
    const now=performance.now(),dt=Math.max(1,now-drag.lt);drag.v=.75*drag.v+.25*((e.clientX-drag.last)/dt);drag.last=e.clientX;drag.lt=now;
    p=drag.p0-dx/STEP();paint();e.preventDefault()};
  const up=e=>{if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;root.classList.remove('turning');
    if(d.moved){const fling=-d.v*110/STEP();go(Math.round(p+Math.max(-1.4,Math.min(1.4,fling))),380);suppress=true;setTimeout(()=>{suppress=false},60)}else settle()};
  let suppress=false;
  const cancel=e=>{if(!drag||e.pointerId!==drag.id)return;drag=null;root.classList.remove('turning');go(Math.round(p),240)};
  root.addEventListener('pointerdown',down);root.addEventListener('pointermove',move,{passive:false});root.addEventListener('pointerup',up);root.addEventListener('pointercancel',cancel);

  const click=e=>{const c=e.target.closest('.mtile');if(!c||suppress){if(suppress)e.preventDefault();return}
    const i=cards.indexOf(c);if(c.classList.contains('sel'))onOpen(c.dataset.mode);else turnTo(i)};
  root.addEventListener('click',click);
  const key=e=>{const d=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;if(!d)return;e.preventDefault();const i=(((Math.round(p)+d)%n)+n)%n;turnTo(i);cards[i].focus({preventScroll:true})};
  root.addEventListener('keydown',key);
  const focusin=e=>{const c=e.target.closest&&e.target.closest('.mtile');if(c&&!c.classList.contains('sel'))turnTo(cards.indexOf(c),200)};
  root.addEventListener('focusin',focusin);
  const resize=()=>{size=cardSize();paint()};window.addEventListener('resize',resize);

  paint();settle();
  return {
    /** turn to a mode (no animation unless asked) */
    to(mode,animated=false){const i=indexOfMode(mode);if(i>=0)turnTo(i,animated?340:0)},
    front(){return modeAt(p)},
    destroy(){cancelAnimationFrame(raf);window.removeEventListener('resize',resize);root.removeEventListener('pointerdown',down);root.removeEventListener('pointermove',move);root.removeEventListener('pointerup',up);root.removeEventListener('pointercancel',cancel);root.removeEventListener('click',click);root.removeEventListener('keydown',key);root.removeEventListener('focusin',focusin)}};
}
