// The gold line icons of the game, drawn on a 24x24 grid and painted with the page's gold gradient (#phGold, defined once in index.html).
const P={
 user:'<circle cx="12" cy="8.2" r="3.7"/><path d="M4.600 20.200c.6-4 3.500-6.200 7.400-6.200s6.800 2.200 7.400 6.200"/>',
 gamepad:'<path d="M7.600 6.800h8.800a4.600 4.600 0 0 1 4.500 3.700l1 5.300a2.700 2.700 0 0 1-4.700 2.200L15.600 16H8.400l-1.600 2a2.700 2.700 0 0 1-4.700-2.200l1-5.300a4.600 4.600 0 0 1 4.500-3.700z"/><path d="M8.200 9.800v3.200M6.600 11.400h3.200"/><circle cx="15.600" cy="10.400" r=".7"/><circle cx="17.700" cy="12.500" r=".7"/>',
 globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.800 2.600 4.200 5.600 4.200 9S14.800 18.400 12 21c-2.800-2.600-4.200-5.600-4.200-9S9.200 5.600 12 3z"/>',
 play:'<path class="fl" d="M7.500 4.800v14.400L19.200 12z"/>',
 calendar:'<rect x="3.500" y="5" width="17" height="15.500" rx="3.200"/><path d="M8 3v4M16 3v4M3.500 10h17"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.200h.01M12 17.200h.01" stroke-width="2.400"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.200"/><circle cx="12" cy="12" r="1.500" class="fl"/>',
 trophy:'<path d="M7 4h10v5.200a5 5 0 0 1-10 0z"/><path d="M7 6.200H4.600v1.400A3.600 3.600 0 0 0 8.200 11M17 6.200h2.400v1.400A3.600 3.600 0 0 1 15.800 11"/><path d="M12 14.200v3.300M9.300 17.500h5.400v3H9.300zM8 20.500h8"/>',
 bars:'<path d="M5.500 19.500V12.500M12 19.500V5M18.500 19.500v-5.500" stroke-width="3"/>',
 people:'<circle cx="12" cy="8.200" r="3.100"/><circle cx="5.400" cy="10.200" r="2.300"/><circle cx="18.600" cy="10.200" r="2.300"/><path d="M6.300 20c0-3.500 2.500-5.600 5.700-5.600s5.700 2.100 5.700 5.600M2 18.200c0-2.200 1.400-3.600 3.400-3.600M22 18.200c0-2.200-1.400-3.600-3.400-3.600"/>',
 crown:'<path d="M3.400 8.200l4.100 3.700L12 4.800l4.500 7.100 4.100-3.700-1.800 10H5.200z"/><path d="M5.600 20.800h12.800"/>',
 flame:'<path d="M12 2.400c.8 3.700 5.400 5.800 5.400 10.600A5.400 5.400 0 0 1 12 18.500a5.400 5.400 0 0 1-5.400-5.500c0-2.300 1-3.700 2.200-4.800.2 1.600 1 2.400 2 2.700-.2-3.100.1-5.700 1.200-8.500z"/><path d="M12 21.400c-1.400 0-2.700-.4-3.700-1.100M12 21.400c1.400 0 2.700-.4 3.700-1.100"/>',
 gear:'<path d="M10.200 2.800h3.600l.5 2.500 1.600.9 2.400-.9 1.800 3.100-1.900 1.700v1.800l1.900 1.700-1.800 3.100-2.400-.9-1.600.9-.5 2.500h-3.600l-.5-2.500-1.600-.9-2.400.9-1.800-3.100 1.900-1.700v-1.800L3.900 8.200l1.800-3.100 2.400.9 1.600-.9z"/><circle cx="12" cy="12" r="3.200"/>',
 sound:'<path d="M4 9.500h3.500L12 6v12l-4.500-3.500H4z"/><path d="M15.500 9.200a4 4 0 0 1 0 5.600M18.200 6.800a7.600 7.600 0 0 1 0 10.400"/>',
 mute:'<path d="M4 9.500h3.500L12 6v12l-4.500-3.500H4z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>',
 share:'<circle cx="6" cy="12" r="2.700"/><circle cx="17.600" cy="5.800" r="2.700"/><circle cx="17.600" cy="18.200" r="2.700"/><path d="M8.300 10.700l7-3.600M8.300 13.300l7 3.600"/>',
 exit:'<path d="M13.500 4.500H7.200A2.700 2.700 0 0 0 4.500 7.200v9.600a2.700 2.700 0 0 0 2.700 2.700h6.300"/><path d="M10 12h10M16.600 8.400L20.200 12l-3.600 3.600"/>',
 note:'<path d="M9 18.200V5.600l10-2v12.200"/><circle cx="6.800" cy="18.200" r="2.600" class="fl"/><circle cx="16.800" cy="15.800" r="2.600" class="fl"/>',
 close:'<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>',
 back:'<path d="M15 5.200L8.200 12 15 18.800"/>',
 gauge:'<path d="M3.600 17.500a9 9 0 1 1 16.800 0"/><path d="M12 14.500l3.800-4.800"/><circle cx="12" cy="14.800" r="1.100" class="fl"/>',
 ball:'<circle cx="12" cy="12" r="9"/><path d="M12 8.200l3.400 2.500-1.300 4h-4.200l-1.300-4z"/><path d="M12 8.200V3.200M15.400 10.700l4.700-1.600M14.100 14.700l2.900 4M9.900 14.700l-2.900 4M8.600 10.700L3.900 9.100"/>',
 lock:'<rect x="5" y="10.500" width="14" height="10" rx="2.600" class="fl"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" stroke-width="2"/>',
 check:'<path d="M4.800 12.800l4.600 4.600L19.400 6.800" stroke-width="2.800"/>',
 trophyfill:'<path class="gf" d="M7 3.500h10v6a5 5 0 0 1-10 0z"/><path d="M7 5.800H4.200v1.900a3.900 3.900 0 0 0 4 3.800M17 5.800h2.800v1.900a3.900 3.900 0 0 1-4 3.800"/><path class="gf" d="M10.800 14.300h2.400v3.400h-2.400zM8.200 17.700h7.600l.6 3H7.600z"/><path class="hl" d="M9 5.500v3.700a3 3 0 0 0 1.600 2.600"/>'
};
export const ic=(name,{size=24,cls=''}={})=>`<svg class="gi ${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false">${P[name]||''}</svg>`;
export const ICON_NAMES=Object.keys(P);
/** a gold laurel branch (the stem bends up and the leaves alternate along it); mirrored with CSS for the other side */
export function laurel({h=64,leaves=9}={}){const B=(t,a,b,c)=>(1-t)*(1-t)*a+2*(1-t)*t*b+t*t*c,D=(t,a,b,c)=>2*(1-t)*(b-a)+2*t*(c-b);let out='';
  for(let i=0;i<leaves;i++){const t=.1+.88*i/(leaves-1),x=B(t,10,2,26),y=B(t,62,30,4),dx=D(t,10,2,26),dy=D(t,62,30,4),ang=Math.atan2(dy,dx)*180/Math.PI,s=1-.35*t;
    for(const side of [-1,1])out+=`<path d="M0 0C3.500-4.200 8.500-4.200 12 0 8.500 4.200 3.500 4.200 0 0z" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(ang+side*(48-14*t)).toFixed(0)}) scale(${(s*.95).toFixed(2)})"/>`}
  return `<svg class="laurel" viewBox="0 0 40 66" width="${(h*40/66).toFixed(0)}" height="${h}" aria-hidden="true" focusable="false"><path d="M10 62C2 30 8 12 26 4" fill="none" stroke="url(#phGoldV)" stroke-width="1.600" stroke-linecap="round"/><g fill="url(#phGoldV)">${out}</g></svg>`}
