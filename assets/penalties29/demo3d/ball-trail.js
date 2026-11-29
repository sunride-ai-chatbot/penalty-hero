// A short glowing tail behind the ball while it flies. Presentation only: it is told where the ball is, and draws.
// A pool of additive sprites; each remembers where the ball was a moment ago and fades as that moment gets older.
// A harder kick leaves a longer, brighter tail. Nothing is allocated while the game runs.
export function createBallTrail(T,scene,{count=14}={}){
  const cn=document.createElement('canvas');cn.width=cn.height=64;
  const g=cn.getContext('2d'),grad=g.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.35,'rgba(255,244,214,.75)');grad.addColorStop(1,'rgba(255,230,170,0)');
  g.fillStyle=grad;g.fillRect(0,0,64,64);
  const map=new T.CanvasTexture(cn);if(T.SRGBColorSpace)map.colorSpace=T.SRGBColorSpace;
  const sprites=[],spots=[];
  for(let i=0;i<count;i++){
    const m=new T.SpriteMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0});
    const s=new T.Sprite(m);s.visible=false;s.renderOrder=5;scene.add(s);sprites.push(s);spots.push({x:0,y:0,z:0,t:-9})}
  let head=0,lastT=-9,life=.3,power=.7,on=false,prev=null;
  const STEP=.02;
  function clear(){for(const s of sprites){s.visible=false;s.material.opacity=0}for(const p of spots)p.t=-9;lastT=-9;head=0;prev=null}
  /** clock: game seconds. at: where the ball is. flying: true from the contact until the ball reaches the goal. strength: 0..1, how hard it was hit.
   *  Samples sit on the ball's path at fixed time steps, so the tail is the same on a phone that draws 60 frames a second and one that draws 20. */
  function update(clock,at,flying,strength=.7){
    if(!on){return}
    if(flying){power=strength;life=.14+.16*strength;
      if(!prev){prev={x:at.x,y:at.y,z:at.z,t:clock};lastT=clock}
      const span=clock-prev.t;let n=0;
      while(lastT+STEP<=clock&&n++<count){lastT+=STEP;const k=span>0?(lastT-prev.t)/span:1,p=spots[head];
        p.x=prev.x+(at.x-prev.x)*k;p.y=prev.y+(at.y-prev.y)*k;p.z=prev.z+(at.z-prev.z)*k;p.t=lastT;head=(head+1)%count}
      prev.x=at.x;prev.y=at.y;prev.z=at.z;prev.t=clock;if(n>=count)lastT=clock}
    else prev=null;
    for(let i=0;i<count;i++){const p=spots[i],s=sprites[i],age=clock-p.t,k=1-age/life;
      if(k<=0||age<0){if(s.visible){s.visible=false;s.material.opacity=0}continue}
      s.visible=true;s.position.set(p.x,p.y,p.z);const size=.3*(.35+.65*k)*(.8+.4*power);s.scale.set(size,size,1);s.material.opacity=.55*k*k*(.4+.6*power)}}
  return {update,clear,enable(v){on=!!v;if(!on)clear()},get active(){return on},
    dispose(){for(const s of sprites){scene.remove(s);s.material.dispose()}map.dispose()}};
}
