/* Verbindung zu Supabase: Anmeldung, Freigabe fuer Claude und Speicher. Zugriffsrechte prueft die Datenbank. */
window.PB=(()=>{
const URL_='https://sqwosvgonbuyfkiibjzi.supabase.co',KEY='sb_publishable_7zOcN0ZwCgmk4J6Y6ppDJQ_aER6HP21';
const sb=supabase.createClient(URL_,KEY,{auth:{storageKey:'projektbuch-familie',detectSessionInUrl:false}});
const el=(t,a={},...k)=>{const e=document.createElement(t);for(const[n,v]of Object.entries(a))n==='on'?e.addEventListener(v[0],v[1]):e.setAttribute(n,v);e.append(...k);return e};
const view=()=>document.querySelector('#view');
let buch=null,ich=null,cache={},hoerer={},laeuft=null;
async function alle(spalten,f=q=>q){const out=[];for(let ab=0;;ab+=1000){const{data,error}=await f(sb.from('eintraege').select(spalten).eq('buch',buch.id)).order('sammlung').order('id').range(ab,ab+999);if(error)throw error;out.push(...data);if(data.length<1000)return out}}
const melden=s=>{const c=cache[s]||{};(hoerer[s]||[]).forEach(f=>f({docs:Object.entries(c).map(([id,e])=>({id,data:()=>e.daten}))}))};
/* Erst nur Versionen vergleichen, dann nur Geaendertes laden. */
function abgleich(){return laeuft??=(async()=>{try{
  const kopf=await alle('sammlung,id,version'),da={},neu={},geaendert=new Set();
  for(const k of kopf){(da[k.sammlung]??=new Set()).add(k.id);if((cache[k.sammlung]?.[k.id]?.version||0)<k.version)(neu[k.sammlung]??=[]).push(k.id)}
  for(const s in cache)for(const id in cache[s])if(!da[s]?.has(id)&&!cache[s][id].frisch){delete cache[s][id];geaendert.add(s)}
  for(const s in cache)for(const id in cache[s])delete cache[s][id].frisch;
  for(const s in neu)for(let i=0;i<neu[s].length;i+=40){const{data,error}=await sb.from('eintraege').select('id,version,daten').eq('buch',buch.id).eq('sammlung',s).in('id',neu[s].slice(i,i+40));if(error)throw error;
    for(const e of data){const alt=(cache[s]??={})[e.id];if(!alt||alt.version<e.version)cache[s][e.id]={version:e.version,daten:e.daten}}geaendert.add(s)}
  return geaendert}finally{laeuft=null}})()}
const aktualisieren=async()=>{if(!buch||document.hidden)return;try{(await abgleich()).forEach(melden)}catch(e){console.warn('Abgleich',e.message)}};
const veraltet=async()=>{await aktualisieren();throw new Error('Der Eintrag wurde inzwischen woanders geändert. Die Seite zeigt jetzt den neuen Stand, bitte noch einmal.')};
const db={
  collection:s=>({onSnapshot:f=>{(hoerer[s]??=[]).push(f);f({docs:Object.entries(cache[s]||{}).map(([id,e])=>({id,data:()=>e.daten}))})}}),
  doc:p=>{const i=p.indexOf('/'),s=p.slice(0,i),id=p.slice(i+1);return{
    async set(daten){const alt=cache[s]?.[id];let r;
      if(alt)r=await sb.from('eintraege').update({daten}).eq('buch',buch.id).eq('sammlung',s).eq('id',id).eq('version',alt.version).select('version');
      else r=await sb.from('eintraege').insert({buch:buch.id,sammlung:s,id,daten}).select('version');
      if(r.error?.code==='23505'||(!r.error&&!r.data.length))return veraltet();
      if(r.error)throw r.error;(cache[s]??={})[id]={version:r.data[0].version,daten,frisch:true};melden(s)},
    async delete(){const alt=cache[s]?.[id];if(!alt)return;const{data,error}=await sb.from('eintraege').delete().eq('buch',buch.id).eq('sammlung',s).eq('id',id).eq('version',alt.version).select('id');
      if(error)throw error;if(!data.length)return veraltet();delete cache[s][id];melden(s)}}}};
function anmelden(){return new Promise(fertig=>{
  const mail=el('input',{type:'email',id:'l_mail',autocomplete:'username',required:''}),pw=el('input',{type:'password',id:'l_pw',autocomplete:'current-password',required:''}),info=el('p',{class:'meta',role:'alert'}),knopf=el('button',{type:'submit'},'Anmelden');
  view().replaceChildren(el('h1',{},'Projektbuch'),el('p',{class:'sub'},'Melde dich an, um dein eigenes Buch zu öffnen.'),
    el('form',{class:'login',on:['submit',async e=>{e.preventDefault();knopf.disabled=true;info.textContent='';const{error}=await sb.auth.signInWithPassword({email:mail.value.trim(),password:pw.value});pw.value='';knopf.disabled=false;
      if(error)info.textContent=error.code==='invalid_credentials'?'E-Mail oder Passwort stimmt nicht.':'Anmelden ging nicht: '+error.message;else fertig()}]},
      el('label',{for:'l_mail'},'E-Mail'),mail,el('label',{for:'l_pw'},'Passwort'),pw,knopf,info));mail.focus()})}
/* Claude moechte sich mit dem Buch verbinden: Person entscheidet. */
async function freigabe(id){
  const zeigen=(...k)=>view().replaceChildren(el('h1',{},'Mit Claude verbinden'),...k),fehler=e=>zeigen(el('p',{},'Das hat nicht geklappt: '+e.message),el('p',{class:'meta'},'Starte die Verbindung in Claude noch einmal.'));
  const{data,error}=await sb.auth.oauth.getAuthorizationDetails(id);if(error)return fehler(error);
  const weiter=u=>{const z=new URL(u);if(z.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(z.hostname))throw new Error('Unsichere Zieladresse');location.assign(z.href)};
  if(!data.authorization_id)return weiter(data.redirect_url);
  const ziel=new URL(data.redirect_uri).host,wahl=art=>async()=>{const r=await sb.auth.oauth[art](id,{skipBrowserRedirect:true});if(r.error)return fehler(r.error);try{weiter(r.data.redirect_url)}catch(e){fehler(e)}};
  zeigen(el('p',{},el('b',{},data.client?.name||'Eine App'),' möchte dein Projektbuch lesen und ändern.'),
    el('dl',{class:'kv'},el('dt',{},'Dein Buch'),el('dd',{},buch.name),el('dt',{},'Danach geht es zu'),el('dd',{},ziel)),
    el('p',{class:'meta'},'Erlaube es nur, wenn du die Verbindung gerade selbst gestartet hast und die Adresse zu Claude gehört (claude.ai oder claude.com).'),
    el('div',{class:'row'},el('button',{type:'button',on:['click',wahl('approveAuthorization')]},'Erlauben'),el('button',{type:'button',class:'ghost',on:['click',wahl('denyAuthorization')]},'Ablehnen')))}
async function start(){
  let{data:{session}}=await sb.auth.getSession();if(!session){await anmelden();({data:{session}}=await sb.auth.getSession())}
  ich=session.user.id;const{data,error}=await sb.from('buecher').select('id,name').maybeSingle();if(error)throw new Error(error.message);
  const ab=document.querySelector('#abmelden');ab.hidden=false;ab.onclick=async()=>{try{for(const k of Object.keys(localStorage))if(k.startsWith('pb_chat_'))localStorage.removeItem(k)}catch(e){}await sb.auth.signOut({scope:'local'});location.replace(location.pathname)};
  if(!data)throw new Error('Für dieses Konto gibt es noch kein Projektbuch. Sag der Person Bescheid, die es eingerichtet hat.');
  buch=data;const f=new URLSearchParams(location.search).get('authorization_id');if(f){await freigabe(f);return null}
  await abgleich();setInterval(aktualisieren,30000);addEventListener('focus',aktualisieren);
  sb.auth.onAuthStateChange((e)=>{if(e==='SIGNED_OUT')location.replace(location.pathname)});
  return{db,me:ich,name:buch.name,passwort:async p=>{const{error}=await sb.auth.updateUser({password:p});if(error)throw error},
    neu:aktualisieren,
    ueberblick:async()=>{const{data,error}=await sb.rpc('familien_ueberblick');if(error)throw error;return data},
    chatStand:async()=>{const{data,error}=await sb.rpc('chat_stand');if(error)throw error;return data[0]},
    chat:async body=>{const{data:{session}}=await sb.auth.getSession();return fetch(URL_+'/functions/v1/buch/chat',{method:'POST',headers:{authorization:'Bearer '+(session?.access_token||''),'content-type':'application/json'},body:JSON.stringify(body)})}}}
return{start}})();
