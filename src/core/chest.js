// The daily chest: opened once a day from the home screen. Consecutive days build a streak; a joker (earned every seventh day) saves one missed day.
// The prizes are cosmetic only (medals in the cabinet) and there is no currency. Pure functions over the stats object.
import {dayKey,dayBefore} from './stats.js';
export const CYCLE=7;
const twoBefore=key=>dayBefore(dayBefore(key));
/** what the home screen shows for this day */
export function chestState(st,key=dayKey()){const C=st.chest,opened=C.last===key;
  /* a streak is alive if the last opening was today or yesterday, or the day before with a joker in hand */
  const alive=opened||C.last===dayBefore(key)||(C.last===twoBefore(key)&&C.joker>0);
  const streak=alive?C.streak:0,next=opened?streak:streak+1;
  return {opened,streak,day:((Math.max(1,next)-1)%CYCLE)+1,joker:C.joker>0,saves:!opened&&C.last===twoBefore(key)&&C.joker>0,total:C.total,best:C.best}}
/** open today's chest. Returns what happened, or null when it was already opened today. */
export function openChest(st,key=dayKey()){const C=st.chest;if(C.last===key)return null;
  let used=false;
  if(C.last===dayBefore(key))C.streak+=1;
  else if(C.last===twoBefore(key)&&C.joker>0){C.streak+=1;C.joker-=1;used=true}
  else C.streak=1;
  C.last=key;C.total+=1;C.best=Math.max(C.best,C.streak);
  const week=C.streak%CYCLE===0;if(week)C.joker=1;
  return {streak:C.streak,day:((C.streak-1)%CYCLE)+1,week,jokerUsed:used,joker:C.joker>0}}
