// Conditions on the pitch: rain, mist and wind. A condition only changes a few numbers inside the shared kick (the width of
// the white window, how much the sight sways, how far the wind carries the ball), so a kick stays one function of
// (both choices, the seed, the condition) and two phones that agree on the condition agree on the result.
// Where the condition comes from: the stadium that was chosen (rain, mist) in the solo modes and against the computer;
// the date in the daily challenge ("today's weather", the same for everybody); the host of the room in a duel between friends.
// Practice has none: it measures distance from a marked spot.

/** window: multiplier of the white window · sway: multiplier of the sight's sway · drift: metres the wind carries the ball (+ to the right of the screen)
 *  field: the stadium picture that matches the condition (forced for the daily and for a friend's duel, so both phones show the same weather) */
const BASE={window:1,sway:1,drift:0,field:null};
export const CONDITIONS={
  clear:{...BASE,id:'clear',name:'בהיר'},
  rain:{...BASE,id:'rain',name:'גשם',window:.8,sway:1.1,field:'rain',tip:'האזור הלבן צר יותר'},
  mist:{...BASE,id:'mist',name:'ערפל',sway:1.5,field:'mist',tip:'הכוונת מתנדנדת יותר'},
  'wind-l':{...BASE,id:'wind-l',name:'רוח קלה',drift:-.3,field:'dusk'},
  'wind-r':{...BASE,id:'wind-r',name:'רוח קלה',drift:.3,field:'dusk'},
  'gale-l':{...BASE,id:'gale-l',name:'רוח חזקה',drift:-.6,field:'dusk'},
  'gale-r':{...BASE,id:'gale-r',name:'רוח חזקה',drift:.6,field:'dusk'}};
export const CLEAR=CONDITIONS.clear;
export const IDS=Object.keys(CONDITIONS);
/** `force`: the picture of the stadium follows the condition (not the player's own choice) */
export const weatherOf=(id,force=false)=>({...(CONDITIONS[id]||CLEAR),force:!!force&&!!(CONDITIONS[id]||CLEAR).field&&id!=='clear'});
/** the condition a stadium brings with it when the player chose it: the rain stadium rains, the mist stadium is foggy, the rest are clear */
export const fieldWeather=field=>field==='rain'||field==='mist'?weatherOf(field):weatherOf('clear');
const fnv=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h>>>0};
const POOL=['wind-r','rain','wind-l','mist','gale-r','rain','gale-l','mist'];
/** today's weather in the daily challenge: from the date alone, so it is the same for everybody, and forced on the picture */
export const dailyWeather=key=>weatherOf(POOL[fnv('wx:'+String(key))%POOL.length],true);
/** the wind, in words and numbers: how far it carries the ball, and to which side of the screen */
export const driftCm=wx=>Math.round(Math.abs(wx?.drift||0)*100);
export const driftSide=wx=>(wx?.drift||0)<0?'שמאלה':'ימינה';
/** one short line for the pill over the pitch and for the daily's card */
export function weatherLine(wx){if(!wx||wx.id==='clear')return '';
  if(wx.drift)return `${wx.name} ${wx.drift<0?'←':'→'} הכדור סוטה ${driftCm(wx)} ס״מ ${driftSide(wx)}`;
  return `${wx.name} · ${wx.tip}`}
