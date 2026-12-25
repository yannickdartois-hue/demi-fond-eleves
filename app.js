/* =====================================================================
   app.js — Demi-fond · appli élève (Lycée G. Pompidou)
   Une tablette pour plusieurs groupes (binômes ou trinômes) et plusieurs classes.
   Chaque groupe a son carnet, CHIFFRÉ avec son code secret à 4 chiffres : un autre groupe
   ne peut ni l'ouvrir ni le lire. Les données restent sur la tablette ; elles partent
   seulement quand le groupe les envoie au professeur (QR code ou fichier déposé sur le Nuage).
   ===================================================================== */
const AVT=(n,b,c)=>window.EPSAvatar?EPSAvatar(n,b,c):'',AVM=n=>window.EPSAvatar?EPSAvatar.mini(n):'';

'use strict';
let APP_VERSION='';   /* chantier 11 : version lue dans le cache hors ligne (sw.js), plus de numéro écrit à la main qui vieillit */
try{caches.keys().then(k=>{const v=k.map(n=>/^demi-fond-eleves-v(\d+)\.(\d+)$/.exec(n)).filter(Boolean).sort((a,b)=>a[1]-b[1]||a[2]-b[2]).pop();if(v){APP_VERSION='v'+v[1]+'.'+v[2];document.querySelectorAll('[data-ver]').forEach(x=>x.textContent=(x.dataset.pref||'')+APP_VERSION+(x.dataset.suf||''))}}).catch(()=>{})}catch(e){}
const CLE='dfe-v1';
/* Envoi en ligne : le lien de dépôt (Nuage, « Demande de fichier ») arrive avec le QR de la classe.
   Il n'apparaît jamais à l'écran. Vide = envoi en ligne pas encore activé (le QR code reste possible). */
const DEPOT_DEFAUT='';
const lienEnvoi=()=>(G&&G.cfg&&G.cfg.lien)||DEPOT_DEFAUT;
const QR_MAX=750;                                    /* au-delà : QR en plusieurs morceaux qui défilent (v6.4 : 1400 était trop dense pour certaines tablettes) */

const $=s=>document.querySelector(s);
const uid=()=>Math.random().toString(36).slice(2,9);
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const jour=ts=>{if(!ts)return today();const d=new Date(ts);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const heure=t=>new Date(t).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),3000)}
function modal(html){$('#modal-body').innerHTML=icons(html);$('#modal').classList.add('on')}
function closeModal(){$('#modal').classList.remove('on');liveStop();if(RQ.h){clearInterval(RQ.h);RQ.h=null}QRS=null;CODE_CB=null}
/* mise à jour sur place (un + ou un −) : la page ne bouge pas et, depuis le 25/12/2026, les cartes ne clignotent plus à chaque appui */
let SANS_ANIM=false;
function keepScroll(fn){const y=window.scrollY;SANS_ANIM=true;try{fn()}finally{SANS_ANIM=false}window.scrollTo(0,y)}
function fixP(d){['p','p2'].forEach(k=>{const p=d[k];if(!p)return;const m=num(p.mg);p.ec=(p.sd&&m!=null)?(p.sd==='av'?-m:m):'';})}
let AC=null;
/* v6.0 : coup de sifflet + vibration (eps-sifflet.js) ; false = l'appli bipe comme avant */
const SIF=k=>{try{return !!(window.EPSSifflet&&EPSSifflet[k]())}catch(e){return false}};
const SIFBT=()=>window.EPSSifflet?`<div class="row" style="justify-content:flex-end;margin:6px 0">${EPSSifflet.bouton()}</div>`:'';
const SIFDEM=f=>window.EPSSifflet?EPSSifflet.demander(f):f();
function beep(f,ms){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f||880;g.gain.value=.25;o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+(ms||150)/1000)}catch(e){}}

/* ---------- État ----------
   ROOT = {v:1, groupes:{id:{classe,cy,noms,sel,wk,pk,iv,data,vu,nonEnv}}, classes:{classe:{classe,cy,eleves,lien,k}}, opts:{dark,one}}
   G = carnet du groupe ouvert (en mémoire seulement) : {id,classe,cy,runners:[{id,full,prenom,nom,sexe,vmaManuelle,seances,imp}],sent,mod,dates,envoi,cfg}
   DB = vue « carnet » de G pour les écrans de séance (repris du carnet v12). */
function charger(){let o=null;try{o=JSON.parse(localStorage.getItem(CLE))}catch(e){}
  const R={v:1,groupes:{},classes:{},opts:{}};if(o&&o.v===1&&o.groupes)return Object.assign(R,o);return R}
let ROOT=charger(),G=null,ACTIF=null,CLEF=null,DEMO=false;
const DB={binomes:[],opts:ROOT.opts};
let V={tab:'seance'};
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
document.documentElement.dataset.theme=ROOT.opts.dark?'dark':'light';
function ecrireRoot(){if(DEMO)return;try{localStorage.setItem(CLE,JSON.stringify(ROOT))}catch(e){toast('Mémoire pleine : envoyez vos séances puis supprimez les anciens groupes.')}}
const b64=u=>{let x='';new Uint8Array(u).forEach(c=>x+=String.fromCharCode(c));return btoa(x)};
const deb64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
async function deriver(code,sel){
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode('dfe|'+code),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt:sel,iterations:150000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
/* Chiffrement (v2) : le carnet est chiffré avec une clé de carnet tirée au hasard (CLEF).
   Cette clé est rangée deux fois : enveloppée par le code du groupe (wk) et, si la classe a été reçue
   par QR, pour la clé publique du professeur (pk) : en cas de code oublié, seul l'outil du prof peut la rendre. */
const nouvelleCle=()=>crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);
const importerCle=raw=>crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},true,['encrypt','decrypt']);
async function envelopper(dk,kek){const iv=crypto.getRandomValues(new Uint8Array(12));return {iv:b64(iv),d:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},kek,await crypto.subtle.exportKey('raw',dk)))}}
async function deballer(w,kek){return importerCle(await crypto.subtle.decrypt({name:'AES-GCM',iv:deb64(w.iv)},kek,deb64(w.d)))}
/* v4.2 : n'importe quels octets chiffrés pour la clé du professeur (sert aussi au code du groupe, pour « code oublié » en un scan) */
async function pourProf(dk,k){return pourProfOctets(new Uint8Array(await crypto.subtle.exportKey('raw',dk)),k)}
async function pourProfOctets(oct,k){
  const pub=await crypto.subtle.importKey('raw',deb64(k.replace(/-/g,'+').replace(/_/g,'/')),{name:'ECDH',namedCurve:'P-256'},false,[]);
  const eph=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveKey']);
  const cle=await crypto.subtle.deriveKey({name:'ECDH',public:pub},eph.privateKey,{name:'AES-GCM',length:256},false,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  return {epk:b64(await crypto.subtle.exportKey('raw',eph.publicKey)),iv:b64(iv),data:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},cle,oct))}}
let CODEMEM='';   /* code du groupe ouvert, gardé en mémoire le temps de la session (jamais écrit en clair) */
async function lireCarnet(g,dk){return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:deb64(g.iv)},dk,deb64(g.data))))}
async function poserCode(g,code,dk){CODEMEM=String(code);delete g.ck;delete g.ckk;const sel=crypto.getRandomValues(new Uint8Array(16));g.sel=b64(sel);g.wk=await envelopper(dk,await deriver(code,sel))}
let tSauve=null;
function save(){if(DEMO)return;clearTimeout(tSauve);tSauve=setTimeout(enregistrer,250)}
async function enregistrer(){
  clearTimeout(tSauve);if(DEMO)return;
  if(!G||!ACTIF||!CLEF){ecrireRoot();return}
  const g=ROOT.groupes[ACTIF]||(ROOT.groupes[ACTIF]={});
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},CLEF,new TextEncoder().encode(JSON.stringify(G)));
  Object.assign(g,{classe:G.classe,cy:G.cy,noms:nomsGroupe(G.runners,G.cfg),iv:b64(iv),data:b64(ct),vu:Date.now(),nonEnv:nonEnvoyees().map(s=>s.n)});delete g.clair;
  const k=G.cfg&&G.cfg.k;if(k&&g.pkk!==k){try{g.pk=await pourProf(CLEF,k);g.pkk=k}catch(e){}}
  if(k&&CODEMEM&&g.ckk!==k){try{g.ck=await pourProfOctets(new TextEncoder().encode(CODEMEM),k);g.ckk=k}catch(e){}}
  ecrireRoot();try{window.EPSCours&&EPSCours.enregistre()}catch(e){}
}
function vide(classe,cy){return {id:uid(),classe:classe||'',cy:cy||'S',runners:[],sent:{},mod:{},dates:{},envoi:{},jours:{},cfg:null}}
function attacher(g){
  G=g;G.sent=G.sent||{};G.mod=G.mod||{};G.dates=G.dates||{};G.envoi=G.envoi||{};G.jours=G.jours||{};G.runners=G.runners||[];
  if(G.classe&&ROOT.classes[G.classe])G.cfg=JSON.parse(JSON.stringify(ROOT.classes[G.classe]));   /* liste de classe la plus récente */
  DB.binomes=[G];V={tab:G.runners.length?'seance':'groupe',bin:G.id,ri:0,cur:0};seanceDuJour();
}
async function ouvrir(id,code){
  const g=ROOT.groupes[id];
  if(g.clair){const dk=await nouvelleCle();await poserCode(g,code,dk);CLEF=dk;attacher(Object.assign(vide(),g.clair))}
  else if(g.wk){let dk;try{dk=await deballer(g.wk,await deriver(code,deb64(g.sel)))}catch(e){throw new Error('Code faux.')}CLEF=dk;CODEMEM=String(code);attacher(await lireCarnet(g,dk))}
  else{/* carnet v1 : chiffré directement avec le code ; il passe en v2 à l'ouverture */
    const k=await deriver(code,deb64(g.sel));let o;try{o=await lireCarnet(g,k)}catch(e){throw new Error('Code faux.')}
    const dk=await nouvelleCle();await poserCode(g,code,dk);CLEF=dk;attacher(o)}
  ACTIF=id;await enregistrer();
}
async function nouveauGroupe(classe,cy,code){
  const id=uid();ROOT.groupes[id]={classe:classe||'',cy,noms:[]};const dk=await nouvelleCle();await poserCode(ROOT.groupes[id],code,dk);
  CLEF=dk;ACTIF=id;const g=vide(classe,cy);g.id=id;attacher(g);V.tab='groupe';await enregistrer();
}
/* code oublié : la tablette montre la clé enveloppée pour le prof ; l'outil prof répond par un QR qui la rend */
async function demandeDeblocage(id){const g=ROOT.groupes[id];
  if(!g.pk)return modal(`<h2>Code oublié</h2><p>Ce carnet n’a pas encore reçu la clé du professeur (pas de QR de classe scanné) : il ne peut pas être rouvert sans le code.</p><p class="small">Supprimez-le et créez un nouveau groupe. Le professeur vous donnera un <b>QR de reprise</b> par élève (toutes les séances qu’il a reçues) : Groupe → « Scanner le QR de l’élève ».</p>
      <div class="row wrap" style="justify-content:space-between"><button class="btn" data-act="closem">Annuler</button><button class="btn danger" data-act="suppridoublie" data-v="${id}">Supprimer ce carnet</button></div>`);
  if(g.ck){const t1=await DFQR.encoder({a:'DFE',v:1,t:'Q',c:g.classe,n:g.noms||[],p:g.ck});
    modal(`<h2>Code oublié · ${(g.noms||[]).map(esc).join(' · ')}</h2><p>Montre ce QR au professeur : il le scanne et <b>te dit ton code</b>.</p><div class="qr" id="rqr"></div>
      <div class="row wrap" style="justify-content:space-between"><button class="btn" data-act="closem">Fermer</button><button class="btn pri" data-act="choisir" data-v="${id}">J’ai mon code</button></div>`);
    return qrAnime([t1])}
  const txt=await DFQR.encoder({a:'DFE',v:1,t:'K',c:g.classe,n:g.noms||[],i:id,p:g.pk});
  modal(`<h2>Code oublié · ${(g.noms||[]).map(esc).join(' · ')}</h2><p class="muted small">1. Montre ce QR au professeur. 2. Scanne le QR qui s’affiche sur sa tablette : ton carnet s’ouvre avec un nouveau code. (Ce carnet n’a pas été rouvert avec son code depuis la mise à jour : la prochaine fois, ce sera un seul scan.)</p>
    <div class="qr" id="rqr"></div><div class="row wrap" style="justify-content:space-between"><button class="btn" data-act="closem">Annuler</button><button class="btn pri" data-act="deblscan" data-v="${id}">Scanner la réponse du prof</button></div>`);
  qrAnime([txt]);
}
function recevoirDeblocage(id,o){
  if(o.t!=='U'||o.i!==id)throw new Error('Ce n’est pas le QR de déverrouillage de ce carnet.');
  setTimeout(async()=>{try{const g=ROOT.groupes[id];const dk=await importerCle(deb64(o.k));const c=await lireCarnet(g,dk);
    /* v6.23 : le prof a choisi le nouveau code → le carnet s'ouvre tout de suite */
    if(/^\d{4}$/.test(o.nc||'')){await poserCode(g,o.nc,dk);CLEF=dk;ACTIF=id;attacher(c);await enregistrer();render();
      return modal(`<h2>Carnet rouvert ✓</h2><p>Votre nouveau code :</p><p style="font:900 56px/1.1 ui-monospace,monospace;letter-spacing:.2em;text-align:center;margin:8px 0">${o.nc}</p><p class="small">✎ Notez-le au dos du carnet. La prochaine fois, « Code oublié » se règlera en un seul scan.</p><button class="btn pri" data-act="closem">OK</button>`)}
    demanderCode('Nouveau code · '+(g.noms||[]).join(' · '),'Carnet déverrouillé. Choisissez un nouveau code secret de 4 chiffres.',async code=>{await poserCode(g,code,dk);CLEF=dk;ACTIF=id;attacher(c);await enregistrer()},true)}
    catch(e){toast('Déverrouillage impossible : '+(e.message||e))}},500);
  return 'Carnet déverrouillé.';
}
async function verrouiller(){await enregistrer();CODEMEM='';G=null;ACTIF=null;CLEF=null;DB.binomes=[];V={tab:'seance'};if(DEMO){DEMO=false;quitterDemoUrl()}}
/* La séance s'ouvre toute seule : celle déjà remplie aujourd'hui, sinon la suivante de la dernière remplie un autre jour. */
function seanceDuJour(){
  const L=sessOf(G.cy),t=today();
  if(G.jours[t]&&SBY[G.jours[t]]){V.sid=G.jours[t];return}
  let der=-1;L.forEach((s,i)=>{if(G.runners.some(r=>hasData(r.seances&&r.seances[s.id])&&!(r.imp&&r.imp[s.id])))der=i});
  const i=der<0?0:Math.min(L.length-1,der+(G.dates[L[der].id]===t?0:1));V.sid=L[i].id;
  if(!DEMO&&der>=0&&G.dates[L[der].id]!==t&&i!==der)setTimeout(()=>toast(L[i].n+' aujourd’hui (touche un autre numéro si besoin).'),500);
  G.jours[t]=V.sid;
}
/* Verrouillage automatique : 20 min sans toucher l'écran (une course + sa récupération ne suffisent pas à le déclencher),
   ou tablette en veille / appli quittée plus de 2 min. */
