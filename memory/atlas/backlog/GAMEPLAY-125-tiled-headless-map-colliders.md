---
id: GAMEPLAY-125
status: vision
domain: gameplay
source: "[[depth-sorted-map-objects]]"
effort: M
verified: 2027-01-01
---

# Créer les colliders d'une carte Tiled sans charger d'image

Un serveur headless, comme celui de bump-royal, n'a besoin que des colliders et des points d'une carte. `instantiateTiledMap` charge toujours les textures, et un objet sans sprite n'est pas créé, donc son collider non plus.

**Accroche :** les dimensions viennent déjà du JSON, et la géométrie est pure : `tileObjectPlacement` et `tileObjectColliders` (`packages/tiled/src/tileObjectGeometry.ts`) sont exportées et ne touchent pas au GPU.
