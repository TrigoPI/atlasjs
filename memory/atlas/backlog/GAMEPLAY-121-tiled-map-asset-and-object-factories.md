---
id: GAMEPLAY-121
status: todo
domain: gameplay
source: "[[depth-sorted-map-objects]]"
effort: L
verified: 2027-01-01
---

# Charger une carte Tiled par l'`AssetManager` et associer une classe Tiled à un prefab

`@atlasjs/tiled` est livré, mais deux pièces de l'esquisse d'origine manquent :

- **`TiledMapAsset`**, chargeable par l'`AssetManager` sur le patron de `TileSetAsset.fromPath`. Aujourd'hui l'application importe le JSON elle-même et construit `new TiledDocument(json)`.
- **Des fabriques par classe Tiled** : une porte ou un coffre posés dans la carte devraient instancier un prefab. Aujourd'hui `instantiateTiledMap` ne connaît que les points, les objets-tuiles et les rectangles de collision, et le champ `type` d'un objet n'est pas exposé par `ResolvedObject`.

**Accroche :** la boucle sur `document.objects` dans `packages/tiled/src/instantiateTiledMap.ts`, où l'aiguillage par `obj.kind` est écrit en dur.

**À rapprocher de :** [[ASSETS-03-asset-bundle-batch-loading]], pour la progression du chargement.