let tInactif=null,tCache=0;
async function verrouAuto(msg){if(!G||DEMO||(LIVE&&LIVE.t0))return;await verrouiller();closeModal();render();toast(msg)}
// Verrou adapté : un seul carnet sur l'appareil (téléphone d'élève) → 2 h (durée du cours) ; plusieurs carnets (tablette partagée) → 20 min.
const seulCarnet=()=>Object.keys(ROOT.groupes).length<=1,minVerrou=()=>seulCarnet()?120:20,txtVerrou=()=>'Carnet verrouillé ('+(seulCarnet()?'2 h':'20 min')+' sans activité).';
function reveil(){clearTimeout(tInactif);if(G&&!DEMO)tInactif=setTimeout(()=>verrouAuto(txtVerrou()),minVerrou()*60*1000)}
['click','input','touchstart'].forEach(e=>document.addEventListener(e,reveil,{passive:true}));
document.addEventListener('visibilitychange',()=>{if(document.hidden){tCache=Date.now();if(G)enregistrer()}else if(tCache&&Date.now()-tCache>(seulCarnet()?120:2)*60*1000){tCache=0;verrouAuto('Carnet verrouillé (tablette mise en veille).')}});

/* ---------- Code secret ---------- */
let CODE_CB=null;
function demanderCode(titre,texte,cb,creer,id){
  CODE_CB={cb,creer,premier:null,id};
  modal(`<h2>${esc(titre)}</h2><p class="muted small">${esc(texte)}</p>
    <input id="code" class="in code" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" aria-label="Code à 4 chiffres">
    <p id="code-msg" class="small warn" style="min-height:1.4em"></p>
    <div class="row wrap" style="justify-content:space-between"><button class="btn" data-act="closem">Annuler</button><button class="btn pri" data-act="codeok">Valider</button></div>
    ${creer?'<p class="small" style="margin-top:10px">✎ <b>Notez ce code</b> au dos de votre carnet ou dans votre agenda : sans lui, le carnet ne s’ouvre plus.</p>':'<p class="small"><button class="lnk" data-act="codeoubli" style="min-height:44px;font-weight:700">🔑 Code oublié ?</button></p>'}`);
  setTimeout(()=>{const i=$('#code');if(i)i.focus()},60);
}
async function validerCode(){
  const i=$('#code'),m=$('#code-msg'),c=(i.value||'').trim();
  if(!/^\d{4}$/.test(c)){m.textContent='4 chiffres.';return}
  const st=CODE_CB;
  if(st.creer&&!st.premier){st.premier=c;i.value='';m.textContent='Retape le même code pour confirmer.';i.focus();return}
  if(st.creer&&st.premier!==c){st.premier=null;i.value='';m.textContent='Les deux codes sont différents : recommence.';return}
  m.textContent='Ouverture…';
  try{await st.cb(c);CODE_CB=null;closeModal();render();window.scrollTo(0,0);liveReprendre()}catch(e){i.value='';m.textContent=e.message||'Erreur';i.focus()}
}

/* ---------- Séances à envoyer ---------- */
function nonEnvoyees(){if(!G)return [];return curSessOf(G).filter(s=>['wip','resend'].includes(sessState(G,s.id)))}
function exportEleve(run,ri,sid){
  const d=run.seances&&run.seances[sid];if(!hasData(d)||(run.imp&&run.imp[sid]))return null;
  if(!d.st){const v=isM(run)?vmmOf(run,sid):effV(run,sid);if(v)d._v=R(v*10)/10}
  const co=d.st?{}:coachOf(G,ri,sid);
  return {app:'demi-fond-eleves',version:1,activite:'Demi-fond',cycle:G.cy,classe:G.classe,eleve:run.full,sexe:run.sexe||'',seance:sid,
    date:G.dates[sid]||jour(G.mod[sid]),exportedAt:new Date().toISOString(),groupe:G.runners.map(r=>r.full),
    coach:co.n?(co.full||co.n):'',coachRemplacant:!!co.rep,vmaManuelle:run.vmaManuelle||'',parcours:isM(run)?'marche':undefined,resume:resumeSeance(run,sid),donnees:slimSeance(d)};
}
function fichiers(sids){const L=[];sids.forEach(sid=>G.runners.forEach((r,ri)=>{const o=exportEleve(r,ri,sid);if(o)L.push({nom:nomFichier(G.classe,r.full,sid),o})}));return L}
const qrDe=o=>({a:'DFE',v:1,t:'S',y:o.cycle,c:o.classe,e:o.eleve,x:o.sexe,s:o.seance,d:o.date,ts:Math.round(Date.now()/1000),m:o.vmaManuelle||undefined,gr:o.groupe,co:o.coach||undefined,cr:o.coachRemplacant?1:undefined,pc:o.parcours==='marche'?'m':undefined,D:o.donnees});
function marquerEnvoye(sids,mode){const t=Date.now();sids.forEach(sid=>{G.sent[sid]=t;G.envoi[sid]=Object.assign(G.envoi[sid]||{},{[mode]:t})});save()}
/* QR en plusieurs morceaux (texte trop long pour un seul QR) */
function morceaux(txt){if(txt.length<=QR_MAX)return [txt];const tag=Math.random().toString(36).slice(2,6),n=Math.ceil(txt.length/QR_MAX),out=[];
  const t=Math.ceil(txt.length/n);   /* morceaux de taille égale */
  for(let i=0;i<n;i++)out.push('DFEP|'+tag+'|'+(i+1)+'/'+n+'|'+txt.slice(i*t,(i+1)*t));return out}
let RQ={h:null},QRS=null;
function svgQR(t){try{return DFQR.svgQR(t)}catch(e){return '<p class="warn">Trop de données pour un QR : utilise l’envoi en ligne.</p>'}}
/* déc. 2026 : plus de défilement automatique — c'est l'élève qui passe à la partie suivante quand la tablette du prof a bipé
   (en plein soleil, la tablette met du temps à viser : la partie reste affichée tant qu'il faut). */
function qrAnime(parts){if(RQ.h)clearInterval(RQ.h);RQ.h=null;RQ.parts=parts;RQ.i=0;
  const z=$('#rqr');if(!z)return;const n=$('#rqn');
  if($('#rqfin'))return qrMontre();   /* séance à envoyer : les boutons sont déjà dans la fenêtre (montrerQR) */
  if(n&&parts.length>1)n.outerHTML=`<div id="rqn" class="rqn"><b id="rqi"></b><p class="small" id="rqt" style="margin:2px 0 8px"></p><div class="row" style="justify-content:center;gap:8px">
     <button class="btn" data-act="qrp" data-v="-1" id="rqprec">◀ Précédent</button><button class="btn pri" data-act="qrp" data-v="1" id="rqsuiv" style="font-weight:800">Suivant ▶</button></div></div>`;
  else if(n)n.textContent='';
  qrMontre()}
function qrMontre(){const q=$('#rqr');if(!q||!RQ.parts)return;const N=RQ.parts.length,i=RQ.i;q.innerHTML=svgQR(RQ.parts[i]);const m=$('#rqi');if(m)m.textContent='QR '+(i+1)+' sur '+N;
  const t=$('#rqt');if(t)t.textContent=i<N-1?'Quand la tablette du prof a bipé, touche « Suivant ».':'Le dernier : attends le grand signal de la tablette'+($('#rqfin')?', puis touche « Terminé ».':'.');
  const a=$('#rqprec'),b=$('#rqsuiv'),f=$('#rqfin');if(a)a.disabled=i===0;if(b)b.disabled=i===N-1;
  if(f){f.hidden=i<N-1;b.hidden=i===N-1;a.hidden=N===1;if(N===1){m.textContent='';t.textContent='Quand la tablette du prof a donné son grand signal, touche « Terminé ».'}
    const h=$('#rqh');if(h&&RQ.titres)h.textContent=RQ.titres[i]}}
function qrPas(v){if(!RQ.parts)return;RQ.i=Math.max(0,Math.min(RQ.parts.length-1,RQ.i+v));qrMontre()}
/* 19/12/2026 : saisie à la main par le prof. L'appli s'ouvre DANS l'outil prof (cadre, même adresse) : un carnet en mémoire
   pour un seul élève, rien n'est enregistré ici ; « Envoyer » renvoie la séance à l'outil prof au lieu d'afficher un QR. */
const MAINP=(()=>{try{return window.top!==window.self&&/[?&]main=1/.test(location.search)&&window.parent.EPS_MAIN&&window.parent.EPS_MAIN.app==='demi-fond'?window.parent.EPS_MAIN:null}catch(e){return null}})();
function ouvrirMain(M){const g=vide(M.classe,M.cy);g.cfg={classe:M.classe,cy:M.cy,eleves:(M.eleves&&M.eleves.length?M.eleves:[M.nom]),lien:'',k:''};
  g.runners=[{id:uid(),full:M.nom,prenom:prenomDe(M.nom),nom:nomDe(M.nom),sexe:M.sexe||'',vmaManuelle:M.vma||'',pc:M.pc||'',seances:M.seances||{}}];
  DEMO=true;G=null;ACTIF=null;CLEF=null;attacher(g);V.sid=M.sid;V.tab='seance';
  const st=document.createElement('style');st.textContent='.eps-demo{display:none!important}';document.head.appendChild(st);render();window.scrollTo(0,0)}
async function envoyerMain(sids){const F=fichiers(sids);if(!F.length)return toast('Rien à envoyer : la séance est vide.');
  const o=F[0].o;MAINP.recevoir({a:'DFE',v:1,t:'G',y:o.cycle,c:o.classe,s:o.seance,d:o.date,ts:Math.round(Date.now()/1000),gr:o.groupe,
    R:F.map(f=>({e:f.o.eleve,x:f.o.sexe,m:f.o.vmaManuelle||undefined,co:f.o.coach||undefined,cr:f.o.coachRemplacant?1:undefined,pc:f.o.parcours==='marche'?'m':undefined,D:f.o.donnees}))})}
function bandeauMain(){return `<div class="main-bandeau"><span>✏️ <b>Saisie à la main par le prof</b> · ${esc(G.runners[0].full)} · ${esc((SBY[V.sid]||{}).n||'')}</span><span class="row" style="gap:6px"><button class="btn sm" data-act="mainannul">Annuler</button><button class="btn sm pri" data-act="mainfin">✓ Terminer et envoyer</button></span></div>`}
/* 25/12/2026 : une seule suite de QR, quel que soit le découpage (par séance, par élève, en morceaux) : « QR 2 sur 3 », un seul « Suivant »,
   et « Terminé » seulement sur le dernier. Avant, « Terminé » était proposé dès le 1er morceau et marquait la séance envoyée. */
async function montrerQR(sids){
  if(MAINP)return envoyerMain(sids);
  /* un QR par binôme et par séance (les séances des deux élèves) ; si c'est trop long, un QR par élève */
  if(!QRS){QRS={sids,L:[]};for(const sid of sids){const F=fichiers([sid]);if(!F.length)continue;const o=F[0].o;
      const txt=await DFQR.encoder({a:'DFE',v:1,t:'G',y:o.cycle,c:o.classe,s:sid,d:o.date,ts:Math.round(Date.now()/1000),gr:o.groupe,
        R:F.map(f=>({e:f.o.eleve,x:f.o.sexe,m:f.o.vmaManuelle||undefined,co:f.o.coach||undefined,cr:f.o.coachRemplacant?1:undefined,pc:f.o.parcours==='marche'?'m':undefined,D:f.o.donnees}))});
      if(txt.length<=1800||F.length===1)QRS.L.push({titre:F.map(f=>prenomDe(f.o.eleve)).join(' & ')+' · '+SBY[sid].n,parts:morceaux(txt)});
      else for(const f of F)QRS.L.push({titre:prenomDe(f.o.eleve)+' · '+SBY[sid].n,parts:morceaux(await DFQR.encoder(qrDe(f.o)))})}}
  if(!QRS.L.length){closeModal();return toast('Rien à envoyer pour cette séance.')}
  const T=[].concat(...QRS.L.map(q=>q.parts.map(()=>q.titre)));
  modal(`<h2 id="rqh">${esc(T[0])}</h2><p class="muted small center">À montrer au prof · ${esc(G.classe)}</p>
   <div class="qr" id="rqr"></div><div class="rqn"><b id="rqi"></b><p class="small" id="rqt" style="margin:2px 0 8px"></p></div>
   <div class="row rqb"><button class="btn" data-act="qrp" data-v="-1" id="rqprec">◀ Précédent</button><button class="btn pri" data-act="qrp" data-v="1" id="rqsuiv">Suivant ▶</button><button class="btn pri" data-act="qrfin" id="rqfin" hidden>✓ Terminé</button></div>`);
  RQ.titres=T;qrAnime([].concat(...QRS.L.map(q=>q.parts)));
}
function telecharger(nom,texte,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([texte],{type:type||'application/json'}));a.download=nom;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
/* Copie de secours chiffrée : seul le professeur (sa clé, reçue avec le QR de classe) peut l'ouvrir. */
async function fichierSecours(){
  try{const k=G.cfg&&G.cfg.k;if(!k||!crypto.subtle)return [];
    const pub=await crypto.subtle.importKey('raw',deb64(k.replace(/-/g,'+').replace(/_/g,'/')),{name:'ECDH',namedCurve:'P-256'},false,[]);
    const eph=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveKey']);
    const cle=await crypto.subtle.deriveKey({name:'ECDH',public:pub},eph.privateKey,{name:'AES-GCM',length:256},false,['encrypt']);
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},cle,new TextEncoder().encode(JSON.stringify(Object.assign({carnetDF:1},G))));
    const epk=await crypto.subtle.exportKey('raw',eph.publicKey);const noms=G.runners.map(r=>r.full);
    const o={app:'df-secours',v:1,classe:G.classe,cycle:G.cy,noms,seance:V.sid,date:today(),epk:b64(epk),iv:b64(iv),data:b64(ct)};
    const nom=('secours_'+G.classe+'_'+G.runners.map(r=>r.prenom).join('-')+'_'+String(V.sid).toUpperCase()).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9_-]+/g,'_')+'.json';
    return [new File([JSON.stringify(o)],nom,{type:'application/json'})];
  }catch(e){return []}
}
async function enregistrerFichiers(sids){
  const F=fichiers(sids);if(!F.length)return false;
  const files=F.map(f=>new File([JSON.stringify(f.o,null,1)],f.nom,{type:'application/json'})).concat(await fichierSecours());
  let ok=false;
  try{if(navigator.canShare&&navigator.canShare({files})){await navigator.share({files,title:'Demi-fond · '+sids.map(s=>SBY[s].n).join(', ')});ok=true}}catch(e){if(e&&e.name==='AbortError')return false}
  if(!ok)for(const f of files){telecharger(f.name,await f.text());await new Promise(r=>setTimeout(r,400))}
  marquerEnvoye(sids,'fichier');render();return true;
}

