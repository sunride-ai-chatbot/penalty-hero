// A challenge sent as a link, with no server: five kicks that are the same for everyone (the same takers, the same keeper, the same dice, from a seed in the link).
// The link also carries the sender's name and how many he scored, so the friend sees what to beat. Nothing is stored anywhere but on the two phones.
export const KICKS=5;
export const cleanChName=s=>String(s||'').replace(/[\u0000-\u001f<>&"']/g,'').replace(/\s+/g,' ').trim().slice(0,24);
const SEED=/^[0-9a-f]{8}$/,CLUB=/^[A-Za-z0-9:_.-]{2,40}$/;
export const newSeed=(rnd=Math.random)=>Math.floor(rnd()*2**32).toString(16).padStart(8,'0');
/** the link's query for a finished challenge: seed, the club of the takers, the club of the keeper, goals out of five, the sender's name */
export function challengeQuery({seed,my,opp,goals,name}){const q=new URLSearchParams();q.set('ch',seed);q.set('a',my);q.set('b',opp);q.set('g',String(Math.max(0,Math.min(KICKS,Math.floor(goals)))));
  const n=cleanChName(name);if(n)q.set('n',n);return q.toString()}
/** read a link's query; null when it is not a well-formed challenge. `known(id)` says whether a club id exists. */
export function parseChallenge(search,known=()=>true){try{const q=new URLSearchParams(search),seed=q.get('ch'),a=q.get('a'),b=q.get('b'),g=q.get('g');
  if(!seed||!SEED.test(seed)||!CLUB.test(a||'')||!CLUB.test(b||'')||!/^[0-5]$/.test(g||'')||!known(a)||!known(b))return null;
  return {seed,my:a,opp:b,goals:+g,name:cleanChName(q.get('n'))}}catch(e){return null}}
/** the key that makes the dice of the kicks (runDaily takes it as a salt) */
export const keyOf=seed=>'ch:'+seed;
/** how my result stands against the sender's */
export function verdict(mine,theirs,name='החבר'){return mine>theirs?{won:true,text:`ניצחת את ${name}: ${mine} מול ${theirs}`}:mine<theirs?{won:false,text:`${name} ניצח: ${theirs} מול ${mine}`}:{won:null,text:`תיקו מול ${name}: ${mine} מול ${theirs}`}}
