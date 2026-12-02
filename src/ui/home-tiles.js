// The home screen's tiles: the twelve pieces of artwork in assets/tiles (blank label bars), with the live Hebrew + English labels drawn over them.
// They sit on a 3D ring (ring.js); the two ways to start a game, against the computer and online, are the first two.
export const TILES=[
  {mode:'cpu',     img:'cpu',     he:'מול המחשב',        en:'VS COMPUTER'},
  {mode:'net',     img:'net',     he:'מול חבר ברשת',     en:'ONLINE MATCH'},
  {mode:'keeper',  img:'keeper',  he:'מלך השוערים',      en:'KEEPER KING'},
  {mode:'cabinet', img:'cabinet', he:'ארון גביעים',      en:'TROPHY ROOM'},
  {mode:'prac',    img:'prac',    he:'אימון',             en:'TRAINING'},
  {mode:'challenge',img:'challenge',he:'האתגר',          en:'THE CHALLENGE'},
  {mode:'daily',   img:'daily',   he:'אתגר יומי',        en:'DAILY CHALLENGE'},
  {mode:'stats',   img:'stats',   he:'הסטטיסטיקה שלי',   en:'MY STATS'},
  {mode:'cup',     img:'cup',     he:'ליגת חברים',       en:'FRIENDS LEAGUE'},
  {mode:'tour',    img:'tour',    he:'טורניר נוקאאוט',   en:'KNOCKOUT'},
  {mode:'surv',    img:'surv',    he:'הישרדות',          en:'SURVIVAL'},
  {mode:'settings',img:'settings',he:'הגדרות',           en:'SETTINGS'}];
export const SIZES={cpu:[405,360],net:[405,360],keeper:[405,360],challenge:[405,360],cabinet:[403,360],prac:[397,360],daily:[402,360],stats:[420,340],cup:[420,345],tour:[420,341],surv:[401,360],settings:[405,360]};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/** the tiles as real buttons: the picture is an <img> (cacheable), the words are live text so they stay readable, translatable and accessible.
 *  state.done: modes finished for today (a green check, dimmed, not opened until tomorrow); state.pulse: modes with news (blink green + "new"). */
export function tilesHtml(asset,state={}){const done=state.done||new Set(),pulse=state.pulse||new Set(),rename=state.rename||{};
  /* an invitation: the league's invitation is a tile of its own, the duel's invitation renames "online" */
  const list=[...(state.extra||[]),...TILES].map(t=>rename[t.mode]?{...t,...rename[t.mode]}:t);
  return list.map(t=>{const [w,h]=SIZES[t.img],d=done.has(t.mode),n=!d&&pulse.has(t.mode);
    return `<button type="button" class="mtile${d?' done':''}${n?' pulse':''}" tabindex="-1" data-mode="${t.mode}"${d?' aria-disabled="true"':''} aria-label="${esc(t.he)} · ${esc(t.en)}${d?' · הושלם היום, חוזרים מחר':''}${n?' · חדש':''}"><img src="${esc(asset('tiles/'+t.img+'.webp'))}" width="${w}" height="${h}" alt="" decoding="async"><span class="tl" aria-hidden="true"><b>${esc(t.he)}</b><small dir="ltr">${esc(t.en)}</small></span>${d?`<span class="tk" aria-hidden="true"><svg viewBox="0 0 24 24" width="62%" height="62%" fill="none" stroke="#052a14" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg></span><span class="tb" aria-hidden="true">חוזרים מחר</span>`:''}${n?'<span class="tn" aria-hidden="true">חדש!</span>':''}</button>`}).join('')}
