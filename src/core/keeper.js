// Goalkeeper mode: the computer takes the kicks and I keep. A taker has a habit (the corner he likes) and the scout tells it before the kick;
// he follows it most of the time, not always. The kick itself is the same resolveKick() as everywhere; only the computer's choice differs from the duel.
import {aiKick,hash32,ZONE,clamp,gauss} from './rules.js';
export const KEEP_KICKS=10;
/** how often a taker goes to his habit (else his kick is the duel's) */
export const HABIT=.58;
const LIKES=['UL','UR','DL','DR','L','R'];
/** the corner a taker likes: a trait of the player (his id), the same on every phone and in every game */
export const habitOf=id=>LIKES[hash32('habit:'+String(id))%LIKES.length];
/** in words, from the keeper's side of the screen: left and right as the taker sees the goal */
export const ZONE_HE={UL:'הפינה העליונה משמאל',UR:'הפינה העליונה מימין',DL:'הפינה התחתונה משמאל',DR:'הפינה התחתונה מימין',L:'צד שמאל באמצע',R:'צד ימין באמצע'};
/** the computer's kick against my keeper: with the chance `habit` into the taker's corner, otherwise like the duel's computer. Returns {aim, meter, curl, feint, zone, habit} */
export function tendKick(taker,rng,wx=null,habit=HABIT){const base=aiKick(taker.shot,rng,wx),goes=rng()<habit;if(!goes)return {...base,habit:false};
  const zone=habitOf(taker.id),c=ZONE[zone],q=clamp((taker.shot-50)/45,0,1),wide=(c[0]<0?-1:1)*(.25+.35*q),lean=-(wx?.drift||0)*.85;
  return {...base,zone,habit:true,aim:{x:+(c[0]+wide+lean+gauss(rng)*(.34-.14*q)).toFixed(2),y:+clamp(c[1]+gauss(rng)*(.24-.08*q),.2,2.5).toFixed(2)}}}
/** what the scout says about the taker who is about to kick */
export const scoutLine=taker=>`הסקאוט: ${taker.he} אוהב לכוון ל${ZONE_HE[habitOf(taker.id)]}`;
