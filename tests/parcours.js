/* Élève virtuel · Demi-fond élève (12/12/2026)
   Parcours en démo (Seconde puis Terminale) : accueil, code du groupe, chaque séance étape par étape et son bilan,
   les onglets Moi, Chrono, Groupe, Envoyer. Contrôles : tests/eps-verif.js.
   En local : python3 -m http.server 8830 (dossier parent), puis node demi-fond-eleves/tests/parcours.js */
'use strict';
const V = require('./eps-verif.js');
const js = (page, f, a) => page.evaluate(f, a);
const demo = (p, cy) => js(p, cy => {if(!DEMO || !G || G.cy !== cy)ouvrirDemo(cy);document.querySelectorAll('.toast').forEach(t => t.remove())}, cy);
const ecrans = [
  {nom:'Accueil (appareil neuf)', aller:p => js(p, () => {if(typeof DEMO !== 'undefined' && DEMO){DEMO = false;G = null}render()})},
  {nom:'Code du groupe (4 cases)', aller:p => js(p, () => demanderCode('Ouvrir le carnet', 'Code secret du groupe', async c => {if(c !== '1234')throw new Error('Code faux.')}, false))},
];
for(const cy of ['S', 'T']){
  const niv = cy === 'S' ? 'Seconde' : 'Terminale';
  for(let s = 0; s < 9; s++)for(const ph of ['piste', 'fin'])for(let k = 0; k < (ph === 'fin' ? 1 : 8); k++)
    ecrans.push({nom:`${niv} · séance ${s + 1} · ${ph === 'fin' ? 'bilan' : 'étape ' + (k + 1)}`, max:3, aller:async p => {
      await demo(p, cy);
      const ok = await js(p, ({s, ph, k}) => {const L = curSessOf(G);if(!L[s])return false;closeModal && closeModal();V.sid = L[s].id;V.tab = 'seance';V.ri = 0;V.ph = ph;
        const st = stepList(SBY[V.sid], ph);if(!st[k])return false;V.cur = k;render();return true}, {s, ph, k});
      if(!ok)throw new Error('SAUTER')}});
  for(const t of ['moi', 'chrono', 'groupe', 'envoi'])ecrans.push({nom:`${niv} · onglet ${t}`, aller:async p => {await demo(p, cy);await js(p, t => {closeModal && closeModal();V.tab = t;render()}, t)}});
}
V.lancer({appli:'demi-fond-eleves', ecrans});