/* ---------- Changement de groupe / reprise : QR de l'élève (toutes ses séances) ---------- */
function historiqueEleve(r){const se={};Object.entries(r.seances||{}).forEach(([sid,d])=>{if(hasData(d))se[sid]=slimSeance(d)});
  return {a:'DFE',v:1,t:'T',c:G.classe,y:G.cy,e:r.full,x:r.sexe||'',vm:r.vmaManuelle||'',pc:r.pc||undefined,se}}
async function montrerTransfert(i){const r=G.runners[i];const parts=morceaux(await DFQR.encoder(historiqueEleve(r)));
  modal(`<h2>${esc(r.prenom)} change de groupe</h2><p class="muted small">Sur la tablette du nouveau groupe : Groupe → « Un élève arrive ». Toutes ses séances le suivent.${parts.length>1?' Le QR défile ('+parts.length+' morceaux) : laisse la tablette viser jusqu’au bout.':''}</p>
   <div class="qr" id="rqr"></div><p class="center small" id="rqn"></p>
   <div class="row wrap" style="justify-content:space-between"><button class="btn" data-act="closem">Fermer</button><button class="btn danger" data-act="tretirer" data-v="${i}">C’est fait : retirer ${esc(r.prenom)} d’ici</button></div>`);
  qrAnime(parts)}
/* v4.1 : élève dont le nom n'est pas dans la liste de la classe (carnet créé à la main) : on choisit le bon nom, ses séances restent les siennes */
function horsListe(){const b=G;if(DEMO||!b||!b.cfg||!(b.cfg.eleves||[]).length)return '';const L=b.cfg.eleves,pris=new Set(b.runners.map(r=>norm(r.full)));
  const H=b.runners.map((r,i)=>[r,i]).filter(([r])=>!L.some(n=>norm(n)===norm(r.full)));if(!H.length)return '';
  return `<section class="card alerte-noms"><h3>⚠ ${H.length>1?'Ces noms ne sont':'Ce nom n’est'} pas dans la liste de la classe</h3><p class="small">Choisis le bon nom : les séances restent à l’élève.</p>
  ${H.map(([r,i])=>{const p=norm(r.prenom),bons=L.filter(n=>!pris.has(norm(n))&&norm(prenomDe(n))===p),aut=L.filter(n=>!pris.has(norm(n))&&!bons.includes(n)).sort((a,b)=>a.localeCompare(b,'fr'));
    return `<div class="row wrap" style="align-items:center;margin-top:8px"><b style="min-width:7em">${esc(r.full)}</b><select class="in sel" id="hors${i}" style="flex:1;min-width:0">${bons.map(n=>`<option>${esc(n)}</option>`).join('')}${bons.length?'<option disabled>──────</option>':'<option value="">— Choisir —</option>'}${aut.map(n=>`<option>${esc(n)}</option>`).join('')}</select><button class="btn sm pri" data-act="horsok" data-v="${i}">Corriger</button></div>`}).join('')}</section>`}
/* lecture caméra, avec les QR en plusieurs morceaux */
function scannerQR(onObj,titre,aide,errDec){let P={tag:null,n:0,parts:{}},fin=null;
  fin=DFQR.scanner(async t=>{t=String(t).trim();
    if(t.startsWith('DFEP|')){const m=/^DFEP\|(\w+)\|(\d+)\/(\d+)\|(.*)$/s.exec(t);if(!m)throw new Error('Morceau illisible.');if(P.tag!==m[1])P={tag:m[1],n:+m[3],parts:{}};P.parts[+m[2]]=m[4];
      const got=Object.keys(P.parts).length;if(got<P.n)return got+' / '+P.n+' morceaux…';let s='';for(let i=1;i<=P.n;i++)s+=P.parts[i];t=s}
    let o;try{o=await DFQR.decoder(t)}catch(e){throw new Error(errDec||e.message)}const msg=await onObj(o);beep();setTimeout(()=>{fin&&fin()},700);return msg},{continu:true,titre,aide});
}
/* v1.5 : vitesses sur 3’ envoyées par le prof (« rang:vitesse×10 » séparés par des points) → {« Prénom NOM »: vitesse} */
/* 11/12/2026 : QR du cours léger (sans liste) : les rangs de vr/rc se lisent dans la liste déjà connue, seulement si elle est la même (lh) */
function empListe(l){let s=0;(l||[]).join('|').split('').forEach(ch=>{s=(s*31+ch.charCodeAt(0))%2176782336});return (l||[]).length+'.'+s.toString(36)}
function listeQR(o){if(o.l)return o.l;const av=(ROOT.classes[o.c]||{}).eleves||(G&&G.classe===o.c&&G.cfg&&G.cfg.eleves)||null;return av&&o.lh&&empListe(av)===o.lh?av:null}
function vrDe(o){const l=listeQR(o);if(!o.vr||!l)return null;const m={};String(o.vr).split('.').forEach(x=>{const [i,v]=x.split(':').map(Number);if(l[i]&&v>0)m[l[i]]=v/10});return Object.keys(m).length?m:null}
function recevoirClasse(o){
  if(o.t!=='C')throw new Error('Ce n’est pas le QR de la classe.');
  const av=ROOT.classes[o.c]||(G&&G.classe===o.c&&G.cfg)||{}; /* 09/12/2026 : un QR relayé sans liste garde la liste déjà connue */
  const rcOk=o.rc&&(o.l||listeQR(o));   /* 11/12/2026 : rangs de rc valables seulement avec la même liste */
  const cfg={classe:o.c,cy:o.y==='T'?'T':(o.y?'S':(av.cy||'S')),eleves:o.l||av.eleves||[],lien:o.u||av.lien||'',k:o.k||av.k||'',rc:(rcOk?o.rc:null)||av.rc||null,vr:vrDe(o)||av.vr||null};
  if(o.leg&&!cfg.eleves.length&&(!G||(G.runners.length&&G.classe&&G.classe!==o.c)))throw new Error('Ce QR ouvre la séance du jour. Pour créer ton groupe sur ce téléphone, demande au professeur le « QR d’inscription » (avec la liste de la classe).');
  if(window.EPSCode)EPSCode.memoriserCle(o.c,o.cc);
  if(window.EPSCode&&EPSCode.appliquerJour&&o.cj)EPSCode.appliquerJour(o.c,o.cj); // QR du jour : ouvre la séance sans taper le code
  ROOT.classes[o.c]=cfg;ROOT.active=o.c;ecrireRoot();       /* les autres groupes de la classe recevront la nouvelle liste à leur ouverture */
  /* v4.1 : à l'accueil, si des groupes de cette classe existent déjà, on propose de les ouvrir au lieu d'en créer un de plus */
  if(!G){const ex=Object.entries(ROOT.groupes).filter(([,g])=>g.classe===o.c);
    if(ex.length){setTimeout(()=>{render();modal(`<h2>Classe ${esc(o.c)}</h2><p><b>Votre groupe est-il déjà sur cette tablette ?</b> Touchez-le pour l’ouvrir avec votre code.</p>
      <div class="grid">${ex.map(([id,g])=>`<button class="bincard" data-act="choisir" data-v="${id}"><b>${(g.noms||[]).length?g.noms.map(esc).join(' · '):'Groupe à compléter'}</b></button>`).join('')}</div>
      <p class="small muted" style="margin-top:14px">Votre groupe n’y est pas (première fois sur cette tablette) ?</p>
      <div class="row wrap" style="justify-content:space-between"><button class="btn" data-act="closem">Annuler</button><button class="btn" data-act="nouveau" data-v="${esc(o.c)}">Créer un nouveau groupe</button></div>`)},400);
      return 'Classe '+o.c+' : choisissez votre groupe.'}}
  if(!G||(G.runners.length&&G.classe&&G.classe!==o.c)){setTimeout(async()=>{if(G){await verrouiller();render()}codeNouveau(o.c,cfg.cy)},400);return 'Classe '+o.c+' enregistrée.'}
  G.cfg=JSON.parse(JSON.stringify(cfg));G.classe=o.c;if(!G.runners.length)G.cy=cfg.cy;save();render();
  return 'Classe '+o.c+' : '+cfg.eleves.length+' élèves.';
}
function codeNouveau(classe,cy){demanderCode('Nouveau groupe · '+classe,'Choisissez un code secret de 4 chiffres. Retenez-le : il sera demandé à chaque cours, et personne d’autre ne pourra ouvrir votre carnet.',c=>nouveauGroupe(classe,cy,c),true)}
function accueillir(o){
  if(o.t!=='T')throw new Error('Ce n’est pas un QR d’élève (changement de groupe ou reprise).');
  if(o.y&&o.y!==G.cy)throw new Error(o.e+' est en '+CYC[o.y].label+', ce groupe en '+CYC[G.cy].label+'.');
  let r=G.runners.find(x=>norm(x.full)===norm(o.e));let n=0;
  if(!r){if(G.runners.length>=3)throw new Error('Le groupe est déjà complet (3 élèves).');
    r={id:uid(),full:o.e,prenom:prenomDe(o.e),nom:nomDe(o.e),sexe:o.x||'',vmaManuelle:o.vm||'',seances:{},imp:{}};G.runners.push(r)}
  r.imp=r.imp||{};Object.entries(o.se||{}).forEach(([sid,d])=>{if(!hasData(r.seances[sid])){r.seances[sid]=d;r.imp[sid]=1;n++}});
  if(!r.vmaManuelle&&o.vm)r.vmaManuelle=o.vm;if(o.pc)r.pc=o.pc;if(!G.classe&&o.c)G.classe=o.c;
  V.ri=G.runners.indexOf(r);save();render();
  return r.prenom+' : '+n+' séance'+(n>1?'s':'')+' récupérée'+(n>1?'s':'')+'.';
}

/* ---------- Ancien carnet numérique (même site, même tablette) : reprise des binômes ---------- */
function ancienDB(){try{const o=JSON.parse(localStorage.getItem('df2_carnet_v1'));return o&&Array.isArray(o.binomes)?o:null}catch(e){return null}}
function ancien(){if(DEMO||ROOT.migre)return 0;const o=ancienDB();return o?o.binomes.filter(b=>b.runners&&b.runners.length).length:0}
function migrer(){const o=ancienDB();if(!o)return;let n=0;
  o.binomes.forEach(b=>{if(!b.runners||!b.runners.length)return;const id=uid();
    const g=Object.assign(vide(b.classe,b.cy||'S'),{id,sent:b.sent||{},mod:b.mod||{},runners:b.runners.map(r=>{const full=((r.prenom||'')+' '+String(r.nom||'').toUpperCase()).trim();
      return {id:uid(),full,prenom:r.prenom||prenomDe(full),nom:String(r.nom||'').toUpperCase(),sexe:r.sexe||'',vmaManuelle:r.vmaManuelle||'',seances:r.seances||{}}})});
    ROOT.groupes[id]={classe:g.classe,cy:g.cy,noms:nomsGroupe(g.runners,g.cfg),clair:g};n++});
  ROOT.migre=Date.now();ecrireRoot();render();toast(n+' binôme'+(n>1?'s':'')+' repris : touchez le vôtre et choisissez un code.')}

/* ---------- Pictos des onglets ---------- */
/* 04/12/2026 : onglet Envoyer identique dans toutes les applis élèves (📤) */
const TI={seance:SV('<path d="M4 17c0-6 3-10 8-10s8 4 8 10"/><path d="M8 17c0-3.5 1.5-6 4-6s4 2.5 4 6"/><path d="M2 17h20"/>'),
 moi:SV('<path d="M4 19V5M4 19h16"/><path d="M7 15l4-4 3 3 5-6"/>'),chrono:SV('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5M19 6l1.5-1.5"/>'),
 envoi:'<i class="ti-emoji" aria-hidden="true">📤</i>',groupe:SV('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.1-6 6.5-6s5.9 2.4 6.5 6"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14c2.7.2 4.4 2.3 5 5"/>')};

/* ---------- Affichage ---------- */
let SJ=null,SJ_B=null,SJ_CY=null;
function render(){
  if(REC&&V.ph==='fin')recAct('x');   /* fin de séance : plus de course à venir, la récupération n'a plus rien à dire */
  document.body.classList.toggle('sans-anim',SANS_ANIM);document.body.classList.toggle('suite',!!G&&V.tab==='seance'&&((V.cur||0)>0||V.ph==='fin'));   /* suite : dès la 2e étape, le bandeau vert du QR s'efface */
  const b=G;if(b){const vr=(ROOT.classes[b.classe]||{}).vr;(b.runners||[]).forEach(r=>{const v=vr&&vr[r.full];if(v)r.vp={v};else delete r.vp})}document.body.dataset.cy=b?cyOf(b):'';document.body.classList.toggle('home',!b);
  document.querySelectorAll('header [data-need]').forEach(x=>x.hidden=!b);
  if(!b){$('#sous').textContent='Choisis ton groupe';$('#seances').hidden=true;$('#btnSeance').hidden=true;$('#onglets').hidden=true;$('#main').innerHTML=icons(vChoix());return}
  if(!b.runners.length)V.tab='groupe';const L=curSessOf(b);if(!V.sid||!L.some(s=>s.id===V.sid))V.sid=L[0].id;
  V.v=V.tab==='seance'?'sess':V.tab;
  $('#sous').textContent=(b.classe?b.classe+' · ':'')+(b.runners.length?b.runners.map(r=>r.prenom).join(', '):'groupe à compléter');
  /* séance du jour : un seul bouton « S4 ▾ » dans la barre (la séance s'ouvre toute seule ; changer reste à un toucher) */
  const st0=sessState(b,V.sid),ne0=nonEnvoyees();
  $('#seances').hidden=true;const bs=$('#btnSeance');bs.hidden=!b.runners.length;
  /* v6.11 : bouton « piste » : le coureur (point jaune) est placé selon la séance choisie / nombre de séances */
  bs.className='bseance '+(st0||'');EPSSeances.bouton(bs,{cle:'demi-fond-eleves:seance',rang:L.findIndex(s=>s.id===V.sid),total:L.length,texte:`<span class="se-l1">${/^S\d+$/.test(SBY[V.sid].n) ? 'Séance ' + SBY[V.sid].n.slice(1) : SBY[V.sid].n}</span><span class="se-l2">Changer <span aria-hidden="true">▾</span></span>`});
  if(ne0.length)bs.insertAdjacentHTML('beforeend','<i class="pt" aria-label="séance à envoyer"></i>');bs.setAttribute('aria-label','Séance '+SBY[V.sid].n+' sur '+L.length+' : changer de séance');
  const ne=nonEnvoyees();
  const O=[['seance','Séance'],['moi','Moi'],['chrono','Chrono'],['groupe','Groupe'],['envoi','Envoyer']];
  if(V.tab!=='chrono'&&CH.run)chStop();
  $('#onglets').innerHTML=O.map(o=>o[0]==='chrono'?xcOnglet():`<button data-tab="${o[0]}" class="${V.tab===o[0]?'ici':''}${o[0]==='envoi'&&ne.length?' alerte':''}">${TI[o[0]]}<b>${o[1]}</b></button>`).join('');
  $('#onglets').hidden=!b.runners.length;
  const views={seance:()=>sessView()+xcBande(),moi:()=>{V.v='prog';const a=progView();V.v='cibles';return a+ciblesView()+conseilsView()},chrono:chronoView,envoi:vEnvoi,groupe:vGroupe};
  const rappel=ne.length&&!['envoi','groupe','seance'].includes(V.tab)&&!(ne.length===1&&ne[0].id===V.sid&&V.tab==='seance')?`<button class="nonenvoye ne1" data-tab="envoi"><span>⚠ ${ne.map(s=>s.n).join(', ')} pas encore envoyée${ne.length>1?'s':''}</span><b>Envoyer ›</b></button>`:'';
  /* v-nav : séance proposée à l'ouverture du groupe ; si on en regarde une autre, bande orange « Revenir à … » */
  if(SJ_B!==b||SJ_CY!==b.cy){SJ=V.sid;SJ_B=b;SJ_CY=b.cy}
  const ailleurs=V.tab==='seance'&&SJ&&V.sid!==SJ&&SBY[SJ]?`<div class="se-ailleurs" role="status"><span>👀 Tu regardes la <b>${SBY[V.sid].n}</b></span><button type="button" data-act="seJour">↩ Revenir à la ${SBY[SJ].n}</button><button type="button" class="lnk" data-act="seIci">C’est la bonne séance</button></div>`:'';
  $('#main').innerHTML=icons((MAINP?bandeauMain():DEMO?bandeauDemo():'')+ailleurs+rappel+(['seance','groupe'].includes(V.tab)?horsListe():'')+(views[V.tab]||sessView)());
  document.documentElement.style.setProperty('--hh',$('header').offsetHeight+'px');
  try{sbarTitres()}catch(e){}
  try{afMaj()}catch(e){}
  try{reposAff()}catch(e){}
  decouverteDF();
}
/* v1.6 : découverte guidée, une seule fois par téléphone (module commun eps-cours.js) */
function decouverteDF(){if(DEMO||!window.EPSCours||!G||V.tab!=='seance')return;
  EPSCours.decouverte({cle:'demi-fond-eleves:decouverte',ecrans:[
   ['✏️ Qui court ?','Touche <b>ton prénom</b> en haut. Quand ton partenaire court, touche <b>« Au tour de … ▶ »</b> : chacun a ses saisies.'],
   ['🔢 Les étapes','La barre en haut montre les étapes de la séance : <b>touche une case</b> pour y aller. La ligne <b>« ▶ À faire »</b> s’affiche quand il reste une autre étape à remplir.'],
   ['📤 En fin de cours','Passe en <b>« Fin de séance · 5 min »</b>, remplis ton bilan, puis touche <b>« Envoyer la séance au prof »</b> et montre le QR. Tout est enregistré au fur et à mesure (<b>✓ Enregistré</b>).']]})}
