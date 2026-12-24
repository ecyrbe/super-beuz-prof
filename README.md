# Super Beuz Prof

**Sauvez le mariage.**

Un platformer 2D rétro, drôle et entièrement en français, construit avec **Phaser 3**, **TypeScript** et **Vite**.

Le jour de son mariage, le professeur Beuz voit La Blondasse débarquer à la mairie : elle l'accuse d'avoir révoqué son accès Excel et enlève Camille. Beuz traverse toute la France — Lyon, Paris, Nantes, Châteaubriant puis Bourg-en-Bresse — pour la sauver, récupérer les copies volées et démasquer ceux qui ont monté toute cette histoire.

## Aperçu

| Écran-titre | Choisir une partie |
| :---: | :---: |
| [![Écran-titre de Super Beuz Prof](docs/screenshots/title.png)](docs/screenshots/title.png) | [![Écran de choix des six emplacements de sauvegarde](docs/screenshots/save-slots.png)](docs/screenshots/save-slots.png) |
| **Carte de la campagne** | **Gameplay** |
| [![Carte de la campagne](docs/screenshots/map.png)](docs/screenshots/map.png) | [![Gameplay dans le niveau Autoroute](docs/screenshots/gameplay.png)](docs/screenshots/gameplay.png) |
| **Cinématique d'ouverture** | **Cartes de héros** |
| [![Cinématique d'ouverture à la mairie](docs/screenshots/cutscene.png)](docs/screenshots/cutscene.png) | [![Collection de cartes de héros](docs/screenshots/trophy-room.png)](docs/screenshots/trophy-room.png) |
| **Cinématiques** | **Crédits** |
| [![Galerie de cartes de cinématiques](docs/screenshots/cinematics.png)](docs/screenshots/cinematics.png) | [![Écran des crédits](docs/screenshots/credits.png)](docs/screenshots/credits.png) |

## Le jeu

- **15 actes jouables** sur une carte de France colorée, dont un niveau surprise à bord de la fusée de Pierre, un niveau mécanique dans le TGV pour Nantes et 6 boss (dont Gri, qui lance 3 feuilles de PV en ligne droite avant de devenir vulnérable et demande 4 touches). Chaque combat de boss s’ouvre sur une transition caméra fluide, un titre « Prépare-toi au combat » au nom du boss et une grille qui surgit du sol pour bloquer le retour en arrière.
- **12 cartes de héros** à collectionner, dont un petit passager surprise. Vaincre un boss débloque immédiatement sa carte dans les Trophées.
- **24 cinématiques** : ouverture, introductions des actes (dont la fusée et le train), victoires de boss, décollage en fusée et final à Bourg-en-Bresse, dans une galerie à grandes cartes (3 rangées visibles, défilement par rangées à la molette).
- **Carte intuitive au clavier** : sur la carte de France, les flèches (ou ZQSD/WASD) suivent une carte de navigation symétrique précalculée (cycle ouest→est pour gauche/droite, nord→sud pour haut/bas, enroulement aux bords) — le héros équipé dans les Trophées marche le long des pointillés pour rejoindre la sélection ; dans une ville, les étapes suivent leur ordre de parcours.
- **Commandes clavier personnalisables** : Options → « Commandes clavier » permet de réassigner gauche/droite/sauter/descendre/courir/lancer une note/interagir/pause, avec détection des conflits, réinitialisation et sauvegarde automatique (Échap reste fixe).
- **Sous-niveaux secrets** : chaque niveau possède au plus un sous-niveau archive. La clé USB du niveau est cachée dans la brique centrale d'une rangée de briques ; il faut être en taille adulte pour la briser. La clé ne fonctionne que dans ce niveau, sur n'importe quel ordinateur USB, et une seule fois — il faut parfois revenir en arrière pour trouver un ordinateur.
- **Types de niveaux** :
  - **Classiques** (banque, gare, CHU, bloc, amphi, château) : plateformes statiques, pièges, blocs, tireurs à projectiles horizontaux, escalades vers des caches bonus.
  - **Machines** : quatre parcours bien distincts. **Pas de tir** : 1 navette horizontale, 3 petits plateaux orbitaux (48×10 px, rayons 14 px, 140°/s, trois altitudes en alternance) et 1 ascenseur. **Datacenter** : 2 navettes horizontales, 1 grand plateau orbital (120×10 px, rayon 34 px, 72°/s) et 1 ascenseur vers la salle serveurs surélevée. **WC** (niveau allongé, 270 tuiles, boss La Blondasse) : 3 navettes horizontales, 3 plateaux orbitaux (48×10 px, rayon 16 px, 120°/s) et 1 ascenseur vers la plateforme du trône. **Train** (224 tuiles, après la gare Montparnasse, boss Gri) : 3 navettes horizontales, 3 plateaux orbitaux (48×10 px, rayon 16 px, 126°/s) et 1 ascenseur vers le compartiment surélevé.
  - **Terrasses** (aéroport, campus, centre-ville) : reliefs et plateaux à gravir de saut en saut, à la Super Mario World.
  - **Fusée** : niveau surprise après le pas de tir, dans une soute spatiale au thème dédié, avec le boss Alien (Bulles cosmiques).
  - **Autoroute** : voiture décapotable présente dans le niveau (montée et descente animées, demi-tour animé pour repartir en arrière, fusées), voitures et vans de circulation en SVG avec plusieurs coloris, explosions à l’impact, turbo avec traînées de poussière et d’élan, ennemis écrasés au passage ou détruits à la fusée, et plateformes bonus accessibles en sortant de la voiture.
- **Escalade et discrétion** : Beuz adulte peut s'accroupir avec des sprites dédiés face (à l'arrêt) et profil (en déplacement, gauche/droite) : jambes raccourcies, pieds visibles, blouse compactée pour franchir les passages d'une tuile accessibles à Beuz petit.
- **Collecte et progression** : copies d'étudiants, supports de cours, blocs question, briques cassables, bonus Croissance, Note, Étoile et RTT, vies supplémentaires.
- **Difficultés** : Facile, Standard et Difficile, avec conservation des vies et pouvoirs entre les niveaux.
- **Records** : meilleur temps, nombre de copies et meilleur score enregistrés pour chaque niveau.
- **Galerie de cinématiques** : chaque scène vue est débloquée dans une collection de cartes paysage, avec un **Mode film** pour enchaîner toutes les scènes débloquées dans l'ordre.
- **6 emplacements de sauvegarde locale** via `localStorage` : nom personnalisé, aperçu du prochain niveau à terminer, renommage (clic sur le nom ou `F2`) et suppression avec confirmation.
- **Interface et dialogues 100 % en français**, avec tutoiement dans toutes les cinématiques.

## Commandes

| Action | Touches |
| --- | --- |
| Se déplacer | `←` `→` ou `Q` `D` |
| Sauter | `Espace`, `↑`, `W` ou `Z` |
| Courir | `Maj` |
| S'accroupir (Beuz adulte) | `↓` ou `S` |
| Lancer une note / tirer une fusée en voiture | `X` |
| Conduire sur l'autoroute | `→` accélérer, `←` freiner puis demi-tour et repartir en sens inverse, `Maj` turbo |
| Monter dans la voiture / en descendre | `E` |
| Interagir avec un ordinateur | `E` |
| Pause | `Échap` ou `P` |
| Menus | Flèches, `Entrée` / `Espace`, `Échap` |
| Mode film (Cinématiques) | `F` |

## Lancer le projet

Prérequis : Node.js récent (20.19+ ou 22.12+) et npm.

```bash
npm install
npm run dev
```

Le jeu est disponible sur `http://localhost:5173`.

```bash
npm run build       # vérification TypeScript + build de production dans dist/
npm run preview     # prévisualiser le build de production
npm run typecheck   # vérification des types uniquement
npm test            # suite de tests Vitest
npm run art:build   # régénérer les rasters .px depuis les SVG masters
```

## Déploiement

Le site est publié automatiquement sur **GitHub Pages** à chaque push sur `main` via le workflow officiel `.github/workflows/deploy-pages.yml` (`actions/checkout`, `actions/setup-node`, `actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages`).

URL du jeu : **https://ecyrbe.github.io/super-beuz-prof/**

Le build Vite utilise une base relative (`base: './'`), ce qui permet au jeu et à ses routes par ancre de fonctionner aussi bien à la racine qu'en sous-chemin GitHub Pages. En complément, `npm run build` génère `dist/404.html` et `dist/preview/index.html` (avec `<base href="../">`) afin que `/preview` reste accessible et rechargeable sous `/super-beuz-prof/` ; tous les liens de l’aperçu (retour au jeu, niveaux, boss, cinématiques, revue) respectent automatiquement la base du projet.

## Routes

Les menus principaux utilisent des routes par ancre, conservées au rechargement de la page :

| URL | Écran |
| --- | --- |
| `/#menu` | Menu principal |
| `/#slots` | Choix de la partie / des emplacements de sauvegarde |
| `/#map` | Carte de la campagne |
| `/#trophies` | Cartes de héros |
| `/#cutscenes` | Galerie de cinématiques |
| `/#options` | Options |
| `/#credits` | Crédits |
| `/preview` | Aperçu des personnages, niveaux, boss et cinématiques |

## Structure du projet

```text
.github/workflows/   Workflow de déploiement GitHub Pages
art-src/
  characters/        SVG masters des personnages (idle, profil, marche)
  assets/            SVG masters des objets, blocs, ordinateurs, boss, décors
docs/screenshots/    Captures d'écran utilisées dans ce README
public/              Favicons et fichiers statiques
scripts/             Pipelines de rasterisation (art:build, favicon:build)
src/
  art/               Rendu procédural, palettes, tuiles, décors, rasters .px
  config/            Constantes de jeu (résolution logique, physique, couleurs)
  cutscenes/         Scripts, textes, galerie et ordre des cinématiques
  entities/          Player, ennemis, boss et effets
  i18n/              Tous les textes français du jeu
  levels/            Générateur déterministe, validation et reachability
  scenes/            Boot, Title, WorldMap, Level, TrophyRoom, Cinematics…
  systems/           Sauvegarde, règles de jeu, difficulté, roster, records
  ui/                Polices arcade, panneaux, routes, helpers HiDPI
  worldmap/          Campagne, villes et formats de records
tests/               Tests Vitest (niveaux, boss, scénarios, sauvegarde, routes…)
DESIGN.md            Journal de conception détaillé
LICENSE              Licence MIT
```

## Notes techniques

- Résolution logique **384 × 216**, rendu pixel art sans lissage, mise à l'échelle HiDPI et caméra fixe pour les menus.
- Les niveaux sont **générés de façon déterministe** à partir de graines fixes : une même version du jeu produit toujours les mêmes niveaux.
- Les personnages et objets sont dessinés en **SVG** dans `art-src/`, puis rasterisés vers une palette binaire `.px` par `scripts/build-art.mjs`.
- Les décors, tuiles, miniatures de cinématiques et éléments d'interface sont générés en canvas procédural dans `src/art/`.
- La validation des niveaux vérifie notamment la reachability de toutes les plateformes et plateformes cassables avec la hitbox adulte.
- Le jeu fonctionne entièrement côté client, sans serveur ni base de données.

## Crédits

- **Directeur de jeu** : Alfredo
- **Graphismes** : DeepSeek Flash
- **Programmation** : DeepSeek Flash
- **Playtests** : Pierre, Math, Jojo, Gri, Alex, Ana, Yannick et Jeff

Merci à tous ceux qui ont testé le jeu et à tous les personnages qui existent, paraît-il, pour de vrai.

## Licence

Distribué sous licence **MIT**. Voir le fichier [LICENSE](LICENSE).
