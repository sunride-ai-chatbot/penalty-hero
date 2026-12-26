// The player's level and the sticker album. The level is worked out from numbers that are already kept (nothing new is stored for it); the album remembers which clubs were beaten.
const clamp0=n=>Math.max(0,Math.floor(+n||0));
/** experience: every kick counts a little, goals, saves and wins more. Pure function of the stats. */
export const xpOf=st=>clamp0(st.shots)+clamp0(st.goals)*2+clamp0(st.saves)*3+clamp0(st.wins)*10+clamp0(st.tourWins)*30+clamp0(st.cupWins)*30+clamp0(st.daily?.total)+clamp0(st.chest?.total)*5+Object.values(st.camp||{}).reduce((t,m)=>t+Object.keys(m||{}).length*3,0)+Object.keys(st.album||{}).length*5;
/** experience needed to enter level n (level 1 at 0): 60, 180, 360, 600 … */
export const xpFor=n=>n<=1?0:30*(n-1)*n;
export function levelOf(xp){let n=1;while(xp>=xpFor(n+1))n++;const lo=xpFor(n),hi=xpFor(n+1);return {level:n,xp,into:xp-lo,span:hi-lo,pct:(xp-lo)/(hi-lo)}}
export const TITLES=[[1,'מתחיל'],[3,'בועט מבטיח'],[6,'חלוץ'],[10,'צלף'],[15,'כוכב'],[22,'אגדה']];
export const titleOf=level=>[...TITLES].reverse().find(([n])=>level>=n)[1];
/** the album: a club is collected when the player beats it. Returns true when it is new. */
export function collect(st,clubId){if(!clubId||st.album[clubId])return false;st.album[clubId]=1;return true}
/** the progress of every league that has clubs in the catalog: {league, country, have, total, done} */
export function albumOf(st,catalog){const out=[];for(const c of catalog.countries){if(c.cup)continue;for(const l of c.leagues){const total=l.clubs.length,have=l.clubs.filter(id=>st.album[id]).length;out.push({country:c,league:l,have,total,done:have===total})}}return out}
