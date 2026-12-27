/* =====================================================================
   vues.js — Demi-fond · contenu du carnet (séances pas à pas, calculatrice, compteur en direct, cibles, progression).
   Repris du carnet numérique v12 : la séance se remplit pour le coureur choisi (V.ri) du groupe ouvert.
   ===================================================================== */
'use strict';
/* ---------- accès aux données ---------- */
const curBin=()=>DB.binomes.find(b=>b.id===V.bin);
const cyOf=b=>(b&&b.cy)||'S';
const curSessOf=b=>sessOf(cyOf(b));
const curSess=()=>sessOf(cyOf(curBin()));
function sd(run,sid){run.seances=run.seances||{};return run.seances[sid]=run.seances[sid]||(isM(run)?{v5:1}:{})}
const curD=()=>sd(curBin().runners[V.ri||0],V.sid);
function setPath(o,path,val){const ks=path.split('.');let x=o;for(let i=0;i<ks.length-1;i++){const k=ks[i];if(x[k]==null)x[k]=/^\d+$/.test(ks[i+1])?[]:{};x=x[k]}x[ks[ks.length-1]]=val}
function getPath(o,path){return path.split('.').reduce((x,k)=>x==null?undefined:x[k],o)}
const hasData=d=>!!d&&Object.keys(d).some(k=>k!=='_v'&&k!=='v5');
function saveS(){const b=curBin();if(b&&V.sid){b.mod=b.mod||{};b.mod[V.sid]=Date.now();const r=b.runners[V.ri||0];if(r&&r.imp)delete r.imp[V.sid];b.dates=b.dates||{};if(!b.dates[V.sid])b.dates[V.sid]=today()}save()}
/* VMA effective d'une séance (VMA du jour modifiée, sinon mesurée) et projets tenus calculés avec elle */
function effV(run,sid){const d=run.seances&&run.seances[sid];return vjOf(d)||vmaOf(run,sid)}
function ctx(run,sid,d){if(isM(run))return Object.assign({},d,{_v:vmmOf(run,sid)||num(d&&d._v),_mar:1});return Object.assign({},d,{_v:effV(run,sid)||num(d&&d._v),_ref:lastReal(run,sid)})}
function tenR(run,sid){const d=run.seances&&run.seances[sid];if(!d)return [0,0];return tenus(sid,ctx(run,sid,d))}
/* v4.2 : le QR de la classe dit quelles séances le professeur a reçues → « ✓ reçue par le professeur » */
function recuProf(b,sid){const rc=b&&b.cfg&&b.cfg.rc&&b.cfg.rc[sid],L=(b&&b.cfg&&b.cfg.eleves)||[];if(!rc)return false;const I=new Set(String(rc).split('.'));
  const R=b.runners.filter(r=>hasData(r.seances&&r.seances[sid])&&!(r.imp&&r.imp[sid]));if(!R.length)return false;
  return R.every(r=>{const i=L.findIndex(n=>norm(n)===norm(r.full));return i>=0&&I.has(String(i))})}
function sessState(b,sid){const has=b.runners.some(r=>hasData(r.seances&&r.seances[sid])&&!(r.imp&&r.imp[sid]));const sent=b.sent&&b.sent[sid],mod=b.mod&&b.mod[sid];
  if(!sent&&has&&recuProf(b,sid))return 'sent';
  if(sent&&mod&&mod>sent+1500)return 'resend';if(sent)return 'sent';return has?'wip':''}

