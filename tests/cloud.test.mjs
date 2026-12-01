import test from 'node:test';
import assert from 'node:assert/strict';
import {newCode,parseCode,formatCode,snapshot,summarize,looksValid,createCloud,loadNetConfig,ALPHABET,SYNC_KEYS,CODE_LEN} from '../src/net/cloud.js';
import {shouldAsk,parseAsk,plays,MAX_ASKS,GAP_DAYS,MIN_PLAYS} from '../src/ui/a2hs.js';
import {readFileSync} from 'node:fs';

/** a stand-in for the Supabase table behind the two functions, with the same checks as supabase/saves.sql */
function fakeServer({down=false,missing=false}={}){const rows=new Map(),calls=[];
  const fetchImpl=async(url,opt)=>{const name=url.split('/rpc/')[1],body=JSON.parse(opt.body);calls.push({name,body,headers:opt.headers});
    if(down)throw new Error('offline');if(missing)return {ok:false,status:404,json:async()=>({})};
    if(name==='save_put'){if(!/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{12}$/.test(body.p_code)||JSON.stringify(body.p_data).length>60000)return {ok:false,status:400,json:async()=>({})};
      rows.set(body.p_code,{data:body.p_data,updated_at:'2026-12-01T10:00:00Z'});return {ok:true,status:200,json:async()=>'2026-12-01T10:00:00Z'}}
    if(name==='save_get'){const r=rows.get(body.p_code);return {ok:true,status:200,json:async()=>r?[r]:[]}}
    return {ok:false,status:404,json:async()=>({})}};
  return {rows,calls,fetchImpl}}
/** one phone: a localStorage in a plain object, a clock that only moves when told to */
function phone(server,{cfg={url:'https://x.supabase.co/',key:'sb_publishable_abc'},keys={}}={}){const mem={...keys},timers=[];
  const read=k=>mem[k]??'',write=(k,v)=>{if(v===null)delete mem[k];else mem[k]=v;if(on)on(k)};let on=null;
  const cloud=createCloud({getConfig:async()=>cfg,read,write,fetchImpl:server.fetchImpl,now:()=>'2026-12-01T10:00:01Z',setT:(f,ms)=>{timers.push({f,ms});return timers.length},clearT:i=>{if(timers[i-1])timers[i-1].dead=true},delayMs:5000,timeoutMs:50});
  on=k=>{if(SYNC_KEYS.includes(k))cloud.touch()};
  return {mem,cloud,read,write,fire:async()=>{for(const t of timers.splice(0))if(!t.dead)await t.f()},timers}}

test('a code is 12 symbols without the look-alikes, and every one is different',()=>{
  const seen=new Set(),count={};for(let i=0;i<2000;i++){const c=newCode();assert.equal(c.length,CODE_LEN);for(const ch of c){assert.ok(ALPHABET.includes(ch),ch);count[ch]=(count[ch]||0)+1}seen.add(c)}
  assert.equal(seen.size,2000);for(const bad of 'ILO01')assert.ok(!ALPHABET.includes(bad));
  const n=2000*CODE_LEN/31;for(const ch of ALPHABET)assert.ok(count[ch]>n*.8&&count[ch]<n*1.2,ch+' '+count[ch])});
test('bytes that would favour some symbols are refused, and the loop still ends once good bytes come',()=>{
  let round=0;const c=newCode(a=>{round++;for(let i=0;i<a.length;i++)a[i]=round<3?249+(i%7):i%31});assert.equal(c.length,CODE_LEN);assert.ok(round>=3);for(const ch of c)assert.ok(ALPHABET.includes(ch))});
test('what the player types is cleaned: case, dashes, spaces, the wrong length or the look-alikes',()=>{
  assert.equal(parseCode(' k7qm-3xwd 9abf '),'K7QM3XWD9ABF');assert.equal(parseCode('K7QM–3XWD–9ABF'),'K7QM3XWD9ABF');
  assert.equal(parseCode('K7QM3XWD9AB'),'');assert.equal(parseCode('K7QM3XWD9ABFF'),'');assert.equal(parseCode('K7QM3XWD9AB0'),'');assert.equal(parseCode('K7QM3XWD9ABO'),'');assert.equal(parseCode(''),'');assert.equal(parseCode(null),'');
  assert.equal(formatCode('K7QM3XWD9ABF'),'K7QM-3XWD-9ABF')});
