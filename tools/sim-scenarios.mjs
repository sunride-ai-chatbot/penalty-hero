// A tuning tool (not a test): plays every scenario many times with a model of a player, and prints the chance of each star.
// usage: node tools/sim-scenarios.mjs [trials] [profile]      profiles: casual, decent, expert
import {resolveKick,aiKick,aiDive,makeRng,ZONE,METER_CENTER,gauss,clamp} from '../src/core/rules.js';
import {SCENARIOS,presetDuel,duelOutcome,starsOfCount,starsOfDuel,ME} from '../src/core/scenarios.js';
import {recordKick,turnOf,pressureOf} from '../src/core/duel.js';
import {weatherOf} from '../src/core/weather.js';
import {tendKick,habitOf} from '../src/core/keeper.js';

/** follow: how often the keeper remembers the taker's habit (nobody announces it: a casual player only guesses, a dedicated one has learned some of the takers) */
export const PROFILES={casual:{sd:.085,aimSd:.45,follow:0,lean:0},decent:{sd:.05,aimSd:.3,follow:.2,lean:.8},expert:{sd:.028,aimSd:.2,follow:.5,lean:.8}};
const SPOTS=[[-2.9,1.9],[2.9,1.9],[-2.95,.5],[2.95,.5],[-3,1.2],[3,1.2]];
/** the player's kick: a corner, a release near the white window, a wind allowance he learned */
export function playerKick(P,rng,wx){const [x,y]=SPOTS[Math.floor(rng()*SPOTS.length)],lean=-(wx?.drift||0)*P.lean;
  return {aim:{x:clamp(x+lean+gauss(rng)*P.aimSd,-4.6,4.6),y:clamp(y+gauss(rng)*P.aimSd*.6,.15,3)},meter:clamp(METER_CENTER+gauss(rng)*P.sd,.3,1),curl:0,feint:false}}
/** the keeper: dives to the taker's habit when he remembers it (the chance `follow`), else a guess like the computer's own dive */
export function playerDive(P,rng,taker=null){if(taker&&rng()<P.follow){const z=ZONE[habitOf(taker.id)];return {x:z[0],y:z[1]}}return aiDive(70,rng)}

export function playScenario(s,P,seed){const rng=makeRng(seed),wx=weatherOf(s.wx,true),me={shot:ME.shot,keep:ME.keep},th={shot:s.sh||76,keep:s.kp||72};let n=0;const seedOf=()=>seed+':'+(n++);
  if(s.kind==='kick'){let goals=0;for(let i=0;i<s.n;i++){const k=playerKick(P,rng,wx),r=resolveKick({aim:k.aim,meter:k.meter,shotSkill:me.shot,keeperSkill:th.keep,dive:aiDive(th.keep,rng),curl:0,feint:false,rng:makeRng(seedOf()),wx});if(r.out==='goal')goals++}return starsOfCount(s.need,goals)}
  if(s.kind==='keep'){let saves=0;for(let i=0;i<s.n;i++){const tk={id:'t'+(n%5),shot:th.shot},k=tendKick(tk,rng,wx),r=resolveKick({aim:k.aim,meter:k.meter,shotSkill:th.shot,keeperSkill:me.keep,dive:playerDive(P,rng,tk),curl:k.curl,feint:k.feint,rng:makeRng(seedOf()),wx});if(r.how==='save')saves++}return starsOfCount(s.need,saves)}
  const d=presetDuel(s);let saves=0;
  while(!d.winner){const t=turnOf(d);let r;
    if(t.side==='a'){const k=playerKick(P,rng,wx);r=resolveKick({aim:k.aim,meter:k.meter,shotSkill:me.shot,keeperSkill:th.keep,dive:aiDive(th.keep,rng),curl:0,feint:false,rng:makeRng(seedOf()),wx})}
    else{const k=aiKick(th.shot,rng,wx);r=resolveKick({aim:k.aim,meter:k.meter,shotSkill:th.shot,keeperSkill:me.keep,dive:playerDive(P,rng),curl:k.curl,feint:k.feint,rng:makeRng(seedOf()),wx});if(r.how==='save')saves++}
    recordKick(d,t.k,r.out)}
  return starsOfDuel(s,{...duelOutcome(s,d),saves})}

if(process.argv[1].endsWith('sim-scenarios.mjs')){const trials=+process.argv[2]||600,names=process.argv[3]?[process.argv[3]]:Object.keys(PROFILES);
  for(const name of names){console.log('\n== '+name);for(const s of SCENARIOS){let ok;try{presetDuel&&(s.kind==='duel'&&presetDuel(s))}catch(e){console.log(s.id,'BAD PRESET',e.message);continue}
    const c=[0,0,0,0];for(let i=0;i<trials;i++)c[playScenario(s,PROFILES[name],name+s.id+i)]++;
    const p=k=>Math.round(100*c.slice(k).reduce((a,b)=>a+b,0)/trials);console.log(s.id,(s.title+'        ').slice(0,18),s.kind.padEnd(5),`★ ${String(p(1)).padStart(3)}%  ★★ ${String(p(2)).padStart(3)}%  ★★★ ${String(p(3)).padStart(3)}%`)}}}
