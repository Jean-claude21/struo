# 094 — Le matin préparé (application de bout en bout)

Maquettes validées par trois tours de critiques à l'aveugle (gérante BTP, designer produit, juré),
verdict GO au tour 3 : `maquettes/struo-ux/espace.html` (Aujourd'hui, Terrain, Finances, Chantiers),
`portail.html`, `chef.html`. Système visuel : `apps/web/DESIGN.md` (DM Sans, un seul orange, le
bâtiment comme signature, chasse fixe pour les références seulement). Pas de bibliothèque d'interface
nouvelle (décision du 2026-12-09 : on continue sans UI SDK).

## Règle commune

Struo prépare, la personne valide. Chaque écran s'ouvre sur une phrase qui dit ce qui attend, avec
de vrais chiffres. Un seul orange plein par liste (l'action principale) ; orange pour un blocage,
ambre pour ce qui est à surveiller, neutre pour le reste. Rien ne part, ne se paie ni ne s'efface
sans un geste humain.

## Écrans

| Écran | Route | Ce qui change |
|---|---|---|
| Aujourd'hui (gérant, admin) | `/app` | Phrase « N décisions vous attendent », registre de l'argent (impayés échus, encaissé cette semaine, rapports à valider, conformité), « À décider » avec une action par ligne, chantiers dessinés en petits bâtiments contre le prévu |
| Terrain | `/app/field` | Boîte de réception : liste à gauche (imprévus en tête, puis par chantier), rapport à droite ; avancement proposé modifiable ; Valider / Renvoyer avec une question ; clavier J K V R ; ce que Struo IA lit sur les photos |
| Finances | `/app/finance` | Trésorerie 13 semaines avec le seuil « 2 semaines de dépenses », factures échues triables (ancienneté, montant), une seule relance pleine, relance rédigée à l'ouverture |
| Chantiers | `/app/projects` | Groupes Bloquent / À surveiller / En règle / Terminés avec la raison en une ligne, petit bâtiment, avancement contre le prévu, frise des jalons sur la ligne |
| Portail du client | `/portal/$token` | « Votre projet est construit à X % », le bâtiment, les étapes en mots simples, le dernier message de l'entreprise, les photos validées, ce qu'il reste à faire et à payer, les contacts |
| App du chef | `/field` | Accueil « ce que je dois envoyer aujourd'hui » par chantier, demandes du bureau en tête, état de chaque rapport (gardé sur le téléphone, envoyé, validé, renvoyé), cibles de 48 px |

## Struo IA lit les photos (nouveau, réel)

Quand un rapport arrive avec des photos, le serveur demande au modèle de vision une lecture courte :
ce que les photos montrent, ce qu'elles ne montrent pas, et si elles soutiennent l'avancement
proposé. Le résultat est rangé sur le rapport (`site_report.ai_reading`) et affiché au bureau sous
« Sur les photos ». Sans clé de modèle, rien n'est affiché (pas d'invention). La lecture ne change
jamais un chiffre : seul le geste « Valider » applique l'avancement.

Ce qui n'est pas promis : l'app du chef n'écrit pas le rapport par IA sur le téléphone (sans réseau,
c'est impossible) ; le chef envoie photos, voix et avancement, la lecture se fait au serveur.

## Données

- `site_report.ai_reading jsonb` (seen, notSeen, supports, model) et
  `ai_reading_status text` (`none`, `pending`, `done`, `failed`) : migration avec la RLS existante
  de la table (même table, pas de nouvelle donnée hors `org_id`).
- Tableau de bord : encaissé des 7 derniers jours, plus ancien impayé, documents expirés, rapports à
  valider (comptes SQL, jamais dans le navigateur).
- Trésorerie : seuil = deux semaines de sorties moyennes prévues, calculé au serveur (`cashForecast`), jamais dans le navigateur.

## Preuves attendues

Captures clair, sombre et téléphone de chaque écran ; tests du cœur pour la lecture (sans clé : rien ;
avec un faux lecteur : rangée et affichée) et pour les nouveaux comptes du tableau de bord ;
`pnpm check` vert ; trois critiques à l'aveugle sur l'application réelle.
