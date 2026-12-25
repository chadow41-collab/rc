# LOOPLINE EXPRESS 🚂

**Mini Rail Tycoon — V3 3D Diorama** : un jeu de navigateur avec une maquette ferroviaire 3D détaillée. Conduis, livre, améliore, recommence avec une nouvelle ligne.

## Version 3 — refonte graphique 3D

- Locomotive diesel industrielle jaune avec cabine vitrée, bogies à trois essieux, phares, grilles, marchepieds et attelages.
- Wagons séparés et détaillés, avec versions voyageurs et fret.
- Voie sur ballast texturé, rails métalliques, traverses en bois et plaques de fixation.
- Végétation forestière variée, arbres conifères et feuillus, buissons et relief de diorama.
- Éclairage PBR, ombres haute résolution, caméra de maquette en trois-quarts.
- Roues animées en fonction du déplacement du train.
- La boucle de jeu, les sauvegardes, les contrats et les commandes sont conservés.

## Version 2 — correctif de démarrage

La V2 corrige un crash JavaScript à l'initialisation : la référence au modèle GLB optionnel de la locomotive est maintenant déclarée avant la construction du train. Le moteur low-poly de secours se construit donc immédiatement, même sans modèle externe. Un test de non-régression protège cette initialisation.

## Version 1 jouable

La V1 comprend une boucle de jeu complète et rejouable :

- Circuit 3D low-poly avec locomotive, wagons, quatre gares et décor animé (moulin et montgolfière).
- Train automatique : chaque gare livre des voyageurs et crédite la caisse.
- Bonus de timing : touche **BOOST** dans la zone verte pour augmenter la vitesse, gagner des crédits et maintenir un combo.
- Progression : niveau, prochaine gare et estimation du prochain arrêt visibles en jeu.
- Atelier : améliorations de locomotive, wagons et signalisation.
- Contrats successifs, score personnel et prestige après 12 tours.
- Sauvegarde locale de la progression dans le navigateur.
- Interface tactile et commandes clavier, pause et son activable/désactivable.

## Jouer

Le jeu est un site statique. Ouvre simplement index.html avec un serveur HTTP local ou publie le dépôt sur GitHub Pages.

Pour lancer un serveur local :

~~~bash
python3 -m http.server 8000
~~~

Puis ouvre http://localhost:8000.

> Three.js est chargé depuis jsDelivr et les polices depuis Google Fonts : une connexion internet est nécessaire au premier chargement.

## Boucle de jeu

1. Le train roule automatiquement sur un circuit 3D low-poly.
2. Chaque passage en gare livre des voyageurs et rapporte des crédits.
3. Déclenche **BOOST** quand l'aiguille traverse la zone verte pour obtenir un bonus et construire un combo.
4. Achète de la vitesse, des wagons et de meilleurs signaux.
5. Termine les contrats, puis ouvre une nouvelle ligne après 12 tours pour gagner des étoiles permanentes.

La sauvegarde est locale au navigateur (localStorage). Il n'y a ni publicité, ni achat intégré, ni mécanique de pénalité hors ligne.

## Commandes

| Action | Commande |
| --- | --- |
| Booster | Bouton BOOST ou Espace |
| Pause / reprise | Bouton Pause ou P |
| Son | Bouton ♫ ou M |
| Recommencer | Bouton ↺ puis confirmation |
| Nouvelle ligne | Bouton Prestige après 12 tours |

## Stack

- **Three.js 0.170** : boucle ferroviaire, locomotives, wagons, gares, végétation, éclairage et rendu 3D.
- **HTML/CSS** : interface 2D responsive, jauge de timing, contrats, atelier et commandes tactiles.
- **JavaScript natif** : progression, améliorations, missions, sauvegarde et effets sonores Web Audio.

La locomotive, les wagons et le décor de base sont générés en géométrie Three.js pour que le jeu soit jouable sans téléchargement de modèle. Un futur modèle GLB peut être placé dans assets/loopline-locomotive.glb et chargé via un adaptateur GLTFLoader.

## Direction artistique

- Palette prairie : vert sauge, crème, vert profond et corail.
- Perspective isométrique douce, silhouettes lisibles, volumes low-poly.
- Contraste fort entre la scène 3D lumineuse et l'interface 2D sombre.
- Les interactions principales restent accessibles sur écran tactile.

## Recherche — tendances consultées le 25 décembre 2026

Le concept combine des signaux complémentaires observés dans les rapports et données 2026 :

- [PlayRecon — Release Trends](https://app.playrecon.com/trends), snapshot du **24 décembre 2026** : le tag *Trains* est à **×1,66** de son intérêt habituel, tandis que *Cozy* est à **×1,39** ; les volumes de nouvelles sorties progressent également, d'où l'intérêt d'une présentation immédiatement reconnaissable.
- [80 Level — How to Find Success on Steam with Indie Publishing in 2026](https://80.lv/articles/assemble-entertainment-on-indie-publishing-steam-finding-success-in-2026), entretien publié en 2026 : l'éditeur cite les incremental games, les jeux cozy et les éléments roguelite parmi les tendances indie qui tiennent bien.
- [AppMagic — Casual Games Report H1 2026](https://appmagic.rocks/blog/casual-report-H12026), **23 juillet 2026** : Merge-2 continue de progresser et les formats hybrid-casual associent des règles simples à une progression plus riche.
- [Unity — 2026 Game Development Report](https://unity.com/resources/gaming-report) : le rapport décrit une demande pour des expériences casual plus faciles à prendre en main et moins exigeantes en temps.

Ces données servent de direction de conception, pas de promesse de succès. Le jeu privilégie une boucle courte, un retour visuel immédiat, des objectifs compréhensibles et une progression sans monétisation agressive.

## Intégration 3D

- Les outils de génération 3D sont des étapes d'enrichissement, pas des dépendances du jeu.
- Le compte Meshy connecté était à **7 crédits** lors de la préparation ; la génération d'une référence d'image coûtait 9 crédits et le modèle 3D low-poly coûtait davantage. Aucun nouveau crédit n'a été dépensé.
- Le connecteur to3D disponible ici est centré sur une image fournie / un téléversement manuel. Aucun fichier image public accepté pour la conversion n'était fourni.
- Aucun connecteur SketchUp n'est disponible dans cet environnement. Le projet reste toutefois basé sur des formats web standards et peut accueillir un GLB/GLTF exporté depuis SketchUp ou un autre outil.

## Vérification

~~~bash
npm run check
npm test
~~~

Le workflow `.github/workflows/ci.yml` exécute ces vérifications sur chaque push et pull request. Les tests contrôlent la syntaxe JavaScript, les identifiants HTML utilisés, le chargement Three.js et la présence de la boucle de progression.

## Déploiement GitHub Pages

Le workflow .github/workflows/pages.yml publie le site sur GitHub Pages à chaque push sur main, dès lors que Pages est configuré pour utiliser **GitHub Actions** dans les paramètres du dépôt.

## Structure

~~~
.
├── index.html
├── main.js
├── styles.css
├── favicon.svg
├── manifest.webmanifest
├── assets/
│   └── README.md
└── .github/workflows/
    └── pages.yml
~~~

## Licence

MIT — voir LICENSE.