/* ---------- pictogrammes (remplacent les émojis, même trait que le carnet papier) ---------- */
const SV=(p)=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICONS={'🎯':SV('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>'),
 '🧮':SV('<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8 7h8M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>'),
 '💡':SV('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
 '⏱':SV('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5M19 6l1.5-1.5"/>'),
 '✎':SV('<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>'),
 '📝':SV('<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>'),
 '📵':SV('<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14l6 6M20 14l-6 6"/>'),
 '🚫':SV('<circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/>')};
function icons(html){return html.split(/(<textarea[\s\S]*?<\/textarea>)/).map((p,i)=>i%2?p:p.replace(/(🎯|🧮|💡|⏱\uFE0F?|✎|📝|📵|🚫)([^<]*)/g,(m,e,rest)=>'<span class="il">'+(ICONS[e.replace(/\uFE0F/g,'')]||e)+rest+'</span>')).join('')}
/* ---------- consignes repliables (bouton ⓘ) ---------- */
const WARM=['<b>Les 3 parties de la fiche GAREEPS</b> (15 min) :','1 · Cardio 5-6 min : footing 60-70 % puis talons-fesses, montées de genoux, pas chassés.','2 · Articulaire et renforcement 6-7 min : de bas en haut, puis 4 exercices au choix.','3 · Gammes et accélérations 5-6 min : la dernière accélération à l’allure de la course.','Écris ce que <b>tu</b> vas faire, avec les durées.'];
const HELP={
 al4:()=>['<b>Toute la classe en même temps, 3 min par allure.</b> Les grands plots jaunes sont tous les 50 m : le nombre de grands plots franchis en 3 min = ta vitesse en km/h.',
  '<b>Avant chaque allure</b>, annonce à ton coach combien de grands plots tu vas franchir. Le coach compte et note.',
  '<b>Les 3 allures</b> : marche rapide · footing (tu parles en phrases) · à fond (le plus vite possible en tenant les 3 min, sans marcher).',
  '<b>Points</b> : annonce juste = 3 pts, à 1 plot près = 1 pt. Les grands plots de ton 3’ rapide donnent ta VMA de travail.'],
 ct:()=>['<b>Le binôme est une équipe.</b> 2 manches de 6 min, 3 min de pause entre les deux. Chacun court 1 tour (200 m) à son tour et tape la main de son partenaire dans la zone de relais.',
  '<b>Avant chaque manche</b>, signez un contrat : combien de tours le binôme va faire en 6 min. La 2e manche se joue en connaissant le résultat de la 1re.',
  '<b>Points</b> : contrat tenu = 5 pts, à 1 tour près = 2 pts.'],
 grp:()=>['Ton groupe dépend de ta VMA de travail : G1 moins de 10 km/h · G2 10 à 11,5 · G3 12 à 13,5 · G4 14 et plus. Ton binôme doit être dans un autre groupe que toi.'],
 i36:(b)=>{const p=b[1];return [`<b>Plots plats tous les 10 m depuis la ligne.</b> Ton plot cible est écrit au-dessus (${p===100?'= ta VMA':p+' % de ta VMA'} : VMA 12 → ${p===100?'12e plot, 120 m':fP(12*p/100)+'e plot'}).`,
  '<b>36" de course, 36" de marche</b>, en aller-retour : toute la vague court dans le même sens.',
  '<b>Le coach</b> se place à ton plot cible et juge chaque aller au sifflet : <b>T</b> = trop tôt (déjà passé), <b>P</b> = pile au plot, <b>L</b> = trop tard (pas encore arrivé).',
  '<b>Conseil</b> : les 10 premiers mètres décident de tout, ne sprinte pas. Tôt deux fois → ralentis. Tard deux fois → accélère.']},
 ra:()=>['<b>3 min à 70 % de ta VMA</b> : tu cours tranquillement, tu dois pouvoir parler. Compte les grands plots jaunes franchis (cible écrite au-dessus), puis 1 min de marche.'],
 m130:()=>['<b>Départ de la ligne, 1’30 de course</b> à l’allure que tu pourrais tenir encore une fois.',
  '<b>Le coach</b> crie « mi-course » à 45", compte tes tours et relève le plot où tu es au coup de sifflet. Le bouton ⏱ « Compter en direct » l’aide.',
  '<b>Distance</b> = tours × 200 m + plot d’arrêt (en mètres depuis la ligne). Elle devient ton premier projet pour la S3.'],
 c3:(b,s)=>[`<b>Départ de la ligne, tous ensemble, 3 min de course.</b>${s.eval?' C’est la course C1 de l’épreuve.':''}`,
  '<b>Avant</b> : choisis ta distance visée. Une proposition est déjà dans la case : touche « ✓ Je vise … » pour la valider, ou change-la avec − et +.',
  '<b>Le coach</b> compte tes tours, note où tu es à 1’30 (mi-course : tours + plot) puis au sifflet de 3’ (tours + plot d’arrêt). Avec ⏱ « Compter en direct », il touche TOUR à chaque passage et la tablette bipe à 1’30 et à 3’.',
  '<b>Régulier</b> si la 2e moitié est au moins aussi longue que la 1re, à 5 m près. <b>Projet tenu</b> si ta distance est à 10 m de ta distance visée.',
  '<b>Conseil</b> : pars à l’allure de la fin, pas plus vite.'],
 p130:(b,s)=>{const T=s.id[0]==='t';return [`<b>Tu choisis ta distance projet</b> (« ✓ Je vise … », ou − et +) et tu places ton plot à cette distance <b>avant</b> la ligne d’arrivée (ex. 340 m → 140 m avant la ligne, puis un tour complet).${s.eval?(T?' C’est la course C3 de l’épreuve.':' C’est la course C2 de l’épreuve.'):''}`,
  '<b>Tous partent au même sifflet</b>, chacun de son plot, et visent la ligne à 1’30.',
  '<b>Le coach</b> se place aux zones autour de la ligne et note si tu étais avant ou après la ligne au sifflet, et à combien de mètres. Un plot tous les 5 m ; <b>entre deux plots, il prend le plus loin de la ligne</b> (7 m avant → 10).',
  T?'<b>Zones (Terminale)</b> : ± 5 m = zone 4 (3 pts) · 5 à 15 m après = zone 3 (2,25 pts) · 5 à 15 m avant = zone 2 (1,5 pt) · au-delà : 0,75 pt après, 0,5 pt avant. Projet tenu en zone 3 ou 4.'
   :'<b>Zones</b> : ± 5 m = zone 4 (la meilleure) · 5 à 15 m après = zone 3 · 5 à 15 m avant = zone 2 · au-delà = zone 1. Projet tenu en zone 3 ou 4.',
  '<b>Conseil</b> : à 45" tu dois avoir fait la moitié de ton projet.']},
 ec2:()=>['Compare tes deux 3’ : moins de 20 m d’écart = tu sais reproduire ton allure.'],
 txt:()=>['Écris en une phrase pourquoi tu as changé (ou pas) ton projet : fatigue, sensations, résultat du 3’…'],
 warm:()=>WARM,
 warmT:()=>WARM.concat(['<b>Récupération entre les courses</b> (10 min) : quelques minutes actives, puis passive ; je bois, je me couvre, je relis mon projet.']),
 afl1:()=>['Calcul automatique : 3’ /4 + 1’30 /4 (barème selon fille ou garçon) + zone du 1’30 /3 + régularité du 3’ /1 = /12.'],
 afl1T:()=>['<b>Performance sur 6</b> : chaque course est notée sur 6. On fait la moyenne des deux 500 m, puis la moyenne avec le 1’30.','<b>Indice technique sur 6</b> : tombe juste. 3 points pour ton arrivée au 1’30 (à 5 m de la ligne), 3 points pour tes temps visés sur les deux 500 m.','<b>Temps visé</b> : écart moyen de 2 s au plus = 3 · 4 s = 2,25 · 6 s = 1,5 · 10 s = 0,75 · au-delà = 0. Trop vite ou trop lent, c’est pareil.'],
 pf:()=>['Coche ce qui t’a coûté le plus de points : c’est ton atelier de la S7.'],
 pfT:()=>['Coche ce qui t’a fait perdre le plus : départ du 1er 500 m trop rapide, chute sur le 2e 500 m, ou 1’30 hors zone. C’est le thème de ta séance T8.'],
 vup:()=>['Les grands plots franchis pendant ton 3’ d’épreuve blanche donnent ta nouvelle VMA de travail. Tes cibles de S7 et S8 sont recalculées avec.'],
 situe:()=>['Lis chaque degré et choisis honnêtement celui qui te ressemble aujourd’hui. Le prof donne aussi son avis.','Ton total de projets tenus (page « Ma progression ») t’aide : ¼ → degré 1, ⅓ → 2, ⅔ → 3, ¾ → 4.'],
 at:()=>['<b>A · départ du 3’ trop rapide</b> : 2 × 1’30 à l’allure du 3’, 2 min entre les deux, mi-course annoncée.','<b>B · 1’30 hors zone</b> : 3 × 45" à l’allure du projet (la moitié du projet en 45"), 1’30 entre.','<b>C · chute de vitesse</b> : 4 × 300 m à l’allure du 1’30, 3 min entre.','Le coach mesure et te dit l’écart après chaque répétition : réussi ou raté.'],
 pe:()=>['Fixe tes projets pour l’évaluation à partir de tes chiffres (3’ des S3 à S6, zones du 1’30). Explique ton choix en une phrase.'],
 rel5:()=>['<b>Relais 5 km (25 tours) à deux.</b> Chacun court la distance prévue puis passe le relais dans la zone.','Écrivez votre <b>temps visé</b> avant de partir (repères : tableau des vitesses). Projet tenu si le temps du binôme est à 30 s du temps visé.','<b>Conseil</b> : des relais courts (200 à 400 m) permettent de courir plus vite.'],
 c500:(b,s)=>['<b>500 m = 2 tours et demi.</b> Écris ton temps visé : ton passage au 250 m doit en être la moitié.'+(b[1]!=='r1'?' Le 2e 500 m se court 10 min après le 1er.':''),'<b>Le coach</b> chronomètre ton passage au 250 m et ton arrivée (bouton ⏱ « Chronométrer en direct ») et t’annonce le passage. Tu passes deux fois devant le plot du 250 m : à 50 m, puis à 250 m. Seul le <b>2e passage</b> compte.','Vitesse = 1 800 ÷ temps en secondes. <b>Projet tenu</b> si tu arrives à 2 s de ton temps visé.'+(s.eval?' À l’épreuve, cet écart compte dans ta note (3 points sur 12).':'')],
 tours:()=>['<b>6 courses d’un tour (200 m)</b> à vitesse imposée : 8, 10, 12, 14 km/h puis 2 vitesses que tu choisis.','Le coach annonce et chronomètre chaque tour. <b>Tenu</b> si tu es à 2 s du temps au tour.','Temps au tour (s) = 720 ÷ vitesse.'],
 t3624:()=>['<b>Test 36"/24"</b> : un plot tous les 10 m depuis la ligne (et si possible un plot intermédiaire tous les 5 m).','<b>10 fois</b> : 36" de course le plus vite possible <b>mais en restant régulier</b>, puis 24" de repos sur place. Au coup de sifflet, le coach note le plot atteint (plot n° 12 = 12 km/h ; entre deux plots = ,5).','<b>VMA = somme des 10 plots ÷ 10.</b> Exemple : 15,5 + 16 + 16 + 17 + 16,5 + 17,5 + 16,5 + 17 + 16 + 16 = 164 → VMA 16,4 km/h.'],
 rt:()=>['<b>Re-test 36"/24"</b> en début de séance (même protocole qu’en T2).','Ta nouvelle VMA remplace celle de T2 pour calculer tes cibles de T6 à T9.'],
 ser:()=>['Chaque ligne : distance, % de VMA, récupération. Le <b>temps prévu</b> est calculé avec ta VMA (passage à mi-distance entre parenthèses).','L’un court, l’autre coache : il annonce le passage et chronomètre. <b>Tenu</b> à 2 s près du temps prévu.'],
 ra2:(b)=>[`<b>Récupération active ${fT(b[2])} à ${b[1]} % de ta VMA</b> : tu cours tranquillement, tu dois pouvoir parler. La distance à faire est écrite au-dessus.`],
 i36m:(b)=>['<b>36" de course, 36" de marche</b> : '+b[1].map(r=>r[1]+' répétitions à '+r[0]+' %').join(', puis ')+' de ta VMA.','Le coach se place à ton plot cible et juge : <b>T</b> trop tôt, <b>P</b> pile, <b>L</b> trop tard.'],
 i112:(b)=>[`<b>1’12 de course à ${b[1]} %, 1’12 de récupération, ${b[2]} fois.</b> Coupelles tous les 20 m : en 1’12, 1 km/h = 1 coupelle.`,'Note la coupelle atteinte à chaque répétition. <b>Tenu</b> à 1 coupelle près.'],
 rep:()=>['Tu choisis la répartition des 8 points restants entre <b>AFL2</b> (s’entraîner : carnet, projets tenus, échauffement) et <b>AFL3</b> (coach ou juge-chronométreur).','6/2, 4/4 ou 2/6 : choisis selon ce que tu fais le mieux.'],
 mine:()=>['Construis ta séance contre ton point faible de T7. Exemples :','· <b>départ trop rapide</b> → 3 × 250 m à l’allure du C1, passage annoncé, 3’ de récup ;','· <b>chute sur le 2e 500</b> → 4 × 300 m à 110 %, récup 2’ ;','· <b>1’30 hors zone</b> → 3 × 45" à l’allure du projet (la moitié du projet), récup 1’30.','Donne distance ou durée, % de VMA, récupération et répétitions. La 🧮 calcule les temps.'],
 real8:()=>['Écris le temps prévu de chaque répétition (🧮 calculatrice) puis le temps réalisé. <b>Tenu</b> à 2 s près.'],
 pfin:()=>['Fixe tes projets pour l’épreuve : 100 m visé (prise d’allure 3 × 100 m), temps de C1 et C2, passage au 250 m, distance du 1’30. Pars de tes chiffres de T7.'],
 bilan:(b,s)=>['<b>Deux cartes, dans l’ordre.</b> 1. Le coureur écrit : son effort, ce qui a marché, ce qu’il fera la prochaine fois. 2. Le coach remplit « Tu es le coach de… ».','<b>Le coach progresse en 3 niveaux.</b> Niveau 1 : je coche ce que j’ai vu et je choisis un conseil. Niveau 2 : je choisis le chiffre du carnet qui le montre, le conseil en découle. Niveau 3 (Terminale) : je fixe un objectif chiffré, vérifié automatiquement à la séance suivante.','<b>À la séance suivante</b>, le coureur voit l’objectif de son coach et choisit de le prendre comme projet ou non. On lui demande aussi si le conseil reçu l’a aidé.']
};
function helpBox(key,b,s){const f=HELP[key];if(!f)return '';const L=f(b,s);
  return `<details class="help"><summary>ⓘ consigne</summary><div>${L.map(x=>'<p>'+x+'</p>').join('')}</div></details>`}
function withHelp(html,key,b,s){const h=helpBox(key,b,s);if(!h)return html;const i=html.indexOf('</h3>');return i<0?html:html.slice(0,i+5)+h+html.slice(i+5)}

/* ---------- calculatrice d'allure (VMA × % → distance ou temps) ---------- */
let CALC={vma:null,pct:70,mode:'dur',sec:180,dist:300};
const f1=x=>(R(x*10)/10).toString().replace('.',',');
const DUR=[[36,'36"'],[72,'1’12'],[90,'1’30'],[180,'3’'],[360,'6’']];
const REP={36:['plot',10,'36" = 1/100 h : 1 km/h = 1 plot (10 m)'],72:['coupelle',20,'1’12 = 1/50 h : 1 km/h = 1 coupelle (20 m)'],90:[null,25,'1’30 = 1/40 h : 1 km/h = 25 m'],180:['grand plot jaune',50,'3’ = 1/20 h : 1 km/h = 1 grand plot jaune (50 m)']};
function piste(d){const t=Math.floor(d/200),r=R((d-t*200)/10)*10;return (t?t+' tour'+(t>1?'s':'')+' + ':'')+r+' m'}
function openCalc(preset){
  let vma=null;try{const b=curBin();if(V.v==='sess'){const r=b.runners[V.ri||0];vma=effV(r,V.sid)}else if(V.v==='cibles'){const L=curSessOf(b);vma=vmaOf(b.runners[preset&&preset.ri||0],L[L.length-1].id)}}catch(e){}
  CALC=Object.assign({},CALC,{vma:vma?R(vma*10)/10:CALC.vma},preset||{});calcRender()}
function calcRender(){
  modal(`<h2>🧮 Calculer mon allure</h2>
  <div class="row wrap"><label>Ma VMA (km/h)<input class="in w" id="cvma" inputmode="decimal" value="${CALC.vma==null?'':String(CALC.vma).replace('.',',')}"></label>
   <label>Pourcentage (%)<input class="in w" id="cpct" inputmode="decimal" value="${CALC.pct}"></label></div>
  <div class="seg">${[50,70,80,90,95,100,105,110,115,120,125,130].map(p=>`<button class="chip sm ${CALC.pct==p?'on':''}" data-cpct="${p}">${p} %</button>`).join('')}</div>
  <div class="seg big"><button class="chip ${CALC.mode==='dur'?'on':''}" data-cmode="dur">Je connais la durée → distance</button><button class="chip ${CALC.mode==='dist'?'on':''}" data-cmode="dist">Je connais la distance → temps</button></div>
  ${CALC.mode==='dur'?`<div class="seg">${DUR.map(d=>`<button class="chip ${CALC.sec==d[0]?'on':''}" data-cdur="${d[0]}">${d[1]}</button>`).join('')}</div><label>ou durée en secondes<input class="in w" id="csec" inputmode="numeric" value="${CALC.sec}"></label>`
   :`<div class="seg">${[100,125,200,250,300,375,400,500].map(d=>`<button class="chip ${CALC.dist==d?'on':''}" data-cdist="${d}">${d} m</button>`).join('')}</div><label>ou distance en mètres<input class="in w" id="cdist" inputmode="numeric" value="${CALC.dist}"></label>`}
  <div id="cres"></div><div class="row"><button class="btn" data-act="closem">Fermer</button></div>`);
  calcOut();
}
function calcOut(){
  const el=$('#cres');if(!el)return;const vma=CALC.vma,p=CALC.pct;
  if(!vma||!p){el.innerHTML='<p class="warn">Entre ta VMA (Seconde : grands plots du 3’ rapide de S1 · Terminale : test 36"/24" de T2).</p>';return}
  const v=vma*p/100;let res='',st=[`<b>① Ma vitesse</b> = VMA × pourcentage = ${f1(vma)} × ${String(p/100).replace('.',',')} = <b>${f1(v)} km/h</b>`];
  if(CALC.mode==='dur'){const s=CALC.sec;if(!s){el.innerHTML='';return}const d=v/3.6*s;const rp=REP[s];
    st.push(`<b>② Distance</b> = vitesse ÷ 3,6 × durée = ${f1(v)} ÷ 3,6 × ${s} s = <b>${R(d)} m</b>`);
    if(rp)st.push(`<b>Raccourci</b> : ${rp[2]} → ${f1(v)} × ${rp[1]} = ${R(v*rp[1])} m`);
    st.push(`<b>③ Sur la piste</b> : ${piste(d)} depuis la ligne${rp&&rp[0]?` · vise le <b>${rp[0]} n° ${fP(v)}</b>`:''}`);
    res=`<div class="outs">${out('Vitesse',f1(v)+' km/h')}${out('Distance en '+fT(s),R(d)+' m','hi')}${out('Sur la piste',piste(d))}${rp&&rp[0]?out('Repère',rp[0]+' n° '+fP(v)):''}${out('À mi-temps ('+fT(s/2)+')',R(d/2)+' m')}</div>`}
  else{const d=CALC.dist;if(!d){el.innerHTML='';return}const t=d*3.6/v;
    st.push(`<b>② Temps</b> = distance × 3,6 ÷ vitesse = ${d} × 3,6 ÷ ${f1(v)} = <b>${R(t)} s = ${fT(t)}</b>`);
    st.push(`<b>③ Passages</b> : mi-course (${d/2} m) en ${fT(t/2)} · un tour de 200 m en ${fT(200*3.6/v)}`);
    res=`<div class="outs">${out('Vitesse',f1(v)+' km/h')}${out('Temps sur '+d+' m',fT(t),'hi')}${out('Passage à '+(d/2)+' m',fT(t/2))}${out('Temps au tour',fT(200*3.6/v))}</div>`}
  el.innerHTML=res+`<div class="calcsteps">${st.map(x=>'<p>'+x+'</p>').join('')}</div>`;
}
const calcLink=(o)=>` <button class="lnk small" data-calc='${JSON.stringify(o)}'>comment ?</button>`;

/* 25/12/2026 : 3’ de la S7 = « répétition générale à 95 % » (même chiffre que l'écran de cours) ; arrondi au-dessus pour rester un projet qui compte */
const c3Pct=s=>s.id==='s7'?95:100;
/* 27/12/2026 : mi-course du 3’ = plot juste avant la moitié (610 m → 300 m). Avant, l'arrondi montait une fois sur deux (610 m → 310 m) :
   l'élève qui suivait ses deux repères courait une 2e moitié plus courte de 10 m et perdait le point de régularité (−5 m au plus). */
const mi3=d=>Math.floor(d/20+1e-9)*10;
const vise3=(s,v)=>c3Pct(s)<100?Math.ceil(dist(180,v)*c3Pct(s)/1000-1e-9)*10:R(dist(180,v)/10)*10;
/* 25/12/2026 : projet final écrit la fois d'avant (S7 → S8, T8 → T9) : c'est lui qu'on propose le jour de l'épreuve */
function projetFinal(run,sid,a1){const se=run.seances||{};
  if(sid==='t9'){const x=(se.t8||{}).pfin||{},m=(se.t8||{}).pe||{};const o={e1:parseT(x.c1),e2:parseT(x.c2),ps:parseT(x.ps),p:num(x.p130),w1:parseT(m.t),w2:parseT(m.t),q:num(m.p)}[a1];return o==null?null:o}
  if(sid==='s8'){const x=(se.s7||{}).pe||{};const o={c3:num(x.v3),p:num(x.p),w1:parseT(x.t),q:num(x.p)}[a1];return o==null?null:o}
  return null}
/* 25/12/2026 : le chiffre gris de la case n'est qu'une proposition. Un appui le valide, la course se note ensuite
   (avant : gris = pas de projet, donc ni projet tenu ni note de zone, sans que l'élève le sache). */
const jeVise=(path,val,aff,suite,pf,sid,src)=>`<button type="button" class="btn pri jv" data-set="${path}" data-v="${esc(val)}">✓ Je vise ${aff}</button><p class="small jvn">${pf?`C’est ton projet de ${sid==='t9'?'T8':'S7'}. `:src||''}Valide-le, ou change-le avec − et +. ${suite}</p>`;

/* ---------- explication des cibles (v6.18) ----------
   « Tu cours 3’ à 100 % de ta VMA. Ta VMA : [− 12 +] km/h → 12 km/h. Tu dois donc parcourir 600 m. »
   La VMA se règle au pas de 0,5 directement dans l'explication (même champ « vj » que la carte des objectifs). */
function itemsBloc(b,s,run,v){const [ty,a1,a2,a3]=b;const I=[];if(!v)return I;
  const dur=(q,pct,sec,res,plus,verbe)=>I.push({q,pct,mode:'dur',sec,res,plus,verbe:verbe||'parcourir'});
  if(ty==='c3'&&a1==='c3'){const d3=vise3(s,v);dur('3’',c3Pct(s),180,d3+' m',`${mi3(d3)} m à 1’30`)}
  if(ty==='p130'&&a1==='p'){const k=p130Pct(s.id),sug=R(dist(90,v*k)/5)*5;dur('1’30',R(k*100),90,sug+' m',`${R(sug/2)} m à 45" · ton projet de départ, à ajuster`)}
  if(ty==='m130')dur('1’30',105,90,'≈ '+R(dist(90,v*1.05)/5)*5+' m');
  if(ty==='i36')dur('36"',a1,36,`plot n° ${fP(v*a1/100)}`,`${R(v*a1/100*10)} m`,'atteindre le');
  if(ty==='i112')dur('1’12',a1,72,`coupelle n° ${fP(v*a1/100)}`,`${R(v*a1/100*20)} m`,'atteindre la');
  if(ty==='ser')[...new Map(a3.map(r=>[r[0]+'|'+pctRow(r),r])).values()].forEach(r=>{const p=pctRow(r);I.push({q:r[0]+' m',pct:R(p),mode:'dist',dist:r[0],res:fT(tSec(r[0],v*p/100))})});
  if(ty==='c500'&&a1!=='r1'){const t=tSec(500,v*P500);I.push({q:'500 m',pct:R(P500*100),mode:'dist',dist:500,res:fT(t),plus:`passage au 250 m en ${fT(R(t)/2)}`})}
  return I}
/* Seconde : la référence est la vitesse sur 3’ (pas la VMA) ; Terminale : la VMA du 36"/24". Repère de ressenti à côté du % (v6.20). */
function ressenti(p,T){if(T)return p<85?'tu peux parler':p<100?'soutenu, phrases courtes':p===100?'tu ne parles plus':p<=115?'plus vite que ta VMA':'très vite, sur court';
  return p<90?'tu peux parler':p<100?'un peu sous ton 3’':p===100?'tu ne parles plus, sans être à bloc':p<=112?'plus vite que ton 3’':'très vite, sur court'}
function explBloc(b,s,run,d,v){const ty=b[0];
  const T=s.id[0]==='t',M=isM(run),REF=M?'ta vitesse de marche':T?'ta VMA':'ta vitesse sur 3’',LAB=M?'Ta vitesse de marche':T?'Ta VMA':'Ta vitesse sur 3’',VB=M?'marches':'cours',rs=it=>M?'':` <span class="exs">(${ressenti(it.pct,T)})</span>`;
  /* 25/12/2026 : le conseil part du dernier 1’30 couru (S2 : « Mon projet pour la S3 = cette distance »). Avant, l'appli conseillait 105 % de la
     vitesse sur 3’, puis refusait ce projet comme trop prudent. 105 % (110 % en Terminale) : seulement si aucun 1’30 n'a encore été couru. */
  const pr=b[0]==='p130'&&b[1]==='p'?lastReal(run,s.id):null;
  if(pr)return `<div class="expl"><p>Ton dernier 1’30 : <b>${pr} m</b>.</p><p class="exr">Vise au moins <b>${Math.ceil(AMB*pr/5)*5} m</b> (en dessous, ton projet est trop prudent).</p></div>`;
  /* v6.21 : pas de référence dans le carnet → au lieu de « ? », on dit ce qui manque et on laisse la régler ici */
  if(!v){if(!itemsBloc(b,s,run,12).length)return '';
    return `<div class="expl manque"><p>⚠ Il manque ${REF} : ${M?'pas de vitesse de marche notée':T?'pas de test 36"/24" noté':'pas de 3’ ni de test 36"/24" noté'} dans ton carnet. Demande-la à ton prof, puis règle-la ici :</p>
    <p class="exv">${LAB} ${stp('vj',d,{step:VJ_PAS,min:VJ_MIN,max:VJ_MAX,start:12,ph:'',cls:'vjx'})} km/h</p></div>`}
  const I=itemsBloc(b,s,run,v);if(!I.length)return '';
  const vMes=vmaOf(run,s.id),mod=vjOf(d)!=null&&vMes!=null&&Math.abs(vjOf(d)-vMes)>0.05;
  const st=stp('vj',d,{step:VJ_PAS,min:VJ_MIN,max:VJ_MAX,start:vMes?R(vMes*2)/2:12,ph:vMes?fV(vMes):'',cls:'vjx'+(mod?' modin':'')});
  const note=mod?`<span class="exm">⚠ mesurée : ${fV(vMes)} <button type="button" class="lnk small" data-set="vj" data-v="">↺ la reprendre</button></span>`:'';
  /* v1.4 : la vitesse s'affiche en clair (plus de case grise qui paraît vide), avec d'où elle vient ; « modifier » ouvre les boutons + et − */
  const ed=V.vjEd===s.id+'|'+(V.ri||0);
  const vaff=ed?st:`<b class="vjv">${fV(v)}</b> <span class="vjs">(${mod?'réglée à la main':esc(vSrc(run,s.id))})</span> <button type="button" class="lnk small" data-act="vjed">modifier</button>`;
  const sp=it=>f1(v*it.pct/100),cl=it=>calcLink(it.mode==='dur'?{pct:it.pct,mode:'dur',sec:it.sec}:{pct:it.pct,mode:'dist',dist:it.dist});
  const fin=it=>it.mode==='dist'?`le ${M?'marcher':'courir'} en <b>${it.res}</b>`:`${it.verbe} <b>${it.res}</b>`;
  if(I.length===1){const it=I[0];return `<div class="expl"><p>Tu ${VB} <b>${it.q}</b> à <b>${it.pct} %</b> de ${REF}${rs(it)}.</p>
    <p class="exv">${LAB} : ${ed?vaff+' km/h':vaff.replace('</b>',' km/h</b>')}${it.pct===100?'':` → <b>${sp(it)} km/h</b>`}${note}</p>
    <p class="exr">Tu dois donc ${fin(it)}${it.plus?` <span class="muted">(${it.plus})</span>`:''}.${cl(it)}</p></div>`}
  /* 25/12/2026 : séries à plusieurs allures — une ligne pour la VMA, le reste replié : chaque temps est déjà écrit dans sa ligne */
  if(ty==='ser')return `<div class="expl"><p class="exv">${LAB} : ${ed?st+' km/h':`<b class="vjv">${fV(v)} km/h</b> <button type="button" class="lnk small" data-act="vjed">modifier</button>`}${note}</p><details class="calc"><summary>Voir les calculs</summary><p>${LAB} : ${fV(v)} km/h, ${mod?'réglée à la main':esc(vSrc(run,s.id))}.</p>${I.map(it=>`<p>• <b>${it.q}</b> à <b>${it.pct} %</b>${rs(it)} = ${sp(it)} km/h → <b>${it.res}</b>${cl(it)}</p>`).join('')}</details></div>`;
  return `<div class="expl"><p class="exv">${LAB} : ${ed?vaff+' km/h':vaff.replace('</b>',' km/h</b>')}${note}</p>${I.map(it=>`<p>• <b>${it.q}</b> à <b>${it.pct} %</b>${rs(it)} = ${sp(it)} km/h → ${fin(it)}${it.plus?` <span class="muted">(${it.plus})</span>`:''}${cl(it)}</p>`).join('')}</div>`}
const avecExpl=(h,b,s,run,d,v)=>{const e=explBloc(b,s,run,d,v);return e?h.replace('</h3>','</h3>'+e):h};

/* ---------- carte « Mes objectifs du jour » ---------- */
/* v6.1 : plus de « calcule d'abord, puis vérifie » : les objectifs s'affichent directement.
   En S3, T3 et T4, la carte reste ouverte en haut de la séance (ailleurs, elle se replie). */
const OBJ_OUVERTS=['s3','t3','t4'];
function objectives(s,run,v){const L=[];if(!v)return L;
  s.blocks.forEach(b=>{const [ty,a1,a2,a3]=bk(b);
    if(ty==='i36')L.push([`36"/36" à ${a1} %`,`plot n° ${fP(v*a1/100)} (${R(v*a1/100*10)} m)`,{pct:a1,mode:'dur',sec:36}]);
    if(ty==='i36m')L.push(['36"/36" à 110 % puis 120 %',`plot n° ${fP(v*1.1)} puis n° ${fP(v*1.2)}`,{pct:110,mode:'dur',sec:36}]);
    if(ty==='ra')L.push(['Récupération 3’ à 70 % de ta VMA',`${fP(v*VMA_3*0.7)} grands plots (${R(dist(180,v*VMA_3*0.7))} m)`,{pct:R(70*VMA_3),mode:'dur',sec:180}]);
    if(ty==='ra2')L.push([`Récupération ${fT(a2)} à ${a1} %`,`${R(dist(a2,v*a1/100)/10)*10} m`,{pct:a1,mode:'dur',sec:a2}]);
    if(ty==='i112')L.push([`1’12 à ${a1} %`,`coupelle n° ${fP(v*a1/100)} (${R(v*a1/100*20)} m)`,{pct:a1,mode:'dur',sec:72}]);
    if(ty==='ser')L.push([esc(a2),[...new Map(a3.map(r=>[r[0]+'|'+r[1],r])).values()].map(r=>`${r[0]} m → ${fT(tSec(r[0],v*pctRow(r)/100))}`).join(' · '),{pct:R(pctRow(a3[0])),mode:'dist',dist:a3[0][0]}]);
    if(ty==='c500'&&a1!=='r1'){const t=tSec(500,v*P500);L.push([esc(a2)+' à 112 %',`${fT(t)} · passage au 250 m en ${fT(R(t)/2)}`,{pct:112,mode:'dist',dist:500}])}
    if(ty==='m130')L.push(['1’30 mesuré','tu mesures ta distance : environ '+R(dist(90,v*1.05)/5)*5+' m à 105 %',{pct:105,mode:'dur',sec:90}]);
    if(ty==='c3'&&a1==='c3'){const p3=c3Pct(s),d3=vise3(s,v);L.push([(s.eval?'C1 · ':'')+`3’ à ${p3} %`,`${d3} m · mi-course ${mi3(d3)} m · ${fP(d3/50)} grands plots`,{pct:p3,mode:'dur',sec:180}])}
    if(ty==='p130'&&a1==='p'){const prev=lastReal(run,s.id),k=p130Pct(s.id);const sug=R(dist(90,v*k)/5)*5;L.push(prev?[esc(a2.replace(/ \(.*\)/,'')),`ton dernier 1’30 : ${prev} m · vise au moins ${Math.ceil(AMB*prev/5)*5} m`]:[esc(a2.replace(/ \(.*\)/,'')),`à ${R(k*100)} % : ${sug} m · à 45" : ${R(sug/2)} m`,{pct:R(k*100),mode:'dur',sec:90}])}
    if(ty==='at')L.push(['Atelier S7',`A : 1’30 à l’allure du 3’ = ${R(dist(90,v)/5)*5} m · C : 300 m à 105 % en ${fT(300*3.6/(v*1.05))}`,{pct:105,mode:'dist',dist:300}]);
  });return L}
const OBJ_INTRO={s2:'Aujourd’hui tu <b>mesures ta VMA</b> au test 36"/24" : la moyenne des plots atteints = ta VMA. Ensuite, chaque étape t’affiche sa cible, calculée avec cette VMA.',s1:'Aujourd’hui tu <b>mesures ta VMA de travail</b> : les grands plots jaunes franchis pendant ton 3’ rapide = ta vitesse en km/h. Elle servira à calculer tous tes objectifs.',
 t1:'Aujourd’hui tu prends tes <b>repères de vitesse</b> (relais 5 km) et ton <b>temps de référence sur 500 m</b>. Pas encore de VMA : elle se mesure en T2.',
 t2:'Aujourd’hui tu <b>mesures ta VMA</b> au test 36"/24" : la moyenne des plots atteints = ta VMA. Elle servira à calculer tous tes objectifs de T3 à T9.'};
function objCard(s,run,d,vMes,v){
  if(OBJ_INTRO[s.id])return `<section class="card obj"><h3>🎯 Mes objectifs du jour</h3><p>${OBJ_INTRO[s.id]}</p></section>`;
  const mod=vjOf(d)!=null&&vMes!=null&&Math.abs(vjOf(d)-vMes)>0.05;const L=objectives(s,run,v);
  const T=s.id[0]==='t';const idx=sessOf(T?'T':'S').findIndex(x=>x.id===s.id);
  const se_=run.seances||{};const src=T?(idx>=4&&testVma(se_.t5&&se_.t5.rt)?'T5':idx>=5&&testVma(se_.t6&&se_.t6.rt)?'T6':'T2'):(idx>=6&&se_.s6&&c3dist(se_.s6.c3)?'S6':idx>=1&&se_.s2&&(testVma(se_.s2.ts)||c3dist(se_.s2.t3m))?'S2':'S1');
  const replie=true;   /* v6.39 : toujours repliés, chaque étape affiche sa cible */   /* les objectifs se replient (chaque étape rappelle sa cible), sauf en S3, T3, T4 */
  const r_=`<section class="card obj ${mod?'mod':''}"><h3>🎯 Mes objectifs du jour</h3>
   <div class="row wrap"><label>Ma VMA du jour (km/h) ${stp('vj',d,{step:VJ_PAS,min:VJ_MIN,max:VJ_MAX,start:vMes?R(vMes*2)/2:12,ph:vMes?fV(vMes):'',cls:mod?'modin':'',chk:x=>x!=null&&(x<7||x>22)?'VMA inhabituelle : vérifie.':''})}</label>
   <p class="small ${mod?'warn':'muted'}">${vMes?(mod?`⚠ VMA modifiée (mesurée : ${fV(vMes)} km/h). Le prof le verra.`:`${T?'VMA mesurée':'Vitesse sur 3’ mesurée'} en ${src} : ${fV(vMes)} km/h.`):'Pas de VMA mesurée : entre celle que le prof t’a donnée.'}</p></div>
   ${!v?'':`<ul class="objl">${L.map(o=>`<li><span>${o[0]}</span><b>${o[1]}</b>${o[2]&&o[2].pct?`<span class="muted small"> · ${o[2].pct} % de ${fV(v)} = ${f1(v*o[2].pct/100)} km/h</span>`:''}${calcLink(o[2])}</li>`).join('')}</ul>`}</section>`;
  return replie?r_.replace('<section class="card obj','<details class="card obj').replace('<h3>🎯 Mes objectifs du jour</h3>','<summary class="objs"><b>🎯 Mes objectifs du jour</b> <span class="muted small">'+(v?'':'⚠ ta VMA n’est pas réglée')+'</span></summary>').replace(/<\/section>$/,'</details>'):r_;
}
/* coach habituel : le coureur suivant du groupe (binôme : l'autre ; trinôme : A→B→C→A), s'il est là */
function coachOf(b,ri,sid){const d=sd(b.runners[ri],sid);if(d.cx&&d.cx.n)return {n:d.cx.n,rep:true,why:d.cx.why};const n=b.runners.length;
  for(let k=1;k<n;k++){const p=b.runners[(ri+k)%n];const pd=p.seances&&p.seances[sid];if(!(pd&&pd.st==='abs'))return {n:p.prenom,full:p.full,rep:false,auto:k>1}}
  return {n:'',rep:false,need:true}}
/* 25/12/2026 : « d’Inès », « de Hugo », « de Yanis », « d’Yves » ; « qu’Inès », « que Hugo » */
const voyelle=p=>/^(?:[aeiouàâäéèêëîïôöùûüœæ]|y(?![aeiou]))/i.test(p||'');
const deP=p=>(voyelle(p)?'d’':'de ')+esc(p||''),queP=p=>(voyelle(p)?'qu’':'que ')+esc(p||'');
/* 25/12/2026 : prochain coureur du groupe qui pratique aujourd'hui (ni absent, ni blessé ou dispensé) ; −1 s'il n'y en a pas */
function suivant(b,ri,sid,M){const n=b.runners.length;for(let k=1;k<n;k++){const j=(ri+k)%n;if(!((b.runners[j].seances||{})[sid]||{}).st&&(M===undefined||isM(b.runners[j])===M))return j}return -1}
const prenoms=b=>{const L=b.runners.map(r=>esc(r.prenom));return L.length<2?L.join(''):L.slice(0,-1).join(', ')+' et '+L[L.length-1]};
function presUne(b,sid,run,co){const ads=b.runners.filter(r=>(r.seances&&r.seances[sid]||{}).ad).map(r=>esc(r.prenom));
  const stDe=r=>((r.seances||{})[sid]||{}).st,hors=b.runners.filter(stDe),la=b.runners.filter(r=>!stDe(r)),mot=r=>({abs:'absent',bl:'blessé'})[stDe(r)]+(r.sexe==='F'?'e':'');
  const qui=hors.length?`${la.length?`✓ <b>${prenoms({runners:la})}</b> · `:''}${hors.map(r=>`<b>${esc(r.prenom)}</b> ${mot(r)}`).join(' · ')}`:`✓ <b>${prenoms(b)}</b> ${b.runners.length>1?'présents':'présent(e)'}`;
  return `<details class="presline pres1"><summary><span>${qui}${ads.length?` · <b>${ads.join(' et ')}</b> adapté`:''}${b.runners.length>1?` · coach : <b>${esc(co.n)}</b>`:''}</span><span class="pres1-f" aria-hidden="true">›</span></summary>
   <div class="pres1-b"><button class="chip sm" data-act="presopen">Absent, blessé, adapté ?</button>${b.runners.length>1?'<button class="chip sm" data-act="chcoach">Changer de coach</button>':''}</div></details>`}
function presView(b,sid){
  const sts=b.runners.map(r=>(r.seances&&r.seances[sid]||{}).st||'');
  const ads=b.runners.filter(r=>(r.seances&&r.seances[sid]||{}).ad).map(r=>esc(r.prenom));
  if(!V.presOpen&&sts.every(x=>!x))return `<div class="presline"><span>✓ <b>${prenoms(b)}</b> ${b.runners.length>1?'présents':'présent(e)'}${ads.length?` · <b>${ads.join(' et ')}</b> en pratique adaptée`:''}</span><button class="lnk" data-act="presopen">Absent, blessé, adapté ?</button></div>`;
  return `<section class="card thin pres"><div class="prow">${b.runners.map((r,i)=>{const d=sd(r,sid);const st=d.st||'';
    return `<div class="pcol"><b>${esc(r.prenom)}</b><div class="seg">${[['','présent'],['abs','absent'],['bl','blessé / dispensé']].map(o=>`<button class="chip sm ${st===o[0]?'on':''}" data-st="${i}" data-v="${o[0]}">${o[1]}</button>`).join('')}${st?'':`<button class="chip sm ${d.ad?'on':''}" data-ad="${i}">pratique adaptée</button>`}</div></div>`}).join('')}</div>${b.runners.every((r,i)=>((r.seances||{})[sid]||{}).st||b.runners.length<2||!coachOf(b,i,sid).need)?'<button class="lnk small" data-act="presclose">Replier</button>':''}</section>`;
}
/* ---------- séance en direct : à tour de rôle ou ensemble, chrono, « passer » ---------- */
const npKey=B=>B[0]+'|'+(B[1]||'');
const ENSEMBLE=['al4','ra','ra2'];
const BINOME=['ct'];   /* v4.3 : un seul écran pour le binôme (contrat d'équipe, recopié sur chaque élève) */                       /* les deux coureurs courent en même temps */
const NO_DECO=['warm','warmT','mwarm','grp','txt','pf','pfT','situe','pe','rep','mine','pfin','mpf','mpe','afl1','afl1T','ec2','vup','mnote','at'];
const COUL=['a','b','c'];
const NP_CAUSES={blesse:'blessé(e), malade ou douleur',temps:'pas eu le temps',meteo:'pluie, météo',autre:'autre raison'};
const NP_TXT=c=>c&&c.startsWith('autre:')?c.slice(6):(NP_CAUSES[c]||{malade:'blessé(e), malade ou douleur',materiel:'piste ou matériel indisponible',prof:'consigne du prof'}[c]||c);
function roleLine(w,b,ri){const n=b.runners.map(r=>r.prenom),moi=n[ri]||'',autre=n[(ri+1)%n.length]||'ton binôme';
  if(w==='C')return `<p class="roleline">${esc(autre)} regarde ${esc(moi)} ${isM(b.runners[ri])?'marcher':'courir'} et note pour ${['F'].includes((b.runners[ri]||{}).sexe)?'elle':'lui'} : ${esc(moi)} n’écrit rien pendant ${isM(b.runners[ri])?'sa marche':'sa course'}.</p>`;
  if(w==='CR')return `<p class="roleline">${esc(autre)} compte pendant la course, ${esc(moi)} complète juste après.</p>`;
  return ''}
/* v6.7 : icônes du chrono flottant (SVG : même rendu sur Android, iPad et PC, pas d'emoji) */
const XC_ICO={ch:'<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="12" cy="13.6" r="8.1"/><path d="M12 4.1v1.4M18.4 7.3l1.3-1.3"/></g><rect x="9.6" y="1.6" width="4.8" height="2.4" rx="1.1" fill="currentColor"/><path class="xc-coeur" d="M12 18.3c-.4 0-4.6-2.8-4.6-5.9 0-1.4 1.1-2.5 2.4-2.5.9 0 1.7.5 2.2 1.3.5-.8 1.3-1.3 2.2-1.3 1.3 0 2.4 1.1 2.4 2.5 0 3.1-4.2 5.9-4.6 5.9z"/></svg>',play:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.6v14.8a1 1 0 0 0 1.5.86l12.2-7.4a1 1 0 0 0 0-1.72L8.5 3.74A1 1 0 0 0 7 4.6z"/></svg>',
  pause:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="4" width="4.6" height="16" rx="1.2"/><rect x="13.9" y="4" width="4.6" height="16" rx="1.2"/></svg>',
  agr:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  min:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  raz:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a8 8 0 1 1-7.6 5.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M3 3.6v6.2h6.2z"/></svg>'};
/* bande chrono + pouls, ajoutée à tous les écrans de la séance (piste, bilan, absent, blessé) ; ouverte par l'onglet « Chrono ».
   Absent ou blessé : le chrono reste (le binôme s'en sert), pas le pouls */
const xcBande=()=>{const r=curBin().runners[V.ri||0],hors=((r&&r.seances||{})[V.sid]||{}).st;return `<div class="xchr flotte${XC.ouvert?' ouvert':''}" id="xcb" role="group" aria-label="Chronomètre et pouls"><button type="button" class="xc-min" data-xc="min" aria-label="Réduire le chronomètre">${XC_ICO.min}<span>Réduire</span></button><button type="button" class="xc-plein" data-xc="plein" aria-label="Agrandir le chronomètre en plein écran" title="Plein écran"><b class="xchr-t">0:00,0</b><span class="xc-agr">${XC_ICO.agr}</span></button><button type="button" class="chip xc-go" data-xc="go" data-e="zero" aria-label="Démarrer le chronomètre" title="Démarrer">${XC_ICO.play}</button><button type="button" class="chip xc-raz" data-xc="r" aria-label="Remettre le chronomètre à zéro" title="Remettre à zéro" disabled>${XC_ICO.raz}</button>${hors?'':`<button type="button" class="chip xc-pls" data-pls="1" aria-label="Prendre mon pouls" title="Prendre mon pouls">❤</button>`}<button type="button" class="xc-ferme" data-xc="ferme" aria-label="Fermer le chronomètre" title="Fermer">×</button><button type="button" class="xc-classe" data-tab="chrono">Chrono de classe : bips et voix ›</button></div><div class="xchr-place" aria-hidden="true"></div>`;}
const xchr=()=>`<div class="xchr"><b class="xchr-t">0:00,0</b><button type="button" class="chip sm" data-xc="go">Démarrer</button><button type="button" class="chip sm" data-xc="r" aria-label="Remettre à zéro">⟲</button></div>`;
function decorate(html,B,s,d,b,ri,ens){
  if(NO_DECO.includes(B[0])||RESULT.includes(B[0]))return html;
  const m=html.match(/data-who="([CR]+)"/);const w=m?m[1]:'';if(!w||w==='R')return html;
  const n=b.runners.length,np=(d.np||[]).includes(npKey(B));
  let top='',bas='';
  if(ens)top=`<p class="modeline"><span class="tag mode">👥 Ensemble</span> Vous courez en même temps : chacun a sa colonne.</p>`;
  else if(n>1){const nx=suivant(b,ri,s.id),me=b.runners[ri],co=coachOf(b,ri,s.id).n;
    top=`<div class="tour mini t${COUL[ri]||'a'}"><span>${isM(me)?'🚶':'🏃'} <b>${esc(me.prenom)}</b> ${isM(me)?'marche':'court'}</span>${nx>=0?`<button type="button" class="tour-sw" data-tourn="${nx}">Au tour ${deP(b.runners[nx].prenom)} ▶</button>`:''}</div>`;
    /* en bas aussi (charte § 7 ter), une fois l'étape remplie et tant que le camarade ne l'a pas faite ; une série a déjà son bouton sous chaque course */
    const ot=b.runners[nx],od=ot&&(ot.seances||{})[s.id]||{};
    if(ot&&!np&&B[0]!=='ser'&&stepDone(B,d)&&!enCours(B,d)&&(isM(ot)!==isM(me)||!stepDone(B,od)))
      bas=`<button type="button" class="alt-sw bas t${COUL[nx]||'a'}" data-tourn="${nx}">Au tour ${deP(ot.prenom)} ▶</button>`;
    /* l'étiquette du titre dit QUI note ; la bande, qui court : une seule ligne sur téléphone */
    if(co&&w==='C')html=html.replace('📋 Le binôme note','📋 '+esc(co)+' note')}
  if(!np)top+=reposView(s,B[1],[ri]);
  const i=html.indexOf('</h3>');if(i<0)return html;
  const cause=np&&d.npc&&d.npc[npKey(B)];
  html=html.slice(0,i+5)+top+(np?`<p class="npline">⏭ Marqué <b>non réalisé</b>${cause?' · cause : <b>'+esc(NP_TXT(cause))+'</b>':''}. Rien à remplir.</p>`:'')+html.slice(i+5);
  const k=html.lastIndexOf('</section>');
  return html.slice(0,k)+bas+`<button type="button" class="np lnkbtn ${np?'on':''}" data-np="${esc(npKey(B))}">${np?'↩ Finalement réalisé':'⏭ Passer / non réalisé'}</button>`+html.slice(k)}
function ensembleView(B,s,b){
  const parts=b.runners.map((r,i)=>{const rs=sessFor(r,s.id),M=isM(r),d=sd(r,rs.id),vM=M?vmmOf(r,rs.id):vmaOf(r,rs.id),v=M?vM:(vjOf(d)||vM);
    let h=withHelp(avecExpl(blockView(B,rs,r,d,v),B,rs,r,d,v),B[0],B,rs).replace(/data-(p|stp|set|tog)="/g,`data-rn="${i}" data-$1="`);return {r,i,h}});
  const first=parts[0].h,h3=(first.match(/<h3>[\s\S]*?<\/h3>/)||[''])[0];
  const inner=x=>{const a=x.indexOf('</h3>');const b2=x.lastIndexOf('</section>');return x.slice(a+5,b2)};
  return `<section class="card">${h3}<div class="ens">${parts.map(({r,i,h})=>`<div class="ens-c c${COUL[i]||'a'}"><b class="ens-n">${esc(r.prenom)}</b>${inner(h)}</div>`).join('')}</div></section>`}
function sessView(){
  const b=curBin(),ri=V.ri||0,run=b.runners[ri],s=sessFor(run,V.sid),M=isM(run),d=sd(run,s.id),vMes=M?vmmOf(run,s.id):vmaOf(run,s.id),vma=M?vMes:(vjOf(d)||vMes);
  const [t,n]=tenus(s.id,Object.assign(ctx(run,s.id,d),{_v:vma},M?{_mar:1}:{}));const co=coachOf(b,ri,s.id);
  /* v3.0 : en-tête compact ; « Je réussis si » replié (toucher pour le lire) */
  const head=`<section class="lanehead sess compact ${s.id[0]==='t'?'t':'s'}"><span class="ln">${s.n}</span><div><b>${esc(s.t)}</b><details class="goal"><summary>🎯 Je réussis si…</summary><p>${esc(s.goal)}</p></details></div></section>${presView(b,s.id)}
  <div class="seg big">${b.runners.map((r,i)=>{const st=(r.seances&&r.seances[s.id]||{}).st;return `<button class="chip ${i===ri?'on':''}" data-ri="${i}">${esc(r.prenom)} ${st?'('+ST_TXT[st]+')':isM(r)?'marche':'court'}</button>`}).join('')}</div>`;
  const ph=V.ph==='fin'?'fin':'piste';
  const qrBtn='<button class="btn pri big full" data-act="finseance">Envoyer la séance au prof</button>';
  const phases=`<div class="seg big phase"><button class="chip ${ph==='piste'?'on':''}" data-ph="piste">Sur la piste</button><button class="chip ${ph==='fin'?'on':''}" data-ph="fin">Fin de séance · 5 min</button></div>`;
  if(d.st==='abs')return head+`<section class="card"><h3>${esc(run.prenom)} est absent(e) à cette séance</h3><p class="muted">Rien à remplir. La séance ne compte pas dans ses projets tenus. Le QR de fin de séance le signale au prof.</p></section>`+qrBtn;
  if(d.st==='bl')return head+`<section class="card"><h3>${esc(run.prenom)} ne ${isM(run)?'marche':'court'} pas aujourd’hui</h3>${AVT('blesse',isM(run)?'Tu ne marches pas, mais tu restes coach de ton binôme.':'Tu ne cours pas, mais tu restes coach de ton binôme.')}<p class="muted">Blessé ou dispensé : la séance ne compte pas dans mes projets tenus.</p>
   <label>Ce qui m’empêche de courir ${txt('mot',d)}</label><p class="small"><b>Aujourd’hui, tu restes coach.</b> En fin de séance, ouvre la séance de ton binôme (son prénom en haut) et remplis la carte « Tu es le coach de… ».</p></section>`+qrBtn;
  const blocs=s.blocks.map(bk).filter(B=>phaseOf(B)===ph);
  /* S3, T3, T4 : la carte des objectifs reste ouverte EN HAUT de la séance. */
  const calcAvant=!M&&OBJ_OUVERTS.includes(s.id)&&vma;
  const pres1F=!V.presOpen&&b.runners.length>1&&!co.need&&co.n;
  if(ph==='fin')return (pres1F?head.replace(presView(b,s.id),presUne(b,s.id,run,co)):head)+phases+`<p class="small finl"><b>Après les étirements :</b> chacun son bilan, puis le binôme envoie.</p>
  ${stepsBar(s,d)}${afPlace(s,d,run)}${blocs.map(B=>stepWrap(withHelp(avecExpl(blockView(B,s,run,d,vma),B,s,run,d,vma),B[0],B,s),B,s,d)).join('')}
  ${stepWrap(withHelp(bilanView(s,run,d,t,n,vma),'bilan',[],s),['bilan'],s,d)}`+qrBtn;
  const obj=M?'':objCard(s,run,d,vMes,vma);
  /* v6.34 : présence et coach sur une seule ligne repliée quand tout est normal */
  const pres1=!V.presOpen&&!co.need&&co.n;
  const ligneCoach=`<div class="coachline mini ${co.need?'warn':''}"><span>Coach ${deP(run.prenom)} : <b>${co.n?esc(co.n):'à choisir'}</b>${co.rep?` <span class="tag">remplaçant · ${esc(WHY_TXT[co.why]||'')}</span>`:''}</span>
   <button class="lnk small" data-act="chcoach">${co.rep?'modifier le coach':'changer de coach'}</button></div>`;
  return (pres1?head.replace(presView(b,s.id),presUne(b,s.id,run,co)):head+ligneCoach)+`
  ${co.need?'<p class="warn small center">Ton coach habituel est absent : choisis un coach remplaçant avant de courir.</p>':''}
  ${objRecu(b,ri,s)}
  ${d.ad?`<section class="card thin adapt"><p><b>Pratique adaptée</b> (avis médical, asthme, reprise…) : tu peux alterner course et marche, par exemple 1’ de course et 30" de marche. Ton but : la régularité, pas la distance. Tolérances élargies : 3’ à 20 m, 1’30 en zone 2, temps à 4 s.</p></section>`:''}
  ${M?SECU_M:''}
  ${calcAvant?obj:''}
  ${stepsBar(s,d)}${afPlace(s,d,run)}
  ${blocs.map(B=>{const ens=ENSEMBLE.includes(B[0])&&b.runners.length>1;const bin=BINOME.includes(B[0])&&b.runners.length>1;
    const h=ens?ensembleView(B,s,b):bin?withHelp(avecExpl(blockView(B,s,b.runners[0],sd(b.runners[0],s.id),vma),B,s,b.runners[0],sd(b.runners[0],s.id),vma),B[0],B,s).replace(/data-(p|stp|set|tog)="/g,'data-rn="0" data-bin="1" data-$1="'):withHelp(avecExpl(blockView(B,s,run,d,vma),B,s,run,d,vma),B[0],B,s);return stepWrap(decorate(h,B,s,d,b,ri,ens),B,s,d)}).join('')}
  ${b.runners.length>1?`<style>body{background:var(--run-${COUL[ri]||'a'})!important}</style>`:''}
  ${M?`<div class="vmaline"><span>Ma vitesse de marche : <b>${vma?fV(vma)+' km/h':'à mesurer en '+(s.id[0]==='t'?'T1':'S1')}</b></span></div>`:!vma?'':`<div class="vmaline"><span>${s.id[0]==='s'?'Ma vitesse sur 3’':'VMA utilisée'} : <b>${vma?fV(vma)+' km/h':'à mesurer en '+(s.id[0]==='t'?'T2':'S1')}</b>${s.id[0]==='s'&&vma?' <span class="muted">· VMA estimée '+fV(vma*VMA_3)+'</span>':''}</span><button class="btn sm" data-act="calc">🧮 Calculer</button></div>`}
  ${calcAvant?'':obj}
  ${(x=>x?`<div class="vmaline"><span>📏 Distance de la séance : <b>${x} m</b> <span class="muted">(échauffement compris)</span></span></div>`:'')(distSeance(run,s.id))}
  <button class="btn big full" data-ph="fin">Fin de séance : bilan et envoi →</button>`;
}
/* ---------- séance découpée en étapes ---------- */
const RESULT=['ec2','afl1','afl1T','vup','mnote'];
const STEP_KEY={al4:'al',ct:'ct',grp:'grp',i36:'i36',i36m:'i36',ra:'ra',ra2:'ra2',m130:'m130',warm:'wc',warmT:'wc',pf:'pf',pfT:'pf',situe:'situe',at:'at',pe:'pe',rel5:'rlt',tours:'tr',t3624:'ts',rt:'rt',i112:'c112',rep:'rep',mine:'mi',real8:'r8',pfin:'pfin',mwarm:'mw',mtech:'mt',mall:'ma',mall2:'ma2',mgam:'mg',mat:'mat',mfr:'mf',mpf:'pf',mpe:'pe'};
function filled(x){if(x==null||x==='')return false;if(Array.isArray(x))return x.some(filled);if(typeof x==='object')return Object.keys(x).some(k=>filled(x[k]));return true}
function stepDone(B,d){const [ty,a1]=B;if((d.np||[]).includes(npKey(B)))return true;
  if(ty==='t3m')return c3dist(d.t3m)!=null;if(ty==='ann')return num(d.ann)!=null;
  if(ty==='m3')return m3dist(d[a1])!=null;if(ty==='m1000')return parseT(d[a1]&&d[a1].t)!=null;if(ty==='mpause')return filled(d[a1]);
  if(ty==='bilan')return filled(getPath(d,'bl.rpe'))&&filled(getPath(d,'bl.nx'))&&(filled(getPath(d,'bl.cr'))||filled(getPath(d,'bl.con'))||filled(getPath(d,'bl.pfc'))||filled(getPath(d,'bl.ret')))
  if(ty==='c3')return c3dist(d[a1])!=null;if(ty==='p130')return num(d[a1]&&d[a1].ec)!=null;if(ty==='c500')return parseT(d[a1]&&d[a1].t)!=null;
  if(ty==='txt'||ty==='ser'||ty==='entre')return filled(d[a1]);if(ty==='warm'||ty==='warmT')return filled(d.wc)||filled(d.warm);return filled(getPath(d,STEP_KEY[ty]||ty))}
/* 25/12/2026 : étape commencée mais pas finie (2 courses notées sur 6, test en cours…). Tant qu'elle est ouverte : ni ✓, ni
   « Toutes les étapes sont remplies : passe au bilan » (avant, ce message arrivait dès la 1re course de la dernière série). */
function enCours(B,d){const [ty,a1,a2,a3]=B;if((d.np||[]).includes(npKey(B)))return false;
  const [k,n,c]=ty==='ser'?[a1,a3.length]:ty==='i112'?['c112',a2]:ty==='i36m'?['i36',a1.reduce((x,r)=>x+r[1],0)]:({t3624:['ts',10],rt:['rt',10],tours:['tr',4,'t'],al4:['al',3,'re'],ct:['ct',2,'r']})[ty]||[];
  if(!k)return false;const x=d[k]||[];let m=0;for(let i=0;i<n;i++)if(filled(c?(x[i]||{})[c]:x[i]))m++;return m>0&&m<n}
/* deux temps : sur la piste (le coach note l'essentiel, quelques secondes par course) et en fin de séance (réflexion, bilan) */
const FIN=['txt','pf','pfT','situe','rep','pe','pfin','afl1','afl1T','ec2','vup','mnote','mpf','mpe'];
const phaseOf=B=>FIN.includes(B[0])?'fin':'piste';
function stepList(s,ph){ph=ph||(V.ph==='fin'?'fin':'piste');const L=s.blocks.map(bk).filter(B=>!RESULT.includes(B[0])&&phaseOf(B)===ph);return ph==='fin'?L.concat([['bilan']]):L}
const oneMode=()=>DB.opts.one!=null?DB.opts.one:window.innerWidth<600;
/* v1.6 : ligne « ▶ À faire » (module commun eps-cours.js) — première étape non remplie ; le titre est lu dans sa carte après l'affichage */
function afPlace(s,d,run){if(!window.EPSCours)return '';const L=stepList(s),i=L.findIndex(B=>!stepDone(B,d));
  if(i<0&&L.some((B,k)=>enCours(B,d)&&(!oneMode()||k===(V.cur||0))))return '';
  if(i<0)return EPSCours.aFaire(run.prenom,V.ph==='fin'?'tout est rempli : touche « Envoyer la séance au prof » en bas':'piste terminée : passe à « Fin de séance · 5 min »');
  if(oneMode()&&i===(V.cur||0))return '';   /* 25/12/2026 : l'étape à faire est déjà affichée juste en dessous */
  return EPSCours.aFaire(run.prenom,'Étape '+(i+1)).replace('<p class="epsc-afaire"','<p class="epsc-afaire" id="epsc-af" data-i="'+i+'"')}
function afMaj(){const p=document.getElementById('epsc-af');if(!p)return;const i=p.dataset.i,st=document.getElementById('st-'+i);let t='';
  if(st){const h=st.querySelector('h3')||st.querySelector('.pliet');if(h){const c=h.cloneNode(true);c.querySelectorAll('.stepn,.who,.stepok').forEach(z=>z.remove());t=c.textContent.replace(/\s+/g,' ').trim()}}
  if(t){const b=p.querySelector('b');p.textContent='';if(b)p.appendChild(b);p.append(' Étape '+(+i+1)+' · '+t)}}
function stepsBar(s,d){const L=stepList(s);const one=oneMode();if(V.cur==null||V.cur>=L.length)V.cur=0;const fait=(B,i)=>stepDone(B,d)&&!(enCours(B,d)&&(!one||i===V.cur)),n=L.filter(fait).length;
  /* charte (03/12/2026) : barre compacte, une rangée de 36 px : fait = vert ✓, en cours = bleu nuit + titre, à faire = blanc */
  const cur=one?V.cur:L.findIndex((B,i)=>!fait(B,i));
  const it=(B,i)=>{const ok=fait(B,i),c=i===cur,cl='sb2-c'+(ok?' ok':'')+(c?' cur':''),lab='Étape '+(i+1)+(ok?' (remplie)':'');
    const h=c?`<span class="sb2-n">${ok?'✓':i+1}</span><span class="sb2-t" data-sbt="${i}">Étape ${i+1}</span>`:(ok?'✓':String(i+1));
    return one?`<button type="button" class="${cl}" data-cur="${i}" aria-label="${lab}">${h}</button>`:`<a href="#st-${i}" class="${cl}" aria-label="${lab}">${h}</a>`};
  return `<nav class="steps sb2" aria-label="Étapes de la séance : ${n} sur ${L.length} remplies"><div class="sbar2">${L.map(it).join('')}<button type="button" class="sb2-mode" data-act="onetog" aria-label="${one?'Tout afficher':'Une étape à la fois'}">${one?'Tout':'1 à 1'}</button></div>${n===L.length&&L.length?`<p class="sb2-fin">✓ ${V.ph==='fin'?'Toutes les étapes sont remplies : envoie la séance au prof':'Toutes les étapes sont remplies : passe au bilan'}</p>`:''}</nav>`}
/* titre de l'étape en cours dans la barre, lu dans la carte de l'étape (après l'affichage) */
function sbarTitres(){document.querySelectorAll('[data-sbt]').forEach(x=>{const st=document.getElementById('st-'+x.dataset.sbt);if(!st)return;const h=st.querySelector('h3')||st.querySelector('.pliet');if(!h)return;const c=h.cloneNode(true);c.querySelectorAll('.stepn,.who,.stepok').forEach(z=>z.remove());const t=c.textContent.replace(/\s+/g,' ').trim();if(t)x.textContent=t})}
/* v4.3 : plot d'arrêt du 1'30 choisi par numéro (1 plot = 10 m) ; la valeur gardée reste en mètres */
function plotsM(path,val){const v=num(val);const L=['<option value=""'+(v==null?' selected':'')+'>plot ?</option>'];for(let k=0;k<=19;k++)L.push(`<option value="${k*10}"${v!=null&&Math.abs(v-k*10)<1?' selected':''}>plot ${k} (${k*10} m)</option>`);
  return `<select class="in plotsel" data-p="${path}" data-rr="1" aria-label="Plot au sifflet">${L.join('')}</select>`}
/* v2.1 : plot atteint au 36"/24" choisi dans une liste (12 à 25 par 0,5 ; de 6 à 11,5 : groupe « moins de 12 » en bas de liste) */
function plotSel(path,val){const v=num(val),o=x=>{const t=String(x).replace('.',',');return `<option value="${t}"${v!=null&&Math.abs(v-x)<0.01?' selected':''}>${t}</option>`};
  /* v4.3 : de 6 à 25 dans l'ordre ; « plot ? » est placé juste avant 12 pour que la liste s'ouvre au milieu */
  const L=[];for(let x=6;x<=25;x+=0.5){if(x===12)L.push(`<option value=""${v==null?' selected':''}>plot ?</option>`);L.push(o(x))}
  return `<select class="in plotsel" data-p="${path}" data-rr="1" aria-label="Plot atteint">${L.join('')}</select>`}
function stepWrap(html,B,s,d){if(RESULT.includes(B[0]))return html;const L=stepList(s);const i=L.findIndex(x=>x===B||(x[0]===B[0]&&x[1]===B[1]));if(i<0)return html;const ok=stepDone(B,d)&&!enCours(B,d);
  /* v2.0 : le numéro reste toujours visible (vert + ✓ quand l'étape est remplie) ; les numéros écrits en dur dans les titres sont retirés */
  const k0=npKey(B),plie=(d.pl||[]).includes(k0)||((d.np||[]).includes(k0)&&!(d.npo||[]).includes(k0));
  let h=html.replace(/(<h3>)\s*\d+\s*·\s*/,'$1').replace('<section class="card','<section id="st-'+i+'" class="step '+(ok||plie?'done ':'')+'card').replace('<h3>','<h3><span class="stepn">'+(i+1)+(ok||plie?'<i class="stepok">✓</i>':'')+'</span>');
  if(!oneMode()){
    if(plie){/* étape terminée : repliée en une ligne (numéro, titre, résultat clé) ; toucher la ligne la rouvre */
      const t=(h.match(/<h3>([\s\S]*?)<\/h3>/)||['',''])[1].replace(/<span class="stepn">[\s\S]*?<\/span>/,'').replace(/<span class="who"[\s\S]*?<\/span>/g,'').replace(/<[^>]+>/g,'').trim();
      const o=h.match(/<div class="out hi"><span>[\s\S]*?<\/span><b>([\s\S]*?)<\/b>/)||h.match(/<div class="out[^"]*"><span>[\s\S]*?<\/span><b>([\s\S]*?)<\/b>/);
      const res=(d.np||[]).includes(k0)?'non réalisé':o&&o[1]&&o[1].replace(/<[^>]+>/g,'').trim()!=='–'?o[1].replace(/<[^>]+>/g,'').trim():'';
      return `<section id="st-${i}" class="step done card plie"><button type="button" class="pliel" data-deplie="${esc(k0)}" aria-label="Rouvrir l’étape ${i+1}"><span class="stepn">${i+1}<i class="stepok">✓</i></span><span class="pliet">${esc(t)}</span>${res?`<b class="plier">${esc(res)}</b>`:''}<span class="pliee" aria-hidden="true">✎</span></button></section>`}
    const kk=h.lastIndexOf('</section>');
    h=h.slice(0,kk)+`<button type="button" class="btn pri fini" data-plie="${esc(k0)}">✓ Étape ${i+1} terminée</button>`+h.slice(kk)}
  if(oneMode()){if(i!==V.cur)return h.replace('<section ','<section hidden ');const k=h.lastIndexOf('</section>');
    h=h.slice(0,k)+`<div class="stepnav">${i>0?`<button class="btn" data-cur="${i-1}">‹ Étape ${i}</button>`:'<span></span>'}${i<L.length-1?`<button class="btn pri" data-cur="${i+1}">Étape ${i+2} ›</button>`:''}</div>`+h.slice(k)}
  return h}
function coachModal(){
  const b=curBin(),ri=V.ri||0,run=b.runners[ri],d=sd(run,V.sid);const cx=d.cx||{};
  const mine=new Set(b.runners.map(r=>norm(r.full)));const known=((b.cfg&&b.cfg.eleves)||[]).filter(x=>!mine.has(norm(x))).map(x=>nomCourt(x,(b.cfg&&b.cfg.eleves)||[]).replace(/^([^ ]+)$/,(m)=>m+' '+nomDe(x).charAt(0)+'.'));
  modal(`<h2>Coach remplaçant pour ${esc(run.prenom)}</h2><p class="muted small">À utiliser seulement si ton coach habituel est absent, blessé ou dispensé. Le prof le verra dans ton envoi.</p>
   <label>Prénom et nom du coach (la liste distingue les homonymes)<input class="in" id="cxn" list="cxl" value="${esc(cx.n||'')}" autocomplete="off" style="max-width:none"></label>
   <datalist id="cxl">${known.map(k=>`<option value="${esc(k)}">`).join('')}</datalist>
   <p class="small"><b>Pourquoi ?</b></p><div class="seg" id="cxw">${[['abs','coach absent'],['bl','coach blessé ou dispensé'],['autre','autre raison']].map(o=>`<button class="chip ${(cx.why||'abs')===o[0]?'on':''}" data-cxw="${o[0]}">${o[1]}</button>`).join('')}</div>
   <div class="row wrap"><button class="btn pri" data-act="cxok">Valider</button>${cx.n?'<button class="btn ghost" data-act="cxdel">Revenir au coach habituel</button>':''}<button class="btn" data-act="closem">Annuler</button></div>`);
}

/* ---------- 25/12/2026 : récupération de l'épreuve, comptée pour CHAQUE coureur depuis sa propre arrivée ----------
   séance → {course à venir : [course d'avant, récupération en secondes]}. L'heure d'arrivée (h) est posée par le chrono en direct,
   sinon à la première saisie du temps ; elle reste sur le téléphone (slimSeance l'enlève du QR). Marche : pas de minuteur, les
   1000 m durent trop longtemps pour que les 10’ tiennent dans l'heure. */
const REPOS={s6:{p:['c3',600]},s7:{p:['c3',600]},s8:{p:['c3',600]},t6:{k2:['k1',600],p:['k2',600]},t7:{e2:['e1',600],p:['e2',600]},t9:{e2:['e1',600],p:['e2',600]}};
const couru=(d,k)=>{const c=d&&d[k];if(!c)return false;return k==='p'?num(c.ec)!=null:k==='c3'?c3dist(c)!=null:parseT(c.t)!=null};
const courseApres=(s,b)=>{const L=s.blocks.map(bk),i=L.findIndex(x=>x[0]===b[0]&&x[1]===b[1]),n=L.slice(i+1).find(x=>['c500','p130','c3'].includes(x[0]));return n?n[1]:null};
/* fin de récupération d'un coureur avant la course « cible » (ms), ou null : pas de récupération comptée, course déjà faite, ou plus de 45 min */
function finRepos(run,sid,cible){const R0=(REPOS[sid]||{})[cible],d=(run.seances||{})[sid];if(!R0||!d||d.st||isM(run))return null;
  const h=num((d[R0[0]]||{}).h);if(!h||!couru(d,R0[0])||couru(d,cible)||Date.now()-h>2700e3)return null;return h+R0[1]*1000}
function reposView(s,cible,qui){if(!cible||!(REPOS[s.id]||{})[cible])return '';const b=curBin();
  const L=b.runners.map((r,i)=>[r,i,finRepos(r,s.id,cible)]).filter(([,i,f])=>f&&(!qui||qui.includes(i)));
  return L.length?`<div class="repos">${L.map(([r,,f])=>`<p class="repos-l" data-repos="${f}" data-qui="${esc(r.prenom)}"><span></span><b></b></p>`).join('')}</div>`:''}
/* pose (ou efface) l'heure d'arrivée d'une course suivie d'une récupération comptée */
function marqueArr(sid,d,k,ts){if(!Object.values(REPOS[sid]||{}).some(x=>x[0]===k)||!d||!d[k])return;
  if(!couru(d,k)){delete d[k].h;return}if(ts)d[k].h=Math.round(ts);else if(!d[k].h)d[k].h=Date.now()}

/* ---------- champs de saisie : pas à pas (+/−) plutôt que clavier ---------- */
const txt=(path,d,ph)=>`<textarea class="in" data-p="${path}" rows="2" placeholder="${esc(ph||'')}">${esc(getPath(d,path)||'')}</textarea>`;
const segv=(path,d,opts)=>{const v=getPath(d,path);return `<div class="seg">${opts.map(o=>`<button class="chip ${String(v)===String(o[0])?'on':''}" data-set="${path}" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>`};
const out=(lab,val,cls)=>val==='?'?'':`<div class="out ${cls||''}"><span>${lab}</span><b>${val}</b></div>`;
const okb=ok=>ok==null?'':ok?'<span class="ok">✓ tenu</span>':'<span class="ko">✗</span>';
/* Qui remplit la case : C = le binôme note pendant la course ; R = je note moi-même ; CR = les deux */
const who=w=>`<span class="who" data-who="${w}">${w==='C'?'📋 Le binôme note':w==='R'?'✍ Je note':'📋✍ On note à deux'}</span>`;
const sbOpt=o=>esc(JSON.stringify({mn:o.min,mx:o.max,s0:o.start}));
/* nombre : − [case] + ; la case reste modifiable au clavier */
function stp(path,d,o){o=o||{};const v=getPath(d,path),st=o.step||1;const w=o.chk?o.chk(num(v)):'';
  return `<span class="stp"><button type="button" class="sb" data-stp="${path}" data-dl="${-st}" data-o="${sbOpt(o)}" aria-label="moins">−</button><input class="in ${o.cls||''}" data-p="${path}" inputmode="decimal" value="${v==null?'':esc(v)}" placeholder="${esc(o.ph||'')}"><button type="button" class="sb" data-stp="${path}" data-dl="${st}" data-o="${sbOpt(o)}" aria-label="plus">+</button></span>${w?`<span class="vw">⚠ ${w}</span>`:''}`}
/* temps : −5 −1 [1’52] +1 +5 (on peut aussi taper 1,52 ou 112 au clavier numérique) */
function tstp(path,d,o){o=o||{};const v=getPath(d,path);const w=o.chk?o.chk(parseT(v)):'';const b=(dl,l)=>o.peu&&Math.abs(dl)>1?'':`<button type="button" class="sb ${Math.abs(dl)>1?'s5':''}" data-stp="${path}" data-tm="1" data-dl="${dl}" data-o="${sbOpt(o)}">${l}</button>`;
  return `<span class="stp tm">${b(-5,'−5')}${b(-1,'−1')}<input class="in" data-p="${path}" inputmode="decimal" value="${v==null?'':esc(v)}" placeholder="${esc(o.ph||'')}">${b(1,'+1')}${b(5,'+5')}</span>${w?`<span class="vw">⚠ ${w}</span>`:''}`}
/* contrôles de vraisemblance */
/* v6.17 : le 3’ se compte avec « Compter en direct ». Les cases tours / plots n'apparaissent qu'en cas de besoin :
   saisie à corriger (valeur impossible, mi-course manquante, distance inhabituelle), ancienne saisie à la main, ou bouton « Corriger à la main ». */
const MANU=new Set();
function c3manuel(c,dd,a1){if(MANU.has(a1))return true;if(!c)return false;const has=k=>num(c[k])!=null;
  if(!has('ft')&&!has('mt'))return false;            /* rien encore : seul le comptage en direct */
  if(!c.lt)return true;                               /* saisi à la main avant : on garde les cases */
  if(!has('mt')||!has('mp')||!has('fp'))return true;  /* mi-course ou plot manquant */
  return !!(CHK.tours(num(c.mt))||CHK.tours(num(c.ft))||CHK.plot(num(c.mp))||CHK.plot(num(c.fp))||(dd!=null&&CHK.d3(dd)))}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-manu]');if(!b)return;e.preventDefault();MANU.add(b.dataset.manu);keepScroll(render)});
const CHK={
 tours:x=>x!=null&&x>9?'plus de 9 tours en 3’ ? Vérifie.':'',
 plot:x=>x!=null&&(x<0||x>199)?'le plot se compte de 0 à 190 m depuis la ligne.':'',
 d3:x=>x!=null&&(x<300||x>1100)?'distance de 3’ inhabituelle (300 à 1 100 m).':'',
 proj:x=>x!=null&&(x<150||x>600)?'projet inhabituel (150 à 600 m).':'',
 mg:x=>x!=null&&x>60?'plus de 60 m de la ligne ? Vérifie ou revois ton projet.':'',
 fc:x=>x!=null&&(x<80||x>230)?'FC entre 80 et 230 /min : recompte (15" × 4).':'',
 t500:x=>x!=null&&(x<75||x>270)?'500 m entre 1’15 et 4’30 attendu : vérifie.':'',
 gp:x=>x!=null&&(x<2||x>24)?'nombre de grands plots inhabituel.':'',
 plt:x=>x!=null&&(x<5||x>25)?'plot atteint inhabituel (5 à 25).':''
};
const near=(p,pct)=>x=>x!=null&&p&&Math.abs(x-p)>p*pct?`plus de ${R(pct*100)} % d’écart avec le prévu (${fT(p)}) : vérifie.`:'';
function blockView(b,s,run,d,vma){
  const [ty,a1,a2,a3]=b;const T=s.id[0]==='t';
  const bm=blocM(b,s,run,d,vma);if(bm!=null)return bm;
  if(ty==='al4'){const L=['Marche rapide','Footing','À fond'],S0=[5,8,12];   /* v4.3 : 3 allures */let pts=0;
    const rows=L.map((l,i)=>{const a=num(getPath(d,`al.${i}.an`)),e=num(getPath(d,`al.${i}.re`));let ok=null;if(a!=null&&e!=null){const df=Math.abs(a-e);ok=df<=1;pts+=df===0?3:df<=1?1:0}
      return `<div class="srow"><b class="sl">${l} ${okb(ok)}</b><label>Annonce ${stp(`al.${i}.an`,d,{step:0.5,min:0,max:30,start:S0[i]})}</label><label>Réalisés ${stp(`al.${i}.re`,d,{step:0.5,min:0,max:30,start:a!=null?a:S0[i],chk:CHK.gp})}</label><label>♥ /min ${stp(`al.${i}.fc`,d,{step:4,min:40,max:240,start:120,chk:CHK.fc})}</label></div>`}).join('');
    return `<section class="card"><h3>1 · Jeu des 3 allures ${who('CR')}</h3><p class="small">⏱ Entre deux allures : <b>1’30</b> de marche (prends ton pouls).</p><p class="muted small">3 min par allure : marche rapide, footing, à fond. J’annonce mes grands plots jaunes, le coach compte. Grands plots en 3’ = ma vitesse en km/h. Annonce juste = 3 pts, à 1 plot = 1 pt.</p>
     ${rows}<div class="outs">${out('Points du défi',pts+' pts')}${out('Ma vitesse sur 3’ (provisoire)',vma?fV(vma)+' km/h':'–','hi')}</div></section>`}
  if(ty==='ct'){let pts=0;const rows=[0,1].map(i=>{const c=num(getPath(d,`ct.${i}.c`)),r=num(getPath(d,`ct.${i}.r`));let ok=null;if(c!=null&&r!=null){ok=c===r;pts+=ok?5:Math.abs(c-r)<=1?2:0}
      return `<div class="srow"><b class="sl">Manche ${i+1} ${okb(ok)}</b><label>Contrat (tours) ${stp(`ct.${i}.c`,d,{min:0,max:40,start:10})}</label><label>Réalisés ${stp(`ct.${i}.r`,d,{min:0,max:40,start:c!=null?c:10})}</label></div>`}).join('');
    return `<section class="card"><h3>2 · Contrat de tours : 2 × 6 min ${who('C')}</h3><p class="small">⏱ Entre les 2 manches : <b>3’</b> (trotte lentement, puis marche).</p>${rows}${out('Points du contrat',pts+' pts')}</section>`}
  if(ty==='grp')return `<section class="card"><h3>3 · Mon groupe de vitesse ${who('R')}</h3>${segv('grp',d,[['G1','G1'],['G2','G2'],['G3','G3'],['G4','G4']])}<p class="muted small">Ouvre « Mes cibles » : elles sont calculées avec ta VMA de travail.</p></section>`;
  if(ty==='i36'||ty==='i36m'){const plan=ty==='i36'?Array(a2).fill(a1):[].concat(...a1.map(r=>Array(r[1]).fill(r[0])));const nrep=plan.length;const reps=(d.i36||[]);const np=reps.filter(x=>x==='P').length;
    const title=ty==='i36'?`36"/36" au plot cible à ${a1} %`:'Intermittent 36"/36" : 110 % puis 120 %';
    const cibles=[...new Set(plan)].map(p=>out('Plot à '+p+' %',vma?'n° '+fP(vma*p/100):'?','hi')).join('');
    return `<section class="card"><h3>${title} ${who('C')}</h3><div class="outs">${cibles}${out('« Pile »',np+' / '+nrep)}</div>${calcLink({pct:plan[0],mode:'dur',sec:36})}
     <p class="muted small">Touche chaque répétition : T = trop tôt, P = pile au plot, L = trop tard.</p>
     <div class="reps">${plan.map((p,i)=>`<div class="rep"><span>${i+1}</span>${ty==='i36m'?`<small>${p}%</small>`:''}${['T','P','L'].map(x=>`<button class="chip sm ${reps[i]===x?'on '+x:''}" data-set="i36.${i}" data-v="${x}">${x}</button>`).join('')}</div>`).join('')}</div></section>`}
  if(ty==='ra'){const c=vma?R(vma*VMA_3*0.7*2)/2:null;return `<section class="card"><h3>Récupération active 3’ à 70 % de ta VMA estimée ${who('C')}</h3><div class="outs">${out('Grands plots à réaliser',c!=null?fP(c):'?','hi')}</div>${calcLink({pct:70,mode:'dur',sec:180})}
    <label>Grands plots réalisés ${stp('ra',d,{step:0.5,min:0,max:25,start:c||8,chk:x=>x!=null&&vma&&x>vma?'plus vite que ta VMA en récupération ? Vérifie.':''})}</label></section>`}
  if(ty==='m130'){const m=d.m130||{};const dd=tp(m.t,m.p),F=run.sexe==='F';
    return `<section class="card"><h3>1’30 mesurée · très rapide ${who('C')}</h3>
     <p class="small"><b>Le coureur</b> : cours <b>1’30 le plus vite possible</b>, sans t’arrêter, pour faire ta plus grande distance.<br><b>Le coach</b> : compte les <b>tours</b> complets, puis note le <b>plot</b> où le coureur est au coup de sifflet (un plot tous les 10 m depuis la ligne).</p>
     <button class="btn live" data-live="dur|m130">⏱ Compter en direct</button>
     <div class="row wrap"><label>Tours complets ${stp('m130.t',d,{min:0,max:9,start:1})}</label><label>Plot au sifflet ${plotsM('m130.p',m.p)}</label></div>
     <div class="outs">${out('Distance',fM(dd),'hi')}${out('Vitesse (distance ÷ 25)',dd?fV(dd/25)+' km/h':'–')}${out('Note /4',dd?noteS(F?'F130':'G130',dd):'–')}</div>
     <p class="small">Mon projet pour la S3 = cette distance, à 10 m près.</p></section>`}
  if(ty==='c3'){const c=d[a1]||{};const dd=c3dist(c),h=c3half(c),rg=c3reg(c),v=num(c.v),pf=projetFinal(run,s.id,a1);const sug=pf||(vma?(a1==='c3'?vise3(s,vma):R(dist(180,vma)/10)*10):null);
    const sans=v==null&&sug!=null,att=!MAINP&&sans&&!['mt','mp','ft','fp'].some(k=>num(c[k])!=null);   /* sans : projet pas validé ; att : la course attend (jamais pour le prof qui note après coup, MAINP) */
    return `<section class="card"><h3>${esc(a2)} ${who('CR')}</h3>
     <label>Distance visée (m) ${stp(a1+'.v',d,{step:10,min:200,max:1200,start:sug||600,ph:sug?String(sug):'',chk:CHK.d3})}</label>
     ${sans?jeVise(a1+'.v',sug,sug+' m',att?'Le comptage des tours s’affiche ensuite.':'Sans projet, ce 3’ ne compte pas comme tenu.',pf,s.id)+(att?'</section>':''):''}
     ${att?'':`${v!=null&&vma&&!ambition('c3',Object.assign({},d,{_v:vma}),a1)?`<p class="vw">⚠ Projet prudent : il ne comptera pas comme tenu. Vise au moins ${Math.ceil(AMB*dist(180,vma)/10)*10} m (95 % de ta vitesse sur 3’).</p>`:''}${pronoField(s,b,d)}
     <button class="btn live" data-live="dur|${a1}">⏱ Compter en direct (tours, bip à 1’30 et 3’)</button>
     ${c3manuel(c,dd,a1)?`<div class="row wrap"><label>Mi-course 1’30 : tours ${stp(a1+'.mt',d,{min:0,max:9,start:1,chk:CHK.tours})}</label><label>+ plot (m) ${stp(a1+'.mp',d,{step:10,min:0,max:190,start:100,chk:CHK.plot})}</label></div>
     <div class="row wrap"><label>Arrivée 3’ : tours ${stp(a1+'.ft',d,{min:0,max:9,start:num(c.mt)!=null?num(c.mt)*2:2,chk:CHK.tours})}</label><label>+ plot (m) ${stp(a1+'.fp',d,{step:10,min:0,max:190,start:100,chk:CHK.plot})}</label></div>`
     :`<button type="button" class="lien small" data-manu="${a1}">✏️ Corriger à la main (tours et plots)</button>`}
     ${dd!=null&&CHK.d3(dd)?`<p class="vw">⚠ ${CHK.d3(dd)}</p>`:''}
     <div class="outs">${out('Distance réalisée',fM(dd),'hi')}${out('Mi-course',fM(h))}${out('2e moitié − 1re',rg==null?'–':(rg>=0?'+':'')+R(rg)+' m '+(rg>=-5?'✓ régulier':'✗ (−5 m au plus)'))}${out('Projet',v!=null&&dd!=null?(Math.abs(dd-v)<=(d.ad?20:10)?(vma&&!ambition('c3',Object.assign({},d,{_v:vma}),a1)?'tenu, mais trop prudent : ne compte pas':'✓ tenu'):'✗ écart '+R(dd-v)+' m'):'–')}</div>
     ${lapChart(c.lt)}</section>`}`}
  if(ty==='ec2'){const a=c3dist(d.c3),c=c3dist(d.c3b);const e=a!=null&&c!=null?Math.abs(a-c):null;
    return `<section class="card thin">${out('Écart entre les deux 3’ (objectif : 20 m au plus)',e==null?'–':R(e)+' m '+(e<=20?'✓':'✗'),'hi')}</section>`}
  if(ty==='p130'){const p=d[a1]||{};const e=num(p.ec),z=T?zoneT(e):zoneS(e),real=p130real(p);
    const prev=lastReal(run,s.id),k=p130Pct(s.id),kA=T?P130T:1,pf=projetFinal(run,s.id,a1);const sug=vma?R(dist(90,vma*k)/5)*5:null,vis=pf||(prev?R(prev/5)*5:sug);const base=prev||(vma?dist(90,vma*kA):null);const mini=base?Math.ceil(AMB*base/5)*5:null;
    const sans=num(p.proj)==null&&vis!=null,att=!MAINP&&sans&&!p.sd&&num(p.mg)==null;
    const prud=num(p.proj)!=null&&!ambition('p130',Object.assign({},d,{_v:vma,_ref:prev}),a1,kA);
    return `<section class="card"><h3>${esc(a2)} ${who('CR')}</h3>
     ${verrou(s,e)&&num(p.proj)!=null?projFixe('Mon projet de distance',num(p.proj)+' m'):`<label>Mon projet de distance (m) ${stp(a1+'.proj',d,{step:5,min:100,max:700,start:vis||300,ph:vis?String(vis):'',chk:CHK.proj})}</label>`}
     ${sans?jeVise(a1+'.proj',vis,vis+' m',att?'L’arrivée se note ensuite.':'<b>Sans projet, ce 1’30 n’a pas de note.</b>',pf,s.id,prev?'C’est ta dernière distance, à 5 m près. ':''):''}
     ${prud?`<p class="vw">⚠ Projet prudent : il ne comptera pas comme tenu. Vise au moins ${mini} m (95 % de ${prev?'ta dernière distance':T?'ta distance à 110 % de ta VMA':'ta vitesse sur 3’'}).</p>`:''}${att?'':pronoField(s,b,d)}<p class="muted small">Je place mon plot à cette distance <b>avant</b> la ligne d’arrivée.${prev?'':calcLink({pct:R(k*100),mode:'dur',sec:90})}</p>
     ${att?'':`<p class="small"><b>Au coup de sifflet, j’étais :</b></p>${segv(a1+'.sd',d,[['av','avant la ligne'],['ap','après la ligne']])}
     <label>à combien de mètres de la ligne ? ${stp(a1+'.mg',d,{step:5,min:0,max:200,start:5,chk:CHK.mg})}</label><p class="muted small">Entre deux plots : le plus loin de la ligne.</p>
     ${e!=null&&Math.abs(e)>15?`<div class="horsz"><p class="small"><b>Hors zone :</b> note la distance que tu as <b>réellement</b> parcourue (tours × 200 m + plot d’arrêt). Elle sert de départ à ton prochain projet.</p><label>Distance réellement parcourue (m) ${stp(a1+'.dr',d,{step:5,min:50,max:900,start:R(num(p.proj)+e)||300,ph:String(R(num(p.proj)+e)||'')})}</label></div>`:''}
     <div class="outs">${out('Zone',z?z[1]+(T?' · '+ptsFr(z[0]):''):'–','hi')}${out('Distance réalisée',fM(real))}${out('Projet',sans?'non validé':z?(zTenu(z,T,d.ad)?(prud?'tenu, mais trop prudent : ne compte pas':'✓ tenu'):'✗'):'–')}</div>
     ${zstrip(T)}`}</section>`}
  if(ty==='txt')return `<section class="card"><h3>${esc(a2)} ${who('R')}</h3>${txt(a1,d)}</section>`;
  if(ty==='entre'){const e=d[a1]||{};const T=s.id[0]==='t';const q=(k,o)=>segv(a1+'.'+k,d,o);
    const tip=e.reg==='vite'?(T?'Pars 1 à 2 s plus lentement au passage du 250 m.':'Pars moins vite : vise le même plot à chaque tour.'):e.reg==='lent'?(T?'Tu peux partir un peu plus vite : vise ton temps de passage.':'Tu as de la marge : vise 10 m de plus.'):e.ress==='dur'||e.rec==='lent'?'Garde le même rythme que la course précédente, relâche les épaules, accélère seulement à la fin.':e.reg==='ok'?'Même allure que la course précédente, puis accélère progressivement dans la seconde moitié.':'';
    return `<section class="card entre"><h3>${esc(a2)} ${who('R')}</h3>${reposView(s,courseApres(s,b))}
     <p class="small"><b>Récupérer en 3 temps</b> <span class="muted">(ne t’assieds pas)</span></p>
     <ol class="small"><li><b>Marcher</b> 1 à 2 min en soufflant fort par la bouche ; je me couvre.</li><li><b>Étirements doux</b> de 6 à 8 s (mollets, arrière des cuisses), sans douleur ; quelques petites gorgées d’eau.</li><li><b>Trottiner</b> 2 min puis quelques gammes ; je relis mon projet.</li></ol>
     <p class="small"><b>✎ Ma course était…</b></p>${q('reg',[['ok','régulière'],['vite','partie trop vite'],['lent','trop prudente']])}
     <p class="small"><b>✎ Je me sentais…</b></p>${q('ress',[['aise','à l’aise'],['moyen','ça allait'],['dur','en difficulté']])}
     <p class="small"><b>✎ Je récupère…</b></p>${q('rec',[['vite','vite (souffle calme)'],['lent','lentement']])}
     ${tip?`<p class="calcsteps"><b>Pour la course suivante :</b> ${tip}</p>`:''}
     <p class="muted small">Tactique : rabats-toi au couloir 1 et ne le quitte que pour dépasser, en ligne droite ; au couloir 2, tu cours plus loin.</p></section>`}
  if(ty==='warm'||ty==='warmT'){const bin=curBin(),RS=bin.runners,dA=RS.map(r=>sd(r,V.sid));const wc=d.wc||[];const has=k=>wc.includes(k);const seul=s.id==='s8'||s.id==='t9';
    /* Échauffement commun au binôme : une coche vaut pour tous (data-all) ; seule la distance de footing est individuelle. */
    const chips=L=>`<div class="seg wc">${L.map(x=>`<button class="chip sm ${has(x[0])?'on':''}" data-tog="wc" data-all="1" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>`;
    const nS=['sg1','sg2','sg3'].filter(has).length,nR=WARM_EX[3].filter(x=>has(x[0])).length,nG=GAMMES.filter(g=>has(g[0])).length,nE=ETIR.filter(e=>has(e[0])).length,nA=WARM_EX[1].filter(x=>has(x[0])).length,nF=WARM_EX[5].filter(x=>has(x[0])).length;
    const img=f=>`<img src="img/echauffement/${f}" alt="" class="wimg">`;
    const carte=(k,f,t,lignes)=>seul?'':`<button class="wcard ${has(k)?'on':''}" data-tog="wc" data-all="1" data-v="${k}">${img(f)}<b>${esc(t)}</b>${lignes.map(l=>`<span>${esc(l)}</span>`).join('')}</button>`;
    const prem=['s1','t1'].includes(s.id);const part=(k,titre,min,fait,detail,note)=>{const ok=has(k)||fait;return `<div class="wpart${ok?' on':''}"><button type="button" class="wpart-bt" data-tog="wc" data-all="1" data-v="${k}" aria-pressed="${has(k)}"><span class="wpart-c">${ok?'✓':''}</span><span><b>${titre}</b> <span class="muted">· ${min} min</span>${note&&prem?`<br><span class="small muted">${note}</span>`:''}</span></button>
      <button type="button" class="wpart-min" data-wtim="${min*60}" aria-label="Minuteur ${min} min">⏱ ${min}′</button>
      <details class="wdet"><summary>Détail</summary>${note&&!prem?`<p class="small"><b>${note}</b></p>`:''}${detail}</details></div>`};
    /* v6.31 : la description de chaque partie n'est affichée qu'à la 1re séance ; ensuite elle est dans « Voir le détail » */
    const noms=RS.map(r=>esc(r.prenom)).join(' et ');
    /* footing en tours de piste (200 m) + quart de tour : « 4 tours et demi » = 900 m */
    const foot=RS.map((r,i)=>{const m=num(dA[i].wfoot);const t=m==null?null:m/200;const ent=t==null?null:Math.floor(t+1e-6),q=t==null?null:Math.round((t-ent)*4)/4;
      const QL={0:'+ ¼',0.25:'¼',0.5:'½',0.75:'¾'},qn=q==null?0.25:(q+0.25)%1;
      return `<div class="wfoot-l"><b>${esc(r.prenom)}</b><span class="stp"><button type="button" class="sb" data-wft="${i}" data-dl="-1" aria-label="un tour de moins">−</button><span class="in wft-n">${ent==null?'–':ent}</span><button type="button" class="sb" data-wft="${i}" data-dl="1" aria-label="un tour de plus">+</button></span><button type="button" class="chip sm wfq1${q?' on':''}" data-wfq="${i}" data-v="${qn}" aria-label="Quart de tour en plus : ${q?QL[q]:'aucun'}">${QL[q||0]}</button>${m==null?'':`<span class="small muted wfoot-m">= ${m} m</span>`}</div>`}).join('');
    return `<section class="card"><h3>1 · Notre échauffement ${who('R')}</h3>
    <p class="small"><a class="lnk small" href="fiche-echauffement-demi-fond.pdf" target="_blank" rel="noopener">📄 Fiche illustrée (PDF)</a>${seul?'':` · <span class="muted">une coche vaut pour ${RS.length>2?'tous':'les deux'}</span>`}</p>
    <div class="wtimer" id="wtimer" hidden><span class="wtimer-t" id="wtt">0:00</span><button type="button" class="chip sm" data-wta="go" id="wtgo">Démarrer</button><button type="button" class="chip sm" data-wta="m">−30 s</button><button type="button" class="chip sm" data-wta="p">+30 s</button><button type="button" class="chip sm" data-wta="x" aria-label="Fermer le minuteur">✕</button></div>
    ${part('P1','Cardio',5,nS===3,`<p class="small">${nS} / 3 signes : je passe à la suite quand les 3 sont là</p>${chips(WARM_EX[0])}`,'Footing de plus en plus vite, puis talons-fesses, montées de genoux, pas chassés')}
    <div class="wfoot"><span class="small"><b>Footing : nombre de tours (200 m)</b></span>${foot}</div>
    ${part('P2','Articulaire',2,nA===WARM_EX[1].length,`<p class="small muted">Dans cet ordre, de bas en haut.</p>${chips(WARM_EX[1])}`,'Chevilles → genoux et hanches → tronc → épaules → poignets → nuque')}
    ${part('P3','Étirements actifs-dynamiques',3,nE===4,`<p class="muted small">Chaque côté : ① j’allonge et je contracte sans bouger 4 s · ② je freine en contractant 4 s · je relâche · ③ 8 s de mouvement.</p>${seul?chips(WARM_EX[2]):`<div class="wgrid">${ETIR.map(e=>carte(e[0],e[2],e[1],['① '+e[3],'② '+e[4],'③ '+e[5]])).join('')}</div>`}`,'Mollets, ischio-jambiers, quadriceps, fléchisseurs de hanche')}
    ${part('P4','Renforcement',2,nR>=3,`<p class="small">${nR} / 3 au choix</p>${chips(WARM_EX[3])}`,'3 exercices au choix')}
    ${part('P5','Gammes',3,nG>=4,`<p class="small">${nG} / 4 au choix · 20 à 30 m, retour en trottinant</p>${seul?chips(WARM_EX[4]):`<div class="wgrid g">${GAMMES.map(g=>carte(g[0],g[2],g[1],[g[3],'✓ '+g[4]])).join('')}</div>`}`,'4 gammes au choix, 20 à 30 m')}
    ${part('P6','Fin, obligatoire',2,nF===WARM_EX[5].length,`<img src="img/echauffement/gamme-acceleration.jpg" alt="Accélération progressive sur 60 à 80 m" class="wimg wimg-acc">${chips(WARM_EX[5])}`,'3 accélérations progressives, puis 1 passage à l’allure du jour')}
    <details class="wdet"${d.wx?' open':''}><summary>✎ Autre chose ?</summary><label class="small">${txt('wx',d)}</label></details>
    ${ty==='warmT'?`<label>Ma récup entre C1 et C2 ${txt('rc',d,'ex. 2 min marche, étirements doux, 2 min trot, je bois un peu')}</label><label>Ma récup entre C2 et C3 ${txt('rc2',d)}</label>`:''}</section>`}
  if(ty==='t3m'){const c=d.t3m||{};const dd=c3dist(c);
    return `<section class="card"><h3>Test : 3’ à fond ${who('C')}</h3><p class="muted small">La plus grande distance possible en 3 min, sans t’arrêter. Le coach compte les tours et relève le plot au coup de sifflet.</p>
     <div class="row wrap"><label>Tours de 200 m ${stp('t3m.ft',d,{min:0,max:6,start:2,chk:CHK.tours})}</label><label>+ plot (m) ${stp('t3m.fp',d,{step:10,min:0,max:190,start:100,chk:CHK.plot})}</label></div>
     <div class="outs">${out('Distance',fM(dd),'hi')}${out('Ma vitesse sur 3’ (÷ 50)',dd?fV(dd/50)+' km/h':'–','hi')}${out('Ma VMA estimée (÷ 58)',dd?fV(dd/50*VMA_3)+' km/h':'–')}</div>
     <p class="muted small">La vitesse sur 3’ règle tes cibles d’épreuve (3’ au plot, 1’30). La VMA estimée règle tes récupérations et certaines séries. Sur 3 min à fond, on court plus vite que sa VMA : d’où les deux chiffres.</p></section>`}
  if(ty==='ann'){const n=num(d.ann);
    return `<section class="card"><h3>Les anneaux : 6’ de course continue ${who('C')}</h3><p class="muted small">Coupelles tous les 20 m. Le coach compte les coupelles franchies en 6 min. Allure que tu peux tenir sans t’arrêter.</p>
     <label>Coupelles franchies ${stp('ann',d,{min:0,max:120,start:50})}</label>
     <div class="outs">${out('Distance',n!=null?n*20+' m':'–','hi')}${out('Vitesse (distance ÷ 100)',n!=null?fV(n*20/100)+' km/h':'–')}</div></section>`}
  if(ty==='e130'){const e=d.e130||{};const g=(k)=>num(e[k]);const ec=(a,b)=>a!=null&&b!=null?(b-a>=0?'+':'')+R(b-a)+' m':'–';
    return `<section class="card"><h3>1’30 : j’estime ma distance ${who('CR')}</h3><p class="muted small">Après le 500 m et une récupération active. J’annonce avant de partir la distance que je pense faire à 45" et à 1’30 ; le coach relève les deux.</p>
     <div class="row wrap"><label>J’estime à 45" (m) ${stp('e130.e45',d,{step:10,min:50,max:400,start:180})}</label><label>J’estime à 1’30 (m) ${stp('e130.e90',d,{step:10,min:100,max:700,start:360})}</label></div>
     <div class="row wrap"><label>Réalisé à 45" (m) ${stp('e130.r45',d,{step:10,min:50,max:400,start:g('e45')||180})}</label><label>Réalisé à 1’30 (m) ${stp('e130.r90',d,{step:10,min:100,max:700,start:g('e90')||360})}</label></div>
     <div class="outs">${out('Écart à 45"',ec(g('e45'),g('r45')))}${out('Écart à 1’30',ec(g('e90'),g('r90')),'hi')}${out('2e moitié − 1re',g('r45')!=null&&g('r90')!=null?(x=>(x>=0?'+':'')+R(x)+' m')(g('r90')-2*g('r45')):'–')}</div></section>`}
  if(ty==='afl1'){const a=afl1(run,d);
    return `<section class="card"><h3>Ma note de course (AFL1)</h3>${a?`<div class="outs">${out('3’ /4',a.n3)}${out('1’30 /4',a.n1)}${out('Zone /3',a.z+' ('+a.zl+')')}${out('Régularité /1',a.rg)}${out('AFL1 /12',a.tot,'hi')}</div>`:'<p class="muted">Remplis les deux courses.</p>'}</section>`}
  if(ty==='afl1T'){const a=afl1T(run,d);const f=x=>x==null?'–':String(x).replace('.',',');
    return `<section class="card"><h3>Ma note de course (AFL1)</h3>${a?`<div class="outs nt6">${out('C1 · 500 m /6',f(a.n1))}${out('C2 · 500 m /6',f(a.n2))}${out('C3 · 1’30 /6',f(a.n3))}${out('Performance /6',f(a.perf))}${out('Arrivée du 1’30 /3',f(a.m1)+(a.m1!=null?ecLigne(a.e):''))}${out('Temps visés /3',f(a.m2)+(a.m2!=null?` <small>${f(a.ec)} s d’écart</small>`:''))}${out('Indice technique /6',f(a.ind))}${out('AFL1 /12',f(a.tot),'hi')}</div>${sansProjet(a)}`:'<p class="muted">Remplis les trois courses.</p>'}</section>`}
  if(ty==='pf'||ty==='pfT'){const v=d.pf||[];const O=ty==='pf'?[['dep','Départ du 3’ trop rapide'],['zone','1’30 hors zone'],['chute','Chute de vitesse']]:[['d1','1er 500 m : départ trop rapide'],['d2','2e 500 m : chute'],['z','1’30 hors zone']];
    return `<section class="card"><h3>Ce que je travaille en ${ty==='pf'?'S7':'T8'} ${who('R')}</h3><div class="seg">${O.map(o=>`<button class="chip ${v.includes(o[0])?'on':''}" data-tog="pf" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>
     ${ty==='pfT'?`<label>Pourquoi ${txt('pfw',d)}</label>`:''}</section>`}
  if(ty==='vup'){const dd=c3dist(d.c3);return `<section class="card thin">${out('Grands plots de mon 3’ = ma nouvelle VMA de travail',dd?fV(dd/50)+' km/h':'–','hi')}<p class="muted small">Elle remplace la VMA de S1 pour calculer tes cibles de S7 et S8.</p></section>`}
  if(ty==='situe')return `<section class="card"><h3>Je me situe ${who('R')}</h3>
     <p class="small"><b>AFL2 · S’entraîner</b></p>${segv('situe.a2',d,[[1,'1 · isolé'],[2,'2 · suiveur'],[3,'3 · acteur'],[4,'4 · leader']])}
     <p class="muted small">Isolé : carnet incomplet, ¼ des projets tenus. Suiveur : ⅓. Acteur : carnet complet, ⅔. Leader : carnet exact, ¾, projet anticipé et réalisé.</p>
     <p class="small"><b>AFL3 · Coach</b></p>${segv('situe.a3',d,[[1,'1 · fantôme'],[2,'2 · théorique'],[3,'3 · complice'],[4,'4 · personnel']])}
     <p class="muted small">Fantôme : peu attentif. Théorique : conseils simples. Complice : conseils pertinents pour tenir l’allure. Personnel : conseils avisés au bon moment.</p></section>`;
  if(ty==='at'){const r=(d.at&&d.at.r)||[];
    return `<section class="card"><h3>2 · Mon point faible : atelier ${who('CR')}</h3>${segv('at.ch',d,[['A','A · départ du 3’'],['B','B · 1’30 en zone'],['C','C · chute de vitesse']])}
     <div class="reps">${[0,1,2,3].map(i=>`<div class="rep"><span>${i+1}</span><button class="chip sm ${r[i]==='ok'?'on P':''}" data-set="at.r.${i}" data-v="ok">réussi</button><button class="chip sm ${r[i]==='ko'?'on L':''}" data-set="at.r.${i}" data-v="ko">raté</button></div>`).join('')}</div></section>`}
  if(ty==='pe')return `<section class="card"><h3>Mes projets pour l’évaluation ${who('R')}</h3><div class="row wrap"><label>3’ visé (m) ${stp('pe.v3',d,{step:10,min:200,max:1200,start:600,chk:CHK.d3})}</label><label>1’30 : projet (m) ${stp('pe.p',d,{step:5,min:100,max:700,start:lastReal(run,s.id)||300,chk:CHK.proj})}</label></div><label>Pourquoi ${txt('pe.why',d)}</label></section>`;
  /* ----- Terminale ----- */
  if(ty==='rel5'){const vv=parseT(d.rlv),tt=parseT(d.rlt);const ok=vv!=null&&tt!=null?Math.abs(tt-vv)<=30:null;
    return `<section class="card"><h3>1 · Relais 5 km (25 tours) à deux ${who('CR')}</h3>
     <div class="row wrap"><label>Temps visé du binôme ${tstp('rlv',d,{min:600,max:3000,start:1500,ph:'25’00'})}</label><label>Temps du binôme ${tstp('rlt',d,{min:600,max:3000,start:parseT(d.rlv)||1500})}</label></div>
     <details class="help"><summary>Mes relais (facultatif)</summary><div>${[0,1,2,3,4,5,6].map(i=>`<div class="srow"><b class="sl">Relais ${i+1}</b><label>Distance (m) ${stp(`rl.${i}.d`,d,{step:100,min:100,max:2000,start:400})}</label><label>Temps ${tstp(`rl.${i}.t`,d,{min:10,max:900,start:90})}</label></div>`).join('')}</div></details>
     <div class="outs">${out('Écart au temps visé',vv!=null&&tt!=null?(tt-vv>=0?'+':'−')+fT(Math.abs(tt-vv)):'–','hi')}${out('Vitesse moyenne',tt?fV(5000*3.6/tt)+' km/h':'–')}${out('Projet (± 30 s)',okb(ok)||'–')}</div><p class="muted small">Record cadette du 5 km : 17’32.</p></section>`}
  if(ty==='c500'){const c=d[a1]||{};const tt=parseT(c.t),pj=parseT(c.tp),ps=parseT(c.ps);const sx=run.sexe==='F'?'F':'G';const cib=vma&&a1!=='r1'?R(tSec(500,vma*P500)):null,pf=projetFinal(run,s.id,a1),sug=pf||cib;
    const sans=pj==null&&sug!=null,att=!MAINP&&sans&&tt==null&&ps==null,pas=pj?passage500(run,s.id,a1,pj):null;   /* att : projet pas encore validé */
    return `<section class="card"><h3>${esc(a2)} ${who('CR')}</h3>
     ${verrou(s,tt)&&pj!=null?projFixe('Mon temps visé',fT(pj)):`<label>Mon temps visé ${tstp(a1+'.tp',d,{min:75,max:270,start:sug||(sx==='F'?165:130),ph:sug?fT(sug):'',chk:CHK.t500})}</label>`}
     ${sans?jeVise(a1+'.tp',fT(sug),fT(sug),att?'Le chrono s’affiche ensuite.':s.eval?'<b>Sans temps visé, pas de note sur 12.</b>':'Sans projet, ce 500 m ne compte pas comme tenu.',pf,s.id):''}
     ${pj!=null&&vma&&!ambition('c500',Object.assign({},d,{_v:vma}),a1)?`<p class="vw">⚠ Projet prudent : il ne comptera pas comme tenu.${cib?` Ta cible : <b>${fT(cib)}</b> (112 % de ta VMA).`:''} Il compte à partir de ${fT(Math.floor(tSec(500,vma)/AMB))}.</p>`:''}${att?'':`${pronoField(s,b,d)}
     <p class="muted small">${pj?`Passage visé au 250 m : <b>${fT(pas)}</b> · vitesse ${fV(1800/pj)} km/h.`:'Repère : 2’00 au 500 m = 15 km/h.'}${calcLink({pct:112,mode:'dist',dist:500})}</p>
     <button class="btn live" data-live="c500|${a1}">⏱ Chronométrer en direct</button>
     <div class="row wrap"><label>Passage au 250 m ${tstp(a1+'.ps',d,{min:30,max:150,start:pas||60,chk:x=>x==null?'':x<PASS_MIN?'trop court pour 250 m : à 50 m, c’est le 1er passage. Note le 2e.':tt&&x>=tt?'le passage doit être plus court que le temps final.':''})}</label><label>Temps final ${tstp(a1+'.t',d,{min:75,max:270,start:pj||130,chk:CHK.t500})}</label></div>
     <div class="outs">${out('Temps',tt?fT(tt):'–','hi')}${out('Vitesse (1 800 ÷ temps)',tt?fV(1800/tt)+' km/h':'–')}${out('Note /6',tt?String(note500(sx,tt)).replace('.',','):'–')}${out('2e 250 − 1er',ps&&tt?((tt-ps-ps)>=0?'+':'−')+R(Math.abs(tt-ps-ps))+' s':'–')}${out(`Projet (± ${d.ad?4:2} s)`,tt!=null&&pj!=null?(Math.abs(tt-pj)<=(d.ad?4:2)?(vma&&!ambition('c500',Object.assign({},d,{_v:vma}),a1)?'tenu, mais trop prudent : ne compte pas':'✓ tenu'):'✗ écart '+(tt-pj>0?'+':'−')+R(Math.abs(tt-pj))+' s'):'–')}</div>`}</section>`}
  if(ty==='tours'){const tr=d.tr||[];const V0=[8,10,12,14];
    const rows=[0,1,2,3,4,5].map(i=>{const v=i<4?V0[i]:num(tr[i]&&tr[i].v);const pv=v?tSec(200,v):null;const t=parseT(tr[i]&&tr[i].t);const ok=t!=null&&pv?Math.abs(t-R(pv))<=(d.ad?4:2):null;
      return `<div class="srow"><b class="sl">Course ${i+1} ${okb(ok)}</b>${i<4?`<span class="pill">${v} km/h · tour en <b>${fT(pv)}</b></span>`:`<label>Vitesse choisie (km/h) ${stp(`tr.${i}.v`,d,{step:0.5,min:8,max:24,start:i===4?15:16})}</label>${pv?`<span class="pill">tour en <b>${fT(pv)}</b></span>`:''}`}
       <label>Temps réalisé ${tstp(`tr.${i}.t`,d,{min:20,max:120,start:pv?R(pv):60,chk:pv?near(pv,0.2):null})}</label></div>`}).join('');
    return `<section class="card"><h3>1 · Varier les allures et coacher ${who('C')}</h3>${rows}</section>`}
  if(ty==='t3624'||ty==='rt'){const key=ty==='t3624'?'ts':'rt';const a=d[key]||[];const vt=testVma(a);
    return `<section class="card"><h3>${ty==='rt'?'Re-test VMA 36"/24" (début de séance)':'Test VMA 36"/24" · très rapide mais régulier'} ${who('C')}</h3><p class="muted small">À chaque coup de sifflet (toutes les minutes), note le plot atteint : plot n° 12 = 12 km/h, entre deux plots = ,5. 36" à fond mais régulier, 24" de repos sur place.</p>
     <div class="reps">${[0,1,2,3,4,5,6,7,8,9].map(i=>`<div class="rep"><span>${i+1}’</span>${plotSel(`${key}.${i}`,a[i])}</div>`).join('')}</div>
     <div class="outs">${out('Minutes remplies',a.filter(x=>num(x)!=null).length+' / 10')}${out(ty==='rt'?'Ma nouvelle VMA *':'Ma VMA (somme ÷ 10) *',vt?fV(vt)+' km/h':'–','hi')}</div>
     <p class="small"><b>*</b> Attention : ce test peut avoir tendance à surestimer très légèrement la VMA.</p>
</section>`}
  if(ty==='ser'){const rows=d[a1]||[];
    /* v6.1 : séries en alternance (ex. 12 × 125 m) : chaque fraction faite change de couleur, on voit ce qu'il reste,
       et sous chaque fraction un bouton « Fait · au tour de … » passe la main au partenaire. */
    const bin=curBin(),ri=V.ri||0,M=isM(run),nx=suivant(bin,ri,s.id,M);   /* partenaire suivant qui pratique la même chose (un marcheur ne fait pas la série) */
    const ot=nx>=0?bin.runners[nx]:null,alt=!!ot&&a3.some(r=>r[2]==='alternance'),bloc=ot&&!M&&b[4]&&b[4].bloc||0,plus=new Set(a3.map(r=>r[1])).size>1;
    const fait=i=>!!(rows[i]&&rows[i].ok),   /* faite = seulement après « au tour de … » (saisir le temps ne suffit pas) */
    nf=a3.filter((r,i)=>fait(i)).length,reste=a3.length-nf,
    finis=alt&&bin.runners.every((r,j)=>{const o=(r.seances||{})[s.id]||{};return j===ri||o.st||isM(r)!==M||a3.every((x,k)=>((o[a1]||[])[k]||{}).ok)});   /* les autres ont fini leur série */
    /* 25/12/2026 : la récupération écrite entre deux courses (elle ne l'était nulle part). Temps noté → la ligne devient le bouton
       « au tour de … » ; dans un bloc (300 m, 1’, 200 m), le même coureur enchaîne et la main passe à la fin du bloc. */
    const serRecup=(r,i,note)=>{const der=i===a3.length-1,rc=r[2]||'',tx=rc==='temps de course'?(ot?'Tu récupères':'Récup : le temps d’une course'):rc?`Récup ${esc(rc)}${M?' de marche lente':''}`:'';
      if(M||!ot)return tx?`<p class="srec">⏸ ${tx}</p>`:'';
      if(bloc&&(i+1)%bloc&&!der)return `<p class="srec">⏸ ${tx}, puis tu repars</p>`;
      const od=(ot.seances||{})[s.id]||{},reste2=a3.some((x,k)=>parseT(((od[a1]||[])[k]||{}).tr)==null);
      if(der&&!(note&&reste2))return '';
      if(note&&parseT((rows[i+1]||{}).tr)!=null)return `<p class="srec">⏸ ${tx}</p>`;   /* un seul bouton de passage : sous la dernière course notée */
      const t2=(der?'✓ Série finie':'⏸ '+tx)+' · au tour '+deP(ot.prenom);
      return note?`<button type="button" class="alt-sw t${COUL[nx]||'a'}" data-tourn="${nx}">${t2} ▶</button>`:`<p class="srec">${t2}</p>`};
    const prog=alt?`<div class="altprog"><div class="altpts">${a3.map((r,i)=>`<span class="${fait(i)?'on':''}" aria-hidden="true">${i+1}</span>`).join('')}</div>
      <p class="${reste?'':'ok'}"><b>${nf} / ${a3.length}</b> faites · ${reste?`il te reste <b>${reste} × ${a3[0][0]} m</b>`:'série terminée ✓'}</p></div>`:'';
    return `<section class="card"><h3>${esc(a2)} ${who('C')}</h3>${prog}<p class="muted small">${M?'Toujours un pied au sol. Temps prévu calculé avec ta vitesse de marche.':(bloc?`Tu cours ${a3.slice(0,bloc).every(r=>r[0]===a3[0][0])?bloc+' × '+a3[0][0]+' m':a3.slice(0,bloc).map(r=>r[0]+' m').join(' puis ')} pendant ${queP(ot.prenom)} te chronomètre, puis vous inversez.`:ot?'En alternance dans le binôme : la course de l’un est la récupération de l’autre.':'Respecte la récupération écrite sous chaque course.')+(T?'':' Temps prévu calculé avec ta vitesse sur 3’ (ou ta VMA estimée, quand c’est indiqué).')}</p>
     ${a3.map((r,i)=>{const pv=prevu(r[0],pctRow(r),vma);const t=parseT(rows[i]&&rows[i].tr);const ok=t!=null&&pv?Math.abs(t-R(pv))<=(d.ad?4:2):null;   /* écart au temps affiché */
      /* 25/12/2026 : le % dans la ligne quand il change d'une course à l'autre, et le passage à mi-distance (300, 400, 500 m), que le coach annonce */
      return `<div class="srow s400${alt&&fait(i)?' fait':alt||t==null?' afaire':''}"><b class="sl">${i+1}. ${r[0]} m${plus?` <span class="spc">à ${r[1]} %</span>`:''} ${alt&&fait(i)?'<span class="tag okt">✓ faite</span>':''} ${okb(ok)}</b>${pv?`<div class="cible400"><span>À faire en</span><b>${fT(pv)}</b>${r[0]>=300&&r[0]%100===0?`<small>${r[0]/2} m : ${fT(pv/2)}</small>`:''}</div>`:''}
       <label>Réalisé ${tstp(`${a1}.${i}.tr`,d,{min:10,max:isM(run)?1200:Math.max(300,pv?R(pv*2):0),start:pv?R(pv):60,chk:pv?near(pv,0.2):null,peu:1})}</label>${t!=null&&pv?`<span class="small ${ok?'ok':'ko'}">${R(t-R(pv))>=0?'+':'−'}${Math.abs(R(t-R(pv)))} s</span>`:''}
       ${alt?(fait(i)?`<button type="button" class="lnk small altann" data-tfoff="${a1}.${i}">annuler « faite »</button>`:'')+(fait(i)?'':`<button type="button" class="alt-sw t${COUL[finis?ri:nx]||'a'}" data-tourn="${finis?ri:nx}" data-tf="${a1}.${i}">${finis?(reste===1?'✓ Faite · série terminée':'✓ Faite · course suivante ▶'):`✓ Faite · au tour ${deP(ot.prenom)} ▶`}</button>`):''}</div>${alt?'':serRecup(r,i,t!=null)}`}).join('')}</section>`}
  if(ty==='ra2'){const c=vma?R(dist(a2,vma*a1/100)/10)*10:null;
    return `<section class="card"><h3>Récupération active ${fT(a2)} à ${a1} % ${who('C')}</h3><div class="outs">${out('Distance à réaliser',c?c+' m · '+piste(c):'?','hi')}</div>${calcLink({pct:a1,mode:'dur',sec:a2})}
     <label>Distance réalisée (m) ${stp('ra2',d,{step:10,min:0,max:1200,start:c||400,chk:x=>x!=null&&c&&x>c*1.3?'bien plus vite que prévu : c’est une récupération.':''})}</label></section>`}
  if(ty==='i112'){const c=vma?vma*a1/100:null;const a=d.c112||[];const n=a.filter(x=>num(x)!=null&&c&&Math.abs(num(x)-c)<=1).length;
    return `<section class="card"><h3>Intermittent 1’12/1’12 à ${a1} % ${who('C')}</h3><div class="outs">${out('Coupelle cible',c?'n° '+fP(c)+' ('+R(c*20)+' m)':'?','hi')}${out('Coupelle atteinte (± 1)',n+' / '+a2)}</div>${calcLink({pct:a1,mode:'dur',sec:72})}
     <div class="reps">${Array.from({length:a2},(_,i)=>`<div class="rep"><span>${i+1}</span>${stp(`c112.${i}`,d,{step:0.5,min:3,max:25,start:c?R(c*2)/2:10})}</div>`).join('')}</div></section>`}
  if(ty==='rep')return `<section class="card"><h3>Ma répartition AFL2 / AFL3 ${who('R')}</h3>${segv('rep',d,[['6/2','6 / 2'],['4/4','4 / 4'],['2/6','2 / 6']])}<p class="muted small">AFL2 s’entraîner / AFL3 coach ou juge-chrono.</p><label>Pourquoi ce choix ${txt('repw',d)}</label></section>`;
  if(ty==='mine'){const x=(d.mi&&d.mi.x)||[],vol=volRapide(d,vma);   /* 25/12/2026 : les deux limites écrites sur la carte sont vérifiées */
    return `<section class="card"><h3>1 · Ma séance (paramètres de la charge) ${who('R')}</h3><p class="small warn">Une semaine avant l’épreuve : pas plus vite que l’allure du 500 m (112 % de ta VMA) et pas plus de 1500 m rapides au total. On s’affûte, on ne s’épuise pas.</p>
     <div class="row wrap"><label class="f1">Thème ${txt('mi.th',d,'ex. ne pas partir trop vite')}</label><label class="f1">Problème vu en T7 ${txt('mi.pb',d,'ex. passage au 250 m 4 s trop rapide')}</label></div>
     ${[0,1].map(i=>`<div class="srow"><b class="sl">Exercice ${i+1}</b><label class="f1">Exercice <input class="in" data-p="mi.x.${i}.e" value="${esc(x[i]&&x[i].e||'')}" placeholder="ex. 250 m"></label><label>Distance / durée <input class="in w" data-p="mi.x.${i}.dd" value="${esc(x[i]&&x[i].dd||'')}"></label><label>% VMA ${stp(`mi.x.${i}.i`,d,{step:5,min:50,max:140,start:100,chk:p=>p!=null&&p>112?'plus vite que l’allure du 500 m (112 %) : trop dur une semaine avant l’épreuve.':''})}</label><label>Récup <input class="in w" data-p="mi.x.${i}.r" value="${esc(x[i]&&x[i].r||'')}" placeholder="2’"></label><label>Répétitions ${stp(`mi.x.${i}.n`,d,{min:1,max:12,start:3})}</label></div>`).join('')}${vol>1500?`<p class="vw">⚠ <b>${milliers(vol)} m</b> rapides prévus : 1 500 m au plus aujourd’hui. Enlève des répétitions.</p>`:vol?`<p class="small muted">Volume rapide prévu : <b>${milliers(vol)} m</b> (1 500 m au plus).</p>`:''}</section>`}
  if(ty==='real8'){const r=d.r8||[];
    return `<section class="card"><h3>2 · Réalisation ${who('C')}</h3><div class="reps r8">${[0,1,2,3,4,5,6,7].map(i=>{const p=parseT(r[i]&&r[i].p),x=parseT(r[i]&&r[i].r);const ok=p!=null&&x!=null?Math.abs(p-x)<=(d.ad?4:2):null;
      return `<div class="rep col"><span>${i+1} ${okb(ok)}</span><label>Prévu ${tstp(`r8.${i}.p`,d,{min:10,max:300,start:i&&parseT(r[i-1]&&r[i-1].p)||60})}</label><label>Réalisé ${tstp(`r8.${i}.r`,d,{min:10,max:300,start:p||60,chk:p?near(p,0.2):null})}</label></div>`}).join('')}</div></section>`}
  if(ty==='pfin'){const f=d.pfin||{},d7=(run.seances||{}).t7||{},t71=parseT(d7.e1&&d7.e1.t),t72=parseT(d7.e2&&d7.e2.t),c0=t71||(vma?R(tSec(500,vma*P500)):130);
    return `<section class="card"><h3>3 · Prise d’allure 3 × 100 m et projet final ${who('R')}</h3>${t71||t72?`<p class="small muted">Tes temps de T7 : C1 ${fT(t71)} · C2 ${fT(t72)}.</p>`:''}
     <div class="row wrap"><label>100 m visé ${tstp('pfin.c100',d,{min:12,max:40,start:parseT(f.c1)?R(parseT(f.c1)/5):24})}</label><label>C1 visé ${tstp('pfin.c1',d,{min:75,max:270,start:c0,chk:CHK.t500})}</label><label>C2 visé ${tstp('pfin.c2',d,{min:75,max:270,start:parseT(f.c1)||t72||c0,chk:CHK.t500})}</label></div>
     <div class="row wrap"><label>Passage au 250 m ${tstp('pfin.ps',d,{min:30,max:150,start:parseT(f.c1)?R(parseT(f.c1)/2):65})}</label><label>1’30 : distance (m) ${stp('pfin.p130',d,{step:5,min:100,max:700,start:R((lastReal(run,s.id)||300)/5)*5,chk:CHK.proj})}</label></div></section>`}
  return '';
}
const milliers=n=>String(R(n)).replace(/(\d)(?=(\d{3})+$)/g,'$1 ');   /* 3 200 (espace insécable) */
/* 25/12/2026 : 250 m = 2e passage devant le plot (le 1er est à 50 m) ; personne ne court 250 m en moins de 30 s */
const PASS_MIN=30;
/* passage visé au 250 m : la moitié du temps visé ; en T9 (C1), celui écrit en T8 si le temps visé n'a pas changé */
function passage500(run,sid,a1,pj){const p8=a1==='e1'?projetFinal(run,sid,'ps'):null;return p8&&pj===projetFinal(run,sid,'e1')?p8:R(pj/2)}
function lastReal(run,sid){const L=sessOf(cyOfSid(sid));const i=L.findIndex(s=>s.id===sid);for(let k=i-1;k>=0;k--){const d=run.seances&&run.seances[L[k].id];if(!d)continue;
  const r=p130real(d.p2)||p130real(d.p);if(r)return R(r);if(d.m130){const x=tp(d.m130.t,d.m130.p);if(x)return R(x)}}return null}
/* 26/12/2026 · épreuve de Terminale (T7, T9), protocole v6 : le projet s'écrit avant la course. Arrivée notée → il ne se change plus
   (avant : un appui sur +5 après l'arrivée rapportait jusqu'à 3 points). Le professeur, en saisie à la main, garde la main. */
const verrou=(s,arrivee)=>s.eval&&s.id[0]==='t'&&!MAINP&&arrivee!=null;
const projFixe=(lab,val)=>`<p class="pfx"><span>${lab}</span> <b>${val}</b> <small>🔒 écrit avant la course</small></p>`;
/* 26/12/2026 · note de Terminale (protocole v6) : écart à la ligne en clair, et ce qui empêche le total */
const ecLigne=e=>` <small>${Math.abs(e)<1?'sur la ligne':R(Math.abs(e))+' m '+(e>0?'après':'avant')}</small>`;
const sansProjet=a=>a.sans.length?`<p class="vw">⚠ ${a.sans.map(c=>c==='C3'?'Pas de projet au 1’30':'Pas de temps visé au '+c).join(' · ')} : la note sur 12 ne peut pas être calculée.</p>`:'';
const ptsFr=x=>String(x).replace('.',',')+(x>=2?' pts':' pt');
function zstrip(T){const p=T?['0,5','1,5','3','2,25','0,75']:['0','1','3','2','0'];return `<div class="zs"><div>&gt;15 m avant<b>${p[0]}</b></div><div>5-15 avant<b>${p[1]}</b></div><div class="z4">± 5 m<b>${p[2]}</b></div><div>5-15 après<b>${p[3]}</b></div><div>&gt;15 m après<b>${p[4]}</b></div></div>`}
/* graphique des tours (compteur en direct) */
function lapChart(lt){const a=(lt||[]).map(num).filter(x=>x!=null&&x>0);if(a.length<2)return '';const mx=Math.max(...a),mn=Math.min(...a),m=a.reduce((s,x)=>s+x,0)/a.length;const W=560,H=130,B=H-20,bw=Math.min(90,W/a.length);
  const y=x=>B-x/mx*(B-22);
  return `<div class="chart"><p class="small"><b>Temps de chaque tour</b> · écart ${R(mx-mn)} s ${mx-mn<=4?'✓ régulier':'✗ irrégulier'}</p><svg viewBox="0 0 ${W} ${H}" role="img">${a.map((x,i)=>`<rect x="${i*bw+6}" y="${y(x)}" width="${bw-12}" height="${B-y(x)}" rx="6" fill="${Math.abs(x-m)<=2?'var(--acc)':'var(--track)'}"/><text x="${i*bw+bw/2}" y="${y(x)-5}" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">${fT(x)}</text><text x="${i*bw+bw/2}" y="${H-4}" text-anchor="middle" font-size="12" fill="currentColor" opacity=".6">tour ${i+1}</text>`).join('')}<line x1="0" x2="${a.length*bw}" y1="${y(m)}" y2="${y(m)}" stroke="currentColor" stroke-dasharray="4 4" opacity=".45"/></svg></div>`}

/* ---------- pronostic du coach (AFL3 évaluable) ---------- */
function pronoField(s,b,d){const B=pronoTarget(s);if(!B||B[0]!==b[0]||B[1]!==b[1]||!voit('prono',s))return '';const T=B[0]==='c500';const p=T?parseT(getPath(d,'bl.pr')):num(getPath(d,'bl.pr'));const r=pronoReal(B,d);
  return `<div class="prono"><p class="small"><b>⏱ Pronostic du coach</b>${neuf('prono',s)} <span class="muted">(avant le départ : ce que tu penses qu’il va réaliser)</span></p>
   ${T?tstp('bl.pr',d,{min:75,max:270,start:parseT(d[B[1]]&&d[B[1]].tp)||130}):stp('bl.pr',d,{step:B[0]==='c3'?10:5,min:100,max:1200,start:num(B[0]==='c3'?d[B[1]]&&d[B[1]].v:d[B[1]]&&d[B[1]].proj)||(B[0]==='c3'?600:300)})}
   ${p!=null&&r!=null?`<span class="small ${Math.abs(p-r)/r<=0.03?'ok':'muted'}">Écart du pronostic : ${T?R(Math.abs(p-r))+' s':R(Math.abs(p-r))+' m'} (${R(Math.abs(p-r)/r*100)} %)</span>`:''}</div>`}
/* ---------- conseils suggérés au coach ---------- */
function suggest(s,run,d,v){const L=[];
  s.blocks.forEach(b=>{const [ty,a1,a2,a3]=bk(b);
    if(ty==='i36'||ty==='i36m'){const r=d.i36||[];const nT=r.filter(x=>x==='T').length,nL=r.filter(x=>x==='L').length,nn=r.filter(Boolean).length;
      if(nT>=2&&nT>=nL)L.push('Tu arrives trop tôt au plot : pars plus doucement, les 10 premiers mètres décident tout.');
      else if(nL>=2)L.push('Tu arrives en retard au plot : démarre plus franchement dès le coup de sifflet.');
      else if(nn>=4)L.push('Allure très juste au plot : garde exactement ce départ.')}
    if(ty==='c3'){const c=d[a1];const rg=c3reg(c);
      if(rg!=null){if(rg<-5)L.push(`Ta 2e moitié du 3’ est plus courte de ${R(-rg)} m : pars à l’allure de la fin, pas plus vite.`);else L.push('3’ régulier : tu peux viser 10 à 20 m de plus la prochaine fois.')}
      const a=((c&&c.lt)||[]).map(num).filter(x=>x>0);if(a.length>=3&&Math.max(...a)-Math.min(...a)>6)L.push(`Tes tours varient de ${R(Math.max(...a)-Math.min(...a))} s : cale-toi sur un temps au tour.`)}
    if(ty==='p130'){const e=num(d[a1]&&d[a1].ec);if(e!=null){if(e<-5)L.push(`Tu étais ${R(-e)} m avant la ligne : fais la moitié du projet à 45", ou baisse ton projet d’environ ${Math.max(5,R(-e/5)*5)} m.`);else if(e>5)L.push(`Tu étais ${R(e)} m après la ligne : tu peux monter ton projet d’environ ${Math.max(5,R(e/5)*5)} m.`);else L.push('Pile en zone 4 : garde ce projet et cette allure.')}}
    if(ty==='ser'&&v){let sum=0,n=0;(d[a1]||[]).forEach((r,i)=>{const t=parseT(r&&r.tr),row=a3[i];if(t!=null&&row){sum+=t-prevu(row[0],pctRow(row),v);n++}});
      if(n>=2){const m=sum/n;if(m>2)L.push(`Tu es en moyenne ${R(m)} s trop lent : écoute le passage à mi-distance et relance.`);else if(m<-2)L.push(`Tu es en moyenne ${R(-m)} s trop rapide : tu te mets dans le rouge, respecte l’allure prévue.`);else L.push('Allures tenues à 2 s près : bravo, essaie sans annonce de passage.')}}
    if(ty==='c500'){const c=d[a1]||{};const ps=parseT(c.ps),t=parseT(c.t);if(ps&&t&&t>ps){const df=(t-ps)-ps;
      if(df>4)L.push(`Ton 2e 250 m est plus lent de ${R(df)} s : passe au 250 m dans ton temps prévu, pas avant.`);else if(df<-3)L.push(`Ton 2e 250 m est plus rapide de ${R(-df)} s : tu as de la réserve, pars un peu plus vite.`);else L.push('500 m bien réparti entre les deux 250 m.')}}
    if(ty==='i112'&&v){const c=v*a1/100;const a=(d.c112||[]).map(num).filter(x=>x!=null);if(a.length>=2){const lo=a.filter(x=>x<c-1).length,hi=a.filter(x=>x>c+1).length;if(lo>=2)L.push('Coupelle pas atteinte : régularise ta foulée et relance à mi-parcours.');else if(hi>=2)L.push('Tu dépasses ta coupelle : c’est 80 %, reste en aisance respiratoire.')}}
    if(ty==='tours'){const tr=d.tr||[];let fast=0,slow=0;[8,10,12,14].forEach((v0,i)=>{const t=parseT(tr[i]&&tr[i].t);if(t!=null){const p=tSec(200,v0);if(t<p-2)fast++;if(t>p+2)slow++}});if(fast>=2)L.push('Tu cours trop vite aux petites allures : le coach annonce le passage au 100 m.');if(slow>=2)L.push('Tu es en retard au tour : relance dans la ligne droite.')}
  });return [...new Set(L)].slice(0,4)}
/* Seconde : les notions arrivent séance après séance (Terminale : tout, dès T1).
   S1 le coach a vu, réussite, conseil, rôle · S2 + effort ressenti, charge, « la prochaine fois »
   S3 + idées de conseils, « le conseil m'a aidé » (et le projet, avec la S3) · S4 + pronostic du coach, FC */
const NOTION={rpe:2,nx:2,sugg:3,aide:3,ob:3,prono:4,fc:4};
const nivS=s=>s.id[0]==='t'?99:sessOf('S').findIndex(x=>x.id===s.id)+1;
const voit=(f,s)=>nivS(s)>=NOTION[f];
const neuf=(f,s)=>nivS(s)===NOTION[f]?' <span class="tag neuf">nouveau</span>':'';
const puces=(f,L,d)=>{const c=getPath(d,f)||'';return `<div class="sugg">${L.map(x=>`<button class="chip sg ${c.includes(x)?'on':''}" data-sugg="${esc(x)}" data-fld="${f}">${c.includes(x)?'✓':'＋'} ${esc(x)}</button>`).join('')}</div>`};
const autre=(f,d)=>`<details class="help"><summary class="small">✎ Écrire autre chose (facultatif)</summary><div>${txt(f,d)}</div></details>`;
/* =====================================================================
   v5.0 · BILAN : deux cartes, une seule voix chacune.
   1. « Léa écrit » : mon effort · ce qui a marché · la prochaine fois (+ le conseil reçu la fois d'avant m'a-t-il aidé ?)
   2. « Tu es le coach de Léa » : ce que j'ai vu → (niv. 2) quel chiffre le montre → mon conseil → (niv. 3) mon objectif
   Champs gardés (anciens carnets et outil prof) : bl.rpe (CR-10, 1 à 10 depuis la v5.1), bl.reu, bl.nx, bl.aide, bl.cr, bl.con ; nouveaux : bl.ch, bl.obj, bl.pfc, bl.ret
   ===================================================================== */
const choix=(f,L,d)=>{const c=getPath(d,f)||'';return `<div class="choix">${L.map(x=>`<button type="button" class="chip ch ${c===x?'on':''}" data-set="${f}" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`};
function obsDe(s,run){const M=isM(run);if(M&&SBYM_OLD[s.id]===s)return null;return (M?OBS_M:OBS_C)[s.id]||null}
function bilanView(s,run,d,t,n,v){
  const b=curBin(),ri=V.ri||0,co=coachOf(b,ri,s.id),M=isM(run),P=esc(run.prenom),C=co.n?esc(co.n):'Le coach',SEC=s.id[0]==='s',niv=NIV_COACH[s.id]||1;
  const bt=x=>`<p class="bti">${x}</p>`,F=run.sexe==='F',gn=x=>F?x.replace(/\bseul\b/g,'seule').replace(/\bactif\b/g,'active').replace(/\bassis\b/g,'assise'):x;
  /* ---- carte 1 : le coureur ---- */
  const ps=prevSid(s.id),pd=ps&&run.seances&&run.seances[ps],pc=pd&&!pd.st&&pd.bl&&pd.bl.con,pco=ps?coachOf(b,ri,ps):null;
  const aide=pc&&pco&&pco.n&&pco.n===co.n?`<p class="bq">${C} t’avait conseillé : « ${esc(pc)} »</p>${bt('Ce conseil t’a-t-il aidé aujourd’hui ?')}${segv('bl.aide',d,[['1','oui'],['0','non']])}`:'';
  const ok75=n&&t/n>=.75,verbe=M?'marché':'couru';
  const reuL=(ok75?['J’ai tenu mes projets']:[]).concat(['J’ai été régulier','J’ai bien géré mon départ',M?'J’ai marché sans jamais courir':'J’ai couru sans m’arrêter']).slice(0,4);
  const nxL=['Partir moins vite','Être plus régulier','Écouter les temps de passage',M?'Garder ma technique quand c’est dur':'Accélérer à la fin'];
  const rpe=rpeSlider(d);
  const c1=`<div class="bcard cour"><h4><span>✎</span> ${P} écrit</h4>${n?`<p class="small muted">Projets tenus aujourd’hui : <b>${t} / ${n}</b></p>`:''}
    ${aide}${bt('Mon effort')}${rpe}${bt('Ce qui a marché aujourd’hui')}${choix('bl.reu',reuL,d)}${bt('La prochaine fois, je…')}${choix('bl.nx',nxL,d)}${SEC?'':autre('bl.nx',d)}</div>`;
  /* ---- carte 2 : le coach ---- */
  const obs=obsDe(s,run),cr=getPath(d,'bl.cr')||[];
  const vu=(obs||s.crit).map((c,i)=>`<button class="chk ${cr[i]?'on':''}" data-set="bl.cr.${i}" data-v="${cr[i]?'':'1'}">${cr[i]?'☑':'☐'} ${obs?P+' '+esc(gn(c)):esc(c)}</button>`).join('');
  const ob=getPath(d,'bl.ob')||{};
  const foulee=!M&&voit('ob',s)?`<details class="help"${Object.keys(ob).length?' open':''}><summary>Sa foulée <span class="muted">(regarde-${F?'la':'le'} courir 1 tour)</span></summary><div class="obs">${FOULEE.map((f,i)=>`<div class="row wrap"><span class="f1 small">${esc(f[0])}</span>${segv('bl.ob.'+i,d,[['1','✓'],['0','à revoir']])}</div>`).join('')}</div></details>`:'';
  const ch=chiffres(s,Object.assign({},d),v),nC=SEC?2:3,chL=ch.slice(0,nC),chk=getPath(d,'bl.ch'),chx=ch.find(x=>x.k===chk);
  let suite='';
  const objBloc=()=>{const L=(OBJ_PAR[M?'m':'c']||{})[s.id];if(!L||niv<3)return '';const k=getPath(d,'bl.obj.k'),D=OBJ_T[k],ns=nextSid(s.id),nsN=ns?(SBY[ns]||{}).n:'';
    const champ=!D?'':D.time?tstp('bl.obj.v',d,{min:30,max:1000,start:k==='p250'?60:k==='mp500'?240:480}):stp('bl.obj.v',d,{step:k==='p130'||k==='m3p'?5:1,min:0,max:700,start:k==='p130'?300:k==='m3p'?400:k==='mec2'?15:2});
    return `${bt(`Ton objectif pour ${P} en ${nsN}`)}<p class="small muted">Tu règles toi-même la valeur. Elle sera vérifiée automatiquement en ${nsN}.</p>${segv('bl.obj.k',d,L.map(x=>[x,OBJ_T[x].t]))}
      ${D?`<div class="row wrap"><label>${esc(D.t)} ${D.max?'(au plus, ':'('}${D.u==='m'?'mètres':'secondes'})${champ}</label></div>`:''}`};
  if(EP_BLANCHE.includes(s.id)){const sig=(ch.find(x=>x.sig!=='ok')||{}).sig,pre=sig==='fin'?'fin':sig==='projHaut'||sig==='projBas'?'proj':sig==='vite'||sig==='plotTot'?'dep':null;
    const PF=[['dep','Départ trop rapide'],['fin','Fin qui s’effondre'],['proj',M?'Projet du 3’ mal réglé':'Projet du 1’30 mal réglé']];
    suite=`${chL.length?`<div class="chif">${chL.map(x=>`<span>${esc(x.txt)}</span>`).join('')}</div>`:''}${bt(`Son point faible, c’est…`)}${pre?`<p class="small muted">Les chiffres montrent plutôt : <b>${PF.find(x=>x[0]===pre)[1].toLowerCase()}</b>.</p>`:''}${segv('bl.pfc',d,PF)}${objBloc()}`}
  else if(EP_FINALE.includes(s.id)){
    suite=`${chL.length?`<div class="chif">${chL.map(x=>`<span>${esc(x.txt)}</span>`).join('')}</div>`:''}${bt('Ce que je retiens comme coach')}${choix('bl.ret',['Annoncer les passages plus tôt','Donner moins de consignes, plus précises','Regarder sa technique, pas seulement le chrono','J’ai bien coaché : mes annonces l’ont aidé'],d)}`}
  else{
    let con=[];
    if(niv>=2){suite+=bt('Quel chiffre le montre ?')+(chL.length?`<div class="choix">${chL.map(x=>`<button type="button" class="chip ch ${chk===x.k?'on':''}" data-set="bl.ch" data-v="${esc(x.k)}">${esc(x.txt)}</button>`).join('')}</div>`:`<p class="small muted">Remplissez d’abord les résultats de la séance : les chiffres apparaîtront ici.</p>`);
      if(chx)con=(CONSEILS[chx.sig]||[]).slice()}
    else ch.filter(x=>x.sig!=='ok').slice(0,2).forEach(x=>con=con.concat(CONSEILS[x.sig]||[]));
    con=[...new Set(con.concat(CONSEILS_GEN))].slice(0,4);
    suite+=bt(niv>=2&&!chx?'Ton conseil <span class="muted small">(choisis d’abord le chiffre)</span>':'Ton conseil')+choix('bl.con',con,d)+autre('bl.con',d)+objBloc()}
  const c2=`<div class="bcard coach"><h4><span>⏱</span> Tu es le coach de ${P}</h4><p class="small muted">${C} remplit · niveau ${niv} : ${['','je constate','je le prouve par un chiffre','je fixe un objectif mesurable'][niv]}</p>
    ${bt('Ce que j’ai vu')}<div class="checks">${vu}</div>${foulee}${suite}</div>`;
  return `<section class="card bilan"><h3>Bilan</h3>${c1}${c2}</section>`;
}
/* v5.0 : début de séance — l'objectif fixé par le coach la fois d'avant */
/* v5.1 : effort ressenti — échelle CR-10 de Borg (1 à 10), curseur coloré, repères de parole ; rien n'est placé au départ */
const RPE_MOT=['','très, très facile','facile','modéré','un peu difficile','difficile','entre les deux','très difficile','entre les deux','presque maximal','maximal'];
const RPE_PAR=['','je pourrais continuer des heures','je respire calmement','je peux parler en phrases','je respire vite, je parle en phrases courtes','je ne peux dire que quelques mots','quelques mots, avec peine','je ne peux dire que 2 ou 3 mots','je ne peux répondre que par un mot','je ne peux plus parler','je ne pourrais pas aller plus loin'];
/* v6.35 : 10 boutons visage, du vert au rouge, comme en musculation (texte blanc lisible, contraste ≥ 4,5) */
const RPE_COUL=['','#14532d','#166534','#15803d','#4d7c0f','#6b6a0a','#a16207','#b45309','#c2410c','#b91c1c','#7f1d1d'];
const RPE_BOUCHE=['','M8 14 Q12 19 16 14','M8 14 Q12 19 16 14','M8.5 14.5 Q12 17 15.5 14.5','M8.5 14.5 Q12 17 15.5 14.5','M8.5 15 L15.5 15','M8.5 15 L15.5 15','M8 16 L10 14.5 L12 16 L14 14.5 L16 16','M8 16 L10 14.5 L12 16 L14 14.5 L16 16','M8 17 Q12 13 16 17','M8 17 Q12 13 16 17'];
const rpeVisage=k=>`<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/><path d="${RPE_BOUCHE[k]}"/></svg>`;
const rpeLect=v=>v?`<b>${v}</b><span>${RPE_MOT[v]}<small>${RPE_PAR[v]}</small></span>`:'<span>Touche le visage qui correspond à ton effort</span>';
const rpeStyle=v=>v?`background:${RPE_COUL[v]};color:#fff`:'';
function rpeSlider(d){let v=num(getPath(d,'bl.rpe'));if(v!=null)v=Math.max(1,Math.min(10,Math.round(v)));
  return `<p class="small muted" style="margin:-2px 0 8px">Sur l’ensemble de la séance. <b>Repère :</b> au moment le plus dur, que pouvais-tu dire ?</p>
  <div class="rpeS2 ${v?'':'vide'}" role="group" aria-label="Mon effort de 1 à 10"><div class="rB">${[1,2,3,4,5,6,7,8,9,10].map(k=>{const on=k===v,c=RPE_COUL[k];return `<button type="button" class="rBt${on?' on':''}" data-set="bl.rpe" data-v="${k}" aria-pressed="${on}" aria-label="${k} : ${RPE_MOT[k]}" style="${on?`background:${c};color:#fff;border-color:${c}`:`color:${c};border-color:${c}`}">${rpeVisage(k)}<b>${k}</b></button>`}).join('')}</div>
  <div class="rpeS-l" style="${rpeStyle(v)}">${rpeLect(v)}</div></div>`}
function majRpe(el){const v=+el.value,w=el.closest('.rpeS');if(!w)return;w.classList.remove('vide');const l=w.querySelector('.rpeS-l');l.innerHTML=rpeLect(v);l.setAttribute('style',rpeStyle(v));
  w.querySelectorAll('.rpeS-t span').forEach((x,i)=>x.classList.toggle('on',i+1===v))}
function objRecu(b,ri,s){const run=b.runners[ri],ps=prevSid(s.id),pd=ps&&run.seances&&run.seances[ps],o=pd&&pd.bl&&pd.bl.obj;if(!o||!o.k||o.v==null||o.v==='')return '';const D=OBJ_T[o.k];if(!D)return '';
  const d=sd(run,s.id),cn=coachOf(b,ri,ps).n,val=D.time?fT(parseT(o.v)):o.v+' '+D.u;
  return `<section class="card thin objrecu"><p><b>🎯 L’objectif ${cn?deP(cn):'de ton coach'} pour toi :</b> ${esc(D.t)} ${D.max?'au plus ':''}<b>${esc(val)}</b></p>${segv('obp',d,[['oui','Je le prends comme projet'],['non','Je garde le mien']])}</section>`}

/* ---------- compteur et chrono en direct (coach) ---------- */
let LIVE=null;
function liveOpen(kind,key){if(window.EPSSifflet&&EPSSifflet.choix()===null)return EPSSifflet.demander(()=>liveOpen(kind,key));liveStop();const dur=key==='m130'?90:180;LIVE={kind,key,dur,t0:null,laps:[],mid:null,end:null,stage:'ready',b1:false};
  try{if(navigator.wakeLock)navigator.wakeLock.request('screen').then(l=>{if(LIVE)LIVE.lock=l;else l.release()}).catch(()=>{})}catch(e){}
  liveRender()}
function liveStop(){if(!LIVE)return;clearInterval(LIVE.h);try{LIVE.lock&&LIVE.lock.release()}catch(e){}LIVE=null;liveGarder()}
/* 25/12/2026 : comptage gardé sur l'appareil : recharger la page (appel, veille, mise à jour) ne fait plus perdre la course.
   Rien de nominatif : numéro du carnet, séance, rang du coureur, heure de départ et tours. */
const LIVE_CLE='demi-fond-eleves:comptage';
function liveGarder(){if(DEMO)return;try{const L=LIVE;if(!L||!L.t0||!ACTIF)localStorage.removeItem(LIVE_CLE);
  else localStorage.setItem(LIVE_CLE,JSON.stringify({g:ACTIF,sid:V.sid,ri:V.ri||0,cur:V.cur||0,kind:L.kind,key:L.key,dur:L.dur,t0:L.t0,laps:L.laps,mid:L.mid,end:L.end,stage:L.stage,b1:L.b1,tot:L.tot}))}catch(e){}}
function liveReprendre(){let o=null;try{o=JSON.parse(localStorage.getItem(LIVE_CLE)||'null')}catch(e){}
  if(!o||DEMO||!G||o.g!==ACTIF)return;const e=(Date.now()-o.t0)/1000;
  if(!(e>=0&&e<1200)||!SBY[o.sid]||!G.runners[o.ri]){try{localStorage.removeItem(LIVE_CLE)}catch(x){}return}
  V.tab='seance';V.sid=o.sid;V.ri=o.ri;V.ph='piste';V.cur=o.cur;render();
  LIVE={kind:o.kind,key:o.key,dur:o.dur,t0:o.t0,laps:o.laps||[],mid:o.mid,end:o.end,stage:o.stage,b1:!!o.b1,tot:o.tot,rep:1};
  if(LIVE.kind==='dur'&&LIVE.stage==='run'){if(e>=LIVE.dur/2)LIVE.b1=true;if(e>=LIVE.dur){LIVE.stage='stop';LIVE.tard=1}}
  if(LIVE.stage==='run')LIVE.h=setInterval(liveTick,100);
  try{if(navigator.wakeLock)navigator.wakeLock.request('screen').then(l=>{if(LIVE)LIVE.lock=l;else l.release()}).catch(()=>{})}catch(x){}
  liveRender();liveGarder()}
const repris=L=>L.rep?' <small>· comptage repris</small>':'';
const lvEl=()=>LIVE&&LIVE.t0?(Date.now()-LIVE.t0)/1000:0;
const fTd=s=>{const m=Math.floor(s/60),r=s-m*60;return m+'’'+(r<10?'0':'')+r.toFixed(1).replace('.',',')};
function plotGrid(tag){return `<div class="pgrid">${Array.from({length:20},(_,i)=>i*10).map(x=>`<button class="chip" data-lvp="${tag}|${x}">${x}</button>`).join('')}</div>`}
function liveRender(){const L=LIVE;if(!L)return;const run=curBin().runners[V.ri||0];let body='';
  if(L.kind==='dur'){const c3=L.key!=='m130';const nl=L.laps.length;
    if(L.stage==='ready')body=`<p>Touche <b>Départ</b> au coup de sifflet, puis <b>TOUR</b> à chaque passage ${deP(run.prenom)} sur la ligne. La tablette bipe à ${fT(L.dur/2)} et à ${fT(L.dur)}.</p><button class="btn pri huge" data-lv="go">▶ Départ</button>`;
    else if(L.stage==='run'){const needMid=c3&&L.b1&&L.mid==null;
      body=`<div class="lvt" id="lvt">${fTd(lvEl())}</div><div class="lvn">${nl} tour${nl>1?'s':''}${repris(L)}</div>
       ${needMid?`<p class="warn center"><b>Mi-course !</b> Touche le plot où est ${esc(run.prenom)} (m depuis la ligne) :</p>${plotGrid('mid')}`:''}
       <button class="btn pri huge" data-lv="lap">TOUR +1</button><div class="row wrap center"><button class="btn sm" data-lv="undo">− annuler un tour</button><button class="btn sm ghost" data-lv="quit">Abandonner</button></div>`}
    else if(L.stage==='stop')body=`<div class="lvt">${fT(L.dur)}</div><div class="lvn">${L.laps.length} tour${L.laps.length>1?'s':''}</div><p class="warn center">${L.tard?`Le ${fT(L.dur)} s’est terminé pendant la coupure. Tu as vu le plot d’arrêt ? Touche-le (m depuis la ligne) :`:'<b>Sifflet !</b> Touche le plot d’arrêt (m depuis la ligne) :'}</p>${plotGrid('end')}<button class="btn sm" data-lv="undo">− annuler un tour</button>`;
    else{const dd=L.laps.length*200+L.end,h=c3&&L.mid!=null?L.laps.filter(x=>x<=L.dur/2).length*200+L.mid:null;const lt=L.laps.map((x,i)=>x-(i?L.laps[i-1]:0));
      body=`<div class="outs">${out('Distance',dd+' m','hi')}${h!=null?out('Mi-course',h+' m')+out('2e − 1re',(dd-2*h>=0?'+':'')+(dd-2*h)+' m'):''}</div>${lapChart(lt)}
       <div class="row wrap"><button class="btn pri big" data-lv="save">Enregistrer</button><button class="btn" data-lv="again">Recommencer</button></div>`}}
  else{ /* 500 m */
    const c5=curD()[L.key]||{},pj5=parseT(c5.tp),pv5=pj5?passage500(run,V.sid,L.key,pj5):null,ec5=(x,v)=>v?` <span class="muted">(${x-v>=0?'+':'−'}${R(Math.abs(x-v))} s)</span>`:'';
    if(L.stage==='ready')body=`<p>Touche <b>Départ</b> au signal. ${esc(run.prenom)} passe <b>deux fois</b> devant le plot du 250 m : à 50 m, tu ne touches rien ; au <b>2e passage</b>, touche <b>Passage 250 m</b>. Puis <b>Arrivée</b> sur la ligne.</p>${pj5?`<p class="center">Visé : <b>${fT(pv5)}</b> au 250 m · <b>${fT(pj5)}</b> à l’arrivée</p>`:''}<button class="btn pri huge" data-lv="go">▶ Départ</button>`;
    else if(L.stage==='run')body=`<div class="lvt" id="lvt">${fTd(lvEl())}</div>${L.mid!=null?`<p class="center">Passage 250 m : <b>${fTd(L.mid)}</b>${ec5(L.mid,pv5)}${pj5?`<br>Arrivée visée : <b>${fT(pj5)}</b>`:''}</p><button class="btn pri huge" data-lv="fin">🏁 Arrivée</button>`:`${L.tot?'<p class="warn center"><b>Ça, c’était le 1er passage (50 m)</b> : non compté. Touche au prochain.</p>':''}${pv5?`<p class="center">Visé au 250 m : <b>${fT(pv5)}</b></p>`:''}<button class="btn pri huge" data-lv="p250"><span>Passage 250 m<small class="huge-s">au 2e passage</small></span></button>`}<div class="row center"><button class="btn sm ghost" data-lv="quit">Abandonner</button></div>`;
    else body=`<div class="outs">${out('Passage 250 m',fTd(L.mid))}${out('Temps final',fTd(L.end),'hi')}${out('2e 250 − 1er',((L.end-2*L.mid)>=0?'+':'−')+Math.abs(L.end-2*L.mid).toFixed(1).replace('.',',')+' s')}</div>
      <div class="row wrap"><button class="btn pri big" data-lv="save">Enregistrer</button><button class="btn" data-lv="again">Recommencer</button></div>`}
  if(L.stage==='ready')body+=SIFBT();
  modal(`<h2>⏱ ${L.kind==='dur'?(L.key==='m130'?'1’30 mesuré':'Compter le 3’'):'Chrono 500 m'} ${deP(run.prenom)}</h2>${body}`);   /* « de Léa » : celui qui court, pas celui qui note */
}
function liveTick(){const L=LIVE;if(!L||L.stage!=='run')return;const e=lvEl();const el=$('#lvt');if(el)el.textContent=fTd(e);
  if(L.kind==='dur'){if(!L.b1&&e>=L.dur/2){L.b1=true;if(!SIF('mi'))beep(1200,250);liveRender()}if(e>=L.dur){L.stage='stop';if(!SIF('fin'))beep(700,700);liveRender();liveGarder()}}
  else if(e>600){liveStop();closeModal()}}
function liveAct(a,val){const L=LIVE;if(!L)return;const e=lvEl();if(a!=='quit')delete L.rep;
  if(a==='go'){try{if(REC)recAct('x')}catch(x){}   /* on repart : la récupération est finie, son bandeau disparaît */
    L.t0=Date.now();L.stage='run';L.h=setInterval(liveTick,100);if(!SIF('depart'))beep(900,120)}
  else if(a==='lap'){L.laps.push(e);if(navigator.vibrate)navigator.vibrate(40)}
  else if(a==='undo'){L.laps.pop()}
  else if(a==='p250'){if(e<PASS_MIN){L.tot=true;if(navigator.vibrate)navigator.vibrate([60,60,60])}else L.mid=e}   /* 25/12/2026 : 1er passage devant le plot = 50 m */
  else if(a==='fin'){L.end=e;L.stage='done';clearInterval(L.h);SIF('fin')}
  else if(a==='quit'||a==='again'){const k=L.kind,key=L.key;if(a==='quit'){if(L.stage==='run'&&!confirm('Abandonner ce chrono ? Le comptage en cours sera perdu.'))return;closeModal();return}liveOpen(k,key);return}
  else if(a==='save'){const d=curD();
    if(L.kind==='dur'){if(L.key==='m130'){d.m130=Object.assign(d.m130||{},{t:String(L.laps.length),p:String(L.end)})}
      else{const c=d[L.key]=d[L.key]||{};c.ft=String(L.laps.length);c.fp=String(L.end);if(L.mid!=null){c.mt=String(L.laps.filter(x=>x<=L.dur/2).length);c.mp=String(L.mid)}c.lt=L.laps.map((x,i)=>R(x-(i?L.laps[i-1]:0)));marqueArr(V.sid,d,L.key,L.t0+L.dur*1000)}}
    else{const c=d[L.key]=d[L.key]||{};c.ps=fT(L.mid);c.t=fT(L.end);marqueArr(V.sid,d,L.key,L.t0+L.end*1000)}
    saveS();closeModal();toast('Enregistré');return keepScroll(render)}
  liveRender();liveGarder()}
function liveTap(tag,x){const L=LIVE;if(!L)return;if(tag==='mid'){L.mid=x}else{L.end=x;L.stage='done';clearInterval(L.h)}liveRender();liveGarder()}

/* ---------- cibles & progression ---------- */
function ciblesView(){
  const b=curBin();const T=cyOf(b)==='T';const L=curSessOf(b);
  return `<section class="card"><h2>Mes cibles</h2><p class="muted small">Calculées avec ${T?'ta VMA (test 36"/24" de T2, puis re-test en T5)':'ta vitesse sur 3’ (test 36"/24" de S2, puis ton 3’ de S3, puis celui de l’épreuve blanche en S6)'}. <button class="btn sm" data-act="calc">🧮 Calculer une autre allure</button></p>
  <div class="grid2">${b.runners.map((r,ri)=>{const v1=vmaOf(r,L[T?2:1].id),v2=vmaOf(r,L[L.length-1].id);const v=v2||v1;
   const rows=!v?`<tr><td>À mesurer en ${T?'T2':'S2'}</td></tr>`:T?
     `<tr><th>Plot 36" à 110 % · 120 %</th><td>n° ${fP(v*1.1)} · ${fP(v*1.2)}</td></tr><tr><th>Coupelle 1’12 à 95 %</th><td>n° ${fP(v*0.95)}</td></tr><tr><th>Récupération 3’ à 70 %</th><td>${R(dist(180,v*0.7)/10)*10} m</td></tr><tr><th>Allure du 500 m (112 %) : 250 m · 300 m</th><td>${fT(tSec(250,v*P500))} · ${fT(tSec(300,v*P500))}</td></tr><tr><th>500 m à 112 % (passage 250)</th><td>${fT(tSec(500,v*P500))} (${fT(tSec(250,v*P500))})</td></tr><tr><th>1’30 à 110 %</th><td>${R(dist(90,v*P130T)/5)*5} m</td></tr>`
     :`<tr><th>Récupération 3’ à 70 % de la VMA estimée</th><td>${fP(v*VMA_3*0.7)} grands plots</td></tr><tr><th>3’ à 100 % (mi-course)</th><td>${R(dist(180,v)/10)*10} m (${mi3(R(dist(180,v)/10)*10)} m)</td></tr><tr><th>1’30 à 105 %</th><td>${R(dist(90,v*P130S)/5)*5} m</td></tr><tr><th>125 m à l’allure du 1’30</th><td>${fT(tSec(125,v*P130S))}</td></tr>`;
   return `<div class="sub"><h3>${esc(r.prenom)} · ${T?'VMA':'vitesse sur 3’'} ${fV(v1)}${v2&&v1&&Math.abs(v2-v1)>0.05?' → '+fV(v2):''} km/h</h3><table class="tt l">${rows}</table>
    <label class="small">VMA donnée par le prof (si pas de test) <input class="in w" data-vm="${ri}" inputmode="decimal" value="${esc(r.vmaManuelle||'')}"></label></div>`}).join('')}</div></section>`;
}
/* courbes SVG (aucune bibliothèque) */
function lineChart(labels,series,o){o=o||{};const W=560,H=200,P=34;const all=[].concat(...series.map(s=>s.v)).filter(x=>x!=null);if(all.length<2)return '';
  let mn=Math.min(...all),mx=Math.max(...all);if(mx-mn<1){mx+=1;mn-=1}const pad=(mx-mn)*0.15;mn-=pad;mx+=pad;
  const X=i=>P+i*(W-P-10)/Math.max(1,labels.length-1),Y=v=>{const k=(v-mn)/(mx-mn);return o.inv?20+k*(H-50):H-30-k*(H-50)};const fm=o.fmt||(x=>R(x));
  const path=s=>{let p='',pen=false;s.v.forEach((v,i)=>{if(v==null){return}p+=(pen?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)+' ';pen=true});return p};
  return `<div class="chart"><p class="small"><b>${o.title}</b>${o.inv?' <span class="muted">(plus haut = plus rapide)</span>':''}</p><svg viewBox="0 0 ${W} ${H}" role="img">
   ${labels.map((l,i)=>`<text x="${X(i)}" y="${H-8}" text-anchor="middle" font-size="12" fill="currentColor" opacity=".7">${l}</text>`).join('')}
   ${series.map(s=>`<path d="${path(s)}" fill="none" stroke="${s.c}" stroke-width="3" ${s.dash?'stroke-dasharray="6 5"':''} stroke-linejoin="round"/>${s.v.map((v,i)=>v==null?'':`<circle cx="${X(i)}" cy="${Y(v)}" r="5" fill="${s.c}"/><text x="${X(i)}" y="${Y(v)-9}" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">${fm(v)}</text>`).join('')}`).join('')}
  </svg><div class="leg">${series.map(s=>`<span><i style="background:${s.c}"></i>${s.n}</span>`).join('')}</div></div>`}
function barTenus(labels,vals){const W=560,H=150,P=10,bw=(W-2*P)/labels.length;const Y=p=>H-28-p*(H-50);
  if(!vals.some(x=>x!=null))return '';
  return `<div class="chart"><p class="small"><b>Projets tenus par séance</b> <span class="muted">(trait : ¾ = degré 4)</span></p><svg viewBox="0 0 ${W} ${H}" role="img">
   ${vals.map((p,i)=>`<text x="${P+i*bw+bw/2}" y="${H-8}" text-anchor="middle" font-size="12" fill="currentColor" opacity=".7">${labels[i]}</text>${p==null?'':`<rect x="${P+i*bw+6}" y="${Y(p)}" width="${bw-12}" height="${Math.max(2,H-28-Y(p))}" rx="5" fill="${p>=0.75?'var(--ok)':p>=1/3?'var(--acc)':'var(--track)'}"/><text x="${P+i*bw+bw/2}" y="${Y(p)-4}" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">${R(p*100)} %</text>`}`).join('')}
   <line x1="${P}" x2="${W-P}" y1="${Y(0.75)}" y2="${Y(0.75)}" stroke="var(--ok)" stroke-dasharray="6 5"/></svg></div>`}
/* v5.2 · Terminale : mon ressenti suit-il mon pouls ? (ressenti CR-10 sur la séance, pouls en fin de dernière série) */
function ressentiPouls(r,L){const P=L.map(s=>{const d=r.seances&&r.seances[s.id];const bl=d&&!d.st&&d.bl||{};return {n:s.n,e:num(bl.rpe),f:num(bl.fc)}}).filter(x=>x.e!=null||x.f!=null);
  if(!P.length)return '';const B=P.filter(x=>x.e!=null&&x.f!=null);let msg='';
  if(B.length>=4){const m=a=>a.reduce((s,x)=>s+x,0)/a.length,E=B.map(x=>x.e),F=B.map(x=>x.f),me=m(E),mf=m(F);
    const cov=B.reduce((s,x)=>s+(x.e-me)*(x.f-mf),0),se=Math.sqrt(E.reduce((s,x)=>s+(x-me)**2,0)),sf=Math.sqrt(F.reduce((s,x)=>s+(x-mf)**2,0));const k=se&&sf?cov/(se*sf):0;
    msg=k>=0.5?'✓ Ton ressenti suit bien ton pouls : tu sens juste quand tu forces.':k>=0.2?'Ton ressenti suit à peu près ton pouls. Continue à comparer.':'Ton ressenti et ton pouls ne vont pas ensemble : les jours où ton cœur monte le plus, tu ne le sens pas forcément. Écoute mieux ta respiration.'}
  else msg=`Encore ${4-B.length} séance${4-B.length>1?'s':''} avec le ressenti <b>et</b> le pouls pour savoir si ton ressenti est fiable.`;
  return `<details class="help"${B.length?' open':''}><summary><b>❤ Mon ressenti et mon pouls</b></summary><div><p class="small">${msg}</p>
   <div class="tw"><table class="tt"><tr><th></th><th>Ressenti (1 à 10)</th><th>Pouls fin de série</th></tr>${P.map(x=>`<tr><th>${x.n}</th><td>${x.e!=null?`<span class="rpeP" style="${rpeStyle(Math.max(1,Math.min(10,Math.round(x.e))))}">${x.e}</span>`:'–'}</td><td>${x.f!=null?x.f+' /min':'–'}</td></tr>`).join('')}</table></div>
   <p class="muted small">Le ressenti porte sur toute la séance, le pouls sur la fin de la dernière série : ils ne donnent pas le même chiffre, mais ils doivent monter et descendre ensemble d’une séance à l’autre. Prends ton pouls sur la piste (bouton ❤ avant « Fin de séance »).</p></div></details>`}
function progView(){
  const b=curBin();const T=cyOf(b)==='T';const L=curSessOf(b);
  return `<section class="card"><h2>Ma progression</h2>${b.runners.map(r=>{let TT=0,NN=0;const pct=[],c3v=[],pj=[],pr=[],t5=[];
   const rows=L.map(s=>{const d=r.seances&&r.seances[s.id];const [t,n]=tenR(r,s.id);TT+=t;NN+=n;pct.push(n?t/n:null);const p=d&&(d.p);const z=p?(T?zoneT(num(p.ec)):zoneS(num(p.ec))):null;
     pj.push(p&&num(p.proj)!=null?num(p.proj):null);pr.push(p130real(p));
     if(T){const ts=d?[d.r1,d.k1,d.k2,d.e1,d.e2].map(c=>c&&parseT(c.t)).filter(x=>x!=null):[];const best=ts.length?Math.min(...ts):null;t5.push(best);
       return `<tr><th>${s.n}</th><td>${best?fT(best):'–'}</td><td>${p&&p.proj?esc(p.proj)+' m':'–'}</td><td>${fM(p130real(p))}</td><td>${z?z[1].replace(/ \(.*\)/,''):'–'}</td><td>${n?t+'/'+n:'–'}</td></tr>`}
     const c=d&&d.c3?c3dist(d.c3):null;c3v.push(c);
     return `<tr><th>${s.n}</th><td>${fM(c)}</td><td>${p&&p.proj?esc(p.proj)+' m':'–'}</td><td>${fM(p130real(p))}</td><td>${z?z[1]:'–'}</td><td>${n?t+'/'+n:'–'}</td></tr>`}).join('');
   const dg=degreeOf(TT,NN);const lab=L.map(s=>s.n);const ec=L.map(s=>{const x=ecartOf(s.id,r.seances&&r.seances[s.id]);return x==null?null:R(x)});const ch5=L.map(s=>{const x=ecartT(s.id,r.seances&&r.seances[s.id]);return x==null?null:R(x)});const chg=L.map(s=>chargeOf(r.seances&&r.seances[s.id]||{}));
   const ch=(T?lineChart(lab,[{n:'500 m (meilleur temps)',v:t5,c:'#6366f1'}],{title:'Mon temps sur 500 m',inv:true,fmt:fT}):lineChart(lab,[{n:'Distance du 3’',v:c3v,c:'#0d9488'}],{title:'Ma distance en 3’ (m)'}))
     +lineChart(lab,[{n:'Projet',v:pj,c:'#f04e23',dash:true},{n:'Réalisé',v:pr,c:T?'#6366f1':'#0d9488'}],{title:'1’30 : projet et distance réalisée (m)'})+lineChart(lab,[{n:'Écart au projet du 1’30 et du 3’ (m)',v:ec,c:'#c2412d'}].concat(T?[{n:'Écart au temps visé du 500 m (s)',v:ch5,c:'#4b44d8',dash:true}]:[]),{title:'Mon écart au projet : plus il baisse, mieux je gère mon allure'})+barTenus(lab,pct)+lineChart(lab,[{n:'Charge (effort × durée)',v:chg,c:'#64748b'}],{title:'Ma charge de séance (UA)'});
   const rp=T?ressentiPouls(r,L):'';
   return `<div class="sub"><h3>${esc(r.prenom)}</h3>${ch||'<p class="muted small">Les courbes apparaissent après deux séances remplies.</p>'}${rp}
    <details class="help"><summary>Tableau des séances</summary><div class="tw"><table class="tt"><tr><th></th><th>${T?'500 m':'3’'}</th><th>1’30 projet</th><th>1’30 réalisé</th><th>Zone</th><th>Tenus</th></tr>${rows}</table></div></details>
    <div class="outs">${out('Projets tenus sur le cycle',NN?TT+' / '+NN+' ('+R(100*TT/NN)+' %)':'–','hi')}${out('Indicateur AFL2',dg?DEG_TXT[dg]:'–')}</div></div>`}).join('')}</section>`;
}


/* =====================================================================
   PARCOURS MARCHE (élève asthmatique ou avis médical) — blocs de séance
   ===================================================================== */
const SECU_M=`<section class="card thin adapt"><p><b>🫁 Avant de marcher</b> : traitement 15 min avant si ton médecin l’a prescrit, inhalateur <b>sur toi</b>, échauffement progressif. <b>Arrête-toi et préviens le prof</b> si tu siffles, tousses, ou si ta poitrine serre. Règle : un pied toujours au sol, sinon c’est de la course.</p></section>`;
function blocM(b,s,run,d,v){const [ty,a1,a2,a3]=b;const sx=run.sexe==='F'?'F':'G',T=s.id[0]==='t';
  const tog=(k,L)=>{const x=d[k]||[];return `<div class="seg">${L.map(o=>`<button class="chip sm ${x.includes(o[0])?'on':''}" data-tog="${k}" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>`};
  if(ty==='mwarm')return `<section class="card"><h3>Mon échauffement de marche · 3 parties ${who('R')}</h3>${tog('mw',[['trt','Traitement pris (si prescrit)'],['inh','Inhalateur sur moi']])}
     <p class="small"><b>1 · Marche progressive</b> · 8 à 10 min, de plus en plus vite, puis chevilles, hanches, épaules</p>${tog('mw',[['m10','Fait']])}
     <p class="small"><b>2 · Gammes de marche</b> · ${s.blocks.includes('mgam')?'la carte suivante':'4 gammes de la carte des gammes (S1)'}</p>${tog('mw',[['gam','Faites']])}
     <p class="small"><b>3 · 3 accélérations courtes</b> · 20 à 30 m, sans courir, 1’ de marche lente entre deux</p>${tog('mw',[['acc','Faites']])}
     <p class="muted small">Ces accélérations courtes préparent les bronches : la gêne respiratoire est souvent moins forte pendant l’effort qui suit. Par temps froid : col ou écharpe devant la bouche.</p></section>`;
  if(ty==='mgam'){const n=GAM_M.filter(g=>getPath(d,'mg.'+g[0])).length;return `<section class="card"><h3>Gammes de marche ${who('C')}</h3><p class="small">${n} / 4 au choix · 20 à 30 m chacune, retour en marchant lentement. Le coach coche ce qui est fait correctement.</p>
     <div class="mgam">${GAM_M.map(g=>{const on=!!getPath(d,'mg.'+g[0]);return `<button type="button" class="mg ${on?'on':''}" data-set="mg.${g[0]}" data-v="${on?'':'1'}"><b>${on?'☑':'☐'} ${esc(g[1])}</b><span>${esc(g[2])}</span></button>`}).join('')}</div></section>`}
  if(ty==='mall2'){const L=[80,90,95];
    return `<section class="card"><h3>Mes trois allures : 3 × 3’ ${who('CR')}</h3><p class="muted small">3’ à chaque allure, 1’30 de marche lente entre deux. Cible = distance en 3’ à ce pourcentage de ta vitesse de marche (à 10 m près).</p>
     ${L.map((p,i)=>{const cib=v?R(dist(180,v*p/100)/5)*5:null,r=num((d.ma2||[])[i]);return `<div class="srow"><b class="sl">${p} % ${r!=null&&cib?okb(Math.abs(r-cib)<=10):''}</b><span class="pill">cible ${cib?cib+' m':'– (mesure ta vitesse)'}</span><label>Réalisé (m) ${stp('ma2.'+i,d,{step:5,min:100,max:700,start:cib||300})}</label></div>`}).join('')}</section>`}
  if(ty==='mat'){const c=getPath(d,'mat.c');const AT={dep:['A · Mon départ','3 × 200 m à l’allure de mon 1000 m visé, 1’30 de récup : le coach annonce le temps à 100 m. But : ne jamais être en avance au 100 m.'],fin:['B · Ma fin de course','2 × 400 m : 300 m à l’allure du 1000 m, puis j’accélère sur les 100 derniers mètres sans courir. 2’ de récup.'],tec:['C · Ma technique','4 gammes de marche, puis 4 × 100 m en technique parfaite (le coach vérifie : un pied au sol, jambe tendue, bras actifs). 1’ de récup.']};
    return `<section class="card"><h3>Atelier : mon point faible ${who('CR')}</h3><p class="small">Choisis l’atelier qui correspond au point faible de ton épreuve blanche.</p>${segv('mat.c',d,Object.entries(AT).map(([k,x])=>[k,x[0]]))}
     ${c&&AT[c]?`<p class="small">${AT[c][1]}</p><p class="small"><b>Réussi ?</b></p>${segv('mat.ok',d,[['ok','oui'],['moyen','en partie'],['non','non']])}`:''}</section>`}
  if(ty==='mtech')return `<section class="card"><h3>Ma technique de marche ${who('C')}</h3><p class="muted small">Le coach coche ce qu’il voit.</p>${tog('mt',[['sol','Un pied toujours au sol'],['tal','Pose du talon, déroulé du pied'],['bra','Bras actifs, coudes à 90°'],['bus','Buste droit, regard loin'],['bas','Le bassin tourne']])}</section>`;
  if(ty==='m3'){const c=d[a1]||{};const dd=m3dist(c),pr=num(c.v),mx=a1==='mx';const pf=mx?null:projetFinal(run,s.id,a1),sug=pf||(v?R(dist(180,v)/5)*5:null);const e=dd!=null&&pr!=null?dd-pr:null,pj=projM(e),sans=!mx&&pr==null&&sug!=null,att=!MAINP&&sans&&dd==null;
    return `<section class="card"><h3>${esc(a2)} ${who('CR')}</h3>
     ${mx?'<p class="muted small">À fond, sans jamais courir. La distance divisée par 50 donne ta vitesse de marche : elle sert à calculer tes allures.</p>':`<label>Mon projet de distance (m) ${stp(a1+'.v',d,{step:5,min:150,max:700,start:sug||400,ph:sug?String(sug):''})}</label>${sans?jeVise(a1+'.v',sug,sug+' m',att?'L’arrivée se note ensuite.':'<b>Sans projet, les 4 points du projet sont perdus.</b>',pf,s.id):''}<p class="muted small">Je place mon plot à cette distance avant la ligne.${v?' À ta vitesse de marche : '+R(dist(180,v)/5)*5+' m.':''}</p>`}
     ${att?'':`<div class="row wrap"><label>Tours de 200 m ${stp(a1+'.t',d,{min:0,max:4,start:2})}</label><label>+ mètres après la ligne ${stp(a1+'.pl',d,{step:5,min:0,max:195,start:0,chk:CHK.plot})}</label></div>
     <div class="outs">${out('Distance',fM(dd),'hi')}${out('Vitesse (distance ÷ 50)',dd?fV(dd/50)+' km/h':'–')}${out('Note /8',dd!=null?String(noteMd(sx,dd)).replace('.',','):'–')}${mx?'':out('Projet /4',pj==null?'–':pj+' · écart '+(e>=0?'+':'')+R(e)+' m')}</div>`}</section>`}
  if(ty==='m1000'){const c=d[a1]||{};const tt=parseT(c.t),pj=parseT(c.tp),ps=parseT(c.ps);const s92=v?R(1000*3.6/(v*PM1000)):null,pf=projetFinal(run,s.id,a1),sug=pf||s92,sans=pj==null&&sug!=null,att=!MAINP&&sans&&![c.t,c.ps,c.p1,c.p3].some(x=>parseT(x)!=null);
    return `<section class="card"><h3>${esc(a2)} ${who('CR')}</h3>
     <label>Mon temps visé ${tstp(a1+'.tp',d,{min:300,max:1000,start:sug||480,ph:sug?fT(sug):''})}</label>
     <p class="muted small">${pj?`Passage visé au 500 m : <b>${fT(pj/2)}</b> · par tour de 200 m : <b>${fT(pj/5)}</b>.`:'5 tours de 200 m.'}${s92?' À 92 % de ta vitesse de marche (un 1000 m dure 3 fois plus longtemps qu’un 3’) : '+fT(s92)+'.':''}</p>
     ${sans?jeVise(a1+'.tp',fT(sug),fT(sug),att?'Les passages et l’arrivée se notent ensuite.':'Sans projet, ce 1000 m ne compte pas comme tenu.',pf,s.id):''}
     ${att?'':`${a3?`<p class="small">Passages visés : <b>${pj?[1,2,3].map(k=>fT(pj*k/4)).join(' · '):'–'}</b> (250 · 500 · 750 m). Le coach annonce chaque passage.</p>`:''}
     <div class="row wrap">${a3?`<label>Passage au 250 m ${tstp(a1+'.p1',d,{min:60,max:300,start:pj?R(pj/4):120})}</label>`:''}<label>Passage au 500 m ${tstp(a1+'.ps',d,{min:150,max:500,start:pj?R(pj/2):240})}</label>${a3?`<label>Passage au 750 m ${tstp(a1+'.p3',d,{min:200,max:800,start:pj?R(pj*3/4):360})}</label>`:''}<label>Temps final ${tstp(a1+'.t',d,{min:300,max:1000,start:pj||480})}</label></div>
     <div class="outs">${out('Temps',tt?fT(tt):'–','hi')}${out('Vitesse',tt?fV(3600/tt)+' km/h':'–')}${out('Note du 1000 m /8',tt?String(noteMt(sx+'1000',tt)).replace('.',','):'–')}${out('Projet (± 10 s)',tt!=null&&pj!=null?(Math.abs(tt-pj)<=10?'✓ tenu':'✗ écart '+(tt-pj>0?'+':'−')+R(Math.abs(tt-pj))+' s'):'–')}${out('2e 500 − 1er',ps&&tt?((tt-ps-ps)>=0?'+':'−')+R(Math.abs(tt-ps-ps))+' s':'–')}</div>`}</section>`}
  if(ty==='mall'){const L=[70,80,90];
    return `<section class="card"><h3>Mes trois allures : 3 × 2’ ${who('CR')}</h3><p class="muted small">2’ à chaque allure, 1’ de marche lente entre deux. Cible = distance en 2’ à ce pourcentage de ta vitesse de marche (à 10 m près).</p>
     ${L.map((p,i)=>{const cib=v?R(dist(120,v*p/100)/5)*5:null,r=num((d.ma||[])[i]);return `<div class="srow"><b class="sl">${p} % ${r!=null&&cib?okb(Math.abs(r-cib)<=10):''}</b><span class="pill">cible ${cib?cib+' m':'– (mesure ta vitesse)'}</span><label>Réalisé (m) ${stp('ma.'+i,d,{step:5,min:50,max:400,start:cib||200})}</label></div>`}).join('')}</section>`}
  if(ty==='mfr')return `<section class="card"><h3>Fractionné : 3 × 3’ ${who('CR')}</h3><p class="muted small">J’annonce ma distance, je marche 3’, puis 2’ de marche lente. À 10 m près = tenu.</p>
     ${[0,1,2].map(i=>{const a=num(getPath(d,`mf.${i}.v`)),r=num(getPath(d,`mf.${i}.r`));return `<div class="srow"><b class="sl">3’ n°${i+1} ${a!=null&&r!=null?okb(Math.abs(a-r)<=10):''}</b><label>Annoncé (m) ${stp(`mf.${i}.v`,d,{step:5,min:150,max:700,start:v?R(dist(180,v*0.85)/5)*5:350})}</label><label>Réalisé (m) ${stp(`mf.${i}.r`,d,{step:5,min:150,max:700,start:a||350})}</label></div>`}).join('')}</section>`;
  if(ty==='mpause')return `<section class="card entre"><h3>${esc(a2)} ${who('R')}</h3><p class="small">Je marche lentement, je souffle par la bouche, je bois un peu. Si je siffle ou tousse : je préviens le prof.</p><p class="small"><b>✎ Je me sens…</b></p>${segv(a1+'.ress',d,[['aise','bien'],['moyen','essoufflé(e)'],['dur','gêné(e) pour respirer']])}${getPath(d,a1+'.ress')==='dur'?'<p class="warn small">Arrête-toi, prends ton traitement si prescrit et préviens le prof avant de repartir.</p>':''}</section>`;
  if(ty==='mnote'){const a=aflM(run,d,T?'T':'S');const f=x=>x==null?'–':String(x).replace('.',',');
    return `<section class="card"><h3>Ma note de marche (AFL1)</h3>${a?`<div class="outs">${out(T?'2 × 1000 m /8':'1000 m /8',f(a.nt))}${out('Distance 3’ /8',f(a.n3))}${out('Performance /8',f(a.perf))}${out('Projet 3’ /4',f(a.pj)+(a.e!=null?' (écart '+(a.e>=0?'+':'')+R(a.e)+' m)':''))}${out('AFL1 /12',f(a.tot),'hi')}</div>`:'<p class="muted">Remplis les épreuves.</p>'}<p class="muted small">Performance = moyenne de la note ${T?'des 2 × 1000 m (temps total)':'du 1000 m'} et de celle de la distance en 3’. Projet : à 5 m près = 4 ; 5 à 15 m de plus = 3 ; plus de 15 m de plus ou 5 à 15 m de moins = 2 ; 15 à 25 m de moins = 1.</p></section>`}
  if(ty==='mpf')return `<section class="card"><h3>Ce que je travaille ensuite ${who('R')}</h3>${tog('pf',[['dep','1000 m : départ trop rapide'],['chute','1000 m : je ralentis à la fin'],['proj','3’ : projet mal annoncé'],['tech','Je cours par moments']])}</section>`;
  if(ty==='mpe')return `<section class="card"><h3>Mes projets pour l’épreuve ${who('R')}</h3><div class="row wrap"><label>1000 m : temps visé ${tstp('pe.t',d,{min:300,max:1000,start:v?R(1000*3.6/v):480})}</label><label>3’ : projet (m) ${stp('pe.p',d,{step:5,min:150,max:700,start:v?R(dist(180,v)/5)*5:400})}</label></div><label>Pourquoi ${txt('pe.why',d)}</label></section>`;
  return null}
