// The gold icon pictures (assets/icons, cut from one sheet) and the small squares that show how each kick went. They replace the system emoji in the interface.
import {esc} from './crest.js';
export const ICON_NAMES=['medal','glove','boot','trophy','calendar','crown','flame','ball','lock','chest','star','shield'];
export const goldIcon=(asset,name,size=22,cls='')=>`<img class="gi ${cls}" src="${esc(asset('icons/'+name+'.webp'))}" width="${size}" height="${size}" alt="" decoding="async">`;
/** one square per kick: kinds 'g' green (scored or saved), 'y' yellow (missed by himself), 'k' dark (conceded), '' not kicked yet */
export const kickMarks=kinds=>`<span class="mkrow" role="img" aria-label="${kinds.filter(k=>k==='g').length} מתוך ${kinds.length}">${kinds.map(k=>`<i class="mk ${k}"></i>`).join('')}</span>`;
