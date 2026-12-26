// Head-to-head records against friends you played over a link, kept on this phone. The key is the friend's name as typed (lower case, trimmed); no id, nothing is sent.
export const MAX_RIVALS=30;
export const rivalKey=name=>String(name||'').replace(/\s+/g,' ').trim().toLowerCase().slice(0,24);
/** record one finished duel; returns the new record, or null when the name is empty */
export function recordRival(st,name,won){const k=rivalKey(name);if(!k)return null;
  const R=st.rivals,r=R[k]||(R[k]={name:String(name).replace(/\s+/g,' ').trim().slice(0,24),w:0,l:0,t:0});
  if(won)r.w++;else r.l++;r.t=Date.now();
  const keys=Object.keys(R);if(keys.length>MAX_RIVALS)for(const old of keys.sort((a,b)=>R[a].t-R[b].t).slice(0,keys.length-MAX_RIVALS))delete R[old];
  return {...r}}
export const rivalOf=(st,name)=>{const r=st.rivals[rivalKey(name)];return r?{...r}:null};
/** the line the result card shows: "המאזן מול דני: 5 מול 3" (the player's wins first) */
export function rivalLine(r){if(!r)return '';const g=r.w+r.l;if(g<2)return `המשחק הראשון מול ${r.name}`;
  return r.w===r.l?`המאזן מול ${r.name}: ${r.w} מול ${r.l}, תיקו`:`המאזן מול ${r.name}: ${r.w} מול ${r.l}`+(r.w<r.l?', זמן לנקמה':'')}