/* Plusieurs groupes sur le même appareil : une couleur différente par groupe (toujours la même pour un groupe donné) */
const COUL_G=["#b91c1c", "#1d4ed8", "#6d28d9"];
function coulG(id){const i=Object.keys(ROOT.groupes).sort().indexOf(id);return COUL_G[(i<0?0:i)%COUL_G.length]}
function vChoix(){
  const Gs=Object.entries(ROOT.groupes).sort((a,b)=>(a[1].classe||'').localeCompare(b[1].classe||'','fr')||(b[1].vu||0)-(a[1].vu||0));
  const parC0={};Gs.forEach(([id,g])=>(parC0[g.classe||'Sans classe']=parC0[g.classe||'Sans classe']||[]).push([id,g]));
  /* v4.0 : seule la classe active est affichée (la dernière utilisée) ; les autres restent enregistrées, un bouton les montre */
  const CLS=Object.keys(parC0);let act=ROOT.active&&parC0[ROOT.active]?ROOT.active:(Gs.slice().sort((a,b)=>(b[1].vu||0)-(a[1].vu||0))[0]||[])[1];
  if(act&&typeof act==='object')act=act.classe||'Sans classe';
  const parC=act&&CLS.length>1?{[act]:parC0[act]}:parC0,autres=CLS.filter(c=>c!==act&&CLS.length>1);
  const C=Object.keys(ROOT.classes).sort();
  /* v6.29 : accueil allégé — le groupe en premier, en grand et en couleur ; le reste en petit (le QR du jour se scanne dans la séance) */
  const groupes=Gs.length?Object.entries(parC).map(([c,L])=>`<p class="etq">${esc(c)}${L[0][1].cy?` <span class="cls ${L[0][1].cy==='T'?'t':'s'}">${CYC[L[0][1].cy].label}</span>`:''}</p><div class="acc-grp">${L.map(([id,g])=>{const ne=g.nonEnv&&g.nonEnv.length;
    return `<button class="acc-g" style="background:${coulG(id)}" data-act="choisir" data-v="${id}"><span class="acc-cad" aria-hidden="true">🔒</span><span class="acc-noms">${g.noms&&g.noms.length?g.noms.map(esc).join(' · '):'Groupe à compléter'}</span>${ne?`<span class="acc-ne">⚠ ${g.nonEnv.join(', ')} non envoyée${g.nonEnv.length>1?'s':''}</span>`:''}</button>`}).join('')}</div>`).join(''):'';
  return `<section class="intro"><h1>${Gs.length?'Ton groupe':'Commencer'}</h1></section>
  ${Gs.length?`${groupes}${autres.length?`<div class="seg acc-autres">${autres.map(c=>`<button class="chip" data-act="clsactive" data-v="${esc(c)}">${esc(c)} · ${parC0[c].length}</button>`).join('')}</div>`:''}
    <details class="card acc-nouveau"><summary>＋ Nouveau groupe</summary><button class="btn pri full" data-act="nouveauqr">📷 Scanner le QR de la classe</button></details>`
  :`<section class="card"><h2 style="margin-top:0">＋ Nouveau groupe</h2><button class="btn pri big full" data-act="nouveauqr">📷 Scanner le QR de la classe</button></section>`}
  ${ancien()?`<section class="card todo"><h3>Ancien carnet numérique</h3><p class="small">${ancien()} binôme${ancien()>1?'s':''} de l’ancienne appli trouvé${ancien()>1?'s':''} sur cette tablette. Reprenez-les ici : chaque binôme choisira ensuite son code secret.</p><button class="btn pri" data-act="migrer">Reprendre les binômes de l’ancien carnet</button></section>`:''}
  <div class="acc-outils"><button class="btn" data-act="demo" data-v="S">👀 Démo Seconde</button><button class="btn" data-act="demo" data-v="T">👀 Démo Terminale</button></div>`;
}
/* ----- Groupe ----- */
function vGroupe(){
  const b=G,C=b.cfg,L=b.runners.slice(),n3=b.runners.length>=3||V.trois;while(L.length<(n3?3:2))L.push(null);
  const sx=(i,r)=>`<div class="seg" id="gx${i}"><button class="chip ${r&&r.sexe==='F'?'on':''}" data-sx="${i}" data-v="F">Fille</button><button class="chip ${r&&r.sexe==='G'?'on':''}" data-sx="${i}" data-v="G">Garçon</button></div>`;
  const choix=(r,i)=>{const pris=new Set(b.runners.filter((x,j)=>j!==i).map(x=>norm(x.full)));const hors=r&&!C.eleves.some(n=>norm(n)===norm(r.full));
    return `<select id="ge${i}" class="in sel"><option value="">${i===2?'— (si vous êtes 3) —':'— Choisir —'}</option>${hors?`<option selected>${esc(r.full)}</option>`:''}${C.eleves.filter(n=>!pris.has(norm(n))||(r&&norm(n)===norm(r.full))).map(n=>`<option${r&&norm(n)===norm(r.full)?' selected':''}>${esc(n)}</option>`).join('')}</select>`};
  const lig=(r,i)=>`<fieldset><legend>Élève ${'ABC'[i]}${i===2?' (exceptionnel)':''}</legend>${C?choix(r,i):`<div class="row wrap"><label>Prénom<input class="in" id="gp${i}" value="${esc(r?r.prenom:'')}" autocomplete="off"></label><label>NOM<input class="in" id="gn${i}" value="${esc(r?r.nom:'')}" autocomplete="off"></label></div>`}${sx(i,r)}</fieldset>`;
  return `<section class="card"><h2>Mon groupe · ${CYC[b.cy].label}</h2>
   ${C?`<p class="small"><b>Classe ${esc(C.classe)}</b> <span class="muted">· liste reçue du professeur (${C.eleves.length} élèves)</span></p>`:`<input type="hidden" id="gcl" value="${esc(b.classe)}"><p class="small muted">La classe n’est plus à taper : elle arrive avec le QR du professeur.</p>`}
   ${L.map(lig).join('')}
   ${n3?'<p class="muted small">Trinôme exceptionnel (élève seul ou partenaire blessé) : A coache B, B coache C, C coache A.</p>':'<p class="small"><button class="lnk" data-act="trois">+ Ajouter un 3e élève (exceptionnel : élève seul ou partenaire blessé)</button></p>'}
   <p class="muted small">${b.cy==='T'?'Vous courez et coachez à tour de rôle.':'Votre binôme est fixé à la S3 : l’un court, l’autre coache, puis vous changez.'}</p>
   <div class="row wrap"><button class="btn pri big" data-act="gvalider">Enregistrer le groupe</button>${C?'':'<button class="btn" data-act="qrclasse">Scanner le QR de la classe</button>'}</div></section>
  ${b.runners.length?`<section class="card"><h3>🚶 Parcours marche</h3><p class="small muted">Pour un élève asthmatique ou avec un avis médical qui le demande (certificat d’inaptitude partielle) : il marche au lieu de courir, avec ses propres séances et l’épreuve de marche (${b.cy==='T'?'2 × 1000 m + 3’':'1000 m + 3’'}). Son camarade continue à courir et le coache. À choisir avec le professeur.</p>
    <div class="row wrap">${b.runners.map((r,i)=>`<button class="chip ${isM(r)?'on':''}" data-pc="${i}">${esc(r.prenom)} : ${isM(r)?'marche ✓':'course'}</button>`).join('')}</div></section>`:''}
  ${b.runners.length?`<section class="card"><h3>Un élève change de groupe</h3><p class="small muted">Toutes ses séances le suivent sur l’autre tablette.</p>
    <div class="row wrap">${b.runners.map((r,i)=>`<button class="btn sm" data-act="tpartir" data-v="${i}">${esc(r.prenom)} part</button>`).join('')}</div>
    ${b.runners.length<3?'<p class="small"><b>Un élève arrive, ou le professeur vous donne un QR de reprise :</b></p><button class="btn sm pri" data-act="tarrive">Scanner le QR de l’élève</button>':'<p class="small muted">Le groupe est complet (3) : pour accueillir un élève, retirez d’abord quelqu’un. Le QR de reprise du professeur marche quand même pour un élève du groupe.</p><button class="btn sm" data-act="tarrive">Scanner un QR de reprise</button>'}</section>`:''}
  <section class="card"><h3>Changer de tablette</h3><p class="small muted">Le carnet du groupe est gardé sur cette tablette. Pour continuer sur une autre : enregistrez-le ici (fichier chiffré), puis reprenez-le là-bas avec votre code secret habituel.</p>
    <div class="row wrap"><button class="btn sm" data-act="sauvegarde">Enregistrer le carnet du groupe</button><label class="btn sm" for="reprise">Reprendre un carnet</label><input id="reprise" type="file" accept=".json,application/json" hidden></div>
    ${C?'<p class="small"><button class="lnk" data-act="qrclasse">Nouvelle liste de classe (QR du professeur)</button></p>':''}</section>
  <section class="card"><h3>Cette tablette</h3><label class="tog"><input type="checkbox" id="optdark" ${ROOT.opts.dark?'checked':''}> Mode sombre (déconseillé dehors, au soleil)</label>
    <button class="btn sm ghost" data-act="toutEffacer">Supprimer ce groupe de la tablette</button></section>
  <p class="ver">Les données restent sur cette tablette. Elles partent seulement quand vous les envoyez au professeur (QR code ou envoi en ligne). <span data-ver>${APP_VERSION}</span></p>`;
}
/* ----- Envoyer ----- */
function demandeBilan(act){const BM=bilansManquants(V.sid);
  return modal(`<h2>Il manque un bilan</h2><p>${BM.map(([r])=>esc(r.prenom)).join(' et ')} n’${BM.length>1?'ont':'a'} pas fait ${BM.length>1?'leur':'son'} bilan de fin de séance (1 minute).</p>
   <div class="col">${BM.map(([r,k])=>`<button class="btn pri big" data-act="fairebilan" data-v="${k}">Faire le bilan ${deP(r.prenom)} d’abord</button>`).join('')}
   <button class="btn sm ghost" data-act="${act}" data-force="1">Envoyer quand même (fin d’heure)</button></div>`)}
function resumeTxt(run,sid){const d=run.seances&&run.seances[sid];if(!hasData(d))return '';if(d.st)return ST_TXT[d.st];const [t,n]=tenR(run,sid);const L=[];
  if(n)L.push(t+'/'+n+' projets tenus');const rp=num((d.bl||{}).rpe);if(rp!=null)L.push('effort '+rp+'/10');if(d.ad)L.push('pratique adaptée');if(d.cx&&d.cx.n)L.push('coach remplaçant');return L.join(' · ')||'séance commencée'}
/* bilan fait ? null = rien saisi ; absent = pas de bilan ; ne court pas = bilan de rôle */
function bilanOK(r,sid){const d=r.seances&&r.seances[sid];if(!hasData(d))return null;if(d.st==='abs')return true;if(d.st==='bl')return true;return stepDone(['bilan'],d)}
function bilansManquants(sid){return G.runners.map((r,k)=>[r,k]).filter(([r])=>bilanOK(r,sid)===false)}
function vEnvoi(){
  const b=G,sid=V.sid,s=SBY[sid],ev=b.envoi[sid]||{},LET='ABC';const st=sessState(b,sid);
  const lignes=b.runners.map((r,k)=>{const ok=hasData(r.seances&&r.seances[sid])&&!(r.imp&&r.imp[sid]);
    return `<li class="${ok?'':'manque'}"><span class="lettre">${LET[k]}</span><span><b>${esc(r.prenom)} ${esc(r.nom)}</b><small>${ok?esc(resumeTxt(r,sid)):'rien de saisi'}</small>${ok&&r.seances[sid].st!=='abs'?(bilanOK(r,sid)?'<small class="ok">✓ bilan fait</small>':'<small class="bko">✗ bilan pas fait</small>'):''}</span>${ok?'<em>✓</em>':''}</li>`}).join('');
  const BM=bilansManquants(sid);
  const F=fichiers([sid]);const autres=nonEnvoyees().filter(x=>x.id!==sid);
  return `<section class="card"><h2>Fin de séance ${s.n}</h2><p class="muted small">${esc(s.t)}</p>${F.length&&sessState(b,sid)==='sent'?AVT('bravo','Séance envoyée. Bravo, à la prochaine !'):''}<ul class="envoi">${lignes}</ul>
   ${b.runners.some(r=>!hasData(r.seances&&r.seances[sid]))?'<p class="warn small">Chaque élève remplit sa séance (son prénom en haut de l’écran Séance). Un absent ? Marque-le « absent » : le prof le saura.</p>':''}
   ${BM.length?`<div class="bmanque"><b>Il manque le bilan ${BM.map(([r])=>deP(r.prenom)).join(' et ')} (1 minute).</b>${BM.map(([r,k])=>`<button class="btn pri" data-act="fairebilan" data-v="${k}">Faire le bilan ${deP(r.prenom)}</button>`).join('')}</div>`:''}
   <div class="gros"><button class="btn pri big" data-act="qr" ${F.length?'':'disabled'}>▦ Montrer le QR au prof</button>${ev.qr?`<p class="ok small">✓ QR montrés à ${heure(ev.qr)}</p>`:''}
   <button class="btn big" data-act="enligne" ${F.length?'':'disabled'}>☁️ Envoyer en ligne</button>${ev.fichier?`<p class="ok small">✓ envoyée à ${heure(ev.fichier)}</p>`:''}
   ${recuProf(b,sid)?'<p class="recuprof">✓ Reçue par le professeur</p>':(ev.qr||ev.fichier)?'<p class="muted small center">Réception pas encore confirmée : elle s’affichera ici quand vous scannerez le QR de la classe au prochain cours.</p>':''}
   ${st==='resend'?'<p class="warn small center">Séance modifiée depuis le dernier envoi : renvoie-la.</p>':''}</div></section>
  ${autres.length?`<section class="card todo"><h3>⚠ Pas encore envoyé${autres.length>1?'es':''} : ${autres.map(x=>x.n).join(', ')}</h3><p class="small">Envoie-les maintenant, en une seule fois.</p>
    <div class="row wrap"><button class="btn sm pri" data-act="enligneTout">Tout envoyer en ligne</button><button class="btn sm" data-act="qrTout">QR codes de rattrapage</button></div></section>`:''}
  `;
}

