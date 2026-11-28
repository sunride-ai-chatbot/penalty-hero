// The prize reveal's effects: where each ball sits inside its picture (so the ball can leave the frame on its own), and the confetti.
// The pictures: assets/cabinet/reveal/<id>-bg.webp is the card without the ball, <id>-ball.webp the ball alone (see README).
export const BALL_BOX={"classic":{"x":145,"y":25,"d":261,"w":558,"h":288},"neon":{"x":156,"y":28,"d":257,"w":568,"h":288},"gold":{"x":144,"y":16,"d":265,"w":558,"h":284},"retro":{"x":147,"y":8,"d":272,"w":568,"h":284},"fire":{"x":148,"y":18,"d":259,"w":558,"h":280},"ice":{"x":155,"y":18,"d":259,"w":568,"h":280},"champ":{"x":203,"y":28,"d":253,"w":669,"h":284}};

export const revealArt=(id,asset=p=>p)=>{const b=BALL_BOX[id];return b?{bg:asset(`cabinet/reveal/${id}-bg.webp`),ball:asset(`cabinet/reveal/${id}-ball.webp`),box:b}:null};
/** where the ball is in its picture, as percentages of the picture (left, top, width) */
export const ballPercent=id=>{const b=BALL_BOX[id];return b?{left:+(b.x/b.w*100).toFixed(2),top:+(b.y/b.h*100).toFixed(2),width:+(b.d/b.w*100).toFixed(2),aspect:+(b.w/b.h).toFixed(4)}:null};

/* the confetti: foil strips that flip as they fall (so they flash), ribbons, round sequins and a few stars. Two cannons fire from the lower
   corners, the pieces fly up and in, then drift down swaying. Only transform and opacity are animated. */
const FOIL=[['#fff1b0','#e0a526'],['#ffffff','#b9c3d6'],['#7cf0a8','#14a557'],['#ff8a97','#c21f38'],['#9fd0ff','#3b7de0'],['#ffe27a','#c98a14']];
export function confettiHtml(n=72,rnd=Math.random){let h='';
  for(let i=0;i<n;i++){const kind=i%7===0?'rb':i%5===0?'sq':'fl',[c1,c2]=FOIL[i%FOIL.length],left=i%2===0,
      x0=left?4+rnd()*14:82+rnd()*14,                 /* % of the width: the cannons sit near the lower corners */
      bx=(left?1:-1)*(40+rnd()*130),by=-(230+rnd()*330),   /* where it peaks, px */
      sway=(rnd()*2-1)*70,fall=Math.round(80+rnd()*160),
      w=kind==='rb'?4+Math.floor(rnd()*3):kind==='sq'?7+Math.floor(rnd()*4):8+Math.floor(rnd()*7),hh=kind==='rb'?22+Math.floor(rnd()*14):kind==='sq'?7+Math.floor(rnd()*4):12+Math.floor(rnd()*8),
      d=(1.35+rnd()*.55).toFixed(2),t=(3.4+rnd()*1.7).toFixed(2);
    h+=`<i class="${kind}" style="left:${x0.toFixed(1)}%;width:${w}px;height:${hh}px;--c1:${c1};--c2:${c2};--bx:${bx.toFixed(0)}px;--by:${by.toFixed(0)}px;--sw:${sway.toFixed(0)}px;--fall:${fall}vh;--r:${Math.floor(rnd()*1080-540)}deg;--f:${Math.floor(300+rnd()*900)}deg;--d:${d}s;--t:${t}s"></i>`}
  return h}
export function sparklesHtml(n=9,rnd=Math.random){let h='';for(let i=0;i<n;i++)h+=`<b style="left:${(8+rnd()*84).toFixed(1)}%;top:${(4+rnd()*70).toFixed(1)}%;--s:${(.6+rnd()*.9).toFixed(2)};--d:${(1.2+rnd()*1.8).toFixed(2)}s"></b>`;return h}