test('the snapshot holds the kept keys that have something, and the summary reads the stats',()=>{
  const mem={name:'דני',stats:JSON.stringify({played:4,wins:3,goals:11,v:1}),look:'{}',avatar:'',settings:'{"vol":3}',pid:'pab12cd34'};
  const snap=snapshot(k=>mem[k]??'');assert.deepEqual(Object.keys(snap.keys).sort(),['look','name','pid','stats']);assert.ok(!('settings' in snap.keys));assert.ok(looksValid(snap));
  const s=summarize(snap);assert.equal(s.name,'דני');assert.equal(s.wins,3);assert.equal(s.goals,11);assert.equal(s.played,4);assert.equal(s.empty,false);
  assert.equal(summarize(snapshot(()=>'')).empty,true);assert.equal(summarize(null).empty,true)});
test('a save that is not ours or too big is not valid',()=>{
  assert.ok(!looksValid(null));assert.ok(!looksValid({v:2,keys:{}}));assert.ok(!looksValid({v:1,keys:{a:5}}));assert.ok(!looksValid({v:1,keys:{name:'x'.repeat(61000)}}));assert.ok(looksValid({v:1,keys:{name:'x'}}))});

test('switching on files this phone under a new code; another phone reads it back and becomes it',async()=>{
  const srv=fakeServer(),a=phone(srv,{keys:{name:'נועה',stats:JSON.stringify({played:7,wins:5,goals:20,v:1}),club:'barca',revealed:'["x"]',settings:'{"vol":1}'}});
  const r=await a.cloud.enable();assert.ok(r.ok);assert.match(r.code,/^[A-Z2-9]{12}$/);assert.equal(a.cloud.code(),r.code);assert.equal(a.mem.saveAt,'2026-12-01T10:00:01Z');
  assert.equal(srv.calls[0].name,'save_put');assert.equal(srv.calls[0].body.p_code,r.code);assert.equal(srv.calls[0].body.p_data.keys.name,'נועה');assert.ok(!('settings' in srv.calls[0].body.p_data.keys));
  assert.equal(srv.calls[0].headers.apikey,'sb_publishable_abc');assert.ok(!('Authorization' in srv.calls[0].headers));   /* a sb_publishable key is not a JWT */
  const b=phone(srv,{keys:{name:'ישן',look:'{"old":1}',settings:'{"vol":3}',revealed:'["old"]'}});
  const got=await b.cloud.fetch(formatCode(r.code).toLowerCase());assert.ok(got.ok&&!got.missing);assert.equal(got.summary.name,'נועה');assert.equal(got.summary.wins,5);
  assert.equal(b.mem.name,'ישן');   /* reading changes nothing */
  b.cloud.apply(got.code,got.data);assert.equal(b.mem.name,'נועה');assert.equal(b.mem.club,'barca');assert.ok(!('look' in b.mem),'a key the save does not have is removed, not left from the old game');
  assert.equal(b.mem.settings,'{"vol":3}','this phone keeps its own sound and picture settings');assert.equal(b.cloud.code(),r.code);assert.equal(srv.calls.filter(c=>c.name==='save_put').length,1,'restoring files nothing back');b.timers.length&&assert.ok(b.timers.every(t=>t.dead),'and starts no timer')});
test('a burst of changes is filed once, a few seconds after the last one',async()=>{
  const srv=fakeServer(),a=phone(srv,{keys:{name:'א'}});await a.cloud.enable();const n0=srv.calls.length;
  a.write('stats','{"v":1,"played":1}');a.write('stats','{"v":1,"played":2}');a.write('look','{}');assert.equal(a.cloud.dirty,true);assert.equal(srv.calls.length,n0);
  await a.fire();assert.equal(srv.calls.length,n0+1);assert.equal(JSON.parse(srv.calls.at(-1).body.p_data.keys.stats).played,2);assert.equal(a.cloud.dirty,false);
  a.write('settings','{"vol":2}');a.write('saveAt','x');assert.equal(a.cloud.dirty,false,'sound settings and the bookkeeping are not worth a trip');
  a.write('stats','{"v":1,"played":3}');const f=a.cloud.flush();assert.ok(f);await f;assert.equal(srv.calls.length,n0+2);assert.equal(a.cloud.flush(),null)});
test('nothing is filed while switched off',async()=>{const srv=fakeServer(),a=phone(srv,{keys:{name:'א'}});a.write('stats','{"v":1}');assert.equal(a.timers.length,0);assert.equal(srv.calls.length,0);assert.equal(a.cloud.flush(),null);
  assert.deepEqual(await a.cloud.push(),{ok:false,off:true})});
