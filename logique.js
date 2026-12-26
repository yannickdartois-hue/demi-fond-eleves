/* =====================================================================
   logique.js — Demi-fond : calculs (VMA, projets tenus, zones, AFL1), formats de fichiers et noms.
   COMMUN à l'appli élève et à l'outil prof : garder la même version dans les deux dépôts.
   ===================================================================== */
'use strict';
/* ---- calculs (identiques à l'outil de cycle) ---- */
const R=x=>Math.floor(x+0.5);
const tSec=(d,v)=>d*3.6/v, dist=(s,v)=>v/3.6*s;
const fP=n=>String(R(n*2)/2).replace('.',',');
const fV=v=>v==null||isNaN(v)?'–':(R(v*10)/10).toFixed(1).replace('.',',');
const fM=m=>m==null||isNaN(m)?'–':R(m)+' m';
const fT=s=>{if(s==null||isNaN(s))return '–';s=R(s);const m=Math.floor(s/60),r=s%60;return m?m+'’'+String(r).padStart(2,'0'):r+'"'};
const num=v=>{if(v===''||v==null)return null;const n=parseFloat(String(v).replace(',','.'));return isNaN(n)?null:n};
function parseT(v){if(v===''||v==null)return null;if(typeof v==='number')return v;const s=String(v).trim();
  const m=/^(\d+)\s*[’'′:h.,]\s*(\d{1,2})?\s*"?$/.exec(s);if(m)return (+m[1])*60+(+(m[2]||0));const n=parseFloat(s.replace(',','.'));return isNaN(n)?null:n}
function noteS(arr,m){let n=0;BAR2[arr].forEach((d,i)=>{if(m!=null&&m>=d)n=BAR2.notes[i]});return n}
function zoneS(e){if(e==null||isNaN(e))return null;if(Math.abs(e)<=5)return [3,'Zone 4'];if(e>5&&e<=15)return [2,'Zone 3'];if(e<-5&&e>=-15)return [1,'Zone 2'];return [0,'Zone 1']}
function note500(sx,sec){const L=BAR[sx+'500'].map(parseT);let n=0;L.forEach((t,i)=>{if(sec!=null&&sec<=t)n=BAR.notes[i]});return n}
function note130(sx,m){const L=BAR[sx+'130'];let n=0;L.forEach((d,i)=>{if(m!=null&&m>=d)n=BAR.notes[i]});return n}
/* 26/12/2026 · protocole v6, même calcul que l'outil CCF v3.00. Indice technique /6 = écart à la ligne au 1’30 (/3) + écart entre temps visé et
   temps couru des 500 m (/3, moyenne des deux). Une valeur pile sur une limite compte dans la tranche la plus haute.
   zoneT : [points, nom, numéro de zone] ; les zones n'ont pas bougé, seuls leurs points changent (avant : 4 · 3 · 2 · 1 · 0,5). */
function zoneT(e){if(e==null||isNaN(e))return null;if(Math.abs(e)<=5)return [3,'Zone 4',4];if(e>5&&e<=15)return [2.25,'Zone 3',3];if(e<-5&&e>=-15)return [1.5,'Zone 2',2];if(e>15)return [0.75,'Zone 1 (trop loin)',1];return [0.5,'Zone 1 (trop court)',1]}
function ptsTemps(s){return s==null?null:s<=2?3:s<=4?2.25:s<=6?1.5:s<=10?0.75:0}
const quart=x=>Math.round(x*4)/4;   /* au quart de point ; à égale distance : au-dessus */
const tp=(t,p)=>{const a=num(t),b=num(p);if(a==null&&b==null)return null;return (a||0)*200+(b||0)};
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toLowerCase();

/* v6.6 : « Ma VMA du jour » saisie par l'élève : mêmes bornes que les boutons + et − ; une valeur hors bornes (négative, 0, 50…) n'entre jamais dans les calculs */
const VJ_MIN=6,VJ_MAX=24,VJ_PAS=0.5;
const vjOf=d=>{const x=d?num(d.vj):null;return x!=null&&x>=VJ_MIN&&x<=VJ_MAX?x:null};

/* ---- VMA de travail d'un coureur à une séance ---- */
function vmaOf(run,sid){
  const cy=cyOfSid(sid),L=sessOf(cy),i=L.findIndex(s=>s.id===sid),se=run.seances||{};
  /* Seconde : « VMA de travail » = VITESSE DU 3’ (distance ÷ 50), référence des cibles d'épreuve.
     Pour les récupérations et les séries marquées 'E' : VMA estimée = vitesse du 3’ × 0,86 (VMA_3). */
  if(cy==='S'){const v6=se.s6&&c3dist(se.s6.c3);if(i>=6&&v6)return v6/50;
    /* v2.0 : S2 = test 36"/24" (VMA mesurée) → vitesse sur 3’ estimée = VMA ÷ 0,86 ; dès la S4, le 3’ couru en S3 la remplace */
    /* v6.21 : le 3’ de S3 sert même sans test 36"/24" en S2 (élève absent en S2) */
    const vt2=testVma(se.s2&&se.s2.ts),v3=se.s3&&c3dist(se.s3.c3);if(i>=3&&v3)return v3/50;
    /* v1.4 : pas de 3’ en S3 (absent) → le dernier 3’ couru avant la séance (S4, S5…), avant toute estimation par le test : tout le monde a une vitesse sur 3’ mesurée de la même façon */
    if(i>=4)for(let k=i-1;k>=3;k--){const x=se[L[k].id],dd=x&&c3dist(x.c3);if(dd)return dd/50}
    /* v1.5 : carnet sans 3’ (groupe recréé sur un autre téléphone…) → la vitesse sur 3’ que la tablette du prof connaît, reçue avec le QR du jour */
    const vp=run.vp&&num(run.vp.v);if(i>=3&&vp)return vp;
    /* v5.3 : en S3 (premier 3' couru), vitesse sur 3' estimée = VMA du 36"/24" × 1,07 (un 3' à fond se court vers 105-110 % de la VMA) ; en S2, inchangé */
    if(i===2&&vt2)return vt2*1.07;if(i>=1&&vt2)return vt2/VMA_3;
    /* v6.21 : ni test ni 3’ précédent → le 3’ couru plus tôt dans la séance du jour (ex. S4 : le 3’ avant les 400 m + 200 m) */
    const vj3=i>=2&&se[sid]&&c3dist(se[sid].c3);if(vj3)return vj3/50;
    if(vp)return vp;
    const v2=se.s2&&c3dist(se.s2.t3m);if(i>=1&&v2)return v2/50;   /* anciens carnets : test de 3’ en S2 */
    const al=se.s1&&se.s1.al;const v1=al?(al[3]&&num(al[3].re)!=null?num(al[3].re):(al[2]?num(al[2].re):null)):null;   /* v4.3 : 3 allures, « à fond » = 3e */return v1||num(run.vmaManuelle)||null}
  /* Terminale : test 36"/24" en T2, re-test en T5 (anciens carnets : T6) */
  const vt=testVma(se.t2&&se.t2.ts),v5=testVma(se.t5&&se.t5.rt),v6=testVma(se.t6&&se.t6.rt);
  if(i>=4&&v5)return v5;if(i>=5&&v6)return v6;return vt||(run.vp&&num(run.vp.v))||num(run.vmaManuelle)||null;   /* v1.5 : carnet sans test → VMA transmise par le prof */
}
/* v1.4 : d'où vient la vitesse de référence (affichée à côté du chiffre, pour que chacun comprenne pourquoi la sienne diffère) */
function vSrc(run,sid){
  if(isM(run))return 'ton dernier 3’ de marche à fond';
  const cy=cyOfSid(sid),L=sessOf(cy),i=L.findIndex(s=>s.id===sid),se=run.seances||{},nm=k=>(L[k]&&L[k].n)||'';
  if(cy==='S'){if(i>=6&&se.s6&&c3dist(se.s6.c3))return 'ton 3’ de S6';
    if(i>=3&&se.s3&&c3dist(se.s3.c3))return 'ton 3’ de S3';
    if(i>=4)for(let k=i-1;k>=3;k--){const x=se[L[k].id];if(x&&c3dist(x.c3))return 'ton 3’ de '+nm(k)}
    if(i>=3&&run.vp&&num(run.vp.v))return 'transmise par le prof';
    const vt2=testVma(se.s2&&se.s2.ts);if(i>=1&&vt2)return 'estimée avec ton test 36"/24"';
    if(i>=2&&se[sid]&&c3dist(se[sid].c3))return 'ton 3’ d’aujourd’hui';
    if(run.vp&&num(run.vp.v))return 'transmise par le prof';
    if(i>=1&&se.s2&&c3dist(se.s2.t3m))return 'ton 3’ de S2';
    if(se.s1&&se.s1.al)return 'ton 3’ à fond de S1';return 'réglée par le prof'}
  if(i>=4&&testVma(se.t5&&se.t5.rt))return 'ton re-test de T5';if(i>=5&&testVma(se.t6&&se.t6.rt))return 'ton re-test de T6';
  if(testVma(se.t2&&se.t2.ts))return 'ton test 36"/24" de T2';if(run.vp&&num(run.vp.v))return 'transmise par le prof';return 'réglée par le prof'}
function testVma(a){if(!a)return null;const v=a.map(num).filter(x=>x!=null);return v.length>=6?v.reduce((s,x)=>s+x,0)/v.length:null}
function lastNum(a){if(!a)return null;const v=a.map(num).filter(x=>x!=null);return v.length?v[v.length-1]:null}
function c3dist(c){if(!c)return null;return tp(c.ft,c.fp)}
function c3half(c){if(!c)return null;return tp(c.mt,c.mp)}
function c3reg(c){const d=c3dist(c),h=c3half(c);if(d==null||h==null)return null;return (d-h)-h}
/* v1.4 : hors zone (plus de 15 m de la ligne, 0 point en Seconde) → la distance réellement parcourue (tours × 200 m + plot), si elle est notée, remplace projet ± écart */
function p130real(p){if(!p)return null;const pr=num(p.proj),e=num(p.ec);if(pr==null||e==null)return null;const dr=num(p.dr);if(Math.abs(e)>15&&dr!=null&&dr>0)return dr;return pr+e}
const prevu=(dist_,pct,v)=>v?tSec(dist_,v*pct/100):null;
const VMA_3=0.86;   /* VMA estimée ≈ vitesse moyenne d'un 3’ à fond × 0,86 (test de 3’, académie de Bordeaux) */
const pctRow=r=>r[3]==='E'?r[1]*VMA_3:r[1];   /* série en % de la VMA estimée (Seconde) */

/* ---- projets tenus d'une séance : [tenus, tentatives] ----
   Un projet ne compte que s'il est AMBITIEUX : sinon un élève prudent tiendrait tout sans progresser.
   _v = VMA effective, _ref = dernière distance réalisée au 1'30 (fournies par l'interface). */
const AMB=0.95;
/* v5.3 : une seule « allure du 500 m » (112 % VMA) ; 1'30 de Terminale proposé à 110 % VMA (après deux 500 m), de Seconde à 105 % de la vitesse sur 3' ; marche : 1000 m à 92 % de la vitesse sur 3' */
const P500=1.12,P130T=1.10,P130S=1.05,PM1000=0.92;
const p130Pct=sid=>cyOfSid(sid)==='T'?P130T:P130S;
function ambition(ty,d,a1,k130){const v=num(d._v),ref=num(d._ref);
  if(ty==='p130'){const pr=num(d[a1]&&d[a1].proj);if(pr==null)return true;const base=ref||(v?dist(90,v*(k130||1)):null);return base==null||pr>=AMB*base}
  if(ty==='c3'){const vv=num(d[a1]&&d[a1].v);if(vv==null||!v)return true;return vv>=AMB*dist(180,v)}
  if(ty==='c500'){const pj=parseT(d[a1]&&d[a1].tp);if(pj==null||!v)return true;return pj<=tSec(500,v)/AMB}
  return true}
/* 25/12/2026 : l'écart se compte sur le temps AFFICHÉ, arrondi à la seconde (2’21 prévu, 2’23 couru = 2 s = tenu). Avant, il se comptait
   sur le temps exact (2’20,7) : l'élève lisait « +2 s » et ✗ alors que la règle est « à 2 s près ». Un projet tenu le reste toujours. */
/* 1’30 tenu : zone 4 ou 3 (pratique adaptée : zone 2 aussi). La Terminale se lit au numéro de zone, la Seconde aux points (3 · 2 · 1 · 0) */
const zTenu=(z,T,ad)=>T?z[2]>=(ad?2:3):z[0]>=(ad?1:2);
function tenus(sid,d){
  if(!d||d.st)return [0,0];let t=0,n=0;const add=ok=>{n++;if(ok)t++};
  const s=(d._mar&&((d.v5?SBYM:SBYM_OLD)[sid]||SBYM[sid]))||defC(sid,d),v=num(d._v),T=cyOfSid(sid)==='T',ad=!!d.ad;          /* ad = pratique adaptée : tolérances élargies */
  s.blocks.forEach(b=>{const [ty,a1,a2,a3]=bk(b);
    if(ty==='i36'||ty==='i36m')(d.i36||[]).forEach(x=>{if(x)add(x==='P')});
    if(ty==='al4')(d.al||[]).forEach(r=>{const a=num(r&&r.an),e=num(r&&r.re);if(a!=null&&e!=null)add(Math.abs(a-e)<=(ad?2:1))});
    if(ty==='ct')(d.ct||[]).forEach(r=>{const a=num(r&&r.c),e=num(r&&r.r);if(a!=null&&e!=null)add(Math.abs(a-e)<=(ad?1:0))});
    if(ty==='c3'){const c=d[a1];const vv=num(c&&c.v),dd=c3dist(c);if(vv!=null&&dd!=null)add(Math.abs(dd-vv)<=(ad?20:10)&&ambition(ty,d,a1))}
    if(ty==='p130'){const p=d[a1];const e=num(p&&p.ec);if(e!=null){const z=T?zoneT(e):zoneS(e);add(zTenu(z,T,ad)&&ambition(ty,d,a1,T?P130T:1))}}
    if(ty==='at')((d.at&&d.at.r)||[]).forEach(x=>{if(x)add(x==='ok')});
    if(ty==='ser')(d[a1]||[]).forEach((r,i)=>{const tr=parseT(r&&r.tr),row=a3[i];if(tr!=null&&row&&v)add(Math.abs(tr-R(prevu(row[0],pctRow(row),v)))<=(ad?4:2))});
    if(ty==='tours')(d.tr||[]).forEach((r,i)=>{const tt=parseT(r&&r.t),vv=num(r&&r.v)||[8,10,12,14][i];if(tt!=null&&vv)add(Math.abs(tt-R(tSec(200,vv)))<=(ad?4:2))});
    if(ty==='i112')(d.c112||[]).forEach(x=>{const c=num(x);if(c!=null&&v)add(Math.abs(c-v*a1/100)<=(ad?2:1))});
    if(ty==='c500'){const c=d[a1]||{};const tt=parseT(c.t),pj=parseT(c.tp);if(tt!=null&&pj!=null)add(Math.abs(tt-pj)<=(ad?4:2)&&ambition(ty,d,a1))}
    if(ty==='rel5'){const vv=parseT(d.rlv),tt=parseT(d.rlt);if(vv!=null&&tt!=null)add(Math.abs(tt-vv)<=30)}
    if(ty==='m3'&&a1!=='mx'){const c=d[a1];const vv=num(c&&c.v),dd=m3dist(c);if(vv!=null&&dd!=null)add(Math.abs(dd-vv)<=10)}
    if(ty==='m1000'){const c=d[a1]||{};const tt=parseT(c.t),pj=parseT(c.tp);if(tt!=null&&pj!=null)add(Math.abs(tt-pj)<=10)}
    if(ty==='mall')(d.ma||[]).forEach((x,i)=>{const r=num(x);if(r!=null&&v)add(Math.abs(r-dist(120,v*[70,80,90][i]/100))<=10)});
    if(ty==='mall2')(d.ma2||[]).forEach((x,i)=>{const r=num(x);if(r!=null&&v)add(Math.abs(r-dist(180,v*[80,90,95][i]/100))<=10)});
    if(ty==='mfr')(d.mf||[]).forEach(r=>{const a=num(r&&r.v),e=num(r&&r.r);if(a!=null&&e!=null)add(Math.abs(a-e)<=10)});
    if(ty==='real8')(d.r8||[]).forEach(r=>{const p=parseT(r&&r.p),x=parseT(r&&r.r);if(p!=null&&x!=null)add(Math.abs(p-x)<=(ad?4:2))});
  });
  return [t,n];
}
/* écart moyen entre prévu et réalisé : le vrai indicateur de « gérer son allure » (plus bas = mieux) */
function ecartOf(sid,d){if(!d||d.st)return null;const s=defC(sid,d);const m=[];
  s.blocks.forEach(b=>{const [ty,a1]=bk(b);
    if(ty==='p130'){const e=num(d[a1]&&d[a1].ec);if(e!=null)m.push(Math.abs(e))}
    if(ty==='c3'){const c=d[a1];const vv=num(c&&c.v),dd=c3dist(c);if(vv!=null&&dd!=null)m.push(Math.abs(dd-vv)/2)}   /* 3' ramené à l'échelle du 1'30 */
  });return m.length?m.reduce((a,x)=>a+x,0)/m.length:null}
function ecartT(sid,d){if(!d||d.st)return null;const s=SBY[sid];const m=[];
  s.blocks.forEach(b=>{const [ty,a1]=bk(b);if(ty==='c500'){const c=d[a1]||{};const t=parseT(c.t),p=parseT(c.tp);if(t!=null&&p!=null)m.push(Math.abs(t-p))}});return m.length?m.reduce((a,x)=>a+x,0)/m.length:null}
function degreeOf(t,n){if(!n)return null;const r=t/n;return r>=0.75?4:r>=2/3-0.001?3:r>=1/3-0.001?2:1}

/* ---- AFL1 ---- */
function afl1(run,d){                                   /* Seconde (/12) */
  if(!d)return null;const F=run.sexe==='F';
  const d3=c3dist(d.c3),r130=p130real(d.p),e=num(d.p&&d.p.ec),reg=c3reg(d.c3);
  if(d3==null&&r130==null)return null;
  const n3=noteS(F?'F3':'G3',d3),n1=noteS(F?'F130':'G130',r130),z=zoneS(e),rg=reg==null?0:(reg>=-5?1:0);
  return {n3,n1,z:z?z[0]:0,zl:z?z[1]:'–',rg,tot:n3+n1+(z?z[0]:0)+rg,d3,r130};
}
/* Terminale (/12), protocole v6 : performance /6 (moyenne des deux 500 m, puis moyenne avec le 1’30, au quart de point) + indice technique /6.
   m1 = écart à la ligne (/3), m2 = écart au temps visé (/3), ec = écart moyen des deux 500 m en s, ind = indice technique.
   sans : courses courues sans projet écrit. Il manque un temps visé, un projet ou une course : pas de total. */
function afl1T(run,d){
  if(!d)return null;const sx=run.sexe==='F'?'F':'G';
  const t1=parseT(d.e1&&d.e1.t),t2=parseT(d.e2&&d.e2.t),p1=parseT(d.e1&&d.e1.tp),p2=parseT(d.e2&&d.e2.tp),r130=p130real(d.p),e=num(d.p&&d.p.ec);
  if(t1==null&&t2==null&&r130==null)return null;
  const n1=t1!=null?note500(sx,t1):null,n2=t2!=null?note500(sx,t2):null,n3=r130!=null?note130(sx,r130):null;
  const perf=[n1,n2,n3].every(x=>x!=null)?quart(((n1+n2)/2+n3)/2):null;const z=r130!=null?zoneT(e):null;
  const ec=[t1,p1,t2,p2].every(x=>x!=null)?(Math.abs(R(t1)-R(p1))+Math.abs(R(t2)-R(p2)))/2:null,m1=z?z[0]:null,m2=ptsTemps(ec),ind=m1!=null&&m2!=null?m1+m2:null;
  const sans=[t1!=null&&p1==null?'C1':'',t2!=null&&p2==null?'C2':'',e!=null&&r130==null?'C3':''].filter(Boolean);
  return {n1,n2,n3,perf,m1,m2,ec,e,ind,zl:z?z[1]:'–',tot:perf!=null&&ind!=null?perf+ind:null,sans,t1,t2,r130};
}
/* ---- PARCOURS MARCHE ---- */
const isM=run=>!!(run&&run.pc==='m');
/* v5.3 : T5 déjà remplie avec son 1'30 (avant le déplacement du 1'30 en T6) → ancienne T5, pour ne rien perdre */
const defC=(sid,d)=>sid==='t5'&&d&&d.p&&Object.keys(d.p).length?T5_OLD:SBY[sid];
/* v5.0 : séance marche déjà commencée avant la v5 (pas de d.v5) → anciennes séances ; sinon les nouvelles (d.v5 posé dès l'ouverture) */
const sessFor=(run,sid)=>{if(!isM(run))return defC(sid,run.seances&&run.seances[sid]);const d=run.seances&&run.seances[sid];
  if(d&&!d.v5){if(Object.keys(d).some(k=>k!=='_v'&&k!=='v5'))return SBYM_OLD[sid]||SBYM[sid];d.v5=1}return SBYM[sid]};
function m3dist(c){if(!c)return null;const t=num(c.t),p=num(c.pl);if(t==null&&p==null)return null;return (t||0)*200+(p||0)}
/* vitesse de marche (km/h) = distance du dernier 3’ « à fond » ÷ 50 */
function vmmOf(run,sid){const L=sessOf(cyOfSid(sid)),i=L.findIndex(s=>s.id===sid);for(let k=i;k>=0;k--){const x=run.seances&&run.seances[L[k].id];const dd=x&&m3dist(x.mx);if(dd)return dd/50}return null}
/* temps : note de la ligne atteinte (il faut être au moins aussi rapide) */
function noteMt(tab,t){if(t==null)return null;const L=BARM[tab];for(let i=0;i<L.length;i++)if(t<=L[i])return BARM.notes[i];return 0}
/* distance en 3’ : répartition régulière entre deux lignes, arrondie au quart de point le plus proche */
function noteMd(sx,dd){if(dd==null)return null;const A=BARM.D3[sx==='F'?'F':'G'];if(dd>=A[0][1])return 8;
  for(let i=0;i<A.length-1;i++){const [n1,d1]=A[i],[n2,d2]=A[i+1];if(dd>=d2)return Math.round((n2+(n1-n2)*(dd-d2)/(d1-d2))*4)/4}return 0}
/* projet de distance sur 3’ /4 : écart = réalisé − annoncé */
function projM(e){if(e==null)return null;const a=Math.abs(e);if(a<=5)return 4;if(e>0)return e<=15?3:2;return e>=-15?2:e>=-25?1:0}
function aflM(run,d,cy){if(!d)return null;const sx=run.sexe==='F'?'F':'G',T=cy==='T';
  const t1=parseT(d.w1&&d.w1.t),t2=parseT(d.w2&&d.w2.t),dd=m3dist(d.q),pr=num(d.q&&d.q.v);
  if(t1==null&&t2==null&&dd==null)return null;
  const nt=T?(t1!=null&&t2!=null?noteMt(sx+'2000',t1+t2):null):(t1!=null?noteMt(sx+'1000',t1):null),n3=noteMd(sx,dd);
  const perf=nt!=null&&n3!=null?R((nt+n3)/2*100)/100:null,pj=dd!=null&&pr!=null?projM(dd-pr):null;
  return {marche:true,nt,n3,perf,pj,d3:dd,e:dd!=null&&pr!=null?dd-pr:null,tot:perf!=null&&pj!=null?R((perf+pj)*100)/100:null,t1,t2,dd,pr};
}
const aflOf=(run,d,cy)=>isM(run)?aflM(run,d,cy):cy==='T'?afl1T(run,d):afl1(run,d);

/* ---- format compact pour le QR ---- */
const CUT=(s,n)=>String(s||'').slice(0,n);
function slimSeance(d){
  if(!d)return {};const o=JSON.parse(JSON.stringify(d));
  if(o.bl){['reu','con','nx'].forEach(k=>{if(o.bl[k])o.bl[k]=CUT(o.bl[k],40)})}
  ['aj','mot','rc','rc2','repw','pfw','wx'].forEach(k=>{if(o[k])o[k]=CUT(o[k],40)});if(o.cx&&o.cx.n)o.cx.n=CUT(o.cx.n,30);
  if(o.warm)o.warm=o.warm.map(x=>CUT(x,25));delete o._ref;
  if(o.pe&&o.pe.why)o.pe.why=CUT(o.pe.why,40);
  ['c3','k1','k2','e1','e2'].forEach(k=>{if(o[k])delete o[k].h});   /* heure d'arrivée : sert au minuteur de 10’ sur le téléphone, pas au professeur */
  if(o.mi){if(o.mi.th)o.mi.th=CUT(o.mi.th,30);if(o.mi.pb)o.mi.pb=CUT(o.mi.pb,30);if(o.mi.x)o.mi.x=o.mi.x.map(r=>r?{e:CUT(r.e,20),dd:CUT(r.dd,8),i:CUT(r.i,6),r:CUT(r.r,8),n:CUT(r.n,4)}:r)}
  ['c3','c3b'].forEach(k=>{if(o[k]&&o[k].lt)o[k].lt=o[k].lt.map(x=>R(x))});
  (function clean(x){for(const k in x){if(x[k]===''||x[k]==null)delete x[k];else if(typeof x[k]==='object')clean(x[k])}})(o);
  return o;
}
/* ---- pronostic du coach : même course cible que dans l'appli ---- */
function pronoTarget(s){for(const b of s.blocks.map(bk)){if(b[0]==='c500')return b;if(b[0]==='c3'&&b[1]==='c3')return b;if(b[0]==='p130'&&b[1]==='p')return b}return null}
function pronoReal(B,d){if(!B||!d)return null;const [ty,a1]=B;if(ty==='c500')return parseT(d[a1]&&d[a1].t);if(ty==='c3')return c3dist(d[a1]);return p130real(d[a1])}
function pronoErr(s,d){const B=pronoTarget(s);if(!B||!d)return null;const r=pronoReal(B,d);const bl=d.bl||{};const p=B[0]==='c500'?parseT(bl.pr):num(bl.pr);if(r==null||p==null||!r)return null;return Math.abs(p-r)/r*100}
function chargeOf(d){const bl=d&&d.bl||{};const r=num(bl.rpe);if(r==null)return null;return R(r*(num(bl.du)||60))}
/* ---- noms ---- */
const prenomDe=n=>{const w=String(n||'').trim().split(/\s+/);const pre=w.filter(x=>!(x===x.toUpperCase()&&/[A-ZÀ-Ý]/.test(x)));return (pre.length?pre:w).join(' ')};
const nomDe=n=>{const w=String(n||'').trim().split(/\s+/);const up=w.filter(x=>x===x.toUpperCase()&&/[A-ZÀ-Ý]/.test(x));return up.length?up.join(' '):(w.length>1?w[w.length-1]:'')};
/* Nom court sans ambiguïté dans une liste (homonymes) : « Alexandre », sinon « Alexandre D. », sinon « Alexandre DUPONT » */
function nomCourt(full,liste){const p=prenomDe(full),n=nomDe(full),L=(liste||[]).filter(x=>norm(x)!==norm(full));const np=x=>norm(prenomDe(x));
  if(!L.some(x=>np(x)===norm(p)))return p;const ini=n.charAt(0);if(ini&&!L.some(x=>np(x)===norm(p)&&nomDe(x).charAt(0)===ini))return p+' '+ini+'.';return p+(n?' '+n:'')}
const nomsGroupe=(rs,cl)=>{const L=(cl&&cl.eleves)||[];return rs.map(r=>r.full&&L.length?nomCourt(r.full,L):r.prenom)};
function slug(s){return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'').slice(0,24)}
function nomFichier(classe,eleve,sid,suffixe){const nom=nomDe(eleve),pre=prenomDe(eleve);
  return (slug(classe)||'Classe')+'_'+(slug(nom)+(pre?'_'+slug(pre):'')||'Eleve') /* prénom complet : deux élèves de même nom ne doivent pas donner le même fichier */+'_'+String(sid).toUpperCase()+(suffixe?'_'+suffixe:'')+'.json'}
/* ---- fiche « séance d'un élève » (fichier JSON et QR) ----
   run = {nom complet, sexe, vmaManuelle, seances:{sid:{…}}} */
function ctxSeance(run,sid){const d=run.seances&&run.seances[sid];if(!d)return null;if(isM(run))return Object.assign({},d,{_v:vmmOf(run,sid),_mar:1});const v=(vjOf(d)||vmaOf(run,sid));
  const L=sessOf(cyOfSid(sid)),i=L.findIndex(s=>s.id===sid);let ref=null;
  for(let k=i-1;k>=0&&ref==null;k--){const x=run.seances[L[k].id];if(!x)continue;const r=p130real(x.p2)||p130real(x.p);if(r)ref=R(r);else if(x.m130){const m=tp(x.m130.t,x.m130.p);if(m)ref=R(m)}}
  return Object.assign({},d,{_v:v||num(d._v),_ref:ref})}
function resumeSeance(run,sid){const d=run.seances&&run.seances[sid];if(!d)return null;const c=ctxSeance(run,sid);const [t,n]=tenus(sid,c);const s=SBY[sid];
  const a=s.eval?aflOf(run,d,cyOfSid(sid)):null;
  return {tenus:t,tentes:n,ecart:(v=>v==null?null:R(v))(ecartOf(sid,d)),ecart500:(v=>v==null?null:R(v))(ecartT(sid,d)),afl1:a&&a.tot!=null?a.tot:null,
    effort:num((d.bl||{}).rpe),charge:chargeOf(d),distance:distSeance(run,sid)||null,vma:c&&c._v?R(c._v*10)/10:null,statut:d.st||(d.ad?'adapte':'present'),marche:isM(run)||undefined}}

/* ---- T8, séance construite par le binôme : distance d'UNE répétition, lue dans « Distance / durée », sinon dans « Exercice »
   (« 250 m », « 250 », 45", 1’12 ; une durée est convertie avec la VMA et le %) ; null = illisible ---- */
function exMetres(x,v){if(!x)return null;const pct=num(x.i)||100;
  for(const c of [x.dd,x.e]){const t=String(c||'').toLowerCase().replace(/(\d)\s*(?:min(?:utes?)?|mn)\b/g,'$1’').replace(/(\d)\s*(?:s|sec|secondes?)\b/g,'$1"').replace(/''|’’|″/g,'"');
    let m=/(\d{2,4})\s*m(?![a-z])/.exec(t)||/^\s*(\d{3,4})\s*$/.exec(t);if(m)return +m[1];
    m=/(\d{1,2})\s*[’'′]\s*(\d{1,2})?/.exec(t);const s=m?+m[1]*60+ +(m[2]||0):(m=/(\d{1,3})\s*"/.exec(t))?+m[1]:null;
    if(s&&v)return R(dist(s,v*pct/100))}
  return null}
const nRep=x=>Math.max(1,Math.min(20,R(num(x&&x.n)||1)));
const repsT8=(d,v)=>[].concat(...((d.mi&&d.mi.x)||[]).map(x=>{const m=exMetres(x,v);return m==null?[]:Array(nRep(x)).fill(m)}));
/* volume rapide prévu (100 % de la VMA et plus), en mètres */
const volRapide=(d,v)=>((d.mi&&d.mi.x)||[]).reduce((t,x)=>{const m=exMetres(x,v);return m!=null&&(num(x.i)||100)>=100?t+m*nRep(x):t},0);

/* ---- Distance parcourue pendant la séance (échauffement compris), pour l'élève et le prof ---- */
function distSeance(run,sid){const d=run.seances&&run.seances[sid];if(!d||d.st)return 0;const s=sessFor(run,sid),v=isM(run)?vmmOf(run,sid):vmaOf(run,sid);let m=0;
  const plus=x=>{x=num(x);if(x!=null&&x>0)m+=x};
  s.blocks.forEach(b=>{const [ty,a1,a2,a3]=bk(b);
    if(ty==='warm'||ty==='warmT')plus(d.wfoot);
    else if(ty==='al4')(d.al||[]).forEach(r=>plus(r&&num(r.re)!=null?num(r.re)*50:null));
    else if(ty==='ct')(d.ct||[]).forEach(r=>plus(r&&num(r.r)!=null?num(r.r)*100:null));   /* tours du binôme, partagés à deux */
    else if(ty==='ann')plus(num(d.ann)!=null?num(d.ann)*20:null);
    else if(ty==='t3m')plus(c3dist(d.t3m));
    else if(ty==='ra')plus(num(d.ra)!=null?num(d.ra)*50:null);
    else if(ty==='ra2')plus(d.ra2);
    else if(ty==='m130')plus(d.m130&&tp(d.m130.t,d.m130.p));
    else if(ty==='c3')plus(c3dist(d[a1]));
    else if(ty==='p130')plus(p130real(d[a1]));
    else if(ty==='ser')(d[a1]||[]).forEach((r,i)=>{if(r&&parseT(r.tr)!=null&&a3[i])m+=a3[i][0]});
    else if(ty==='i36'||ty==='i36m'){const pl=ty==='i36'?Array(a2).fill(a1):[].concat(...a1.map(r=>Array(r[1]).fill(r[0])));(d.i36||[]).forEach((x,i)=>{if(x&&v&&pl[i])m+=v*pl[i]/100*10})}
    else if(ty==='i112')(d.c112||[]).forEach(x=>plus(num(x)!=null?num(x)*20:null));
    else if(ty==='tours')(d.tr||[]).forEach(r=>{if(r&&parseT(r.t)!=null)m+=200});
    else if(ty==='t3624'||ty==='rt')(d[ty==='t3624'?'ts':'rt']||[]).forEach(x=>plus(num(x)!=null?num(x)*10:null));
    else if(ty==='rel5'){if(parseT(d.rlt)!=null)m+=2500}
    else if(ty==='c500'){if(parseT(d[a1]&&d[a1].t)!=null)m+=500}
    else if(ty==='e130')plus(d.e130&&d.e130.r90);
    else if(ty==='real8'){const L=repsT8(d,v);(d.r8||[]).forEach((r,i)=>{if(r&&parseT(r.r)!=null&&L[i])m+=L[i]})}
    else if(ty==='m3')plus(m3dist(d[a1]));
    else if(ty==='m1000'){if(parseT(d[a1]&&d[a1].t)!=null)m+=1000}
    else if(ty==='mall')(d.ma||[]).forEach(plus);
    else if(ty==='mall2')(d.ma2||[]).forEach(plus);
    else if(ty==='mfr')(d.mf||[]).forEach(r=>plus(r&&r.r));
  });
  return R(m)}

/* =====================================================================
   v5.0 · BILAN DU COACH : chiffres lus dans le carnet, objectifs vérifiés à la séance suivante
   ===================================================================== */
const sg=x=>(x>=0?'+':'−')+R(Math.abs(x));
function chiffres(s,d,v){const L=[];if(!s||!d)return L;const nb=[];
  const add=(k,txt,sig,w)=>L.push({k,txt,sig,w:w||0});
  const deuxS=s.blocks.filter(b=>bk(b)[0]==='ser').length>1,nomS=a=>{if(!deuxS)return '';const D=a.map(r=>r[0]);return D.every(x=>x===D[0])?` sur ${D.length} × ${D[0]} m`:` de ${D[0]} à ${D[D.length-1]} m`};   /* T3 : deux séries, deux phrases différentes */
  s.blocks.forEach(b=>{const [ty,a1,a2,a3]=bk(b);
    if(ty==='ser'&&v){const df=[];(d[a1]||[]).forEach((r,i)=>{const t=parseT(r&&r.tr),row=a3[i];if(t!=null&&row)df.push(t-prevu(row[0],pctRow(row),v))});
      if(df.length>=2){const m=df.reduce((a,x)=>a+x,0)/df.length,sp=Math.max(...df)-Math.min(...df);
        add(a1+'m',`Écart moyen aux temps prévus${nomS(a3)} : ${sg(m)} s`,m>2?'lent':m<-2?'vite':'ok',Math.abs(m));
        if(sp>4)add(a1+'s',`Écart entre la répétition la plus juste et la moins juste${nomS(a3)} : ${R(sp)} s`,'irreg',sp/2)}}
    if(ty==='c3'){const c=d[a1];const rg=c3reg(c),dd=c3dist(c),an=num(c&&c.v);
      if(rg!=null)add(a1+'r',`2e moitié du 3’ par rapport à la 1re : ${sg(rg)} m`,rg<-10?'fin':rg>10?'prudent':'ok',Math.abs(rg)/5);
      if(dd!=null&&an!=null)add(a1+'a',`Écart du 3’ à l’annonce : ${sg(dd-an)} m`,dd<an-10?'projHaut':dd>an+10?'projBas':'ok',Math.abs(dd-an)/5)}
    if(ty==='p130'){const e=num(d[a1]&&d[a1].ec);if(e!=null)add(a1,`Écart du 1’30 au projet : ${sg(e)} m`,e<-5?'projHaut':e>5?'projBas':'ok',Math.abs(e)/2)}
    if(ty==='c500'){const c=d[a1]||{};const t=parseT(c.t),ps=parseT(c.ps),pj=parseT(c.tp);if(t!=null)nb.push(t);
      if(t!=null&&ps!=null){const x=t-2*ps;add(a1+'h',`${esc0(a2)} : 2e 250 m moins 1er ${sg(x)} s`,x>2?'fin':x<-2?'prudent':'ok',Math.abs(x))}
      if(t!=null&&pj!=null)add(a1+'p',`${esc0(a2)} : écart au temps visé ${sg(t-pj)} s`,t-pj>2?'lent':t-pj<-2?'vite':'ok',Math.abs(t-pj))}
    if(ty==='i36'||ty==='i36m'){const r=d.i36||[];const nT=r.filter(x=>x==='T').length,nL=r.filter(x=>x==='L').length,n=r.filter(Boolean).length;
      if(n)add('i36',`Plots : ${nT} trop tôt, ${nL} trop tard sur ${n}`,nT>=2&&nT>=nL?'plotTot':nL>=2?'plotTard':'ok',(nT+nL)/1.5)}
    if(ty==='i112'&&v){const r=(d.c112||[]).map(num).filter(x=>x!=null);if(r.length){const ok=r.filter(c=>Math.abs(c-v*a1/100)<=1).length;add('i112',`Coupelles atteintes : ${ok} / ${r.length}`,ok<r.length-1?'coupelle':'ok',(r.length-ok))}}
    if(ty==='m3'&&a1!=='mx'){const c=d[a1];const dd=m3dist(c),pr=num(c&&c.v);if(dd!=null&&pr!=null)add(a1,`Écart du 3’ au projet : ${sg(dd-pr)} m`,dd<pr-10?'projHaut':dd>pr+10?'projBas':'ok',Math.abs(dd-pr)/5)}
    if(ty==='m1000'){const c=d[a1]||{};const t=parseT(c.t),pj=parseT(c.tp),ps=parseT(c.ps);if(t!=null)nb.push(t);
      if(t!=null&&pj!=null)add(a1+'p',`${esc0(a2)} : écart au temps visé ${sg(t-pj)} s`,t-pj>10?'lent':t-pj<-10?'prudent':'ok',Math.abs(t-pj)/4);
      if(t!=null&&ps!=null){const x=t-2*ps;add(a1+'h',`${esc0(a2)} : 2e 500 m moins 1er ${sg(x)} s`,x>10?'fin':'ok',Math.abs(x)/4)}}
    if(ty==='mfr'){const e=(d.mf||[]).map(r=>{const a=num(r&&r.v),x=num(r&&r.r);return a!=null&&x!=null?x-a:null}).filter(x=>x!=null);
      if(e.length){const m=e.reduce((a,x)=>a+Math.abs(x),0)/e.length;add('mf',`Écart moyen aux annonces : ${R(m)} m`,m>10?'irreg':'ok',m/5)}}
    if(ty==='mall2'&&v){const e=(d.ma2||[]).map((x,i)=>{const r=num(x);return r!=null?r-dist(180,v*[80,90,95][i]/100):null}).filter(x=>x!=null);
      if(e.length){const m=e.reduce((a,x)=>a+Math.abs(x),0)/e.length;add('ma2',`Écart moyen aux 3 allures : ${R(m)} m`,m>10?'irreg':'ok',m/5)}}
    if(ty==='real8'){const e=(d.r8||[]).map(r=>{const p=parseT(r&&r.p),x=parseT(r&&r.r);return p!=null&&x!=null?Math.abs(x-p):null}).filter(x=>x!=null);
      if(e.length){const m=e.reduce((a,x)=>a+x,0)/e.length;add('r8',`Écart moyen sur les allures de sa séance : ${R(m)} s`,m>2?'irreg':'ok',m)}}
  });
  if(nb.length===2){const x=nb[1]-nb[0];add('nb',`2e course moins 1re : ${sg(x)} s`,x>(s.blocks.some(b=>bk(b)[0]==='m1000')?15:3)?'fin':'ok',Math.abs(x)/2)}
  return L.sort((a,b)=>b.w-a.w)}
/* 25/12/2026 : à l'épreuve, « C1 » et « C2 » (les deux s'appelaient « 500 m » : deux phrases identiques, deux chiffres différents) */
const esc0=t=>{const m=/^(C\d) · /.exec(String(t||''));return m?m[1]:String(t||'')};
/* valeur réalisée pour un objectif, lue dans la séance suivante */
function objReal(k,dn){if(!dn||dn.st)return null;const T=x=>parseT(x);
  if(k==='p250')return T(dn.e1&&dn.e1.ps);
  if(k==='ec2'){const a=T(dn.e1&&dn.e1.t),b=T(dn.e2&&dn.e2.t);return a!=null&&b!=null?b-a:null}
  if(k==='p130')return p130real(dn.p);
  if(k==='r8'){const e=(dn.r8||[]).map(r=>{const p=T(r&&r.p),x=T(r&&r.r);return p!=null&&x!=null?Math.abs(x-p):null}).filter(x=>x!=null);return e.length?R(e.reduce((a,x)=>a+x,0)/e.length*10)/10:null}
  if(k==='mp500')return T(dn.w1&&dn.w1.ps);
  if(k==='mec2'){const a=T(dn.w1&&dn.w1.t),b=T(dn.w2&&dn.w2.t);return a!=null&&b!=null?b-a:null}
  if(k==='m3p')return m3dist(dn.q);
  if(k==='m1k')return T(dn.k1&&dn.k1.t);return null}
const nextSid=sid=>{const L=sessOf(cyOfSid(sid)),i=L.findIndex(s=>s.id===sid);return i>=0&&L[i+1]?L[i+1].id:null};
const prevSid=sid=>{const L=sessOf(cyOfSid(sid)),i=L.findIndex(s=>s.id===sid);return i>0?L[i-1].id:null};
/* objectif fixé par le coach à la séance sid → tenu à la séance suivante ? */
function objTenu(run,sid){const d=run.seances&&run.seances[sid],o=d&&d.bl&&d.bl.obj;if(!o||!o.k||o.v==null||o.v==='')return null;const D=OBJ_T[o.k];if(!D)return null;
  const tv=D.time?parseT(o.v):num(o.v),ns=nextSid(sid),dn=ns&&run.seances&&run.seances[ns];const r=objReal(o.k,dn);
  if(tv==null)return null;if(r==null)return {k:o.k,v:tv,r:null,ok:null,pris:dn&&dn.obp||null};
  return {k:o.k,v:tv,r,ok:D.max?r<=tv:Math.abs(r-tv)<=D.tol,pris:dn&&dn.obp||null}}
