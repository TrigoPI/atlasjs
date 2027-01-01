---
id: GAMEPLAY-122
status: todo
domain: gameplay
source: "[[depth-sorted-map-objects]]"
effort: M
verified: 2027-01-01
---

# Valider `@atlasjs/tiled` sur un export Tiled réel et combler les trous du format

Aucune carte enregistrée par Tiled n'est passée dans l'importeur : `apps/tiled-sandbox/maps/sandbox.json` est écrite à la main. Ouvrir cette carte dans Tiled, la réenregistrer et comparer confirmerait deux hypothèses : l'origine des formes de collision (coin haut gauche de la tuile) et le format des sous-rectangles d'une collection d'images.

Non gérés, avec un avertissement : cartes infinies, calques encodés (base64), tilesets externes, décalages de calque et de tileset, `objectalignment` autre que bas-gauche, rotation et retournement vertical d'un objet-tuile, tuile de collection peinte dans un calque.

**Accroche :** `readTileData` dans `packages/tiled/src/TiledDocument.ts`.