test('stopping forgets the code here and files nothing more',async()=>{const srv=fakeServer(),a=phone(srv,{keys:{name:'א'}});await a.cloud.enable();a.cloud.disable();assert.equal(a.cloud.enabled,false);const n=srv.calls.length;a.write('stats','{"v":1}');await a.fire();assert.equal(srv.calls.length,n)});
test('offline: switching on fails cleanly and leaves no code; a failed filing stays waiting',async()=>{
  const srv=fakeServer({down:true}),a=phone(srv,{keys:{name:'א'}});const r=await a.cloud.enable();assert.equal(r.ok,false);assert.equal(r.status,0);assert.equal(a.cloud.enabled,false);assert.equal(a.mem.saveCode,'');
  const srv2=fakeServer(),b=phone(srv2,{keys:{name:'א'}});await b.cloud.enable();srv2.rows.clear();
  const down=fakeServer({down:true});const c=phone(down,{keys:{name:'ב',saveCode:b.cloud.code()}});c.write('stats','{"v":1}');await c.fire();assert.equal(c.cloud.dirty,true,'it tries again on the next change or when the page closes')});
test('the server without the SQL answers 404, and the card says so',async()=>{const a=phone(fakeServer({missing:true}),{keys:{name:'א'}});const r=await a.cloud.enable();assert.equal(r.ok,false);assert.equal(r.setup,true);
  const f=await a.cloud.fetch('K7QM3XWD9ABF');assert.equal(f.setup,true)});
test('no Supabase in the config: everything answers off, and nothing is called',async()=>{const srv=fakeServer(),a=phone(srv,{cfg:null,keys:{name:'א'}});await a.cloud.ready();assert.equal(a.cloud.configured,false);
  const r=await a.cloud.enable();assert.equal(r.ok,false);assert.equal(r.off,true);assert.equal(srv.calls.length,0)});
test('a bad or unknown code is told apart',async()=>{const srv=fakeServer(),a=phone(srv);assert.equal((await a.cloud.fetch('abc')).badCode,true);const r=await a.cloud.fetch('K7QM3XWD9ABF');assert.ok(r.ok&&r.missing)});
test('the network config is read only when it is Supabase',async()=>{
  const f=o=>async()=>({json:async()=>o});assert.deepEqual(await loadNetConfig('u',f({transport:'supabase',url:'a',key:'b'})),{url:'a',key:'b'});
  assert.equal(await loadNetConfig('u',f({transport:'local'})),null);assert.equal(await loadNetConfig('u',async()=>{throw new Error('x')}),null)});
test('a JWT-style key also goes in the Authorization header',async()=>{const srv=fakeServer(),a=phone(srv,{cfg:{url:'https://x.co',key:'eyJabc'},keys:{name:'א'}});await a.cloud.enable();assert.equal(srv.calls[0].headers.Authorization,'Bearer eyJabc')});
test('the SQL closes the table and exposes only the two functions',()=>{const sql=readFileSync(new URL('../supabase/saves.sql',import.meta.url),'utf8');
  assert.match(sql,/enable row level security/);assert.match(sql,/revoke all on public\.player_saves from anon, authenticated/);assert.match(sql,/security definer/g);
  assert.match(sql,/grant execute on function public\.save_put/);assert.match(sql,/grant execute on function public\.save_get/);assert.ok(!/grant (select|insert|update|delete)/i.test(sql),'no direct table grant');
  assert.match(sql,/length\(p_data::text\) > 60000/);assert.match(sql,/\[ABCDEFGHJKMNPQRSTUVWXYZ2-9\]\{12\}/)});

test('the home-screen card: only Safari on an iPhone, after a few games, a few times, spaced out',()=>{
  const ua='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  const st={played:2,pracRuns:1},ask={n:0,at:0,done:false},now=Date.UTC(2026,11,1);const base={ua,standalone:false,stats:st,ask,now};
  assert.equal(plays(st),3);assert.equal(MIN_PLAYS,3);assert.equal(shouldAsk(base),true);
  assert.equal(shouldAsk({...base,standalone:true}),false,'already on the home screen');assert.equal(shouldAsk({...base,ua:'Mozilla/5.0 (Linux; Android 14) Chrome/120'}),false);
  assert.equal(shouldAsk({...base,ua:ua+' CriOS/120'}),false,'Chrome on iPhone has no such menu entry');assert.equal(shouldAsk({...base,stats:{played:1}}),false,'not before the player has played a bit');
  assert.equal(shouldAsk({...base,ask:{n:1,at:now-1000,done:false}}),false);assert.equal(shouldAsk({...base,ask:{n:1,at:now-GAP_DAYS*864e5,done:false}}),true);
  assert.equal(shouldAsk({...base,ask:{n:MAX_ASKS,at:0,done:false}}),false);assert.equal(shouldAsk({...base,ask:{n:1,at:0,done:true}}),false);
  assert.deepEqual(parseAsk('garbage'),{n:0,at:0,done:false});assert.deepEqual(parseAsk('{"n":2,"at":5,"done":true}'),{n:2,at:5,done:true})});
