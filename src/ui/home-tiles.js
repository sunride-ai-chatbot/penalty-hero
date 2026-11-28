// The home screen's tiles: the nine pieces of artwork in assets/tiles (blank label bars), with the live Hebrew + English labels drawn over them.
// Order is the reading order of the approved reference, left to right, three to a row.
export const TILES=[
  {mode:'king',    img:'king',    he:'מלך הפנדלים',      en:'PENALTY KING'},
  {mode:'cabinet', img:'cabinet', he:'ארון גביעים',      en:'TROPHY ROOM'},
  {mode:'prac',    img:'prac',    he:'תרגול',            en:'PRACTICE'},
  {mode:'daily',   img:'daily',   he:'אתגר יומי',        en:'DAILY CHALLENGE'},
  {mode:'stats',   img:'stats',   he:'הסטטיסטיקה שלי',   en:'MY STATS'},
  {mode:'cup',     img:'cup',     he:'ליגת חברים',       en:'FRIENDS LEAGUE'},
  {mode:'tour',    img:'tour',    he:'טורניר נוקאאוט',   en:'KNOCKOUT'},
  {mode:'surv',    img:'surv',    he:'הישרדות',          en:'SURVIVAL'},
  {mode:'settings',img:'settings',he:'הגדרות',           en:'SETTINGS'}];
export const SIZES={king:[406,360],cabinet:[403,360],prac:[397,360],daily:[402,360],stats:[420,340],cup:[420,345],tour:[420,341],surv:[401,360],settings:[405,360]};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/** the tiles as real buttons: the picture is an <img> (cacheable), the words are live text so they stay readable, translatable and accessible */
export function tilesHtml(asset){
  return TILES.map(t=>{const [w,h]=SIZES[t.img];
    return `<button type="button" class="mtile" data-mode="${t.mode}" aria-label="${esc(t.he)} · ${esc(t.en)}"><img src="${esc(asset('tiles/'+t.img+'.webp'))}" width="${w}" height="${h}" alt="" decoding="async"><span class="tl" aria-hidden="true"><b>${esc(t.he)}</b><small dir="ltr">${esc(t.en)}</small></span></button>`}).join('')}
