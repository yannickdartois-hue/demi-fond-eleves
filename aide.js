/* aide.js — mode d'emploi de l'appli élève demi-fond (lu par eps-aide.js) */
window.EPS_AIDE={appli:'Demi-fond · Élève',bouton:false,publics:[
{id:'eleve',titre:'Élève',chapitres:[
{t:'Échauffement, vitesse sur 3’, distance',html:`<ul>
<li><b>Échauffement</b> (chaque séance) : cardio jusqu’aux 3 signes, articulaire de bas en haut, 4 étirements actifs-dynamiques, 3 exercices de renforcement, 4 gammes au choix dans le catalogue illustré, puis accélérations et passage à l’allure du jour. Touche une image pour la cocher.</li>
<li><b>Seconde</b> : le <b>test 36"/24"</b> (S2) donne <b>ta VMA</b> (moyenne des 10 plots), qui règle tes récupérations et tes séries. Ta <b>vitesse sur 3’</b>, qui règle tes cibles d’épreuve, en est déduite (VMA ÷ 0,86), puis remplacée dès la S4 par ton vrai 3’ couru en S3.</li>
<li><b>Une étape à la fois</b> : quand une étape est finie, touche <b>« ✓ Étape terminée »</b> : elle se replie en une ligne (numéro, titre, résultat). Touche la ligne pour la rouvrir.</li>
<li>Les séries courtes se font <b>en alternance</b> dans le binôme : la course de l’un est la récupération de l’autre.</li>
<li>📏 La <b>distance de la séance</b> s’affiche sous ta vitesse : échauffement compris.</li>
</ul>`},
{t:'🚶 Parcours marche',html:`<ul>
<li>Si ton professeur te l’a proposé (asthme, avis médical) : onglet Groupe → touche ton nom dans <b>Parcours marche</b>. Tes séances deviennent des séances de marche, ton camarade continue à courir.</li>
<li>Avant chaque séance : traitement 15 min avant si ton médecin l’a prescrit, inhalateur <b>sur toi</b>. Tu siffles, tu tousses, ta poitrine serre : tu t’arrêtes et tu préviens le professeur.</li>
<li>Règle de marche : un pied toujours au sol.</li>
</ul>`},
{t:'📷 Ouvrir la séance du jour',html:`<ul>
<li>En début de cours, le professeur affiche le <b>QR du jour</b>. Scanne-le (bandeau 🔒 → <span class="bouton">📷 Scanner le QR du jour</span>, ou « Scanner le QR de la classe ») : la séance du jour s’ouvre pendant 2 heures. Rien à taper.</li>
<li>Sans ce QR, tu peux tout consulter, mais rien saisir : la saisie se fait en cours.</li>
<li>QR refusé ? Lis le message : QR d’un autre jour (vérifie la date du téléphone), d’une autre classe ou abîmé. Demande le QR du jour à ton professeur.</li>
</ul>`},

{t:'Commencer (premier cours)',html:`<ol>
<li>Touche <span class="bouton">Scanner le QR de la classe</span> et vise le QR que le professeur affiche (le <b>QR d’inscription</b>, avec la liste de la classe).</li>
<li>Choisis un <b>code secret à 4 chiffres</b> pour ton binôme et retiens-le : il sera demandé à chaque cours. Personne d’autre ne peut ouvrir ton carnet.</li>
<li>Dans <b>Groupe</b>, choisis vos deux noms dans la liste, et fille ou garçon (les barèmes sont différents). Un 3e élève seulement si le professeur le demande (élève seul, partenaire blessé).</li>
</ol><p class="astuce">Aux cours suivants : touche le nom de ton binôme sur l’accueil, puis votre code.</p>`},
{t:'Pendant la séance : « Sur la piste »',html:`<ul>
<li>La séance du jour s’ouvre toute seule. Pour en changer : le bouton <span class="bouton">S4 ▾</span> en haut.</li>
<li>Touche le prénom de celui qui court. Le <b>coach</b> (l’autre élève) tient la tablette, chronomètre et note : quelques secondes par course.</li>
<li>Remplissez <b>une étape à la fois</b> : les numéros en haut montrent où vous en êtes (✓ = remplie). Glisse le doigt à gauche ou à droite pour changer d’étape.</li>
<li><b>Avant de courir, valide ton projet</b> : touche <span class="bouton">✓ Je vise …</span>, ou change-le avec − et +. Le chrono et les cases d’arrivée s’affichent ensuite. Au 1’30, l’appli part de ton dernier 1’30 couru.</li>
<li>Dans une série, touche <span class="bouton">⏸ Récup … · au tour de …</span> sous la course notée : la tablette passe au partenaire, à la même étape.</li>
<li>Épreuve : les <b>10’ de récupération</b> se comptent toutes seules, un minuteur par coureur, à partir de son arrivée.</li>
<li>Les boutons <span class="bouton">−</span> et <span class="bouton">+</span> évitent le clavier. <span class="bouton">⏱ Compter en direct</span> compte les tours et bipe à mi-course. Page rechargée en pleine course ? Rouvre ton carnet : le comptage reprend là où il en était.</li>
<li>Absent, blessé, pratique adaptée : touche <i>Absent, blessé, adapté ?</i> sous le titre de la séance.</li>
</ul>`},
{t:'Fin de séance : bilan et envoi (5 min)',html:`<ol>
<li>Après les étirements, touche <span class="bouton">Fin de séance · 5 min</span> : chacun remplit son bilan (ce que le coach a vu, réussite, conseil, effort ressenti…).</li>
<li><b>Hors zone</b> (projet pas tenu) : note la <b>distance réellement parcourue</b> (tours × 200 m + plot d’arrêt) : elle sert de départ à ton prochain projet.</li>
<li>Onglet <b>Envoyer</b> : <span class="bouton">☁️ Envoyer en ligne</span> (fichiers déposés sur le Nuage du professeur) <b>ou</b> <span class="bouton">▦ Montrer le QR au prof</span> (souvent un seul QR pour le binôme ; s’il y en a plusieurs : « Suivant » après chaque bip, « Terminé » sur le dernier).</li>
</ol><p class="attention">Une séance pas encore envoyée est signalée par un <b>!</b> orange (bouton de séance, onglet Envoyer). Elle reste sur la tablette : envoyez-la au cours suivant.</p>`},
{t:'Mon projet, mes zones',html:`<ul>
<li>Un projet compte comme <b>tenu</b> s’il est atteint <b>et ambitieux</b> (au moins 95 % de ce que permet ta VMA, ou de ta dernière distance). Un projet trop prudent s’affiche « tenu, mais trop prudent : ne compte pas ».</li>
<li>Au 1’30 : la <b>zone</b> dépend de la distance entre toi et la ligne au coup de sifflet. Un plot tous les 5 m ; <b>entre deux plots, prends le plus loin de la ligne</b> (7 m avant → 10 m avant).</li>
<li><b>Terminale, épreuve (T7 et T9)</b> : note sur 12 = performance sur 6 + <b>indice technique</b> sur 6. L’indice technique récompense celui qui tombe juste : 3 points pour l’arrivée au 1’30, 3 points pour tes temps visés sur les deux 500 m. Ton projet s’écrit avant la course : une fois l’arrivée notée, il ne se change plus.</li>
<li>En Seconde, les notions arrivent séance après séance : l’étiquette <b>nouveau</b> signale ce qui apparaît aujourd’hui.</li>
<li>Onglet <b>Moi</b> : tes courbes de progression et tes cibles calculées avec ta VMA.</li>
</ul>`},
{t:'Changer de groupe, de tablette, code oublié',html:`<ul>
<li><b>Un élève change de groupe</b> : Groupe → « … part » affiche son QR ; le nouveau groupe le scanne (« Scanner le QR de l’élève »). Toutes ses séances le suivent.</li>
<li><b>Changer de tablette</b> : Groupe → « Enregistrer le carnet du groupe » (fichier chiffré), puis « Reprendre un carnet » sur l’autre tablette et votre code secret habituel.</li>
<li><b>Code oublié</b> : touche « Code oublié ? », montre le QR au professeur, scanne sa réponse et choisis un nouveau code.</li>
<li>Le carnet se ferme seul : sur une tablette partagée (plusieurs carnets), après 20 min sans toucher l’écran ou 2 min de veille ; sur un téléphone avec un seul carnet, après 2 h (la durée du cours). Touche <span class="bouton">Fermer</span> en partant.</li>
</ul>`},
{t:'Chrono, lecture facilitée',html:`<ul><li>Onglet <b>Chrono</b>, en bas : le chronomètre et le pouls ❤ s’ouvrent au-dessus de la barre, sans quitter la séance. Bande fermée, le temps qui tourne reste affiché dans l’onglet.</li>
<li><b>Chrono de classe</b> (bouton dans cette bande) : un chrono avec bips et voix pour le coach (36"/36", 3’, 1’30…).</li>
<li><b>Lecture facilitée</b> (case en haut de ce mode d’emploi) : la même police partout, titres compris, avec des lettres et des lignes plus espacées, utile en cas de dyslexie. Le choix vaut pour toutes les applis EPS de la tablette.</li></ul>`}]},
{id:'prof',titre:'Professeur',chapitres:[
{t:'Mettre en place la classe',html:`<ol>
<li>Dans l’<b>outil prof</b> (Classes) : importez la liste Pronote, choisissez le niveau, collez le lien de dépôt du Nuage (« Demande de fichier »).</li>
<li>Au premier cours, affichez le <b>QR d’inscription</b> (bouton « 📋 Nouveau téléphone ? » sous le QR de démarrage) : chaque binôme le scanne sur sa tablette. Il apporte la liste, le niveau, le lien (jamais affiché aux élèves) et votre clé de copie de secours.</li>
<li>Une tablette sert à plusieurs binômes et plusieurs classes : chaque carnet est chiffré par le code de son binôme.</li></ol>`},
{t:'Récupérer les séances',html:`<ul><li><b>QR</b> : en fin de cours, chaque binôme montre un seul QR ; outil prof → Recevoir → Scanner (la caméra reste ouverte).</li>
<li><b>En ligne</b> : les élèves déposent leurs fichiers sur le Nuage ; téléchargez le dossier (.zip) et importez-le dans l’outil prof. Une copie de secours chiffrée de chaque carnet arrive aussi.</li>
<li>Code oublié par un binôme : scannez le QR « code oublié » de sa tablette dans l’outil prof, il affiche le QR de déverrouillage.</li></ul>`},
{t:'Montrer l’appli à un collègue',html:`<p>Lien de démonstration (groupe fictif, rien n’est enregistré) : <b>…/demi-fond-eleves/?demo</b> (Seconde) ou <b>?demo=T</b> (Terminale). Sur l’accueil : « Démo Seconde » / « Démo Terminale ».</p>`},
{t:'Sur la piste : conseils pratiques',html:`<ul><li>Ouvrez l’appli une fois avec du réseau avant le cours : ensuite elle s’ouvre même sans réseau.</li>
<li>Un bandeau « Recharger » signale une nouvelle version : touchez-le quand les tablettes sont au calme.</li>
<li>Prévoyez une caisse pour les tablettes au bord de la piste.</li></ul>`}]}
]};
