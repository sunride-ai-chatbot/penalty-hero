// Cloud save: the game kept on this phone is also filed in the same Supabase project as the rooms, under a code the player holds
// (see supabase/saves.sql). The table is closed; only two functions are called. When there is no network or the SQL was never run,
// every call answers {ok:false} and the game carries on from this phone.
import {parseStats} from '../core/stats.js';

/** what is kept in the cloud: who I am and what I won. Not the sound and picture settings, which belong to this phone. */
export const SYNC_KEYS=['name','avatar','stats','look','revealed','club','cups','pid','seen'];
export const ALPHABET='ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // 31 symbols; no I, L, O, 0 or 1, which are easy to mix up
export const CODE_LEN=12,MAX_BYTES=60000;

/** 12 random symbols. fill: fills a Uint8Array with random bytes (the browser's crypto by default). */
export function newCode(fill=globalThis.crypto?.getRandomValues?.bind(globalThis.crypto)){
  const f=fill||(a=>{for(let i=0;i<a.length;i++)a[i]=Math.floor(Math.random()*256);return a});let out='';
  while(out.length<CODE_LEN){const b=new Uint8Array(32);f(b);for(const x of b){if(x<248&&out.length<CODE_LEN)out+=ALPHABET[x%31]}}   // 248 = 8 x 31, so every symbol is equally likely
  return out}
export const formatCode=c=>String(c||'').replace(/(.{4})(?=.)/g,'$1-');
/** what the player typed -> the 12 symbols, or '' when it cannot be a code */
export function parseCode(s){const t=String(s||'').toUpperCase().replace(/[\s\-–־_.]/g,'');return t.length===CODE_LEN&&[...t].every(ch=>ALPHABET.includes(ch))?t:''}

/** the plain data to file: the raw text of every kept key that has something in it */
export function snapshot(read){const keys={};for(const k of SYNC_KEYS){const v=read(k);if(typeof v==='string'&&v!=='')keys[k]=v}return {v:1,keys}}
/** what a save says about its owner, for the "restore this?" question */
export function summarize(data){const k=data&&data.keys||{};const st=parseStats(k.stats);
  return {name:String(k.name||'').slice(0,24),wins:st.wins,played:st.played,goals:st.goals,streak:st.daily.bestStreak,empty:!st.played&&!st.goals&&!st.daily.total&&!st.prac.total}}
export const looksValid=d=>!!d&&typeof d==='object'&&d.v===1&&d.keys&&typeof d.keys==='object'&&Object.values(d.keys).every(v=>typeof v==='string')&&JSON.stringify(d).length<=MAX_BYTES;

export function createCloud({getConfig,read,write,fetchImpl=globalThis.fetch,now=()=>new Date().toISOString(),setT=setTimeout,clearT=clearTimeout,fill,timeoutMs=9000,delayMs=5000}){
  let cfg,busy=null,dirty=false,timer=0,quiet=false;
  async function config(){if(cfg!==undefined)return cfg;try{const c=await getConfig();cfg=c&&c.url&&c.key?{url:String(c.url).replace(/\/+$/,''),key:c.key}:null}catch(e){cfg=null}return cfg}
  async function rpc(name,body){const c=await config();if(!c)return {ok:false,status:0,off:true};
    const ctl=typeof AbortController!=='undefined'?new AbortController():null,t=ctl&&setTimeout(()=>ctl.abort(),timeoutMs);
    try{const r=await fetchImpl(c.url+'/rest/v1/rpc/'+name,{method:'POST',signal:ctl?.signal,headers:{apikey:c.key,'Content-Type':'application/json',...(String(c.key).startsWith('eyJ')?{Authorization:'Bearer '+c.key}:{})},body:JSON.stringify(body)});
      if(!r.ok)return {ok:false,status:r.status,setup:r.status===404};
      let j=null;try{j=await r.json()}catch(e){}return {ok:true,status:r.status,json:j}}
    catch(e){return {ok:false,status:0}}finally{t&&clearTimeout(t)}}
  const code=()=>parseCode(read('saveCode'));
  const api={
    code,get enabled(){return !!code()},get configured(){return cfg!==null},ready:config,
    savedAt:()=>read('saveAt')||'',
    /** switch it on: make a code and file this phone under it */
    async enable(){if(code())return {ok:true,code:code()};const c=newCode(fill);write('saveCode',c);const r=await api.push(true);
      if(!r.ok){write('saveCode','');write('saveAt','')}return {...r,code:c}},
    /** file the save now */
    async push(force=false){const c=code();if(!c)return {ok:false,off:true};if(busy)return busy;dirty=false;clearT(timer);
      const data=snapshot(read);if(!looksValid(data))return {ok:false,tooBig:true};
      busy=(async()=>{const r=await rpc('save_put',{p_code:c,p_data:data});busy=null;if(r.ok)write('saveAt',now());else dirty=true;return r})();return busy},
    /** something worth keeping changed: file it in a few seconds, once for a burst of changes */
    touch(){if(quiet||!code())return;dirty=true;clearT(timer);timer=setT(()=>api.push(),delayMs)},
    /** leaving the page: file what is waiting */
    flush(){if(dirty&&code()){clearT(timer);return api.push()}return null},
    get dirty(){return dirty},
    /** read a save by its code; nothing on this phone changes */
    async fetch(input){const c=parseCode(input);if(!c)return {ok:false,badCode:true};const r=await rpc('save_get',{p_code:c});
      if(!r.ok)return r;const row=Array.isArray(r.json)?r.json[0]:null;if(!row||!looksValid(row.data))return {ok:true,missing:true};
      return {ok:true,code:c,data:row.data,updatedAt:row.updated_at,summary:summarize(row.data)}},
    /** make this phone the saved game: every kept key is replaced, the code is kept, and nothing is filed back on the way */
    apply(code_,data){quiet=true;try{for(const k of SYNC_KEYS)write(k,typeof data.keys[k]==='string'?data.keys[k]:null);write('saveCode',code_);write('saveAt',now())}finally{quiet=false}},
    /** stop filing; the code is forgotten here and the save stays in the cloud */
    disable(){clearT(timer);dirty=false;write('saveCode','');write('saveAt','')},
  };
  return api}

/** the room service's address and key from config/network.json, or null when the game has no Supabase set up */
export async function loadNetConfig(url,fetchImpl=globalThis.fetch){try{const r=await fetchImpl(url,{cache:'no-store'});const c=await r.json();return c&&c.transport==='supabase'&&c.url&&c.key?{url:c.url,key:c.key}:null}catch(e){return null}}
