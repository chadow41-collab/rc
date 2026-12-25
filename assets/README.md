# Assets 3D

Le décor et les wagons de base sont générés de façon procédurale dans Three.js. La locomotive est également construite en géométrie native pour garantir que le jeu fonctionne sans téléchargement.

## Modèle Meshy de référence

- Tâche : `01a2ab11-edb5-7545-93c4-be860ea2acbb`
- Générateur : Meshy T2 Smart Topology
- Cible : 6 500 faces, maillage triangulé, sans texture.
- État : génération réussie ; aperçu disponible dans Meshy.
- Export : la tâche preview ne retourne pas de formats téléchargeables (pas de GLB/FBX), donc aucun binaire Meshy n'est intégré au dépôt.

## Ajouter une locomotive GLB

Le jeu détecte automatiquement `assets/loopline-locomotive.glb` au démarrage. Si le fichier est présent, il remplace la locomotive procédurale ; en cas d'absence ou d'erreur de chargement, le fallback intégré reste actif.

1. Exporter une locomotive low-poly texturée ou avec matériaux intégrés au format **GLB**.
2. La placer ici sous le nom `loopline-locomotive.glb`.
3. Orienter l'avant du train vers l'axe local **+Z** et garder l'origine sous la caisse, au niveau des roues.
4. Le jeu ajuste automatiquement l'échelle dans le gabarit d'une locomotive de jeu.

Budget conseillé pour une locomotive jouet web : environ 5 000 à 20 000 triangles, texture 1K ou 2K.
