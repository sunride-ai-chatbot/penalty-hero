// Sound: a quiet crowd bed that loops while a duel is on, recorded bursts for a goal and a near miss, and the match sounds
// (one short whistle, boot on ball, net, post, gloves, rendered by scripts/make-sfx.py), and recorded commentator calls: three for goals,
// one for a save, one for a miss over the bar and one for the end of the duel. If one of those files is missing, a plain
// synthesized stand-in plays instead. One AudioContext, opened on the first user gesture;
// one bed at a time; everything stops on leaving. The crowd video is silent — this layer is the only sound.
// The menu music is a separate layer (see the block below): it plays in the menus and gives way to the crowd and the commentator when a duel starts.
const FILES=['bed','goal','chance','song','call1','call2','call3','call-save','call-miss','call-end','sfx-whistle','sfx-kick','sfx-net','sfx-post','sfx-glove'];
const MUSIC='menu-music.m4a',XFADE=3.2;   // the menu track, and how long the end and the start of the loop overlap
const LEVEL=.62,BED=.34;   // everything sits quietly: the game is played on a phone held close to the ear
const fileOf=name=>name.startsWith('sfx-')?name:'crowd-'+name;
export function createAudio({base,storage=globalThis.localStorage,haptics=null}={}){
  let ctx=null,master=null,buffers={},loading=null,loaded=false,goals=0,lastSaid='',speakUntil=0,finaleAt=-99,bed=null,muted=false,live=new Set(),unlocked=false,opts={voice:true,sfx:true,crowd:true,vol:1,music:true,musicVol:.34};
  try{muted=storage?.getItem('ph.muted')==='1'}catch(e){}
  const ext=()=>{try{const a=document.createElement('audio');return a.canPlayType('audio/ogg; codecs="opus"')?'opus':'m4a'}catch(e){return 'm4a'}};
  function ensure(){if(ctx)return ctx;const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return null;
    ctx=new AC();master=ctx.createGain();master.gain.value=muted?0:LEVEL*opts.vol;
    const comp=ctx.createDynamicsCompressor();comp.threshold.value=-16;comp.knee.value=12;comp.ratio.value=3.5;comp.attack.value=.004;comp.release.value=.22;   // the whistle, the boot and the roar sit in one mix, and never clip
    const soft=ctx.createBiquadFilter();soft.type='lowpass';soft.frequency.value=6200;soft.Q.value=.45;      // takes the edge off the recordings and the effects alike
    const shelf=ctx.createBiquadFilter();shelf.type='highshelf';shelf.frequency.value=3200;shelf.gain.value=-5;
    master.connect(soft);soft.connect(shelf);shelf.connect(comp);comp.connect(ctx.destination);return ctx}
  async function load(){if(loading)return loading;if(!ensure())return;const e=ext();
    loading=Promise.all(FILES.map(async name=>{for(const x of e==='opus'?['opus','m4a']:['m4a']){try{const r=await fetch(new URL(fileOf(name)+'.'+x,base));if(!r.ok)continue;
      buffers[name]=await ctx.decodeAudioData(await r.arrayBuffer());return}catch(err){}}})).then(()=>{loaded=true});return loading}
  function play(name,{gain=1,loop=false,fade=0,rate=1,delay=0}={}){if(!ctx||!buffers[name])return null;const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buffers[name];src.loop=loop;src.playbackRate.value=rate;
    g.gain.value=fade?0:gain;if(fade)g.gain.linearRampToValueAtTime(gain,ctx.currentTime+fade);src.connect(g).connect(master);src.start(ctx.currentTime+delay);
    const node={src,g};live.add(node);src.onended=()=>{live.delete(node);try{src.disconnect();g.disconnect()}catch(e){}};return node}
  function stopNode(node,fade=.25){if(!node||!ctx)return;try{node.g.gain.cancelScheduledValues(ctx.currentTime);node.g.gain.setValueAtTime(node.g.gain.value,ctx.currentTime);node.g.gain.linearRampToValueAtTime(0,ctx.currentTime+fade);node.src.stop(ctx.currentTime+fade+.02)}catch(e){}}
  function tone(freq,dur,{type='sine',gain=.2,to=null,delay=0}={}){if(!ctx)return;const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+delay;o.type=type;o.frequency.setValueAtTime(freq,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);
    g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g).connect(master);o.start(t);o.stop(t+dur+.02);o.onended=()=>{try{o.disconnect();g.disconnect()}catch(e){}}}
  function noise(dur,{gain=.2,freq=900,q=.7}={}){if(!ctx)return;const n=Math.floor(ctx.sampleRate*dur),b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);
    const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=b;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;g.gain.value=gain;s.connect(f).connect(g).connect(master);s.start();s.onended=()=>{try{s.disconnect();f.disconnect();g.disconnect()}catch(e){}}}
  /** a recorded call: only when nobody is talking and it is not the one just heard; the crowd goes down for as long as he speaks */
  function say(name,{gain=1,delay=.3}={}){const b=buffers[name];if(!ctx||!opts.voice||!b||ctx.currentTime<speakUntil||name===lastSaid)return false;if(!play(name,{gain,delay}))return false;
    lastSaid=name;speakUntil=ctx.currentTime+delay+b.duration;api.duck(.3,delay+b.duration,1.6);return true}
  /* ---- the menu music: one long track, streamed through two <audio> elements (a 2 MB file is not decoded into memory) and played through its
         own bus, so the crowd's soft filter does not dull it. It follows the global mute button and its own switch and level in the settings.
         The phone's own volume property is read-only on iPhone, hence the gain nodes. It loops with a crossfade. ---- */
  let mus=null,wantMusic=false;
  const hidden=()=>typeof document!=='undefined'&&!!document.hidden;
  const musicShould=()=>wantMusic&&opts.music&&!muted&&!!ctx&&!hidden();
  const setG=(g,v)=>{const t=ctx.currentTime;g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(v,t)};
  /* The first element is made, and starts loading, before anyone has tapped: the file is then already in when the first tap lets it play. */
  let warm=null;
  const newTrack=()=>{const el=new Audio();el.preload='auto';el.playsInline=true;try{el.setAttribute('playsinline','')}catch(e){}el.src=new URL(MUSIC,base).href;return el};
  function musicWarm(){if(warm||typeof Audio!=='function')return;try{warm=newTrack();warm.load()}catch(e){warm=null}}
  function musicInit(){if(mus)return mus;if(!ctx||typeof Audio!=='function'||!ctx.createMediaElementSource)return null;
    try{const bus=ctx.createGain();bus.gain.value=0;bus.connect(ctx.destination);
      const mk=first=>{const el=first&&warm?warm:newTrack();
        const g=ctx.createGain();g.gain.value=0;ctx.createMediaElementSource(el).connect(g);g.connect(bus);el.addEventListener('error',()=>{if(mus)mus.broken=true});return {el,g}};
      mus={bus,t:[mk(true),mk(false)],cur:0,on:false,timer:0,xfTimer:0,stopTimer:0,xfading:false,broken:false,target:-1}}catch(e){mus=null}
    return mus}
  /** the track is nearly over: the other element starts from the top while this one fades, so the loop has no seam */
  function musicTick(){const m=mus;if(!m||!m.on||m.xfading||!ctx)return;const t=m.t[m.cur],d=t.el.duration;
    if(!(Number.isFinite(d)&&d>XFADE*3&&t.el.currentTime>=d-XFADE))return;
    const n=m.t[1-m.cur],now=ctx.currentTime;m.xfading=true;try{n.el.currentTime=0}catch(e){}
    n.g.gain.cancelScheduledValues(now);n.g.gain.setValueAtTime(0,now);n.g.gain.linearRampToValueAtTime(1,now+XFADE);
    t.g.gain.cancelScheduledValues(now);t.g.gain.setValueAtTime(t.g.gain.value,now);t.g.gain.linearRampToValueAtTime(0,now+XFADE);
    const p=n.el.play();if(p&&p.catch)p.catch(()=>{});
    m.xfTimer=setTimeout(()=>{try{t.el.pause();t.el.currentTime=0}catch(e){}m.cur=1-m.cur;m.xfading=false},XFADE*1000+150)}
  function musicHalt(){const m=mus;if(!m)return;clearInterval(m.timer);clearTimeout(m.xfTimer);clearTimeout(m.stopTimer);
    if(m.xfading&&ctx){const old=m.t[m.cur];try{old.el.currentTime=0}catch(e){}setG(old.g,0);m.cur=1-m.cur;setG(m.t[m.cur].g,1);m.xfading=false}
    for(const t of m.t){try{t.el.pause()}catch(e){}}m.on=false;m.target=-1;if(ctx)setG(m.bus,0)}
  function musicStart(){const m=musicInit();if(!m||m.broken||!ctx)return;const now=ctx.currentTime;clearTimeout(m.stopTimer);
    if(m.target!==opts.musicVol){m.bus.gain.cancelScheduledValues(now);m.bus.gain.setTargetAtTime(opts.musicVol,now,.22);m.target=opts.musicVol}   // about three quarters of a second in; the track itself starts at full level
    if(m.on)return;m.on=true;if(!m.xfading)setG(m.t[m.cur].g,1);
    const p=m.t[m.cur].el.play();if(p&&p.catch)p.catch(()=>{m.on=false;m.target=-1});   // refused (no tap yet): the next tap tries again
    clearInterval(m.timer);m.timer=setInterval(musicTick,250)}
  function musicStop(now=false){const m=mus;if(!m||!m.on||!ctx)return;if(now)return musicHalt();
    m.bus.gain.cancelScheduledValues(ctx.currentTime);m.bus.gain.setTargetAtTime(0,ctx.currentTime,.3);m.target=0;   // about a second out, then the element rests
    clearTimeout(m.stopTimer);m.stopTimer=setTimeout(()=>{if(!musicShould())musicHalt()},1500)}
  function musicRefresh(){if(!ctx||(!wantMusic&&!(mus&&mus.on)))return;if(musicShould())musicStart();else musicStop(hidden())}
  if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('visibilitychange',()=>musicRefresh());
  const api={get muted(){return muted},get ready(){return !!ctx&&ctx.state==='running'},get playing(){return live.size},
    /** call from a tap: opens the context (iOS needs the gesture) and starts loading the recordings */
    unlock(){if(!ensure())return;if(ctx.state!=='running'&&ctx.state!=='closed')ctx.resume().catch(()=>{});if(!unlocked){unlocked=true;load().then(()=>{if(api.wantBed&&!bed)api.bedOn()})}musicRefresh()},
    setMuted(v){muted=!!v;if(!muted)api.unlock();try{storage?.setItem('ph.muted',muted?'1':'0')}catch(e){}if(master&&ctx)master.gain.setTargetAtTime(muted?0:LEVEL*opts.vol,ctx.currentTime,.03);musicRefresh()},
    /** from the settings: which of the three voices of the game are on (commentator, effects, crowd) and how loud everything is */
    configure(o={}){for(const k of ['voice','sfx','crowd'])if(typeof o[k]==='boolean')opts[k]=o[k];if(typeof o.vol==='number'&&o.vol>0)opts.vol=o.vol;if(typeof o.music==='boolean')opts.music=o.music;if(typeof o.musicVol==='number'&&o.musicVol>0)opts.musicVol=o.musicVol;haptics?.configure?.(o);musicRefresh();
      if(master&&ctx)master.gain.setTargetAtTime(muted?0:LEVEL*opts.vol,ctx.currentTime,.03);if(!opts.crowd){if(bed){stopNode(bed,.4);bed=null}}else if(api.wantBed&&!bed&&ctx&&buffers.bed)bed=play('bed',{gain:BED,loop:true,fade:1.6})},
    get opts(){return {...opts}},
    /** a buzz that belongs to no sound (the cup starting), through the same on/off switch as the rest */
    buzz(name){return haptics?.[name]?.()},
    /** a taste of one voice, for the settings screen (the commentator is not held back by the usual one-call-at-a-time rule) */
    preview(kind){if(kind==='voice')play('call3',{gain:.9,delay:.1});else if(kind==='sfx'){play('sfx-whistle',{gain:.4});play('sfx-kick',{gain:.9,delay:.5});play('sfx-net',{gain:1,delay:.7})}else if(kind==='crowd')play('chance',{gain:.5,fade:.1})},
    /** the menus have music; a duel does not (the crowd and the commentator are the sound there). The screens call these as they change. */
    musicWarm,musicOn(){wantMusic=true;musicRefresh()},musicOff(){wantMusic=false;musicRefresh()},
    musicState(){return {want:wantMusic,playing:!!(mus&&mus.on),enabled:opts.music,level:opts.musicVol,target:mus?mus.target:-1,muted,at:mus?mus.t[mus.cur].el.currentTime:0,broken:!!(mus&&mus.broken)}},
    wantBed:false,
    bedOn(){api.wantBed=true;if(!bed){goals=0;lastSaid='';speakUntil=0;finaleAt=-99}if(bed||!ctx||!buffers.bed||!opts.crowd)return;bed=play('bed',{gain:BED,loop:true,fade:1.6})},
    bedOff(){api.wantBed=false;if(bed){stopNode(bed,.5);bed=null}},
    /** the crowd gets quieter for a moment so that the roar, the whistle or the clang can be heard, then comes back */
    duck(to=.45,hold=2.2,back=1.6){if(!bed||!ctx)return;const g=bed.g.gain,t=ctx.currentTime;try{g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(BED*to,t+.2);g.setValueAtTime(BED*to,t+hold);g.linearRampToValueAtTime(BED,t+hold+back)}catch(e){}},
    /** the referee's whistle before every kick: short, soft, and the crowd is not touched */
    whistle(){if(!opts.sfx)return;if(play('sfx-whistle',{gain:.4}))return;if(loaded)tone(2400,.22,{gain:.02})},
    kick(power=73){if(!opts.sfx)return;const p=Math.max(30,Math.min(100,power))/100;if(play('sfx-kick',{gain:.6+.4*p,rate:.92+.16*p}))return;if(loaded){tone(150,.11,{gain:.22+.25*p,to:55});noise(.06,{gain:.10+.18*p,freq:1800})}},
    /** a goal: the net, then the commentator (the first goal of a duel always, later ones most of the time, never the same call twice in a row);
        his recording has its own roar, so the crowd's goal burst plays only when he does not */
    goal(mine){haptics?.goal?.(mine);if(opts.sfx&&!play('sfx-net',{gain:1})&&loaded)noise(.25,{gain:.05,freq:5200,q:.4});
      const names=['call1','call2','call3'].filter(n=>buffers[n]&&n!==lastSaid);
      if(!(names.length&&(goals===0||Math.random()<.7)&&say(names[Math.floor(Math.random()*names.length)],{gain:mine?1:.8}))){if(opts.crowd){play('goal',{gain:mine?.6:.32,delay:.05,fade:.12});api.duck(.35,mine?3.4:2.6,1.8)}}
      goals++},
    /** a miss: when the ball went over the bar the commentator says so (about every other time); otherwise only the crowd's gasp */
    miss(over=false){haptics?.miss?.();if(over&&Math.random()<.55&&say('call-miss',{gain:.9}))return;if(!opts.crowd)return;play('chance',{gain:.5,fade:.1});api.duck(.55,1.6,1.4)},
    save(caught){haptics?.save?.();if(opts.sfx&&!play('sfx-glove',{gain:caught?1:.8,rate:caught?.92:1.1})&&loaded){tone(190,.09,{gain:.3,to:90});noise(.08,{gain:.22,freq:caught?700:1300})}
      if(Math.random()<.55&&say('call-save',{gain:.9,delay:.45}))return;if(!opts.crowd)return;play('chance',{gain:.38,delay:.08,fade:.1});api.duck(.5,1.6,1.4)},
    post(){haptics?.post?.();if(opts.sfx&&!play('sfx-post',{gain:1})&&loaded){tone(980,.22,{type:'triangle',gain:.3,to:720});tone(1630,.16,{type:'sine',gain:.12})}if(!opts.crowd)return;play('chance',{gain:.42,delay:.05,fade:.1});api.duck(.5,1.5,1.4)},
    /** the last kick of the duel is over: "that's it, what a shoot-out", with the stadium roaring at the end */
    finale(){const t=ctx?ctx.currentTime+.6:0;if(say('call-end',{gain:.9,delay:.6}))finaleAt=t},
    /** the crowd sings for the winner; if the commentator is closing the duel it waits until he has said his piece */
    win(){haptics?.win?.();if(!opts.crowd)return;const wait=ctx?Math.min(6,Math.max(0,finaleAt+5.6-ctx.currentTime)):0;play('song',{gain:.5,fade:.6,delay:wait})},
    tap(){tone(660,.04,{gain:.05})},
    /** everything off: the duel was left */
    stopAll(){api.wantBed=false;bed=null;for(const n of [...live])stopNode(n,.2)},
    suspend(){if(ctx&&ctx.state==='running')ctx.suspend().catch(()=>{})},resume(){if(ctx&&unlocked&&ctx.state!=='running'&&ctx.state!=='closed')ctx.resume().catch(()=>{})}};
  return api}
