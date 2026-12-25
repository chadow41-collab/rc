# Assets 3D

Le décor et les wagons de base sont créés de façon procédurale dans Three.js. Pour remplacer la locomotive de secours par un modèle final :

1. Exporter une locomotive low-poly texturée en **GLB**.
2. La placer ici sous le nom loopline-locomotive.glb.
3. Charger le fichier depuis main.js avec GLTFLoader, puis conserver les points de pivot et l'orientation de déplacement (avant local +Z).

Budget de référence pour une locomotive jouet web : environ 5 000 à 20 000 triangles, texture 1K ou 2K, origine centrée sur les roues. Les wagons procéduraux restent disponibles comme fallback.