/* ---------- 25/12/2026 : se déplacer dans la séance ---------- */
/* même liste d'étapes chez deux élèves ? (non entre un coureur et un marcheur) */
const memesEtapes=(i,j)=>{const k=x=>stepList(sessFor(G.runners[x],V.sid)).map(npKey).join(' ');return k(i)===k(j)};
/* saisies d'un autre élève : on reste à la même étape (avant, les onglets du haut ramenaient à l'échauffement) ;
   si ses étapes ne sont pas les mêmes, on ouvre la première qu'il lui reste à remplir */
function versCoureur(i){const pareil=i===(V.ri||0)||memesEtapes(i,V.ri||0);V.ri=i;
  if(!pareil){const d=sd(G.runners[i],V.sid),k=stepList(sessFor(G.runners[i],V.sid)).findIndex(B=>!stepDone(B,d));V.cur=k<0?0:k}return pareil}
/* haut de l'étape juste sous ce qui reste collé en haut de l'écran (barre, étapes, récupération). Avant, on visait la barre des
   étapes : une fois collée, sa position ne veut plus rien dire, et l'élève arrivait un à deux écrans sous le titre. */
function hautUtile(){try{if(REC)recAff()}catch(e){}const st=$('.steps'),rb=document.getElementById('recband');
  return Math.max($('header').offsetHeight+(st?st.offsetHeight:0),rb?rb.offsetHeight:0)+8}
const amener=el=>{const haut=hautUtile();window.scrollTo(0,Math.max(0,el.getBoundingClientRect().top+window.scrollY-haut))};
/* deux passages : le bandeau du QR du jour s'ajoute juste après l'affichage et pousse la page (Safari ne compense pas) */
const poser=f=>{f();requestAnimationFrame(f)};
function versEtape(id){poser(()=>{const c=document.getElementById(id||'st-'+(V.cur||0));if(c)amener(c)})}
/* « au tour de … » sous une course : si la prochaine course à noter du partenaire n'est pas à l'écran, on y va
   (la 1re de son bloc, et non la dernière, à la hauteur de laquelle le bouton a été touché).
   Plus rien à courir : on montre « Étape N › » (l'élève tombait sur « Fin de séance » alors qu'il restait des étapes). */
function versCourse(id){poser(()=>{const c=document.getElementById(id);if(!c)return;const x=c.querySelector('.srow.afaire'),n=x||c.querySelector('.stepnav')||c.nextElementSibling||c,
  haut=hautUtile(),r=n.getBoundingClientRect(),o=$('#onglets'),bas=innerHeight-(o?o.offsetHeight:0);if(r.top>=haut&&r.bottom<=bas)return;
  if(x)amener(x);else window.scrollTo(0,Math.max(0,r.top+window.scrollY-(haut+bas)/2))})}
/* saisies communes au binôme : contrat de tours (S1) et temps du relais 5 km (T1), au clavier comme avec les boutons */
function recopie(i,path){const rel=path==='rlv'||path==='rlt';if(!rel&&!/^ct\./.test(path||''))return;const d=sd(G.runners[i],V.sid);
  G.runners.forEach((r,j)=>{if(j===i||isM(r))return;const o=sd(r,V.sid);if(!rel){o.ct=JSON.parse(JSON.stringify(d.ct||{}));return}
    if(o.st)return;if(d[path]==null||d[path]==='')delete o[path];else o[path]=d[path]})}
/* temps d'une course noté à la main : l'heure sert de départ à la récupération de ce coureur */
function arriveeNotee(d,path){if(!MAINP&&/^\w+\.(t|ft|fp)$/.test(path||''))marqueArr(V.sid,d,path.split('.')[0])}

