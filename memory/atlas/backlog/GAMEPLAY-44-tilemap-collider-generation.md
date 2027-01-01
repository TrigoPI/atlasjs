---
id: GAMEPLAY-44
status: todo
domain: gameplay
source: "[[tilemap]]"
effort: M
verified: 2027-01-01
---

# Génération automatique de colliders depuis les cellules de tilemap

La solidité du monde livrée passe par des rects Tiled ingérés à la main par `@atlasjs/tiled` (`packages/tiled/src/ingestColliders.ts`, calque `colliders`), pas par une génération automatique depuis les cellules pleines d'un `TileMap`. Le sujet reste donc entier : il manque un composant qui dérive les colliders directement d'un layer de cellules. C'est aussi le cas des murs peints d'un calque `y_sorted`, dont le collider reste tracé à la main ; générer une boîte par tuile y créerait des jointures entre boîtes voisines.

**Accroche :** sa dépendance d'origine est désormais résolue — `Collider2D` (le modèle de collision 2D côté gameplay) existe déjà, l'item n'est plus bloqué.
