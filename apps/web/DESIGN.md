# Struo : DESIGN.md (proposition, à valider)

Tiré de mesures, pas d'impressions : `C:/Users/messa/Desktop/code/references/teardowns/` (un dossier par site, fichier TEARDOWN.md) (Osborne Systems,
PDA Architecture, Linear) et de l'analyse de Yoji. Rien ici n'est encore codé dans l'application.

## 1. L'idée unique

**Le bâtiment qui monte.** Un seul objet du métier porte Struo partout, comme le tuyau porte
Osborne et la vidéo aérienne porte PDA :

| Où | Ce que fait le bâtiment |
|---|---|
| Landing | Il reste à l'écran pendant tout le défilement et gagne un étage à chaque partie du texte |
| Fiche chantier | Il montre l'avancement réel : un étage par phase, plein si finie, en cours à moitié, en orange si en retard |
| Liste des chantiers | Une silhouette miniature par ligne, à la place d'une barre de pourcentage |
| Connexion, 404, vide | Le même bâtiment : fini (connexion), dalle seule « Chantier 0 % » (404), terrain nu (vide) |

## 2. Typographie

| Règle | Valeur | D'où |
|---|---|---|
| Une seule famille | DM Sans Variable ; Manrope 800 retiré | Osborne et PDA : une famille, une ou deux graisses |
| Deux graisses | 400 et 560 (jamais 700 ou 800) | Linear 510, PDA 500/600 |
| Chiffres | chiffres tabulaires partout, police à chasse fixe pour codes et montants dans les tableaux | Linear (Berkeley Mono) |
| Application | 12 · 13 · 14 · 16 · 20 · 28 · 40 px ; texte d'interface 13 px, métadonnées 12 px | Linear vit entre 12 et 14 px |
| Landing | 15 · 20 · 32 · 56 · 96 · 160 px ; interlignes 1,0 pour les titres, interlettrage −2 % | Osborne 12 à 180 px, h1 100/90 |
| Mobile | titres landing ÷ 2,5 (160 → 64, 96 → 40) | Osborne 180 → 44 |

La hiérarchie vient de la **taille et de la place**, pas du gras.

## 3. Couleur

| Rôle | Valeur | Règle |
|---|---|---|
| Papier | #f8f7f1 (application), #f3f2e9 (landing) | Couleur du matériau, comme le papier de PDA |
| Encre | #202820, gris #46524b et #5a665f | Vert très sombre, déjà en place |
| Rail et nuit | #14201b | Navigation, sections sombres de la landing |
| Action | orange #b9461e | **Seul accent.** Bouton principal, mot clé d'un titre, retard. Rien d'autre |
| Données | #2f4a3e, #7a8f84, #b9944a | Séries des graphiques uniquement |

## 4. Forme

| Élément | Règle | D'où |
|---|---|---|
| Cadres | Aucun sur la landing. Dans l'application, un cadre seulement autour de ce qu'on manipule (formulaire, panneau ouvert) | PDA : aucune carte, aucune ombre |
| Séparations | filets de 1 px, fonds décalés d'un ton | Linear |
| Rayons | 6 px (champs, panneaux), pilule (boutons de la landing) | Osborne 6 px, PDA pilule |
| Ombres | aucune, sauf menus flottants : anneau 1 px + halo doux | Linear |
| Espacement | base 4 dans l'application (4 · 8 · 12 · 16 · 24 · 32), base 8 sur la landing (8 · 16 · 32 · 64 · 144) | Linear, Osborne |

## 5. Images

- **Vraies photos de chantier** dans l'application (fiche, liste en vue Photos, rapports) et sur la landing.
- Plus aucune capture d'écran de l'ancienne interface sur la landing : les morceaux d'interface
  sont recréés en HTML, à la taille réelle, comme Linear.
- Le bâtiment est un dessin isométrique en SVG, construit par étages (un groupe par étage).

## 6. Mouvement

| Où | Règle | D'où |
|---|---|---|
| Survols de l'application | 100 ms, `cubic-bezier(.25,.46,.45,.94)` | Linear |
| Landing | 420 ms, `cubic-bezier(.36,.33,0,1)` ; titres révélés par mots | Osborne |
| Bâtiment de la landing | lié au défilement (CSS scroll-timeline, repli JavaScript), pas de bibliothèque lourde | Linear : tout en CSS |
| Défilement doux | non : il gêne les lecteurs d'écran et les téléphones lents | PDA l'utilise, choix assumé de ne pas suivre |
| Mouvement réduit | tout apparaît fini, sans animation | Exigence du jury |

## 7. Ce qu'on ne fait pas

- Pas de grille de cartes de fonctionnalités (les « carrés »).
- Pas de deuxième accent, pas de dégradé, pas de verre dépoli.
- Pas d'icône décorative dans un rond coloré.
- Pas de chiffre qui n'existe pas dans le produit.

## 8. Les deux pièces témoins, à faire ensuite

1. **Fiche chantier** à ce niveau : bâtiment d'avancement, photos, quatre chiffres en tête, écart en mots.
2. **Section landing** : le bâtiment fixe qui monte d'un étage par pilier, texte libre à côté, sans boîte.

Chacune est notée par le jury (nouveau critique à chaque fois) avant de toucher au code de production.