/* ---------- Évènements ---------- */
document.addEventListener('click',async e=>{
  const t=e.target.closest('button,[data-act],[data-tab],[data-sess]');if(!t)return;const ds=t.dataset;
  if(ds.act==='fermerVoile')return;
  const a=ds.act,v=ds.v;
  /* sans groupe ouvert */
  if(a==='codeok')return validerCode();
  if(a==='closem')return closeModal();
  if(a==='reload')return location.reload();
  if(a==='demo'){closeModal();return ouvrirDemo(v)}
  if(a==='migrer')return migrer();
  if(a==='demoQuitter'){closeModal();await verrouiller();return render()}
  if(a==='dblquand'){closeModal();V.dblOk=true;return validerGroupe()}
  if(a==='dblouvrir'){closeModal();const g0=G;if(g0&&!g0.runners.length&&ACTIF){const id0=ACTIF;await verrouiller();if(!(ROOT.groupes[id0]||{}).noms||!ROOT.groupes[id0].noms.length){delete ROOT.groupes[id0];ecrireRoot()}}else await verrouiller();render();
    const g=ROOT.groupes[v];if(!g)return;return demanderCode('Code du groupe '+(g.noms||[]).join(' · '),'Tapez votre code secret à 4 chiffres.',c=>ouvrir(v,c),false,v)}
  if(a==='horsok'){const r=G.runners[+v],sel=$('#hors'+v);if(!r||!sel||!sel.value)return;if(G.runners.some((x,j)=>j!==+v&&norm(x.full)===norm(sel.value)))return toast('Ce nom est déjà dans le groupe.');
    const av=r.prenom;r.full=sel.value;r.prenom=prenomDe(sel.value);r.nom=nomDe(sel.value);save();render();return toast(av+' → '+r.full)}
  if(a==='clsactive'){ROOT.active=v;ecrireRoot();return render()}
  if(a==='choisir'){const g=ROOT.groupes[v];if(g){ROOT.active=g.classe||'Sans classe';ecrireRoot()}
    if(g.clair)return demanderCode('Protéger votre carnet','Choisissez un code secret de 4 chiffres pour votre groupe. Retenez-le : il sera demandé à chaque cours.',c=>ouvrir(v,c),true,v);
    return demanderCode('Code du groupe '+(g.noms||[]).join(' · '),'Tapez votre code secret à 4 chiffres.',c=>ouvrir(v,c),false,v)}
  if(a==='nouveau')return codeNouveau(v,(ROOT.classes[v]||{}).cy||'S');
  if(a==='nouveaumain')return demanderCode('Nouveau groupe · '+CYC[v].label,'Choisissez un code secret de 4 chiffres. Retenez-le : il sera demandé à chaque cours.',c=>nouveauGroupe('',v,c),true);
  if(a==='codeoubli'){const id=CODE_CB&&CODE_CB.id;if(!id)return;return demandeDeblocage(id)}
  if(a==='deblscan'){closeModal();return scannerQR(o=>recevoirDeblocage(v,o),'Déverrouillage','Scanne le QR affiché par l’outil du professeur.')}
  if(a==='suppridoublie'){if(!confirm('Supprimer définitivement ce carnet ?'))return;delete ROOT.groupes[v];ecrireRoot();closeModal();return render()}
  if(a==='nouveauqr'||(a==='qrclasse'&&!G)){if(DEMO)return toast('Pas disponible en démo.');return scannerQR(recevoirClasse,'QR de la classe','Scanne le QR affiché par le professeur.')}
  if(a==='changer'&&MAINP){if(confirm('Abandonner cette saisie à la main ?'))MAINP.annuler();return}
  if(a==='changer'){const ne=G&&!DEMO?nonEnvoyees():[];
    if(ne.length&&!confirm('⚠ '+ne.map(s=>s.n).join(', ')+' pas encore envoyée au professeur.\n\nOK = changer quand même\nAnnuler = rester pour envoyer')){V.tab='envoi';return render()}
    closeModal();await verrouiller();render();return window.scrollTo(0,0)}
  if(!G)return;
  /* navigation */
  if(ds.tab){V.tab=ds.tab;if(ds.tab==='seance'){V.cur=V.cur||0}render();return window.scrollTo(0,0)}
  if(ds.sess){closeModal();V.sid=ds.sess;V.tab='seance';V.ri=0;V.cur=0;V.ph='piste';V.presOpen=false;G.jours[today()]=V.sid;save();render();return window.scrollTo(0,0)}
  if(ds.ri)return keepScroll(()=>{versCoureur(+ds.ri);render()});
  if(ds.ph){V.ph=ds.ph;V.cur=0;V.tab='seance';render();return window.scrollTo(0,0)}
  if(ds.sx){t.parentNode.querySelectorAll('.chip').forEach(c=>c.classList.remove('on'));t.classList.add('on');return}
  /* saisie de séance (repris du carnet v12) */
  if(ds.stp&&V.tab==='seance'){const d=ds.rn!=null?sd(G.runners[+ds.rn],V.sid):curD();const o=JSON.parse(ds.o||'{}');const isT=ds.tm==='1';const dl_=+ds.dl;const cur=isT?parseT(getPath(d,ds.stp)):num(getPath(d,ds.stp));
    const rv=ds.rn!=null?G.runners[+ds.rn]:G.runners[V.ri||0];
    let nv=cur==null?(o.s0!=null?o.s0:(o.mn!=null?o.mn:0)):cur+dl_;
    /* v6.6 : « Ma VMA du jour » vide → on part de la VMA mesurée et on va au pas suivant DANS LE SENS du bouton (12 → 12,5 / 11,5 ; 12,84 → 13 / 12,5).
       Avant : la valeur de départ était posée quel que soit le bouton, puis effacée si elle égalait la VMA mesurée : boutons sans effet. Sans VMA mesurée : 12. */
    if(ds.stp==='vj'&&cur==null){const m=vmaOf(rv,V.sid),p=Math.abs(dl_)||VJ_PAS;if(m!=null)nv=dl_>0?(Math.floor(m/p+1e-6)+1)*p:(Math.ceil(m/p-1e-6)-1)*p}if(o.mn!=null)nv=Math.max(o.mn,nv);if(o.mx!=null)nv=Math.min(o.mx,nv);nv=R(nv*10)/10;
    setPath(d,ds.stp,isT?fT(nv):String(nv).replace('.',','));if(ds.stp==='vj'){const m=vmaOf(rv,V.sid);if(m!=null&&Math.abs(nv-m)<0.05)delete d.vj}
    recopie(ds.rn!=null?+ds.rn:(V.ri||0),ds.stp);arriveeNotee(d,ds.stp);   /* v4.3 : contrat d'équipe recopié */
    fixP(d);saveS();return keepScroll(render)}
  if(ds.set!==undefined&&V.tab==='seance'){const d=ds.rn!=null?sd(G.runners[+ds.rn],V.sid):curD();let val=ds.v;if(getPath(d,ds.set)===val&&!ds.set.startsWith('bl.cr'))val='';setPath(d,ds.set,val);fixP(d);saveS();return keepScroll(render)}
  if(ds.tog&&V.tab==='seance'){const d=ds.rn!=null?sd(G.runners[+ds.rn],V.sid):curD();const x=d[ds.tog]=d[ds.tog]||[];const i=x.indexOf(ds.v);const met=i<0;
    /* data-all : coche commune à tout le binôme (échauffement) */
    const cibles=ds.all?G.runners.map(r=>sd(r,V.sid)):[d];cibles.forEach(dd=>{const y=dd[ds.tog]=dd[ds.tog]||[];const j=y.indexOf(ds.v);if(met&&j<0)y.push(ds.v);if(!met&&j>=0)y.splice(j,1)});
    if(ds.all)G.runners.forEach(r=>{if(r.imp)delete r.imp[V.sid]});saveS();return keepScroll(render)}
  if((ds.wft!==undefined||ds.wfq!==undefined)&&V.tab==='seance'){const i=+(ds.wft!==undefined?ds.wft:ds.wfq),dd=sd(G.runners[i],V.sid);const m=num(dd.wfoot);let t=m==null?0:m/200;
    if(ds.wft!==undefined){t=Math.max(0,Math.min(20,t+ +ds.dl));if(m==null)t=Math.max(0,+ds.dl)}else{t=Math.floor(t+1e-6)+ +ds.v}
    dd.wfoot=String(Math.round(t*200));if(G.runners[i].imp)delete G.runners[i].imp[V.sid];saveS();return keepScroll(render)}
  if(ds.wtim!==undefined||ds.wta!==undefined){wTimer(ds.wtim!==undefined?{dur:+ds.wtim}:{act:ds.wta});return}
  if(ds.sugg!==undefined&&V.tab==='seance'){const d=curD(),F=ds.fld||'bl.con';const c=getPath(d,F)||'';if(c.includes(ds.sugg))setPath(d,F,c.replace(ds.sugg,'').replace(/^\s*[;·]\s*|\s*[;·]\s*$/g,'').replace(/\s*;\s*;\s*/,' ; '));else setPath(d,F,(c?c.trim()+' ; ':'')+ds.sugg);saveS();return keepScroll(render)}
  if(ds.tourn!==undefined&&V.tab==='seance'){
    /* v6.1 : « Faite · au tour de … » : la fraction est marquée faite chez le coureur, puis on passe au partenaire */
    if(ds.tf){const d=curD(),[k,i]=ds.tf.split('.');d[k]=d[k]||[];d[k][+i]=Object.assign({},d[k][+i]||{},{ok:1});saveS()}
    const et=t.classList.contains('alt-sw')?t.closest('section.step'):null,bas=t.classList.contains('bas');if(!versCoureur(+ds.tourn)){render();return versEtape()}
    keepScroll(render);return !et?undefined:bas?versEtape(et.id):versCourse(et.id)}   /* bouton du bas : on remonte au titre de la même étape chez le camarade */
  if(ds.tfoff&&V.tab==='seance'){const d=curD(),[k,i]=ds.tfoff.split('.');if(d[k]&&d[k][+i])delete d[k][+i].ok;saveS();return keepScroll(render)}
  if(ds.np!==undefined&&V.tab==='seance'){const d=curD();const x=d.np=d.np||[];const i=x.indexOf(ds.np);
    if(i>=0){x.splice(i,1);if(d.npc)delete d.npc[ds.np];saveS();return keepScroll(render)}
    /* « Passer » : on demande toujours pourquoi (le prof le voit dans le suivi) */
    const run=G.runners[V.ri||0];
    modal(`<h2>Pourquoi ${esc(run.prenom)} ne fait pas cet exercice ?</h2><p class="muted small">Le prof verra la raison dans son suivi.</p><div class="npc">${Object.entries(NP_CAUSES).map(([k,l])=>`<button type="button" class="chip" data-npc="${k}" data-npk="${esc(ds.np)}">${esc(l)}</button>`).join('')}</div>
     <div id="npautre" hidden><label class="small">Autre raison, en quelques mots<input class="in" id="npo" maxlength="80" style="max-width:none"></label><button type="button" class="btn pri" data-npt="1" data-npk="${esc(ds.np)}">Valider</button></div>
     <button class="btn" data-act="closem">Annuler</button>`);return}
  if(ds.npc==='autre'&&V.tab==='seance'&&!ds.npt){const box=$('#npautre');if(box){box.hidden=false;const i=$('#npo');if(i)i.focus()}return}
  if(ds.npt!==undefined&&V.tab==='seance'){const v=($('#npo')&&$('#npo').value||'').trim();if(!v){toast('Écris la raison, en quelques mots.');return}
    const d=curD();const x=d.np=d.np||[];if(!x.includes(ds.npk))x.push(ds.npk);(d.npc=d.npc||{})[ds.npk]='autre:'+v.slice(0,80);closeModal();saveS();return keepScroll(render)}
  if(ds.npc!==undefined&&V.tab==='seance'){const d=curD();const x=d.np=d.np||[];if(!x.includes(ds.npk))x.push(ds.npk);(d.npc=d.npc||{})[ds.npk]=ds.npc;if(d.npo)d.npo=d.npo.filter(k=>k!==ds.npk);closeModal();saveS();return keepScroll(render)}
  /* v2.0 : replier une étape terminée / la rouvrir */
  if(ds.plie!==undefined&&V.tab==='seance'){const d=curD();const x=d.pl=d.pl||[];if(!x.includes(ds.plie))x.push(ds.plie);saveS();render();
    const nx=[...document.querySelectorAll('section.step:not(.plie)')][0];if(nx)nx.scrollIntoView({behavior:'smooth',block:'start'});return}
  if(ds.deplie!==undefined&&V.tab==='seance'){const d=curD();d.pl=(d.pl||[]).filter(k=>k!==ds.deplie);if((d.np||[]).includes(ds.deplie)){const o=d.npo=d.npo||[];if(!o.includes(ds.deplie))o.push(ds.deplie)}saveS();return keepScroll(render)}
  if(ds.xc!==undefined){xcAct(ds.xc);return}
  if(ds.pls!==undefined){poulsLibre();return}
  if(ds.rc!==undefined){recAct(ds.rc);return}
  if(ds.cur!==undefined&&V.tab==='seance'&&V.ph!=='fin'&&+ds.cur>(V.cur||0)){try{const s0=SBY[V.sid],L=stepList(s0),B=L[V.cur||0];if(B){const t=recDuree(V.sid,B);if(t>0)recStart(t);else if(t==null&&!NO_DECO.includes(B[0])&&!RESULT.includes(B[0]))recStart(180)}}catch(e){}}
  if(ds.cur!==undefined){V.cur=+ds.cur;render();return versEtape()}
  if(ds.pc!==undefined){const r=G.runners[+ds.pc];if(r){r.pc=r.pc==='m'?'':'m';V.cur=0;save();render()}return}
  if(ds.ad!==undefined&&V.tab==='seance'){const r=G.runners[+ds.ad],d=sd(r,V.sid);if(d.ad)delete d.ad;else d.ad='1';saveS();return keepScroll(render)}
  if(ds.live){const [k,key]=ds.live.split('|');return liveOpen(k,key)}
  if(ds.lv)return liveAct(ds.lv);
  if(ds.lvp){const [tag,x]=ds.lvp.split('|');return liveTap(tag,+x)}
  if(ds.st!==undefined&&V.tab==='seance'){const i=+ds.st,r=G.runners[i],d=sd(r,V.sid);d.st=ds.v||'';if(!d.st)delete d.st;
    if(!d.st)G.runners.forEach(o=>{const od=sd(o,V.sid);if(od.cx&&od.cx.why==='abs'&&!G.runners.some(x=>(sd(x,V.sid)).st==='abs'))delete od.cx});
    saveS();const need=G.runners.findIndex((o,j)=>{const od=sd(o,V.sid);return !od.st&&coachOf(G,j,V.sid).need});
    if(d.st==='abs'&&need>=0){V.ri=need;render();return coachModal()}return keepScroll(render)}
  if(ds.calc){try{return openCalc(JSON.parse(ds.calc))}catch(x){return openCalc()}}
  if(ds.cpct){CALC.pct=+ds.cpct;return calcRender()}
  if(ds.cmode){CALC.mode=ds.cmode;return calcRender()}
  if(ds.cdur){CALC.sec=+ds.cdur;return calcRender()}
  if(ds.cdist){CALC.dist=+ds.cdist;return calcRender()}
  if(ds.cxw){t.parentNode.querySelectorAll('.chip').forEach(c=>c.classList.remove('on'));t.classList.add('on');return}
  if(ds.chp!==undefined){const p=CPRE[+ds.chp];Object.assign(CH,{w:p[1],r:p[2],n:p[3],mid:p[4]});return render()}
  if(!a)return;
  switch(a){
    case 'chgo':return SIFDEM(()=>{beep(700,60);chStart()});
    case 'chpause':{const r=CH.run;if(!r)return;if(r.paused){r.end=Date.now()+r.left*1000;r.paused=false}else r.paused=true;chSave();return render()}
    case 'chstop':chStop();return render();
    case 'seJour':V.sid=SJ;render();window.scrollTo(0,0);return;
    case 'seIci':SJ=V.sid;return render();
    case 'seances':{const LS=curSessOf(G);return modal(`<h2>Changer de séance</h2><p class="muted small">${CYC[G.cy].label} · ✓ envoyée · ! à envoyer</p>${EPSSeances.piste({rang:LS.findIndex(x=>x.id===V.sid),seances:LS.map(x=>({id:x.id,n:x.n,etat:sessState(G,x.id)})),centre:SBY[V.sid].n+' / '+LS.length})}<div class="sgrid">${curSessOf(G).map(x=>{const st=sessState(G,x.id);
      return `<button class="sbtn ${st} ${x.id===V.sid?'ici':''}" data-sess="${x.id}"><b>${x.n}</b><span>${esc(x.t)}</span><i>${st==='sent'?'✓ envoyée':st==='resend'?'! modifiée : renvoyer':st==='wip'?'! à envoyer':x.id===V.sid?'aujourd’hui':''}</i></button>`}).join('')}</div><div class="row"><button class="btn" data-act="closem">Fermer</button></div>`)}
    case 'onetog':DB.opts.one=!oneMode();ecrireRoot();return keepScroll(render);
    case 'vjed':V.vjEd=V.sid+'|'+(V.ri||0);return keepScroll(render);
    case 'presopen':V.presOpen=true;return keepScroll(render);
    case 'presclose':V.presOpen=false;return keepScroll(render);
    case 'chcoach':return coachModal();
    case 'calc':return openCalc();
    case 'cxok':{const n=$('#cxn').value.trim();if(!n)return toast('Écris le prénom du coach remplaçant.');const w=(document.querySelector('#cxw .on')||{dataset:{}}).dataset.cxw||'abs';curD().cx={n,why:w};V.presOpen=false;saveS();closeModal();return keepScroll(render)}
    case 'cxdel':delete curD().cx;saveS();closeModal();return keepScroll(render);
    case 'finseance':V.tab='envoi';render();return window.scrollTo(0,0);
    /* envoi */
    case 'fairebilan':closeModal();V.ri=+v;V.ph='fin';V.cur=0;V.tab='seance';render();return window.scrollTo(0,0);
    case 'qr':if(!ds.force&&bilansManquants(V.sid).length)return demandeBilan('qr');QRS=null;return montrerQR([V.sid]);
    case 'qrTout':QRS=null;return montrerQR(nonEnvoyees().map(s=>s.id));
    case 'qrp':return qrPas(+v);
    case 'mainfin':return envoyerMain([V.sid]);
    case 'mainannul':if(confirm('Abandonner cette saisie ?'))MAINP.annuler();return;
    case 'qrfin':{const sids=QRS?QRS.sids:[V.sid];closeModal();if(!DEMO)marquerEnvoye(sids,'qr');return render()}
    case 'enligne':case 'enligneTout':{
      if(a==='enligne'&&!ds.force&&bilansManquants(V.sid).length)return demandeBilan('enligne');
      const sids=a==='enligne'?[V.sid]:nonEnvoyees().map(s=>s.id);
      if(MAINP)return envoyerMain(sids);
      if(DEMO)return modal(`<h2>Mode démo</h2><p>En vrai, ce bouton prépare un fichier par élève et ouvre l’espace de dépôt du professeur. En démo, rien n’est envoyé.</p><p class="small muted">« ▦ Montrer le QR au prof » fonctionne pour voir à quoi ils ressemblent.</p><div class="row"><button class="btn" data-act="closem">Fermer</button></div>`);
      if(!lienEnvoi())return modal(`<h2>Envoi en ligne</h2><p>L’envoi en ligne n’est pas encore activé pour ta classe (il arrive avec le QR de la classe du professeur).</p><p><b>Montre tes QR codes</b> au professeur à la place.</p><div class="row wrap" style="justify-content:space-between"><button class="btn" data-act="closem">Fermer</button><button class="btn pri" data-act="${a==='enligne'?'qr':'qrTout'}">▦ Montrer le QR au prof</button></div>`);
      const ok=await enregistrerFichiers(sids);if(!ok)return;
      return modal(`<h2>Dernière étape</h2><p>Les fichiers sont prêts. Touche « Déposer », puis choisis-les dans Téléchargements (ou Fichiers).</p><div class="row wrap" style="justify-content:space-between"><button class="btn" data-act="closem">Fermer</button><a class="btn pri" href="${esc(lienEnvoi())}" target="_blank" rel="noopener" data-act="closem">Déposer</a></div>`)}
    /* groupe */
    case 'gvalider':return validerGroupe();
    case 'trois':{/* garder ce qui est déjà choisi dans le formulaire */
      const val={},sx={};document.querySelectorAll('#main select,#main input').forEach(x=>{if(x.id)val[x.id]=x.value});document.querySelectorAll('[id^="gx"] .on').forEach(x=>sx[x.parentNode.id]=x.dataset.v);
      V.trois=true;keepScroll(render);Object.entries(val).forEach(([id,v])=>{const x=document.getElementById(id);if(x)x.value=v});
      Object.entries(sx).forEach(([id,v])=>{const z=document.getElementById(id);if(!z)return;z.querySelectorAll('.chip').forEach(c=>c.classList.toggle('on',c.dataset.v===v))});return}
    case 'qrclasse':if(DEMO)return toast('Pas disponible en démo.');return scannerQR(recevoirClasse,'QR de la classe','Scanne le QR affiché par le professeur.');
    case 'tpartir':if(DEMO)return toast('Pas disponible en démo.');return montrerTransfert(+v);
    case 'tretirer':{const r=G.runners[+v];G.runners.splice(+v,1);V.ri=0;closeModal();save();render();return toast((r?r.prenom:'L’élève')+' est retiré du groupe.')}
    case 'tarrive':if(DEMO)return toast('Pas disponible en démo.');return scannerQR(accueillir,'Élève qui arrive','Scanne le QR affiché par son ancien groupe, ou le QR de reprise du professeur.');
    case 'sauvegarde':if(DEMO)return toast('Pas disponible en démo.');await enregistrer();return telecharger('Carnet_DF_'+(slug(G.classe)||'groupe')+'_'+G.runners.map(r=>slug(r.prenom)).join('-')+'_'+today()+'.json',JSON.stringify((()=>{const g=Object.assign({},ROOT.groupes[ACTIF]);delete g.essais;delete g.clair;return Object.assign({carnetDFc:1,id:ACTIF},g)})()));
    case 'toutEffacer':{if(DEMO)return toast('Pas disponible en démo.');const ne=nonEnvoyees();if(!confirm((ne.length?'⚠ '+ne.map(s=>s.n).join(', ')+' jamais envoyée(s) au professeur : elle(s) sera(ont) perdue(s).\n\n':'')+'Supprimer ce groupe et toutes ses séances de la tablette ?'))return;
      delete ROOT.groupes[ACTIF];G=null;ACTIF=null;CLEF=null;DB.binomes=[];ecrireRoot();return render()}
  }
});
function validerGroupe(){
  const b=G,C=b.cfg,rs=[];
  for(let i=0;i<3;i++){let full='';
    if(C){full=($('#ge'+i)||{}).value||''}else{if(!$('#gp'+i))continue;const p=($('#gp'+i).value||'').trim(),n=($('#gn'+i).value||'').trim();if(p||n){if(!p||!n)return toast('Prénom et NOM pour chaque élève.');full=p+' '+n.toUpperCase()}}
    if(!full)continue;const sx=(document.querySelector('#gx'+i+' .on')||{dataset:{}}).dataset.v||'';if(!sx)return toast('Fille ou garçon pour chaque élève (barèmes différents).');rs.push({full:full.trim(),sexe:sx})}
  if(!rs.length)return toast('Choisis au moins un élève.');if(rs.length===1&&!V.seul){V.seul=true;return toast('Un seul élève : il lui faudra un coach remplaçant à chaque séance. Touche encore « Enregistrer » pour confirmer.')}
  if(new Set(rs.map(r=>norm(r.full))).size<rs.length)return toast('Le même élève est choisi deux fois.');
  /* v4.1 : élève déjà dans un autre groupe de cette tablette ? */
  if(C&&!V.dblOk){const L=C.eleves||[];const autres=Object.entries(ROOT.groupes).filter(([id,g])=>id!==ACTIF&&g.classe===b.classe);
    const dbl=[];rs.forEach(r=>{const c=norm(nomCourt(r.full,L));autres.forEach(([id,g])=>{if((g.noms||[]).some(n=>norm(n)===c))dbl.push([r.full,id,g])})});
    if(dbl.length)return modal(`<h2>Déjà dans un autre groupe</h2><p>${dbl.map(([n,,g])=>`<b>${esc(prenomDe(n))}</b> est déjà dans le groupe <b>${(g.noms||[]).map(esc).join(' · ')}</b> sur cette tablette.`).join('<br>')}</p>
      <p class="small muted">Si c’est votre groupe, ouvrez-le plutôt : vos séances y sont. Pour changer de groupe en gardant ses séances : dans l’ancien groupe, « … part ».</p>
      <div class="grid">${[...new Set(dbl.map(x=>x[1]))].map(id=>`<button class="btn pri" data-act="dblouvrir" data-v="${id}">Ouvrir le groupe ${(ROOT.groupes[id].noms||[]).map(esc).join(' · ')}</button>`).join('')}</div>
      <div class="row wrap" style="justify-content:space-between;margin-top:12px"><button class="btn" data-act="closem">Annuler</button><button class="btn danger" data-act="dblquand">Enregistrer quand même</button></div>`)}
  V.dblOk=false;
  if(!C){const cl=($('#gcl').value||'').trim();b.classe=cl}   /* 11/12/2026 : classe vide permise : le 1er QR du cours la donne */
  const old=b.runners;const parti=old.filter(o=>!rs.some(r=>norm(r.full)===norm(o.full))&&Object.values(o.seances||{}).some(hasData));
  if(parti.length&&!confirm(parti.map(o=>o.prenom).join(', ')+' a des séances sur cette tablette. Pour qu’il les garde, utilise plutôt « … part » (changement de groupe).\n\nOK = retirer quand même'))return;
  b.runners=rs.map(r=>{const o=old.find(x=>norm(x.full)===norm(r.full));if(o){o.sexe=r.sexe;return o}return {id:uid(),full:r.full,prenom:prenomDe(r.full),nom:nomDe(r.full),sexe:r.sexe,vmaManuelle:'',seances:{}}});
  V.ri=0;V.tab='seance';save();render();window.scrollTo(0,0);toast('Groupe enregistré.');
}
/* v3.0 : les textes d'explication sont coupés à 2 lignes ; toucher pour lire la suite */
document.addEventListener('click',e=>{const p=e.target.closest('section.step p.muted.small');if(p)p.classList.toggle('ouvert')});
document.addEventListener('keydown',ev=>{if(ev.target&&ev.target.id==='code'&&ev.key==='Enter'){ev.preventDefault();validerCode()}});
document.addEventListener('input',e=>{const el=e.target;if(!G)return;
  if(el.classList&&el.classList.contains('rpeR'))majRpe(el);
  if(['cvma','cpct','csec','cdist'].includes(el.id)){const v=num(el.value);if(el.id==='cvma')CALC.vma=v;if(el.id==='cpct')CALC.pct=v;if(el.id==='csec')CALC.sec=v;if(el.id==='cdist')CALC.dist=v;
    document.querySelectorAll('[data-cpct]').forEach(b=>b.classList.toggle('on',+b.dataset.cpct===CALC.pct));return calcOut()}
  if(el.dataset.p&&V.tab==='seance'){const r=G.runners[el.dataset.rn!=null?+el.dataset.rn:(V.ri||0)],d=sd(r,V.sid);setPath(d,el.dataset.p,el.value);fixP(d);recopie(G.runners.indexOf(r),el.dataset.p);arriveeNotee(d,el.dataset.p);
    if(el.dataset.p==='vj'){const m=vmaOf(r,V.sid),x=num(el.value);if(x==null||(m!=null&&Math.abs(x-m)<0.05))delete d.vj}saveS();if(el.dataset.rr)keepScroll(render)}
  if(el.dataset.vm!==undefined){G.runners[+el.dataset.vm].vmaManuelle=el.value;save()}
});
/* 24/12/2026 : après une saisie au clavier, la page est redessinée APRÈS l'appui en cours. Avant, elle l'était pendant
   l'appui : le bouton touché était remplacé sous le doigt et l'appui était perdu (il fallait toucher deux fois).
   - souris : on attend que le bouton soit relâché ; - si l'élève passe à un autre champ, on attend qu'il en sorte
   (sinon le clavier se referme) ; - les volets ouverts le restent. */
