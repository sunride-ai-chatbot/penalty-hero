// The settings screen: what is heard, the buzz in the hand, how much the picture asks of the phone. Kept on this phone.
import {VOLUMES,MUSIC_LEVELS,QUALITIES,parseSettings,levelName} from '../core/settings.js';
import {esc} from './crest.js';
import {ic} from './icons.js';
import {VERSION} from '../version.js';
import {formatCode,parseCode} from '../net/cloud.js';
export function settingsFeature({S,show,top,store,intro,audio,haptics,toast,setName=()=>{},muteIcon=()=>ic("sound",{size:22}),cloud=null}){
  S.set=parseSettings(store.get('settings'));S.qAuto=Math.max(0,Math.min(2,Math.floor(+store.get('qAuto','0'))||0));
  const apply=()=>{audio.configure(S.set);haptics?.configure?.(S.set)};apply();
  const save=()=>{store.set('settings',JSON.stringify(S.set));apply()};
  const sw=(key,title,sub,preview)=>`<div class="setrow"><div><strong>${title}</strong><small>${sub}</small></div>${preview?`<button type="button" class="link" data-try="${preview}">נסה</button>`:''}<button type="button" class="sw" role="switch" data-key="${key}" aria-checked="${!!S.set[key]}" aria-label="${esc(title)}"></button></div>`;
  function screen(){const auto=S.qAuto>0,sup=haptics?.supported,nat=haptics?.native;
    show('settings',top('הגדרות',true)+`<main class="body">
      <div class="card setgroup"><h2>שם השחקן</h2><label class="sr" for="setName">שם השחקן</label><input id="setName" class="setname" type="text" dir="auto" maxlength="24" placeholder="איך קוראים לך?" value="${esc(S.name||'')}" enterkeyhint="done" autocapitalize="words" autocomplete="off" spellcheck="false"><small class="setsub">השם מופיע בדו־קרב, בליגת חברים ובשיתוף התוצאות. אפשר לשנות אותו כאן בכל זמן</small></div>
      ${cloud?'<div class="card setgroup" id="cloudBox" aria-live="polite"></div>':''}
      <div class="card setgroup"><h2>השתקה</h2><div class="setrow"><div><strong>השתקת כל הצלילים</strong><small>משתיקה הכול: מוזיקה, קריין, אפקטים וקהל. ההגדרות שלמטה נשמרות</small></div><button type="button" class="pf-btn" data-mute aria-label="השתקה" aria-pressed="${audio.muted}">${muteIcon()}</button></div></div>
      <div class="card setgroup"><h2>מוזיקת תפריטים</h2>${sw('music','מוזיקה','מנגנת בתפריטים ובין המסכים, ונעצרת כשהפנדלים מתחילים. כפתור ההשתקה משתיק גם אותה')}<div class="seg" role="group" aria-label="עוצמת מוזיקה">${MUSIC_LEVELS.map(v=>`<button type="button" class="chip${S.set.musicVol===v.v?' on':''}" data-mvol="${v.v}" aria-pressed="${S.set.musicVol===v.v}">${v.name}</button>`).join('')}</div></div>
      <div class="card setgroup"><h2>קול</h2><div class="seg" role="group" aria-label="עוצמה">${VOLUMES.map(v=>`<button type="button" class="chip${S.set.vol===v.v?' on':''}" data-vol="${v.v}" aria-pressed="${S.set.vol===v.v}">${v.name}</button>`).join('')}</div>
        ${sw('voice','קריין','מדבר בגול, בהצלה, בכדור מעל הקורה ובסיום','voice')}${sw('sfx','אפקטים','שריקה, בעיטה, רשת, קורה וכפפות','sfx')}${sw('crowd','קהל ואווירה','היציע ברקע ושאגת הקהל','crowd')}</div>
      <div class="card setgroup"><h2>רטט</h2>${sw('haptics','רטט',sup?(nat?'הטלפון רוטט בבעיטה, בגול, בהצלה, בקורה ובניצחון':'באייפון הרטט הוא נקישה קטנה, והדפדפן מאשר אותה רק סמוך למגע: בעיטה והצלה מורגשות בבירור, שער וניצחון לא תמיד'):'הדפדפן הזה לא תומך ברטט')}${sup?'<div class="setrow"><div><strong>בדיקת רטט</strong><small>לחצו ותרגישו, אם הטלפון מאפשר</small></div><button type="button" class="btn small" id="hbuzz">נסה</button></div>':''}</div>
      <div class="card setgroup"><h2>גרפיקה</h2><div class="seg" role="group" aria-label="איכות גרפיקה">${QUALITIES.map(q=>`<button type="button" class="chip${S.set.quality===q.id?' on':''}" data-q="${q.id}" aria-pressed="${S.set.quality===q.id}">${q.name}</button>`).join('')}</div>
        <p class="note">${S.set.quality==='auto'?`אוטומטי: אם המשחק מקרטע, האיכות יורדת לבד ונשמרת לפעם הבאה. עכשיו: <strong>${levelName(S.qAuto)}</strong>${auto?' <button type="button" class="link" id="qreset">אפס</button>':''}`:S.set.quality==='high'?'גבוהה: תמיד באיכות מלאה, גם אם הטלפון מתקשה.':'חסכונית: בלי צללים ובמסך פחות חד. מתאימה לטלפון ישן.'}</p></div><p class="ver">Penalty Hero · גרסה <bdi dir="ltr">${VERSION}</bdi></p></main>`,el=>{
      const box=el.querySelector('#cloudBox');
      const when=at=>{try{return new Date(at).toLocaleString('he-IL',{dateStyle:'short',timeStyle:'short'})}catch(e){return ''}};
      /** the cloud card: off (explains and offers), on (the code, save now), and the restore question when a save was found */
      async function paintCloud(st={}){if(!box)return;await cloud.ready();if(!box.isConnected)return;
        if(!cloud.configured){box.innerHTML='<h2>שמירה בענן</h2><p class="note" style="margin-top:0">שמירה בענן לא מוגדרת בגרסה הזו.</p>';return}
        const on=cloud.enabled,code=cloud.code(),at=cloud.savedAt(),f=st.found;
        box.innerHTML=`<h2>שמירה בענן</h2>
          <p class="note" style="margin-top:0">${on?'ההתקדמות שלך נשמרת בענן. עם הקוד אפשר להמשיך מכל טלפון.':'שומר בענן את השם, הקבוצה, המדליות והסטטיסטיקה, כדי שלא ילכו לאיבוד אם הדפדפן מנקה את הזיכרון או כשעוברים לטלפון אחר.'}</p>
          ${st.msg?`<p class="${st.bad?'err':'note'}">${esc(st.msg)}</p>`:''}
          ${on?`<div class="cloudcode" dir="ltr" aria-label="קוד השחקן"><bdi>${formatCode(code)}</bdi></div>
            <div class="seg"><button type="button" class="chip" id="cCopy">העתק קוד</button><button type="button" class="chip" id="cSave"${st.busy?' disabled':''}>שמור עכשיו</button></div>
            <p class="note">${at?'נשמר לאחרונה: <bdi>'+esc(when(at))+'</bdi>':'עוד לא נשמר'}. מי שיש לו את הקוד יכול לטעון את ההתקדמות שלך, אז שמור אותו לעצמך.</p>`
            :`<div class="seg"><button type="button" class="chip on" id="cOn"${st.busy?' disabled':''}>${st.busy?'מפעיל...':'הפעל שמירה בענן'}</button></div>`}
          ${f?`<div class="cloudfound"><strong>נמצאה שמירה${f.summary.name?' של '+esc(f.summary.name):''}</strong><p class="note" style="margin-top:6px">${f.summary.empty?'השמירה ריקה: עוד לא שוחק בה כלום.':`${f.summary.wins} ניצחונות · ${f.summary.goals} שערים · ${f.summary.played} משחקים`}<br>שמורה מ־<bdi>${esc(when(f.updatedAt))}</bdi>. השחזור מחליף את ההתקדמות שבטלפון הזה.</p>
            <div class="seg"><button type="button" class="chip on" id="cApply">שחזר</button><button type="button" class="chip" id="cCancel">ביטול</button></div></div>`
            :`<label class="note" for="cIn" style="display:block;margin-bottom:0">יש לך קוד מטלפון אחר? כתוב אותו כאן:</label><div class="cloudin"><input id="cIn" class="setname" dir="ltr" maxlength="20" placeholder="XXXX-XXXX-XXXX" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(st.input||'')}"><button type="button" class="chip" id="cGo"${st.busy?' disabled':''}>שחזר</button></div>`}
          ${on&&!f?`<div class="seg" style="margin-top:10px">${st.askOff?'<button type="button" class="chip" id="cOff2">כן, להפסיק בטלפון הזה</button><button type="button" class="chip" id="cKeep">ביטול</button>':'<button type="button" class="link" id="cOff">להפסיק לשמור בטלפון הזה</button>'}</div>`:''}`;
        const R=(o={})=>paintCloud(o),inp=()=>box.querySelector('#cIn')?.value||'';
        const why=r=>r.setup?'השירות עוד לא הותקן בשרת (צריך להריץ את supabase/saves.sql).':r.status===0?'אין חיבור לאינטרנט כרגע. נסה שוב בעוד רגע.':'השמירה נכשלה. נסה שוב.';
        box.querySelector('#cOn')?.addEventListener('click',async()=>{R({busy:true});const r=await cloud.enable();R(r.ok?{msg:'השמירה הופעלה. הקוד שלך מופיע למעלה.'}:{msg:why(r),bad:true})});
        box.querySelector('#cSave')?.addEventListener('click',async()=>{R({busy:true});const r=await cloud.push(true);R(r.ok?{msg:'נשמר.'}:{msg:why(r),bad:true})});
        box.querySelector('#cCopy')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(code);toast('הקוד הועתק')}catch(e){toast('לא הצלחתי להעתיק. סמן את הקוד והעתק ידנית')}});
        box.querySelector('#cGo')?.addEventListener('click',async()=>{const input=inp();if(!parseCode(input))return R({msg:'הקוד צריך להיות 12 תווים: אותיות לטיניות ומספרים, למשל K7QM-3XWD-9ABF.',bad:true,input});
          R({busy:true,input});const r=await cloud.fetch(input);if(!r.ok)return R({msg:why(r),bad:true,input});if(r.missing)return R({msg:'לא נמצאה שמירה עם הקוד הזה. בדוק שהעתקת אותו נכון.',bad:true,input});R({found:r})});
        box.querySelector('#cIn')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();box.querySelector('#cGo')?.click()}});
        box.querySelector('#cApply')?.addEventListener('click',()=>{cloud.apply(f.code,f.data);location.reload()});
        box.querySelector('#cCancel')?.addEventListener('click',()=>R());
        box.querySelector('#cOff')?.addEventListener('click',()=>R({askOff:true}));box.querySelector('#cKeep')?.addEventListener('click',()=>R());
        box.querySelector('#cOff2')?.addEventListener('click',()=>{cloud.disable();R({msg:'הפסקתי לשמור בטלפון הזה. מה ששמור בענן נשאר שם.'})})}
      paintCloud();
      el.querySelector('[data-back]').onclick=intro;
      el.querySelector('#setName').addEventListener('input',e=>setName(e.target.value));
      for(const b of el.querySelectorAll('[data-vol]'))b.onclick=()=>{S.set.vol=+b.dataset.vol;save();audio.unlock();audio.preview('sfx');screen()};
      for(const b of el.querySelectorAll('[data-mvol]'))b.onclick=()=>{S.set.musicVol=+b.dataset.mvol;save();audio.unlock();screen()};
      for(const b of el.querySelectorAll('[data-q]'))b.onclick=()=>{S.set.quality=b.dataset.q;save();screen()};
      for(const b of el.querySelectorAll('.sw'))b.onclick=()=>{const k=b.dataset.key;S.set[k]=!S.set[k];save();audio.unlock();if(S.set[k]){if(k==='haptics'){if(!haptics?.preview())toast('הדפדפן הזה לא תומך ברטט')}else audio.preview(k)}screen()};
      for(const b of el.querySelectorAll('[data-try]'))b.onclick=()=>{audio.unlock();if(S.set[b.dataset.try]===false)toast('הקול הזה כבוי');else audio.preview(b.dataset.try)};
      el.querySelector('#hbuzz')?.addEventListener('click',()=>{if(!haptics.preview())toast('הדפדפן חסם את הרטט')});
      el.querySelector('#qreset')?.addEventListener('click',()=>{S.qAuto=0;store.set('qAuto','0');screen()})})}
  return {screen}}
