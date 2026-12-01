// The link that lets a friend watch a duel from his own phone: ?watch=CODE. It is never an invitation to play (that is ?room=CODE), and a link that has both is a game.
import {cleanCode} from '../net/transport.js';
/** the watch link for a room, built from the address the game is on (a debug or test query is dropped) */
export const watchLinkOf=(href,code)=>{const u=new URL(href);u.search='';u.hash='';u.searchParams.set('watch',cleanCode(code));return u.href};
/** the code in a page's query, only when it is a whole room code and the same link does not invite to play */
export const watchCodeOf=search=>{const p=new URLSearchParams(search);if(p.get('room')||p.get('pen'))return '';const c=cleanCode(p.get('watch'));return c.length===6?c:''};
/** the words that travel with the link: who plays (name and club, as the invitation to play says it) */
export const watchText=who=>`${who} משחק עכשיו דו־קרב פנדלים. בואו לצפות ולהגיב`;