let RA_T=0,RA_SOURIS=false;
document.addEventListener('pointerdown',e=>{RA_SOURIS=e.pointerType==='mouse'},true);
['pointerup','pointercancel'].forEach(t=>document.addEventListener(t,()=>{RA_SOURIS=false},true));
function rendreApres(src){clearTimeout(RA_T);RA_T=setTimeout(()=>{
  if(!G)return;if(RA_SOURIS)return rendreApres(src);
  const a=document.activeElement,M=$('#main');
  if(a&&a!==src&&M&&M.contains(a)&&a.matches('textarea,input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])')){a.addEventListener('blur',()=>rendreApres(a),{once:true});return}
  const v=M?[...M.querySelectorAll('details')].map(d=>d.open):[];
  keepScroll(render);
  const w=M?[...M.querySelectorAll('details')]:[];if(w.length===v.length)w.forEach((d,i)=>{if(d.open!==v[i])d.open=v[i]})},RA_SOURIS?40:0)}
/* 24/12/2026 : « 28,4 » lu sur un chronomètre = 28 s (avant : compris 28 min 04 s). Seulement si le temps compris dépasse le
   maximum possible de la case et que la valeur en secondes, elle, est possible : « 1,52 » reste 1’52. */
function tempsEnSecondes(el){const b=el.parentElement&&el.parentElement.querySelector('[data-tm="1"][data-o]');if(!b)return null;
  const t=String(el.value||'').trim(),o=JSON.parse(b.dataset.o||'{}');
  /* 25/12/2026 : « 28 » dans une case qui commence à 10’ = 28 minutes (relais 5 km), pas 28 secondes */
  if(/^\d{1,2}$/.test(t)&&o.mn!=null&&+t<o.mn&&+t*60>=o.mn&&(o.mx==null||+t*60<=o.mx))return fT(+t*60);
  if(!/^\d{1,3}[.,]\d{1,2}$/.test(t))return null;
  const lu=parseT(t),n=parseFloat(t.replace(',','.'));
  if(o.mx==null||lu==null||lu<=o.mx||n>o.mx||n<(o.mn||0)*0.8)return null;return fT(n)}
document.addEventListener('change',async e=>{const el=e.target;
  if(el.classList&&el.classList.contains('rpeR')&&V.tab==='seance')return keepScroll(render);
  if(['chw','chr','chn'].includes(el.id)){const v=Math.max(el.id==='chr'?0:1,R(num(el.value)||0));CH[{chw:'w',chr:'r',chn:'n'}[el.id]]=v;return rendreApres(el)}
  if(el.id==='chmid'){CH.mid=el.checked?1:0;return}if(el.id==='chvoice'){CH.voice=el.checked;return}
  if(el.id==='optdark'){ROOT.opts.dark=el.checked;ecrireRoot();document.documentElement.dataset.theme=el.checked?'dark':'light';return}
  if(el.id==='reprise'&&el.files[0]){
    try{const o=JSON.parse(await el.files[0].text());
      if(o.carnetDFc&&o.data&&o.iv&&o.sel){const {carnetDFc:_m,id:_i,...g}=o;const id=_i||uid(),x=ROOT.groupes[id];el.value='';if(x&&x.data&&(x.vu||0)>=(g.vu||0)){toast('Cette tablette a déjà ce carnet, aussi récent ou plus récent : rien n’a été remplacé.');return}await verrouiller();delete g.essais;ROOT.groupes[id]=g;ecrireRoot();render();toast('Carnet repris : touchez-le et tapez votre code secret habituel.');return}
      if(!o.carnetDF||!o.runners)throw 0;delete o.carnetDF;
      if(o.cfg&&o.cfg.classe)ROOT.classes[o.cfg.classe]=o.cfg;await verrouiller();const id=uid();o.id=id;
      ROOT.groupes[id]={classe:o.classe||'',cy:o.cy||'S',noms:nomsGroupe(o.runners||[],o.cfg),clair:o};ecrireRoot();render();toast('Carnet repris : touchez-le et choisissez un code.')}
    catch(x){toast('Ce fichier n’est pas un carnet de groupe.')}
    el.value='';return}
  if(!G)return;
  /* v6.6 : « Ma VMA du jour » tapée à la main : vide, 0, négative ou illisible → on revient à la VMA mesurée ; hors bornes → ramenée à 6 ou 24 km/h */
  if(el.dataset.p==='vj'&&V.tab==='seance'){const r=G.runners[el.dataset.rn!=null?+el.dataset.rn:(V.ri||0)],d=sd(r,V.sid),x=num(el.value),m=vmaOf(r,V.sid);
    if(x==null||x<=0)delete d.vj;else{const y=R(Math.min(VJ_MAX,Math.max(VJ_MIN,x))*10)/10;if(m!=null&&Math.abs(y-m)<0.05)delete d.vj;else d.vj=String(y).replace('.',',')}saveS()}
  if(el.dataset.p&&V.tab==='seance'){const t=tempsEnSecondes(el);if(t){const d=sd(G.runners[el.dataset.rn!=null?+el.dataset.rn:(V.ri||0)],V.sid);toast('« '+el.value+' » lu comme '+t.replace('"',' secondes'));el.value=t;setPath(d,el.dataset.p,t);fixP(d);recopie(el.dataset.rn!=null?+el.dataset.rn:(V.ri||0),el.dataset.p);saveS()}}
  if((el.dataset.p&&V.tab==='seance')||el.dataset.vm!==undefined)return el.tagName==='SELECT'?keepScroll(render):rendreApres(el);
});
/* balayage gauche / droite pour changer d'étape (mode une étape à la fois) */
let SW=null;document.addEventListener('touchstart',e=>{if(!G||V.tab!=='seance'||!oneMode()||e.touches.length!==1||e.target.closest('.tw,input,textarea,.stp,.reps,#modal,.strip'))return SW=null;SW={x:e.touches[0].clientX,y:e.touches[0].clientY}},{passive:true});
document.addEventListener('touchend',e=>{if(!SW)return;const t=e.changedTouches[0],dx=t.clientX-SW.x,dy=t.clientY-SW.y;SW=null;if(Math.abs(dx)<80||Math.abs(dy)>50)return;
  const n=stepList(sessFor(G.runners[V.ri||0],V.sid)).length;const c=Math.max(0,Math.min(n-1,(V.cur||0)+(dx<0?1:-1)));if(c!==V.cur){V.cur=c;render();versEtape()}},{passive:true});
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal'&&!(LIVE&&LIVE.t0&&LIVE.stage!=='done')&&!CODE_CB)closeModal()});
/* ---------- hors ligne et mises à jour ---------- */
function showUpd(){const u=$('#upd');if(!u)return;u.innerHTML=`Nouvelle version de l’appli installée. <button class="btn sm" data-act="reload">Recharger</button>`;u.classList.add('on')}
if('serviceWorker' in navigator&&location.protocol==='https:'){
  let had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)showUpd();had=true});
  navigator.serviceWorker.register('sw.js').then(reg=>{reg.update().catch(()=>{});setInterval(()=>reg.update().catch(()=>{}),3600e3)}).catch(()=>{});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')navigator.serviceWorker.getRegistration().then(r=>r&&r.update()).catch(()=>{})});
}

/* fiche Conseils (idées d'un collègue de l'équipe EPS, relues) */
function conseilsView(){const D=[
['Chaussures et tenue','Des chaussures de course lacées serré, pas de semelles plates en toile. Une couche en plus pour l’échauffement et la récupération, que tu enlèves pour courir.'],
['Manger, boire','Un repas léger 2 h avant le cours (pas à jeun, pas juste après un gros repas). Petites gorgées d’eau avant et entre les courses, pas une bouteille entière.'],
['S’entraîner hors du cours','Deux sorties de 20 à 30 min par semaine en aisance respiratoire (tu peux parler en courant) font plus progresser qu’une sortie épuisante.'],
['La veille et le matin d’une épreuve','Dormir, ne pas tester de nouvelles chaussures, manger comme d’habitude. Relis ton projet et ton temps de passage.'],
['Tactique de course','Pars à ton allure, pas à celle des autres. Couloir 1 : tu ne cours plus loin que si tu dépasses, et tu dépasses en ligne droite. Au couloir 2, un tour de 400 m te coûte environ 7 m de plus.'],
['Après la séance','Marcher, boire, se couvrir. Une douleur qui dure plus de 2 jours ou qui fait boiter : préviens le professeur.']];
return `<section class="card"><h3>Conseils du coureur</h3>${D.map(([t,x])=>`<details class="help"><summary>${t}</summary><div><p>${x}</p></div></details>`).join('')}</section>`}

/* chrono qui reprend après rechargement : on rouvre son écran */
function chOuvrir(){V.tab='chrono'}

/* Séance du jour (eps-code.js v2, commun) : la saisie ne s’ouvre qu’en cours, en scannant le QR du jour du professeur (2 h). Aucun code à taper. */
/* v6.29 : un groupe sans classe, ou dont la classe est écrite autrement (« tg3 »), prend celle du QR du jour */
function classeQR(o){if(!G||DEMO||!o||o.t!=='C'||!o.c||G.classe===o.c)return;const n=c=>String(c||'').toUpperCase().replace(/\s+/g,'');if(!G.classe||n(G.classe)===n(o.c)){G.classe=o.c;save()}else if(window.EPSCours&&EPSCours.changerClasse(G.classe,o,G.runners.map(r=>r.full||((r.prenom||'')+' '+(r.nom||''))))){G.classe=o.c;save()}}
if(window.EPSCode)EPSCode.eleve({qrRelai:async o=>DFQR.svgQR(await DFQR.encoder(o)),app:'dfe',classe:()=>G?(G.classe||'—'):'',seance:()=>G?String(V.sid||''):'',seances:()=>G?sessOf(G.cy).map(s=>s.id):[],nom:s=>(SBY[s]||{n:s}).n,
  ouvrir:s=>{if(!G)return;V.sid=s;SJ=s;SJ_B=G;SJ_CY=G.cy;   /* 24/12/2026 : le QR décide de la séance du jour : plus de bande « Tu regardes la S3 · Revenir à la S1 » */
    V.tab='seance';V.ri=0;V.cur=0;V.ph='piste';V.presOpen=false;G.jours=G.jours||{};G.jours[today()]=s;save();render()},
  cleObligatoire:true,qrApp:'DFE',scanner:v=>scannerQR(async o=>{classeQR(o);await v(o);return recevoirClasse(o)},'QR du jour','Scanne le QR affiché par le professeur : la séance s’ouvre.','Ce QR n’est pas un QR de cette appli. Demande le QR du jour à ton professeur.'),
  actif:()=>!!G&&['seance','moi','chrono'].includes(V.tab),libreSel:'[data-tab],[data-ph],[data-ri],[data-sess],[data-cur],[data-calc],[data-xc="ferme"]',libre:['calc','closem','qrnav','qrp'],demo:()=>DEMO});

/* ---------- minuteur d'échauffement (réglable, bip à la fin) ---------- */
let WT=null;
function wBip(){try{const C=new (window.AudioContext||window.webkitAudioContext)();[0,0.35,0.7].forEach(t=>{const o=C.createOscillator(),g=C.createGain();o.frequency.value=880;o.connect(g);g.connect(C.destination);g.gain.setValueAtTime(0.0001,C.currentTime+t);g.gain.exponentialRampToValueAtTime(0.6,C.currentTime+t+0.02);g.gain.exponentialRampToValueAtTime(0.0001,C.currentTime+t+0.28);o.start(C.currentTime+t);o.stop(C.currentTime+t+0.3)})}catch(e){}try{navigator.vibrate&&navigator.vibrate([300,150,300])}catch(e){}}
function wReste(){if(!WT)return 0;return WT.run?Math.max(0,WT.rest-(Date.now()-WT.t0)/1000):WT.rest}
function wAff(){const box=document.getElementById('wtimer');if(!box)return;box.hidden=!WT;if(!WT)return;const r=Math.ceil(wReste());
  document.getElementById('wtt').textContent=Math.floor(r/60)+':'+String(r%60).padStart(2,'0');box.classList.toggle('fin',r<=0);
  const g=document.getElementById('wtgo');if(g)g.textContent=WT.run?'Pause':(r<=0?'Recommencer':'Démarrer')}
