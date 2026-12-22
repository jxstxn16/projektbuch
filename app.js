{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COLS=['projekte','ziele','aufgaben','messwerte','wochen','entscheidungen','handbuch','logbuch','videos','dateien'];
const D={};COLS.forEach(c=>D[c]={});
let db=null,user=null,sample=null,me=null,myName='',names={},loaded=new Set(),failed='';
const EBENEN=['jahr','quartal','monat','woche'];
const EB={jahr:'Jahresziel',quartal:'Quartalsziel',monat:'Monatsziel',woche:'Wochenziel'};
const TEILE=[['ablaeufe','Abläufe','Wie läuft die Arbeit Schritt für Schritt?'],['werkzeuge','Werkzeuge & Konten','Programme, Konten, Geräte: wo, und wer hat Zugang. Nie Passwörter.'],['kontakte','Kontakte','Wer ist wichtig und wofür?'],['regeln','Regeln','Was gilt immer, was haben wir gelernt?'],['termine','Feste Termine','Was muss regelmäßig wann passieren?'],['nachfolger','Erste Woche für Nachfolger','Was tut jemand, der übernimmt, in den ersten 7 Tagen?']];
const nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>ymd(new Date());
const parseD=s=>{const p=String(s||'').split('-').map(Number);return p.length===3&&p[0]?new Date(p[0],p[1]-1,p[2]):null};
const fmtD=s=>{const d=parseD(s);return d?pad(d.getDate())+'.'+pad(d.getMonth()+1)+'.'+d.getFullYear():''};
const fmtN=n=>{const x=Number(n);return isFinite(x)?x.toLocaleString('de-DE',{maximumFractionDigits:2}):esc(n)};
const isDate=s=>/^\d{4}-\d\d-\d\d$/.test(String(s||''));
function isoWeek(dt){const d=new Date(dt.getFullYear(),dt.getMonth(),dt.getDate());d.setDate(d.getDate()-((d.getDay()+6)%7)+3);const y=d.getFullYear(),f=new Date(y,0,4);const w=1+Math.round(((d-f)/864e5-3+((f.getDay()+6)%7))/7);return y+'-W'+pad(w)}
function weekStart(k){const [y,w]=k.split('-W').map(Number);const f=new Date(y,0,4);f.setDate(f.getDate()-((f.getDay()+6)%7)+(w-1)*7);return f}
const curKW=()=>isoWeek(new Date());
const nextKW=k=>{const d=weekStart(k);d.setDate(d.getDate()+7);return isoWeek(d)};
function kwLabel(k){const a=weekStart(k),b=new Date(a);b.setDate(b.getDate()+6);return 'KW '+Number(k.split('-W')[1])+' ('+pad(a.getDate())+'.'+pad(a.getMonth()+1)+'.–'+pad(b.getDate())+'.'+pad(b.getMonth()+1)+'.)'}
const weekEnd=k=>{const b=weekStart(k);b.setDate(b.getDate()+6);return ymd(b)};
const WT=['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
const list=c=>Object.values(D[c]);
const nm=id=>id===me?'Du':(names[id]||'Jemand');
const nm3=id=>id===me?(myName||'ich'):(names[id]||'jemand');

/* ---------- Ziele ---------- */
const kz=z=>(z.projekt||'')+'|'+(String(z.kennzahl||'').trim().toLowerCase()||z.id)+'|'+String(z.einheit||'').trim().toLowerCase();
function messFor(z){const k=kz(z);return list('messwerte').filter(m=>{if(m.ziel===z.id)return true;const mz=D.ziele[m.ziel];return mz&&kz(mz)===k})}
function ist(z){let best=null;for(const m of messFor(z)){if(!best||m.datum>best.datum||(m.datum===best.datum&&(m.at||0)>(best.at||0)))best=m}return best?Number(best.wert):Number(z.start||0)}
function prog(z){const s=Number(z.start||0),t=Number(z.soll),i=ist(z);if(!isFinite(t))return 0;if(t===s)return i>=t?1:0;return Math.max(0,Math.min(1,(i-s)/(t-s)))}
function erwartet(z){const a=parseD(z.beginn)||new Date(z.at||Date.now()),b=parseD(z.frist);if(!b||b<=a)return 1;return Math.max(0,Math.min(1,(Date.now()-a)/(b-a)))}
function ampel(z){const p=prog(z);if(p>=1)return'ok';const e=erwartet(z);return p>=e-.15?'ok':p>=e-.35?'mid':'bad'}
const AMP={ok:'im Plan',mid:'etwas hinten',bad:'deutlich hinten'};
const pZiele=pid=>list('ziele').filter(z=>z.projekt===pid);
const byFrist=(a,b)=>(a.frist||'').localeCompare(b.frist||'');
const kids=id=>list('ziele').filter(z=>z.parent===id).sort(byFrist);
const jahr=pid=>pZiele(pid).filter(z=>z.ebene==='jahr').sort(byFrist);
function aktiv(pid,ebene){const t=today();const zs=pZiele(pid).filter(z=>z.ebene===ebene).sort(byFrist);return zs.find(z=>(z.frist||'9999')>=t)||zs[zs.length-1]||null}
const pct=z=>Math.round(prog(z)*100)+' %';
const bar=z=>`<div class="bar"><i style="width:${Math.round(prog(z)*100)}%"></i></div>`;
const zahl=z=>`${fmtN(ist(z))} / ${fmtN(z.soll)} ${esc(z.einheit||'')}`;
const st=z=>{const a=ampel(z);return `<span class="st ${a}">${AMP[a]}</span>`};
const WT2=['So','Mo','Di','Mi','Do','Fr','Sa'];
const fmtS=s=>{const d=parseD(s);return d?WT2[d.getDay()]+' '+pad(d.getDate())+'.'+pad(d.getMonth()+1)+'.':''};
const LV=[['jahr','Jahr'],['quartal','Quartal'],['woche','Woche']];
function kette(pid){return LV.map(([e,l])=>[l,e==='jahr'?jahr(pid)[0]:aktiv(pid,e)]).filter(x=>x[1])}
function curve(z){const ms=messFor(z).sort((a,b)=>a.datum.localeCompare(b.datum)||(a.at||0)-(b.at||0));if(ms.length<2)return'';
  const a=parseD(z.beginn)||parseD(ms[0].datum),b=parseD(z.frist)||parseD(ms[ms.length-1].datum);const t0=Math.min(a,parseD(ms[0].datum)),t1=Math.max(b,parseD(ms[ms.length-1].datum));
  const vals=[Number(z.start)||0,Number(z.soll)||0,...ms.map(m=>Number(m.wert)||0)];const lo=Math.min(...vals),hi=Math.max(...vals)||1;
  const X=t=>((t-t0)/((t1-t0)||1))*600,Y=v=>65-((v-lo)/((hi-lo)||1))*60;
  return `<svg class="curve" viewBox="0 0 600 70" preserveAspectRatio="none" aria-label="Verlauf"><line class="soll" x1="${X(a).toFixed(1)}" y1="${Y(Number(z.start)||0).toFixed(1)}" x2="${X(b).toFixed(1)}" y2="${Y(Number(z.soll)).toFixed(1)}" stroke-width="1.5" vector-effect="non-scaling-stroke"/><polyline class="ist" points="${ms.map(m=>X(parseD(m.datum)).toFixed(1)+','+Y(Number(m.wert)).toFixed(1)).join(' ')}" fill="none" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg><div class="meta">Linie: deine Zahlen · gestrichelt: der Weg zum Jahresziel</div>`}

/* ---------- Aufgaben ---------- */
const tDone=t=>t.art==='ja'?!!t.done:Number(t.ist||0)>=Number(t.soll||1);
const PR={A:0,B:1,C:2};
const isZ=t=>t.art==='zahl'&&t.zaehler;
const restTage=()=>7-((new Date().getDay()+6)%7);
const heuteN=t=>Number((t.tage||{})[today()]||0);
function heuteSoll(t){const offen=Math.max(0,Number(t.soll||0)-Number(t.ist||0)+heuteN(t));return Math.ceil(offen/restTage())}
const isErg=t=>isZ(t)&&t.typ==='ergebnis';
/* Wochenzahlen mit auto "videos" zählen sich selbst aus der Videoliste (ein Post-Tag = ein Video). */
function applyAuto(){for(const t of Object.values(D.aufgaben||{})){if(!isZ(t)||t.auto!=='videos')continue;const tg={};for(const v of list('videos'))if(v.projekt===t.projekt&&v.datum){const d=parseD(v.datum);if(d&&isoWeek(d)===t.woche)tg[v.datum]=(tg[v.datum]||0)+1}t.tage=tg;t.ist=Object.values(tg).reduce((a,b)=>a+b,0)}}
const zIst=t=>Number(t.ist||0);
function zText(t){const e=esc(t.einheit||'');if(isErg(t))return `${esc(t.was)} <b>${fmtN(zIst(t))}</b>`;const rest=Math.max(0,heuteSoll(t)-heuteN(t));return `${esc(t.was)} <b>${fmtN(zIst(t))} / ${fmtN(t.soll)}</b>${!tDone(t)&&rest?` <span class="meta">(heute noch ${fmtN(rest)})</span>`:''}`}
function wochenBlock(pids){const kw=curKW();const rows=pids.map(pid=>{const zs=list('aufgaben').filter(t=>isZ(t)&&t.projekt===pid&&t.woche===kw&&t.person===me).sort((a,b)=>(isErg(a)-isErg(b))||(a.at||0)-(b.at||0));if(!zs.length)return'';const p=D.projekte[pid];
  const tun=zs.filter(t=>!isErg(t)),erg=zs.filter(isErg);
  return `<a class="wz" href="#p-${esc(pid)}"><span class="t">${esc(p?.name||'')}</span><span class="z">${tun.map(zText).join(' · ')}${erg.length?`<span class="meta"> · ${erg.map(t=>esc(t.was)+' '+fmtN(zIst(t))).join(' · ')}</span>`:''}</span></a>`}).filter(Boolean);
  if(!rows.length)return'';
  return `<h2>Diese Woche<span class="r">in Claude melden</span></h2>${rows.join('')}<div class="row">${askBtn('Ich melde dir meine Ergebnisse von heute.','Ergebnisse von heute melden')}</div>`}
async function zaehlen(t,delta){const tg={...(t.tage||{})},k=today();tg[k]=Math.max(0,Number(tg[k]||0)+delta);if(!tg[k])delete tg[k];const neu=Math.max(0,Number(t.ist||0)+delta);await put('aufgaben',t.id,{...t,ist:neu,tage:tg})}
/* Zähler der letzten Woche in die neue Woche übernehmen (nur eigene) */
const carried=new Set();
async function carryZaehler(){if(!db||!me)return;const kw=curKW(),d=weekStart(kw);d.setDate(d.getDate()-7);const prev=isoWeek(d);
  const jetzt=new Set(list('aufgaben').filter(t=>isZ(t)&&t.woche===kw).map(t=>t.projekt+'|'+t.was));
  for(const t of list('aufgaben').filter(t=>isZ(t)&&t.woche===prev&&t.person===me)){const key=t.projekt+'|'+t.was;if(jetzt.has(key)||carried.has(key))continue;carried.add(key);
    const base=String(t.id).replace(/_\d{4}-W\d\d$/,'');const o={...t};delete o.id;await db.doc('aufgaben/'+base+'_'+kw).set({...o,woche:kw,ist:0,tage:{},done:false,frist:weekEnd(kw),at:Date.now()})}}
/* Videos */
const PL=['YouTube','Instagram','TikTok'];
const vSum=(v,f)=>PL.reduce((a,k)=>a+(Number(((v.plattformen||{})[k]||{})[f])||0),0);
const vYT=(v,f)=>((v.plattformen||{}).YouTube||{})[f];
function vViews(v){return vSum(v,'aufrufe')}
function vGes(v){const pl=v.plattformen||{};for(const k of PL){const g=(pl[k]||{}).gesehen_pct;if(g!=null)return g}return null}
function standardViews(pid){const alt=list('videos').filter(v=>v.projekt===pid&&v.datum&&v.datum<=ymd(new Date(Date.now()-2*864e5))).sort((a,b)=>b.datum.localeCompare(a.datum)).slice(0,10).map(v=>v.nach7t||vViews(v)).filter(x=>x>0).sort((a,b)=>a-b);if(!alt.length)return 0;const m=alt.length>>1;return alt.length%2?alt[m]:Math.round((alt[m-1]+alt[m])/2)}
function videoTabelle(pid){const vs=list('videos').filter(v=>v.projekt===pid).sort((a,b)=>(b.datum||'').localeCompare(a.datum||''));if(!vs.length)return'';
  const n=x=>x==null||x===''?'–':fmtN(x),std=standardViews(pid);
  const pf=x=>x!=null?n(x)+' %':'–';
  const row=v=>{const pl=v.plattformen||{},vw=vViews(v),ratio=std?vw/std:0;const mark=std&&vw?(ratio>=2?'<span class="up">▲▲</span>':ratio>=1?'<span class="up">▲</span>':'<span class="dn">▼</span>'):'';
    const stamp=v.muster==='kopie'?'Kopie':v.muster==='test'||v.test?'Test'+(v.test?': '+esc(v.test):''):'';
    return `<details class="x"><summary class="vrow"><span class="d">${fmtS(v.datum)}</span><span class="t">${esc(v.titel||'')}${stamp?`<span class="meta"> · ${stamp}</span>`:''}</span><span class="n big">${n(vw)} ${mark}</span><span class="n">${n(vSum(v,'likes'))}</span><span class="n">${n(vSum(v,'kommentare'))}</span><span class="n">${n(vSum(v,'shares'))}</span><span class="n">${pf(vGes(v))}</span></summary>
    <div class="ent"><table class="vt"><tr><th></th><th>Views</th><th>Angesehen</th><th>Ø gesehen</th><th>Ø Sek.</th><th>Likes</th><th>Komm.</th><th>Shares</th><th>Saves</th><th>Abos</th></tr>${PL.filter(k=>pl[k]).map(k=>{const x=pl[k];return `<tr><td>${k}</td><td>${n(x.aufrufe)}</td><td>${pf(x.angesehen_pct)}</td><td>${pf(x.gesehen_pct)}</td><td>${n(x.wiedergabe_s)}</td><td>${n(x.likes)}</td><td>${n(x.kommentare)}</td><td>${n(x.shares)}</td><td>${n(x.saves)}</td><td>${n(x.neue_follower)}</td></tr>`}).join('')}</table>
    <div class="meta">${[v.format&&'Format: '+esc(v.format),(v.thema||v.thema_kurz)&&'Thema: '+esc(v.thema||v.thema_kurz),v.laenge_s&&'Länge '+fmtN(v.laenge_s)+' s',v.stimmen&&fmtN(v.stimmen)+' Stimmen',v.credits&&fmtN(v.credits)+' Credits',v.runden&&fmtN(v.runden)+' Notiz-Runden',v.test_ergebnis&&'Test-Ergebnis: '+esc(v.test_ergebnis),v.nach48&&'nach 2 Tagen '+fmtN(v.nach48)+' Views',v.nach7t&&'nach 7 Tagen '+fmtN(v.nach7t)+' Views',v.stand&&'Stand '+esc(v.stand)].filter(Boolean).join(' · ')}</div></div></details>`};
  return `<h2>Videos<span class="r">${std?'Standard '+fmtN(std)+' Views pro Video':vs.length+' Videos'}</span></h2><div class="vrow vhead"><span></span><span></span><span class="n">Views</span><span class="n">Likes</span><span class="n">Komm.</span><span class="n">Shares</span><span class="n">Ø gesehen</span></div>`+vs.slice(0,10).map(row).join('')+(vs.length>10?`<details class="more"><summary>Alle ${vs.length} anzeigen</summary>${vs.slice(10).map(row).join('')}</details>`:'')+`<p class="meta">Standard = Median der Views der letzten 10 Videos (ab 2 Tage alt). ▲ über dem Standard, ▲▲ doppelt so gut: das nächste Video wird eine Kopie. ▼ darunter. Views = alle Plattformen zusammen.</p>`}
function zaehlerWoche(pid){const kw=curKW(),zs=list('aufgaben').filter(t=>isZ(t)&&t.projekt===pid&&t.woche===kw).sort((a,b)=>(isErg(a)-isErg(b))||(a.at||0)-(b.at||0));if(!zs.length)return'';const a=weekStart(kw);
  const tage=[...Array(7)].map((_,i)=>{const d=new Date(a);d.setDate(d.getDate()+i);return ymd(d)});
  const row=t=>`<tr${isErg(t)?' class="erg"':''}><td>${esc(t.was)}${isErg(t)?' <span class="meta">Ergebnis</span>':''}</td>${tage.map(d=>`<td>${(t.tage||{})[d]?fmtN(t.tage[d]):'·'}</td>`).join('')}<td><b>${fmtN(zIst(t))}</b>${isErg(t)?'':' / '+fmtN(t.soll)}</td></tr>`;
  return `<h2>Zahlen diese Woche<span class="r">in Claude melden</span></h2><table class="vt zt"><tr><th></th>${tage.map(t=>`<th>${WT2[parseD(t).getDay()]}</th>`).join('')}<th>Woche</th></tr>${zs.map(row).join('')}</table><div class="row">${askBtn('Ich habe Ergebnisse für '+(D.projekte[pid]?.name||'')+'.','Ergebnisse melden')}</div>`}
function soArbeiten(p){const a=p.arbeit;if(!a||!(a.woche||a.ergebnis||a.sonntag))return'';
  return `<h2>So arbeiten wir</h2><dl class="kv">${[['Jede Woche',a.woche],['Ergebnis',a.ergebnis],['Sonntag',a.sonntag]].filter(([,b])=>b).map(([x,b])=>`<dt>${x}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`}
const tSort=(a,b)=>(tDone(a)-tDone(b))||((PR[a.prio]??1)-(PR[b.prio]??1))||(a.frist||'9999').localeCompare(b.frist||'9999');
function taskRow(t,showP){
  const p=D.projekte[t.projekt],d=tDone(t),id=esc(t.id);
  const left=t.art==='ja'?`<button class="chk" data-act="tgl" data-id="${id}" aria-label="${d?'Wieder öffnen':'Erledigt'}">${d?'✓':''}</button>`:`<button class="chk" data-act="plus" data-id="${id}" aria-label="Eins mehr">${d?'✓':''}</button>`;
  const right=t.art==='zahl'?`<div class="cnt"><button class="ghost" data-act="minus" data-id="${id}" aria-label="Eins weniger">−</button><b>${fmtN(t.ist||0)}/${fmtN(t.soll)}</b><button class="ghost" data-act="plus" data-id="${id}" aria-label="Eins mehr">+</button></div>`:'';
  const bits=[t.frist?'bis '+fmtS(t.frist):'',showP&&p?esc(p.name):'',t.person!==me?esc(nm(t.person)):''].filter(Boolean).join(' · ');
  return `<div class="task${d?' done':''}">${left}<div class="body"><div class="was">${esc(t.was)}</div><div class="meta">${esc(t.fertig)}${bits?' · '+bits:''}</div></div>${right}</div>`;
}

/* ---------- Ansichten ---------- */
let rq=0;function render(){if(rq)return;rq=requestAnimationFrame(()=>{rq=0;draw()})}
let viewCtx='',carryDone=false;
function draw(){
  const h=location.hash.slice(1)||'cockpit';
  document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.h===h||(h.startsWith('p-')&&a.dataset.h==='start')));
  if(failed){$('#view').innerHTML=`<h1>Projektbuch</h1><p class="sub">${esc(failed)}</p>`;return}
  if(loaded.size<COLS.length)return;
  applyAuto();
  let html;viewCtx='';
  if(h.startsWith('p-')&&D.projekte[h.slice(2)]){const p=D.projekte[h.slice(2)];viewCtx='Die Person schaut gerade das Projekt "'+p.name+'" (id '+p.id+') an.';html=vProjekt(p)}
  else if(h==='start')html=vStart();
  else if(h==='dateien'){viewCtx='Die Person schaut gerade die Dateien (Volltexte von Regeln, Skills und Anleitungen) an.';html=vDateien()}
  else if(h==='heute')html=vHeute();
  else if(h==='hilfe')html=vHilfe();
  else if(!list('projekte').length)html=vNeu();
  else html=vCockpit();
  $('#view').innerHTML=html;
  if(!carryDone){carryDone=true;carryZaehler().catch(()=>{})}
  loadNames([...new Set([...list('projekte').map(p=>p.owner),...list('aufgaben').map(t=>t.person),...list('logbuch').map(l=>l.person)])]);
}
async function loadNames(ids){const miss=ids.filter(i=>i&&i!==me&&!(i in names));if(!miss.length||!user)return;miss.forEach(i=>names[i]='');try{const ps=await user.profiles(miss);let ch=false;for(const i of miss){const n=(ps&&ps[i]&&ps[i].name)||'';if(n){names[i]=n;ch=true}}if(ch)render()}catch(e){}}
const claimNote=p=>`<div class="note"><span>„${esc(p.name)}“ ist für ${esc(p.fuer)} angelegt. Bist du das?</span><button data-act="claim" data-id="${esc(p.id)}">Das ist mein Projekt</button></div>`;
const askBtn=(q,label)=>`<button class="link" data-act="ask" data-q="${esc(q)}">${esc(label)}</button>`;
const aktivP=()=>list('projekte').filter(p=>p.status!=='eingestellt').sort((a,b)=>(a.owner===me?0:1)-(b.owner===me?0:1)||(a.name||'').localeCompare(b.name||''));
const wTasks=(pid,kw)=>list('aufgaben').filter(t=>t.projekt===pid&&t.woche===kw&&!isZ(t));

/* ---------- Cockpit: Stufen, Ampel, Wochenlimit ---------- */
const STUFEN=[['fokus','Fokus','höchstens 3 Projekte, bis 5 Aufgaben pro Woche'],['nebenher','Nebenher','höchstens 1 Aufgabe pro Woche'],['pause','Pause','ruht, keine Aufgaben']];
const SO={fokus:0,nebenher:1,pause:2},SL={fokus:'Fokus',nebenher:'Nebenher',pause:'Pause'};
const WOCHEN_LIMIT=12;
const stufe=p=>p&&p.status==='pausiert'?'pause':(p&&SO[p.stufe]!=null?p.stufe:'nebenher');
const AMPF={gruen:'läuft',gelb:'hakt',rot:'steckt fest'},DOT={gruen:'#1f9d55',gelb:'#d69e2e',rot:'#d64545'};
const overdue=t=>!tDone(t)&&!!t.frist&&t.frist<today();
function pAmpel(p){if(stufe(p)==='pause')return {a:'',auto:false};if(p.ampel&&p.check_kw===curKW()&&AMPF[p.ampel])return {a:p.ampel,auto:false};
  if(p.blocker||list('aufgaben').some(t=>t.projekt===p.id&&!isZ(t)&&overdue(t)))return {a:'rot',auto:true};
  const j=jahr(p.id)[0],am=j?ampel(j):'ok';return {a:am==='bad'?'rot':am==='mid'?'gelb':'gruen',auto:true}}
function pNext(p){const kw=curKW();if(p.naechster&&p.check_kw===kw)return p.naechster;const nx=list('aufgaben').filter(t=>t.projekt===p.id&&!isZ(t)&&t.woche<=kw&&!tDone(t)).sort(tSort)[0];if(nx)return nx.was;const lg=list('logbuch').filter(l=>l.projekt===p.id&&l.naechster).sort((a,b)=>(b.at||0)-(a.at||0))[0];return lg?lg.naechster:''}
function cockpitRow(p){const kw=curKW(),s=stufe(p),{a,auto}=pAmpel(p),ts=wTasks(p.id,kw),wz=aktiv(p.id,'woche');
  const ziel=wz&&(wz.frist||'')>=ymd(weekStart(kw))?wz.titel:((p.arbeit&&p.arbeit.woche)||'');const nx=s==='pause'?'':pNext(p);const zuviel=s==='nebenher'&&ts.length>1;
  return `<a class="ck" href="#p-${esc(p.id)}"><span class="dot" style="background:${a?DOT[a]:'transparent'}"></span><div><div class="t">${esc(p.name)}<span class="meta"> · ${a?AMPF[a]+(auto?' (automatisch)':''):'ruht'}</span></div>${s!=='pause'&&ziel?`<div class="meta">Woche: ${esc(ziel)}</div>`:''}${nx?`<div>Als Nächstes: ${esc(nx)}</div>`:''}${p.blocker&&s!=='pause'?`<div class="blk">Blockiert: ${esc(p.blocker)}</div>`:''}</div><span class="n meta">${s==='pause'?'':ts.filter(tDone).length+'/'+ts.length+' erledigt'}${zuviel?'<br><b>mehr als 1</b>':''}</span></a>`}
function etappe(pid){const t=today();return pZiele(pid).filter(z=>(z.ebene==='monat'||z.ebene==='quartal')&&(z.frist||'')>=t).sort(byFrist)[0]||null}
function standHtml(p){const e=etappe(p.id),kw=curKW(),bits=[];
  if(e)bits.push(`<div class="sl"><span>${zahl(e)}</span><span class="meta">${pct(e)}</span></div>${bar(e)}`);
  const wz=list('aufgaben').filter(t=>isZ(t)&&t.projekt===p.id&&t.woche===kw&&!isErg(t));
  if(wz.length)bits.push(`<div>Diese Woche: ${wz.map(t=>esc(t.was)+' <b>'+fmtN(zIst(t))+' / '+fmtN(t.soll)+'</b>').join(' · ')}</div>`);
  const w=aktiv(p.id,'woche');if(w&&(w.frist||'')>=ymd(weekStart(kw)))bits.push(`<div>Wochenziel: ${esc(w.titel)} <span class="meta">${pct(w)}</span></div>`);
  const lg=list('logbuch').filter(l=>l.projekt===p.id).sort((a,b)=>(b.at||0)-(a.at||0))[0];if(lg){const s=String(lg.ergebnis||'');bits.push(`<div class="meta">Zuletzt (${fmtS(lg.datum)}): ${esc(s.slice(0,140))}${s.length>140?' …':''}</div>`)}
  return bits.join('')||'<span class="meta">Noch nichts eingetragen.</span>'}
function zielHtml(p){const e=etappe(p.id),j=jahr(p.id)[0],bits=[];
  if(e)bits.push(`<div><b>${esc(e.titel)}</b> <span class="meta">· bis ${fmtD(e.frist)}</span></div>`);
  if(p.ziel)bits.push(`<div class="meta">Großes Ziel: ${esc(p.ziel)}</div>`);
  else if(j&&(!e||j.titel!==e.titel))bits.push(`<div class="meta">Großes Ziel: ${esc(j.titel)} · bis ${fmtD(j.frist)}</div>`);
  return bits.join('')||askBtn('Hilf mir, für '+p.name+' ein Ziel festzulegen.','Ziel festlegen')}
function miniTask(t){const d=tDone(t),id=esc(t.id),od=overdue(t);
  const btn=t.art==='zahl'?`<button class="chk" data-act="plus" data-id="${id}" aria-label="Eins mehr">${d?'✓':''}</button>`:`<button class="chk" data-act="tgl" data-id="${id}" aria-label="${d?'Wieder öffnen':'Erledigt'}">${d?'✓':''}</button>`;
  return `<div class="task mt${d?' done':''}">${btn}<div class="body"><span class="was">${esc(t.was)}</span>${t.art==='zahl'?` <span class="meta">${fmtN(t.ist||0)}/${fmtN(t.soll)}</span>`:''}${t.frist&&!d?` <span class="meta${od?' od':''}">· ${od?'überfällig seit ':'bis '}${fmtS(t.frist)}</span>`:''}</div></div>`}
function projektKarte(p){const kw=curKW(),s=stufe(p),{a,auto}=pAmpel(p);
  const ts=list('aufgaben').filter(t=>t.projekt===p.id&&!isZ(t)&&(t.woche===kw||(t.woche<kw&&!tDone(t))));
  const offen=ts.filter(t=>!tDone(t)).sort(tSort),done=ts.filter(tDone),od=offen.filter(overdue).length,zuviel=s==='nebenher'&&ts.length>1;
  return `<section class="pk"><div class="pkh"><span class="dot" style="background:${a?DOT[a]:'transparent'}"></span><a href="#p-${esc(p.id)}" class="pkn">${esc(p.name)}</a><span class="meta">${a?AMPF[a]+(auto?' (automatisch)':''):'ruht'}</span><span class="meta pkr">${SL[s]}${od?' · <b>'+od+' überfällig</b>':''}</span></div>${p.blocker&&s!=='pause'?`<div class="blk pkb">Blockiert: ${esc(p.blocker)}</div>`:''}<dl class="pkd"><dt>Wo stehe ich</dt><dd>${standHtml(p)}</dd><dt>Wo wollen wir hin</dt><dd>${zielHtml(p)}</dd><dt>Aufgaben dafür · ${done.length}/${ts.length}</dt><dd>${offen.length?offen.map(miniTask).join(''):'<span class="meta">'+(ts.length?'Alles erledigt diese Woche.':'Diese Woche keine Aufgabe.')+'</span>'}${done.length?`<details class="more"><summary>${done.length} erledigt</summary>${done.map(miniTask).join('')}</details>`:''}${zuviel?'<div class="meta"><b>Nebenher: mehr als 1 Aufgabe</b></div>':''}</dd></dl></section>`}
function vCockpit(){const kw=curKW(),t=today(),d=new Date(),ps=aktivP();
  const n=list('aufgaben').filter(x=>x.person===me&&!isZ(x)&&x.woche===kw).length;
  const nOd=list('aufgaben').filter(x=>!isZ(x)&&x.woche<=kw&&overdue(x)&&stufe(D.projekte[x.projekt])!=='pause').length,nBl=ps.filter(p=>p.blocker&&stufe(p)!=='pause').length;
  let html=`<h1>Cockpit</h1><p class="sub">${WT[d.getDay()]}, ${fmtD(t)} · ${kwLabel(kw)} · pro Projekt: wo stehe ich, wo wollen wir hin, welche Aufgaben dafür</p>`;
  if(d.getDay()===0)html+=`<div class="note"><span>Sonntag: 20 Minuten Wochenrunde. Pro Projekt Ampel, ein nächster Schritt, Blocker.</span><button data-act="ask" data-q="Lass uns die Sonntagsrunde machen.">Sonntagsrunde starten</button></div>`;
  html+=`<div class="lim${n>WOCHEN_LIMIT?' over':''}"><span><b>${n} von höchstens ${WOCHEN_LIMIT}</b> Aufgaben diese Woche${n>WOCHEN_LIMIT?' · '+(n-WOCHEN_LIMIT)+' zu viel':''}${nOd?' · '+nOd+' überfällig':''}${nBl?' · '+nBl+' blockiert':''}</span>${n>WOCHEN_LIMIT?askBtn('Hilf mir, diese Woche auf höchstens '+WOCHEN_LIMIT+' Aufgaben zu kürzen. Was nicht reinpasst, kommt auf später.','Woche kürzen'):''}</div><div class="bar"><i style="width:${Math.min(100,Math.round(n/WOCHEN_LIMIT*100))}%"></i></div>`;
  for(const [k,l,u] of STUFEN){const g=ps.filter(p=>stufe(p)===k);if(!g.length)continue;const cards=g.map(projektKarte).join('');
    html+=k==='pause'?`<details class="more"><summary>Pause (${g.length})</summary>${cards}</details>`:`<h2>${l}<span class="r">${u}${k==='fokus'&&g.length>3?' · gerade '+g.length+'!':''}</span></h2>${cards}`}
  html+=`<p class="meta" style="margin-top:18px">Ampel: grün läuft, gelb hakt, rot steckt fest. Sie wird sonntags in der Runde gesetzt, sonst rechnet das Buch sie selbst (rot bei Blocker oder überfälliger Aufgabe).</p>`;
  return html}
function vCockpitAlt(){const kw=curKW(),t=today(),d=new Date(),ps=aktivP(),in2=ymd(new Date(Date.now()+2*864e5));
  const wt=list('aufgaben').filter(x=>x.person===me&&!isZ(x)&&x.woche===kw),n=wt.length;
  const offen=list('aufgaben').filter(x=>x.person===me&&!isZ(x)&&!tDone(x)&&x.woche<=kw&&stufe(D.projekte[x.projekt])!=='pause');
  const ueber=offen.filter(overdue).sort(byFrist),bald=offen.filter(x=>x.frist&&x.frist>=t&&x.frist<=in2).sort(byFrist),blk=ps.filter(p=>p.blocker&&stufe(p)!=='pause');
  let html=`<h1>Cockpit</h1><p class="sub">${WT[d.getDay()]}, ${fmtD(t)} · ${kwLabel(kw)} · eine Zeile pro Projekt, Details per Klick</p>`;
  if(d.getDay()===0)html+=`<div class="note"><span>Sonntag: 20 Minuten Wochenrunde. Pro Projekt Ampel, ein nächster Schritt, Blocker.</span><button data-act="ask" data-q="Lass uns die Sonntagsrunde machen.">Sonntagsrunde starten</button></div>`;
  html+=`<div class="lim${n>WOCHEN_LIMIT?' over':''}"><span><b>${n} von höchstens ${WOCHEN_LIMIT}</b> Aufgaben diese Woche${n>WOCHEN_LIMIT?' · '+(n-WOCHEN_LIMIT)+' zu viel':''}</span>${n>WOCHEN_LIMIT?askBtn('Hilf mir, diese Woche auf höchstens '+WOCHEN_LIMIT+' Aufgaben zu kürzen. Was nicht reinpasst, kommt auf später.','Woche kürzen'):''}</div><div class="bar"><i style="width:${Math.min(100,Math.round(n/WOCHEN_LIMIT*100))}%"></i></div>`;
  const nB=ueber.length+bald.length+blk.length;
  if(nB)html+=`<h2>Braucht dich<span class="r">${nB}</span></h2>`+blk.map(p=>`<a class="ck" href="#p-${esc(p.id)}"><span class="dot" style="background:${DOT.rot}"></span><div><div class="t">${esc(p.name)}</div><div class="blk">Blockiert: ${esc(p.blocker)}</div></div><span></span></a>`).join('')+(ueber.length?'<p class="meta" style="margin:14px 0 0">Überfällig</p>'+ueber.map(x=>taskRow(x,true)).join(''):'')+(bald.length?'<p class="meta" style="margin:14px 0 0">Frist in den nächsten 2 Tagen</p>'+bald.map(x=>taskRow(x,true)).join(''):'');
  for(const [k,l,u] of STUFEN){const g=ps.filter(p=>stufe(p)===k);if(!g.length)continue;const rows=g.map(cockpitRow).join('');
    html+=k==='pause'?`<details class="more"><summary>Pause (${g.length})</summary>${rows}</details>`:`<h2>${l}<span class="r">${u}${k==='fokus'&&g.length>3?' · gerade '+g.length+'!':''}</span></h2>${rows}`}
  html+=`<p class="meta" style="margin-top:18px">Ampel: grün läuft, gelb hakt, rot steckt fest. Sie wird sonntags in der Runde gesetzt, sonst rechnet das Buch sie selbst (rot bei Blocker oder überfälliger Aufgabe).</p>`;
  return html}
function vDateien(){
  const all=list('dateien'),PN={allg:'Allgemein (Claude-Anweisungen)'},AN={regel:'Regel',skill:'Skill',anleitung:'Anleitung',plan:'Plan',wissen:'Wissen',protokoll:'Protokoll',notiz:'Notiz'},ord=['regel','skill','anleitung','plan','wissen','protokoll','notiz'];
  const g={};for(const f of all)(g[f.projekt||'allg']??=[]).push(f);
  const keys=Object.keys(g).sort((a,b)=>(a==='allg')-(b==='allg')||(D.projekte[a]?.name||a).localeCompare(D.projekte[b]?.name||b));
  let html=`<h1>Dateien</h1><p class="sub">Volltexte der Regeln, Skills und Anleitungen aller Projekte, ${all.length} Dateien.</p>`;
  if(!all.length)return html+'<p class="meta">Noch keine Dateien im Buch.</p>';
  for(const k of keys){const fs=g[k].sort((a,b)=>ord.indexOf(a.art)-ord.indexOf(b.art)||(a.titel||'').localeCompare(b.titel||''));
    html+=`<h2>${esc(PN[k]||D.projekte[k]?.name||k)}<span class="r">${fs.length}</span></h2>`+fs.map(f=>`<details class="x df"><summary><b>${esc(f.titel||f.id)}</b><span class="meta">${esc(AN[f.art]||f.art||'')}${f.stand?' · Stand '+esc(f.stand.split('-').reverse().join('.')):''}</span></summary><div class="bt"><span class="meta">${esc(f.pfad||'')}</span><button class="link" data-act="copyfile" data-id="${esc(f.id)}">Text kopieren</button></div><pre>${esc(f.text||'')}</pre></details>`).join('')}
  return html}
function vHeute(){
  const kw=curKW(),t=today(),d=new Date();
  const zl=list('aufgaben').filter(x=>x.person===me&&isZ(x)&&x.woche===kw).sort((a,b)=>(D.projekte[a.projekt]?.name||'').localeCompare(D.projekte[b.projekt]?.name||''));
  const open=list('aufgaben').filter(x=>x.person===me&&!isZ(x)&&x.woche<=kw&&!tDone(x)&&stufe(D.projekte[x.projekt])!=='pause').sort((a,b)=>{const fa=a.frist&&a.frist<=t?0:1,fb=b.frist&&b.frist<=t?0:1;return fa-fb||(a.woche<kw?0:1)-(b.woche<kw?0:1)||tSort(a,b)});
  const done=list('aufgaben').filter(x=>x.person===me&&!isZ(x)&&x.woche===kw&&tDone(x));
  const mine=aktivP().filter(p=>p.owner===me);
  const first=(myName||'').split(' ')[0];
  let html=`<h1>Hallo${first?' '+esc(first):''}</h1><p class="sub">${WT[d.getDay()]}, ${fmtD(t)} · KW ${Number(kw.split('-W')[1])}</p>`;
  html+=list('projekte').filter(p=>p.fuer&&p.owner!==me&&p.status!=='eingestellt').map(claimNote).join('');
  if(d.getDay()===0&&mine.length)html+=`<div class="note"><span>Sonntag: Zeit für den Wochencheck.</span><button data-act="ask" data-q="Lass uns den Wochencheck machen.">Wochencheck starten</button></div>`;
  if(!mine.length&&!open.length)return html+`<div class="empty"><h3>Noch kein Projekt</h3><p>Erzähl Claude deine Idee, auch wenn du dich noch nicht auskennst. Claude baut alles mit dir auf.</p><button data-act="ask" data-q="Ich will ein neues Projekt anfangen.">Projekt anfangen</button></div>`;
  const top=open.slice(0,3),more=open.slice(3);
  html+=`<h2>Heute wichtig<span class="r">${top.length} von ${open.length} offen</span></h2>`+(top.length?top.map(x=>taskRow(x,true)).join(''):'<p class="meta" style="padding:14px 0">Alles erledigt für diese Woche.</p>');
  html+=wochenBlock([...new Set(zl.map(x=>x.projekt))]);
  if(more.length)html+=`<details class="more"><summary>Rest der Woche anzeigen (${more.length})</summary>${more.map(x=>taskRow(x,true)).join('')}</details>`;
  if(mine.length)html+=`<h2>Meine Projekte<span class="r">Woche · Jahresziel</span></h2>`+mine.map(p=>{const j=jahr(p.id)[0],ts=wTasks(p.id,kw);return `<a class="mini" href="#p-${esc(p.id)}"><span class="t">${esc(p.name)}</span><span class="meta n">${ts.filter(tDone).length}/${ts.length} erledigt</span><span class="n">${j?pct(j):'–'}</span></a>`}).join('');
  if(done.length)html+=`<details class="more"><summary>Diese Woche erledigt (${done.length})</summary>${done.map(x=>taskRow(x,true)).join('')}</details>`;
  return html;
}
function vStart(){
  const kw=curKW(),ps=aktivP().sort((a,b)=>SO[stufe(a)]-SO[stufe(b)]||(a.name||'').localeCompare(b.name||''));
  let html=`<h1>Projekte</h1><p class="sub">${ps.length?`${ps.length} Projekt${ps.length===1?'':'e'} · tipp auf eins für alle Details`:'Noch keine Projekte.'}</p>`;
  html+=`<div class="plist">${ps.map(p=>{const ts=wTasks(p.id,kw),nx=ts.filter(t=>!tDone(t)).sort(tSort)[0],k=kette(p.id),j=jahr(p.id)[0];
    return `<a class="pc" href="#p-${esc(p.id)}"><div class="hd"><h3>${esc(p.name)}</h3>${j?st(j):''}</div><div class="meta">${p.owner!==me?esc(nm(p.owner))+' · ':''}${SL[stufe(p)]} · ${p.status==='pausiert'?'pausiert':esc(p.zeit||'')}</div>
    ${k.length?k.map(([l,z])=>`<div class="gl"><span class="k">${l}</span><span class="t">${esc(z.titel)}</span><span class="n">${pct(z)}</span><div class="b">${bar(z)}</div></div>`).join(''):'<p class="meta">Noch kein Ziel</p>'}
    <div class="ft">Diese Woche ${ts.filter(tDone).length} von ${ts.length} erledigt${nx?' · als Nächstes: '+esc(nx.was):''}</div></a>`}).join('')}</div>`;
  html+=`<div class="row" style="margin-top:16px"><button class="ghost" data-act="ask" data-q="Ich will ein neues Projekt anfangen.">+ Neues Projekt</button></div>`;
  const logs=list('logbuch').sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,6);
  html+=`<h2>Zuletzt passiert</h2>`+(logs.length?logs.map(l=>`<div class="ent">${esc(l.ergebnis)}<div class="meta">${fmtD(l.datum)} · ${esc(nm(l.person))} · ${esc(D.projekte[l.projekt]?.name||'allgemein')}</div></div>`).join(''):'<p class="meta" style="padding:12px 0">Noch nichts.</p>');
  return html;
}
function vProjekt(p){
  const kw=curKW(),t=today(),j=jahr(p.id)[0];
  let html=`<h1>${esc(p.name)}</h1><p class="sub">${p.owner!==me?esc(nm(p.owner))+' · ':''}${esc(p.worum||'')}${p.status!=='aktiv'?' · '+esc(p.status):''}</p>`;
  if(p.fuer&&p.owner!==me)html+=claimNote(p);
  html+=soArbeiten(p)+videoTabelle(p.id);
  html+=`<h2>Ziele${j?`<span class="r">bis ${fmtD(j.frist)}</span>`:''}</h2>`;
  if(j){const qs=kids(j.id).filter(z=>z.ebene==='quartal');const qNow=qs.find(z=>(z.frist||'')>=t)||qs[qs.length-1];
    html+=kette(p.id).map(([l,z])=>`<div class="gl"><span class="k">${l}</span><div class="t">${esc(z.titel)}<div style="margin-top:7px">${bar(z)}</div></div><span class="n">${zahl(z)}<br><span class="meta">bis ${fmtD(z.frist)}</span></span><span class="s">${st(z)}</span></div>`).join('');
    if(qs.length)html+=`<div class="qs">${qs.map((q,i)=>`<div class="${q===qNow?'now':''}">${bar(q)}Q${i+1}${q===qNow?' · jetzt':''} · ${fmtN(q.soll)}</div>`).join('')}</div>`;
    html+=curve(j);
  }else html+=`<div class="empty"><h3>Noch kein Ziel</h3><p>Claude legt es mit dir fest.</p><button data-act="ask" data-q="Hilf mir, für ${esc(p.name)} ein Ziel und den Weg dorthin festzulegen.">Ziel festlegen</button></div>`;
  html+=zaehlerWoche(p.id);
  const ts=wTasks(p.id,kw).filter(t=>!isZ(t)).sort(tSort);
  html+=`<h2>Aufgaben diese Woche<span class="r">${ts.filter(tDone).length} von ${ts.length} erledigt</span></h2>${ts.length?ts.map(x=>taskRow(x,false)).join(''):'<p class="meta" style="padding:12px 0">Noch keine Aufgaben.</p>'}
  <div class="row" style="gap:18px">${askBtn('Plane mit mir die Aufgaben für '+p.name+'.','Aufgaben planen')}${askBtn('Ich möchte an den Zielen von '+p.name+' etwas ändern.','Ziele ändern')}</div>`;
  const hbN=TEILE.filter(([k])=>D.handbuch[p.id+'_'+k]?.text).length;
  const hb=`<h2>Handbuch<span class="r">${hbN} von 6</span></h2>${TEILE.map(([k,tt,q])=>{const h=D.handbuch[p.id+'_'+k];return h&&h.text?`<details class="x"><summary class="hbi"><span class="m">✓</span><span>${tt}</span></summary><div class="pre ent">${esc(h.text)}</div></details>`:`<div class="hbi meta"><span class="m">○</span><span>${tt}</span></div>`}).join('')}${hbN<6?askBtn('Lass uns das Handbuch von '+p.name+' weiterschreiben.','Mit Claude weiterschreiben'):''}`;
  const sb=`<h2>Steckbrief</h2><dl class="kv">${[['Warum',p.warum],['Im Zweifel',p.rang],['Zeit',p.zeit],['Geld',p.geld],['Aufhören wenn',p.abbruch]].map(([a,b])=>`<dt>${a}</dt><dd>${esc(b||'–')}</dd>`).join('')}</dl>`;
  html+=`<div class="two"><div>${hb}</div><div>${sb}</div></div>`;
  const lg=list('logbuch').filter(l=>l.projekt===p.id).sort((a,b)=>(b.at||0)-(a.at||0));
  const ws=list('wochen').filter(w=>w.projekt===p.id).sort((a,b)=>b.kw.localeCompare(a.kw));
  const es=list('entscheidungen').filter(e=>e.projekt===p.id).sort((a,b)=>(b.datum||'').localeCompare(a.datum||''));
  const more=(arr,n,f)=>arr.slice(0,n).map(f).join('')+(arr.length>n?`<details class="more"><summary>Alle ${arr.length} anzeigen</summary>${arr.slice(n).map(f).join('')}</details>`:'');
  const fl=l=>`<div class="ent">${esc(l.ergebnis)}<div class="meta">${fmtD(l.datum)} · ${esc(nm(l.person))}${l.naechster?' · danach: '+esc(l.naechster):''}</div></div>`;
  const fw=w=>`<div class="ent"><b>${esc(kwLabel(w.kw))}</b><div class="pre">${esc(w.passiert)}</div>${w.lehre?`<div class="meta pre">Gelernt: ${esc(w.lehre)}</div>`:''}</div>`;
  const fe=e=>`<div class="ent">${esc(e.text)}<div class="meta">${fmtD(e.datum)} · ${esc(e.grund)}</div></div>`;
  html+=`<div class="two"><div><h2>Logbuch</h2>${lg.length?more(lg,4,fl):'<p class="meta" style="padding:12px 0">Noch leer.</p>'}</div><div><h2>Wochenrückblicke</h2>${ws.length?more(ws,2,fw):'<p class="meta" style="padding:12px 0">Noch keiner. Claude macht ihn sonntags mit dir.</p>'}<h2>Entscheidungen</h2>${es.length?more(es,3,fe):'<p class="meta" style="padding:12px 0">Noch keine.</p>'}</div></div>`;
  return html;
}

/* ---------- Start und Hilfe ---------- */
const MCP='https://sqwosvgonbuyfkiibjzi.supabase.co/functions/v1/buch';
let pwSetzen=null;
const verbinden=()=>`<div class="schritt"><b>1. Claude mit deinem Buch verbinden</b><div class="meta">Einmal einrichten, am besten am Computer. Danach geht es auch am Handy.</div><ol class="k"><li>Öffne in Claude die Einstellungen und dort „Connectors“.</li><li>Wähle „Eigenen Connector hinzufügen“ und nenn ihn Projektbuch.</li><li>Füge diese Adresse ein. Client-ID und Secret bleiben leer.</li><li>Klick auf „Verbinden“, melde dich mit deinem Projektbuch-Konto an und klick auf „Erlauben“.</li></ol><code id="hilfe-adr">${MCP}</code><button class="ghost" data-act="adresse">Adresse kopieren</button></div>`;
const satz=(t,q)=>`<div class="schritt">${t}<div>${askBtn(q,'„'+q+'“ kopieren')}</div></div>`;
function vNeu(){const first=(myName||'').split(' ')[0];
  return `<h1>Willkommen${first?', '+esc(first):''}</h1><p class="sub">Das ist dein eigenes Projektbuch. Die anderen aus der Familie sehen es nicht. Du redest mit Claude, Claude trägt alles hier ein.</p>${verbinden()}${satz('<b>2. Dein erstes Projekt anlegen</b><div class="meta">Schick Claude diesen Satz. Claude stellt dir ein paar Fragen und schlägt Ziele und Aufgaben vor. Eingetragen wird erst nach deinem Ja.</div>','Ich will ein neues Projekt anfangen.')}<div class="schritt"><b>3. Hier nachsehen und abhaken</b><div class="meta">Dein Projekt erscheint nach spätestens einer halben Minute auf dieser Seite. Mehr findest du unter <a href="#hilfe">Hilfe</a>.</div></div>`}
function vHilfe(){
  return `<h1>Hilfe</h1><p class="sub">So benutzt du dein Projektbuch.</p>${verbinden()}<h2>Das kannst du Claude sagen</h2>${[['Morgens','Was steht heute an?'],['Wenn du etwas geschafft hast','Ich habe die erste Aufgabe erledigt.'],['Wenn etwas hakt','Ich komme bei meinem Projekt nicht weiter.'],['Sonntags','Lass uns den Wochencheck machen.'],['Neue Idee','Ich will ein neues Projekt anfangen.']].map(([t,q])=>satz('<b>'+t+'</b>',q)).join('')}
  <h2>Gut zu wissen</h2><div class="ent">Aufgaben kannst du auch hier auf der Seite abhaken.</div><div class="ent">Die anderen aus der Familie sehen dein Buch nicht. Wer das Supabase-Projekt verwaltet, kann technisch darauf zugreifen.</div><div class="ent">Trag keine Passwörter, PINs oder Kundendaten ein.</div>
  <h2>Passwort ändern</h2><div class="login"><label for="pw1">Neues Passwort</label><input type="password" id="pw1" autocomplete="new-password"><label for="pw2">Noch einmal</label><input type="password" id="pw2" autocomplete="new-password"><button data-act="pwneu">Passwort ändern</button></div>`}

/* ---------- Datenbank ---------- */
let changes=null;
async function put(col,id,obj){const o={...obj};delete o.id;if(changes)changes.push({col,id,prev:D[col][id]?{...D[col][id]}:null,label:obj.__l});delete o.__l;await db.doc(col+'/'+id).set(o);D[col][id]={id,...o}}
async function del(col,id,label){if(changes)changes.push({col,id,prev:D[col][id]?{...D[col][id]}:null,label});await db.doc(col+'/'+id).delete();delete D[col][id]}
async function logEntry(pid,ergebnis,naechster){await put('logbuch',nid(),{datum:today(),at:Date.now(),person:me,projekt:pid||'',ergebnis:String(ergebnis||''),naechster:String(naechster||''),__l:'Logbuch: '+String(ergebnis||'').slice(0,80)})}
async function undo(list){for(const c of [...list].reverse()){if(c.prev){const o={...c.prev};delete o.id;await db.doc(c.col+'/'+c.id).set(o)}else await db.doc(c.col+'/'+c.id).delete()}}

/* ---------- Hinweise ---------- */
let hinT=0;function hinweis(t){const e=$('#hinweis');e.textContent=t;e.hidden=false;clearTimeout(hinT);hinT=setTimeout(()=>{e.hidden=true},6000)}
async function fuerClaude(q){try{await navigator.clipboard.writeText('Projektbuch: '+q);hinweis('Kopiert. Füge es in Claude ein: „'+q+'“')}catch(e){hinweis('Sag das in Claude: „'+q+'“')}}

/* ---------- Klicks ---------- */
const A={
 copyfile:async(d,el)=>{const f=D.dateien[d.id];if(!f)return;try{await navigator.clipboard.writeText(f.text||'');el.textContent='Kopiert'}catch(e){el.textContent='Kopieren ging nicht'}setTimeout(()=>{el.textContent='Text kopieren'},1800)},
  ask:d=>fuerClaude(d.q),
  adresse:async()=>{try{await navigator.clipboard.writeText(MCP);hinweis('Adresse kopiert.')}catch(e){hinweis('Kopieren ging nicht. Markiere die Adresse von Hand.')}},
  pwneu:async()=>{const a=$('#pw1'),b=$('#pw2');if(a.value.length<10)return hinweis('Nimm mindestens 10 Zeichen.');if(a.value!==b.value)return hinweis('Die beiden Passwörter sind nicht gleich.');await pwSetzen(a.value);a.value=b.value='';hinweis('Dein Passwort ist geändert.')},
  claim:async d=>{const p=D.projekte[d.id];if(!p||!p.fuer)return;const alt=p.owner;const o={...p,owner:me};delete o.fuer;await put('projekte',p.id,o);for(const t of list('aufgaben').filter(t=>t.projekt===p.id&&t.person===alt&&!tDone(t)))await put('aufgaben',t.id,{...t,person:me});location.hash='#p-'+p.id},
  tgl:async d=>{const t=D.aufgaben[d.id];if(t)await put('aufgaben',t.id,{...t,done:!t.done,ist:t.done?0:1})},
  plus:async d=>{const t=D.aufgaben[d.id];if(!t)return;if(isZ(t))return;await put('aufgaben',t.id,{...t,ist:Number(t.ist||0)+1})},
  minus:async d=>{const t=D.aufgaben[d.id];if(!t)return;if(isZ(t))return;if(Number(t.ist||0)>0)await put('aufgaben',t.id,{...t,ist:Number(t.ist)-1})}
};
document.addEventListener('click',async e=>{const el=e.target.closest('[data-act]');if(!el)return;e.preventDefault();const f=A[el.dataset.act];if(!f||!db)return;try{await f(el.dataset,el)}catch(err){hinweis('Das ging nicht: '+((err&&(err.message||err.code))||err))}});
addEventListener('hashchange',()=>{render();scrollTo(0,0)});

/* ---------- Start ---------- */
async function init(){
  try{const b=await PB.start();if(!b)return;db=b.db;pwSetzen=b.passwort;me=b.me;myName=b.name}
  catch(e){failed=(e&&e.message)||'Das Buch konnte nicht geladen werden.';render();return}
  for(const c of COLS)db.collection(c).onSnapshot(s=>{const o={};for(const d of s.docs)o[d.id]={id:d.id,...d.data()};D[c]=o;loaded.add(c);render()});
}
init();
}
