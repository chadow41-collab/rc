# LOOPLINE EXPRESS — brief des modèles 3D V2

Ce document prépare les assets à créer à partir des quatre images fournies dans le chat et des références visuelles web consultées. Les images du web sont des références de forme et d'ambiance, pas des textures à redistribuer.

## 1. Locomotive-jouet à vapeur

**Références :** images utilisateur `images(6).jpg` et `images(7).jpg`, plus la référence de train-jouet vapeur consultée ici : https://m.media-amazon.com/images/I/51aw6QEbEwL.jpg

**Prompt de génération :**

> Créer une locomotive à vapeur miniature de train-jouet, vue 3/4, proportions compactes, corps noir satiné, roues rouges, détails métalliques simples, cabine lisible, cheminée courte et attelages visibles. Ajouter des wagons séparés et simples comme objets distincts, pas fusionnés à la locomotive. Style jouet ferroviaire détaillé mais stylisé, géométrie propre, aucun texte, logo ou filigrane. Préparer pour un jeu navigateur Three.js : pivots propres, dessous plat, avant orienté vers +Z, origine au centre des essieux, matériaux PBR légers, textures 1K/2K. Export GLB/GLTF.

## 2. Locomotive diesel industrielle jaune

**Référence utilisateur :** `images(8).jpg`. Référence web complémentaire : https://images.thewest.com.au/publication/C-21652085/38deec7064bf9efb9ddcd0b010addcf2b95f7f1a-1x1-x706y0w2588h2588.jpg

**Prompt de génération :**

> Créer une locomotive diesel ferroviaire industrielle moderne, cabine frontale haute et anguleuse, livrée jaune vif et bleu nuit/blanc, grandes vitres frontales inclinées, phares ronds, mains courantes, marchepieds et bogies détaillés. Faire une version générique sans nom de compagnie, sans logo et sans numéro copié. Modèle de jeu lisible à moyenne distance, silhouette réaliste mais légèrement simplifiée, pivot au centre des bogies, avant vers +Z, textures PBR 1K/2K, export GLB/GLTF.

## 3. Voie ferrée forestière modulaire

**Références :** `images(9).jpg` et https://www.instalki.pl/wp-content/uploads/2025/09/Czym-jest-Polregio.jpg

**Prompt de génération :**

> Créer un module de voie ferrée droite réutilisable : deux rails en acier brun-gris, traverses en bois irrégulièrement patinées, ballast de gravier gris et brun, herbes discrètes sur les bords. Prévoir un segment modulaire à extrémités parfaitement raccordables, sans perspective photographique ni arrière-plan. Séparer rails, traverses et ballast en meshes si possible. Origine au milieu du segment, axe longitudinal +Z, matériaux PBR légers, export GLB/GLTF.

## 4. Diorama forestier

**Prompt de génération :**

> Créer une petite scène de forêt ferroviaire pour jeu 3D : talus de gravier, sol naturel, pins et feuillus en groupes légers, broussailles basses, lumière de matin claire. Garder la voie modulaire séparée afin de pouvoir la réutiliser. Éviter les textures photographiques géantes et les éléments trop denses. Export GLB/GLTF, LOD ou végétation instanciable si possible.

## Contraintes d'intégration dans le jeu

- Formats cibles : GLB ou GLTF avec matériaux embarqués.
- Orientation : avant du train vers +Z; unités en mètres; origine proche des essieux.
- Budget indicatif : locomotive 8 000 à 20 000 triangles; wagon 2 000 à 6 000 triangles; segment de voie 2 000 à 8 000 triangles.
- Prévoir des objets séparés pour locomotive, wagons, rails, traverses et décor.
- Ne pas remplacer le moteur procédural tant que le GLB n'a pas été vérifié dans la scène.

## Flatma — support de maquette physique

Flatma a produit un schéma de meuble bas de présentation/rangement pour un réseau miniature. Ce résultat est un plan de panneaux, pas un modèle de train ni un fichier GLB :

- dimensions extérieures : 1 400 × 720 × 700 mm;
- panneaux : 2 730 × 1 810 × 18 mm;
- corps vert, texture bois; façades gris uni;
- séparation centrale et compartiments de rangement; plateau supérieur libre pour la maquette.

## Limites des outils constatées

- Le widget to3D d'import image a été ouvert. Les trois URL de référence ont été validées, mais la création des modèles a ensuite échoué côté serveur (erreurs internes / 400). Aucun fichier 3D n'a donc été livré par cette tentative.
- Le compte Meshy connecté est sur le plan gratuit avec 2 crédits restants. La génération image-vers-3D non texturée coûte au minimum 20 crédits; la version texturée coûte 30 crédits au tarif consulté. Aucune génération Meshy supplémentaire n'a été lancée.
- Flatma est utilisé ici uniquement pour le meuble-support en panneaux.
- « Contour 3D » n'est pas un connecteur de génération de modèles de jeu disponible dans cet environnement. Les références trouvées concernent le relevé architectural/BIM ou un outil de contour CNC pour éléments de mobilier.