function wTimer(o){
  if(o.dur){WT={dur:o.dur,rest:o.dur,run:false,t0:0};wAff();const b=document.getElementById('wtimer');if(b)b.scrollIntoView({block:'nearest',behavior:'smooth'});return}
  if(!WT)return;
  if(o.act==='go'&&!WT.run&&window.EPSSifflet&&EPSSifflet.choix()===null)return EPSSifflet.demander(()=>wTimer(o));
  if(o.act==='x'){clearInterval(WT.h);WT=null;return wAff()}
  if(o.act==='go'){if(WT.run){WT.rest=wReste();WT.run=false;clearInterval(WT.h)}else{if(WT.rest<=0)WT.rest=WT.dur;WT.t0=Date.now();WT.run=true;clearInterval(WT.h);
      SIF('depart');WT.h=setInterval(()=>{wAff();if(WT&&WT.run&&wReste()<=0){WT.run=false;WT.rest=0;clearInterval(WT.h);if(!SIF('fin'))wBip();wAff()}},250)}}
  if(o.act==='m'||o.act==='p'){const dl=o.act==='p'?30:-30;if(WT.run){WT.t0+=dl*1000}else WT.rest=Math.max(0,WT.rest+dl)}
  wAff()}
/* après chaque affichage, le minuteur reste affiché s'il tourne */
new MutationObserver(()=>{if(WT&&document.getElementById('wtimer')&&document.getElementById('wtimer').hidden)wAff()}).observe(document.getElementById('main')||document.body,{childList:true,subtree:true});

/* ---------- chrono d'exercice (un seul, partagé par les cartes) ---------- */
/* 25/12/2026 : l'horloge au cœur, posée sur la page en bas à gauche, cachait un texte dans 63 % des positions de défilement
   (24 % à droite). Elle est devenue l'onglet « Chrono » : on le touche, la bande chrono + pouls s'ouvre au-dessus de la barre ;
   bande fermée et chrono lancé, l'onglet affiche le temps. Le chrono de classe s'ouvre depuis la bande. */
const xcTemps=()=>{const v=Math.floor(xcVal());return Math.floor(v/60)+':'+String(v%60).padStart(2,'0')},xcEtat=()=>XC.run?'marche':XC.acc?'pause':'zero';
function xcOnglet(){const e=xcEtat(),o=XC.ouvert&&V.tab==='seance';
  return `<button type="button" class="xcn ${e}${o?' ouvert':''}${V.tab==='chrono'?' ici':''}" data-xc="onglet" aria-expanded="${o}" aria-controls="xcb" aria-label="Chronomètre et pouls">${XC_ICO.ch.replace('<svg ','<svg class="ico" ')}<b>${e==='zero'?'Chrono':xcTemps()}</b></button>`}
const XC={t0:0,acc:0,run:false,h:0};
const xcVal=()=>XC.acc+(XC.run?(Date.now()-XC.t0)/1000:0);
function xcAff(){const v=xcVal(),m=Math.floor(v/60),sec=v-m*60;const t=m+':'+(sec<10?'0':'')+sec.toFixed(1).replace('.',',');
  document.querySelectorAll('.xchr-t').forEach(e=>e.textContent=t);
  /* v6.7 : état visible (en marche / en pause / à zéro) ; le bouton n'est réécrit que si l'état change,
     jamais toutes les 100 ms (sinon un appui pendant la réécriture pouvait être perdu) */
  const e=XC.run?'marche':(XC.acc?'pause':'zero'),lb=XC.run?'Pause':(XC.acc?'Reprendre':'Démarrer');
  document.querySelectorAll('.xchr').forEach(c=>{c.classList.toggle('marche',e==='marche');c.classList.toggle('pause',e==='pause');if(c.classList.contains('flotte')){c.classList.toggle('long',v>=600);c.classList.toggle('plein',!!XC.plein);c.classList.toggle('ouvert',!!XC.ouvert)}});
  document.body.classList.toggle('xc-plein',!!XC.plein&&!!document.querySelector('.xchr.flotte'));
  const n=document.querySelector('#onglets .xcn');if(n){const o=!!XC.ouvert&&V.tab==='seance',l=n.querySelector('b'),x=e==='zero'?'Chrono':xcTemps();
    ['marche','pause','zero'].forEach(c=>n.classList.toggle(c,c===e));n.classList.toggle('ouvert',o);if(n.getAttribute('aria-expanded')!==String(o))n.setAttribute('aria-expanded',o);if(l.textContent!==x)l.textContent=x}
  document.querySelectorAll('[data-xc="go"]').forEach(b=>{if(b.dataset.e===e)return;b.dataset.e=e;
    if(b.closest('.flotte')){b.innerHTML=XC.run?XC_ICO.pause:XC_ICO.play;b.title=lb;b.setAttribute('aria-label',lb+' le chronomètre')}else b.textContent=lb});
  document.querySelectorAll('[data-xc="r"]').forEach(b=>{b.disabled=e==='zero'})}
function xcAct(a){if(a==='go'){if(XC.run){XC.acc=xcVal();XC.run=false;clearInterval(XC.h)}else{XC.t0=Date.now();XC.run=true;clearInterval(XC.h);XC.h=setInterval(xcAff,100)}xcGarder()}
  if(a==='r'){XC.run=false;XC.acc=0;clearInterval(XC.h);xcGarder()}
  /* onglet « Chrono » : ouvre ou ferme la bande ; depuis un autre onglet, on revient à la séance, bande ouverte */
  if(a==='onglet'){const la=V.tab==='seance';XC.ouvert=la?!XC.ouvert:true;if(!la){V.tab='seance';render();window.scrollTo(0,0)}}
  if(a==='ferme')XC.ouvert=false;
  if(a==='plein')return xcPlein(true);if(a==='min')return xcPlein(false);xcAff()}
/* v6.9 : le chrono survit à un rechargement de la page ou à la fermeture de l'onglet (état gardé sur l'appareil,
   calé sur l'heure réelle ; ignoré au-delà de 4 h). Clé préfixée : toutes les applis partagent le même stockage. */
const XC_CLE='demi-fond-eleves:chrono-flottant';
function xcGarder(){try{if(typeof DEMO!=='undefined'&&DEMO)return;/* démo : rien n'est enregistré */if(XC.run||XC.acc)localStorage.setItem(XC_CLE,JSON.stringify({acc:XC.acc,run:XC.run,t0:XC.t0,ts:Date.now()}));else localStorage.removeItem(XC_CLE)}catch(e){}}
(function xcReprendre(){try{const o=JSON.parse(localStorage.getItem(XC_CLE)||'null');if(!o||Date.now()-o.ts>4*3600e3||(o.run&&Date.now()-o.t0>4*3600e3)){localStorage.removeItem(XC_CLE);return}
  XC.acc=+o.acc||0;XC.run=!!o.run;XC.t0=+o.t0||0;if(XC.run){clearInterval(XC.h);XC.h=setInterval(xcAff,100)}}catch(e){}})();
/* v6.8 : plein écran — c'est LE MÊME chrono (même élément, même état XC), seulement affiché en grand.
   Plein écran du navigateur si possible (Android, PC), sinon simple affichage en grand (iPhone) ;
   l'écran ne se met pas en veille ; le bouton retour du téléphone ou Échap le réduisent. */
function xcVeille(on){try{if(on){if(navigator.wakeLock&&document.visibilityState==='visible')navigator.wakeLock.request('screen').then(l=>{XC.lock=l}).catch(()=>{})}
  else if(XC.lock){XC.lock.release().catch(()=>{});XC.lock=null}}catch(e){}}
function xcPlein(on){on=!!on;if(!!XC.plein===on)return xcAff();XC.plein=on;
  if(on){try{history.pushState({xcPlein:1},'')}catch(e){}
    try{const d=document.documentElement;if(d.requestFullscreen&&!document.fullscreenElement)d.requestFullscreen({navigationUI:'hide'}).catch(()=>{})}catch(e){}
    xcVeille(true)}
  else{XC.fs=false;try{if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(()=>{})}catch(e){}
    xcVeille(false);try{if(history.state&&history.state.xcPlein)history.back()}catch(e){}}
  xcAff()}
window.addEventListener('popstate',()=>{if(XC.plein)xcPlein(false)});
document.addEventListener('fullscreenchange',()=>{if(document.fullscreenElement){XC.fs=true;return}if(XC.plein&&XC.fs)xcPlein(false);XC.fs=false});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&XC.plein)xcPlein(false)});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&XC.plein)xcVeille(true)});
/* ---------- récupération : bandeau vert en haut, jamais une fenêtre ; le pouls passe d'abord ---------- */
let REC=null;
function recReste(){return REC?Math.max(0,REC.fin-Date.now())/1000:0}
/* Récupération après chaque exercice, séance par séance (en secondes ; 0 = pas de bandeau : la suite est une
   récupération au programme, une épreuve avec son propre temps, ou la fin). Non listé : 3 min. */
const REC_TAB={
 s1:{al4:240,ct:240,ann:0},
 s2:{t3m:0,t3624:0,ra:120,m130:240,'ser:s':0},
 s3:{'ser:s':300,'c3:c3':360,'p130:p':0},
 s4:{'c3:c3':360,'p130:p':300,'ser:s':0},
 s5:{'ser:s':300,'c3:c3':300,'c3:c3b':300,'p130:p':0},
 s6:{'c3:c3':0,'p130:p':0}, s8:{'c3:c3':0,'p130:p':0},
 s7:{at:300,'c3:c3':0,'p130:p':0},
 t1:{rel5:300,'c500:r1':480,e130:0},
 t2:{tours:300,t3624:0},
 t3:{'ser:s':240,'ser:s2':0,ra2:120,i36m:0},
 t4:{i112:0,ra2:120,'ser:s':0},
 t5:{rt:300,'ser:s':360,'p130:p':0},
 t6:{'ser:s':360,'c500:k1':0,'c500:k2':0},
 t7:{'c500:e1':0,'c500:e2':0,'p130:p':0}, t9:{'c500:e1':0,'c500:e2':0,'p130:p':0}
};
const recCle=B=>B[1]!=null&&typeof B[1]==='string'&&B[0]!=='ra2'&&B[0]!=='i112'?B[0]+':'+B[1]:B[0];
function recDuree(sid,B){if(B[0]==='entre')return 0;const T=REC_TAB[sid]||{},k=recCle(B);return k in T?T[k]:(B[0] in T?T[B[0]]:null)}
const recConsigne=sec=>sec<=120?'Marche et prends ton pouls.':sec<=300?'Trotte lentement 2’, puis marche.':'Trotte, marche, bois. Dans la dernière minute : 2 accélérations pour repartir.';
function recStart(sec){clearInterval(REC&&REC.h);REC={fin:Date.now()+sec*1000,pouls:true,bip:false,cons:recConsigne(sec),tot:sec};REC.h=setInterval(recAff,250);recAff()}
function recAct(a){if(!REC)return;if(a==='x'){clearInterval(REC.h);REC=null;const b=document.getElementById('recband');if(b)b.remove();return}
  if(a==='m')REC.fin-=30000;if(a==='p')REC.fin+=30000;if(a==='pl'){REC.pouls=false;poulsLibre()}if(a==='np')REC.pouls=false;recAff()}
function recAff(){const main=document.getElementById('main');if(!REC||!main)return;if(V.tab!=='seance'){return}
  let b=document.getElementById('recband');if(!b){b=document.createElement('div');b.id='recband';main.prepend(b)}
  const r=Math.ceil(recReste()),t=Math.floor(r/60)+':'+String(r%60).padStart(2,'0');
  if(r<=0&&!REC.bip){REC.bip=true;if(!(LIVE&&LIVE.stage==='run')&&!SIF('reprise'))wBip()}   /* pas de sifflet pendant qu'un camarade est chronométré */
  const html=`<div class="recband ${r<=0?'fini':''}"><span>${r<=0?'Récupération finie : on repart !':'Récupération '+Math.round(REC.tot/60*2)/2+'’'}${r>0&&REC.cons?'<small style="display:block;font-weight:600">'+REC.cons+'</small>':''}</span><b>${t}</b><span class="rb"><button type="button" class="chip sm" data-rc="m">−30 s</button><button type="button" class="chip sm" data-rc="p">+30 s</button><button type="button" class="chip sm" data-rc="x" aria-label="Fermer">✕</button></span></div>
   ${REC.pouls?`<div class="poulsl"><button type="button" class="poulsgo" data-rc="pl">❤ Mon pouls (15 s)</button><button type="button" class="chip sm" data-rc="np">Plus tard</button></div>`:''}`;
  if(b.dataset.h!==html){b.innerHTML=html;b.dataset.h=html}}
new MutationObserver(()=>{if(REC&&V.tab==='seance'&&!document.getElementById('recband'))recAff();if(XC.plein&&!document.querySelector('.xchr.flotte'))xcPlein(false);else if(document.querySelector('.xchr'))xcAff()}).observe(document.getElementById('main')||document.body,{childList:true});
/* 25/12/2026 : 10’ entre deux courses de l'épreuve, un minuteur par coureur (vues.js, REPOS) ; signal une seule fois, jamais pendant
   que l'autre est chronométré (on croirait à un coup de sifflet) */
const REPOS_DIT={};
function reposAff(){document.querySelectorAll('.repos-l').forEach(p=>{const r=Math.ceil((+p.dataset.repos-Date.now())/1000),q=p.dataset.qui,fini=r<=0,
  a=fini?q+' peut repartir':'Récupération · '+q,b=fini?'✓':Math.floor(r/60)+':'+String(r%60).padStart(2,'0'),[x,y]=p.children;
  if(x.textContent!==a)x.textContent=a;if(y.textContent!==b)y.textContent=b;p.classList.toggle('fini',fini)})}
setInterval(()=>{if(!G||!REPOS[V.sid])return;reposAff();
  G.runners.forEach(r=>Object.keys(REPOS[V.sid]).forEach(c=>{const f=finRepos(r,V.sid,c),dt=f?Date.now()-f:-1,k=r.id+f;if(dt<0||REPOS_DIT[k])return;REPOS_DIT[k]=1;
    if(dt>15000)return;if(LIVE&&LIVE.stage==='run'){try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}return}
    if(!SIF('reprise'))wBip();toast(r.prenom+' : 10’ de récupération, à toi de repartir.')}))},1000);
/* pouls libre : bouton ❤ et carte de récupération ; la mesure est gardée dans la séance du coureur affiché */
function poulsLibre(){if(!window.EPSPouls||!G||!V.sid)return toast('Prise de pouls indisponible.');const ri=V.ri||0,run=G.runners[ri];
  EPSPouls.ouvrir({titre:'Pouls '+(voyelle(run.prenom)?'d’':'de ')+run.prenom,note:'Mesure tout de suite après l’effort : le pouls baisse vite.',recup:true,
    onFC:v=>{const d=sd(run,V.sid);(d.pls=d.pls||[]).push({h:Date.now(),fc:v,et:(V.cur||0)+1});saveS();toast('Pouls noté : '+v+' /min')},
    onRecup:(fc,rec)=>{const d=sd(run,V.sid);const x=(d.pls||[])[(d.pls||[]).length-1];if(x){x.fcr=rec;saveS()}}})}
