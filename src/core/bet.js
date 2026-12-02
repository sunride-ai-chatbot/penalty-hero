// A friendly stake on a duel: what the loser owes, as one short line the friends agreed on. No money, no accounts, nothing is kept anywhere but the two phones:
// the host chooses it when he opens the room, it travels with the start of the duel, and it is only ever shown (the duel itself never looks at it).
export const BET_MAX=28;
/** the stakes on offer; "אחר" lets the host write his own */
export const BETS=['פיצה','קפה','גלידה','ארוחת צהריים','סבב שתייה','שוקולד'];
/** characters that never belong in a line of text that is shown to somebody else: controls, the invisible direction marks that can flip a line, and the byte-order mark */
const HIDDEN=/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁩﻿]/g;
/** the stake as it travels and as it is shown: plain text, one line, at most BET_MAX characters (counted as people count them, not as UTF-16 does); anything that is not text becomes "no stake" */
export function cleanBet(s){if(typeof s!=='string')return '';
  const t=s.replace(HIDDEN,' ').replace(/https?:\/\/\S*|www\.\S*/gi,' ').replace(/[<>&"`\\]/g,' ').replace(/\s+/g,' ').trim();
  return [...t].slice(0,BET_MAX).join('').trim()}
/** "על הפרק: פיצה" */
export const betLine=bet=>bet?`על הפרק: ${bet}`:'';
/** the two lines of the result: what it was about, and who owes it to whom (the phrase fits any stake, a pizza or "washing the dishes for a week") */
export function betResult({bet,won,otherName}){const who=String(otherName||'').trim()||'היריב';
  return won?{title:'ניצחת בהימור!',lines:[betLine(bet),`${who} חייב לך את זה`]}:{title:'הפסדת בהימור',lines:[betLine(bet),`אתה חייב את זה ל־${who}`]}}
/** the words that travel with the result card */
export const betText=({winner,loser,gw,gl,bet})=>`${winner} ניצח את ${loser} ${gw}:${gl} בדו־קרב פנדלים${bet?`. על הפרק היה: ${bet}`:''}`;
