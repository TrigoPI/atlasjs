---
id: PHYSICS-02
status: partial
domain: physics
source: "[[character-controller]]"
effort: M
verified: 2027-01-01
---

# Colliders Tiled : polygones et formes du calque `colliders`

**Livré** dans `@atlasjs/tiled` pour les objets-tuiles : rectangles et cercles dessinés sur la tuile, et plusieurs formes par objet, chacune sur une entité enfant.

Reste à faire :

- les **polygones**, ellipses non circulaires et capsules, ignorés avec un avertissement (`packages/tiled/src/tileShapes.ts`) ;
- le calque `colliders`, qui n'accepte toujours que des rectangles (`packages/tiled/src/ingestColliders.ts`) ;
- plusieurs `Collider2D` sur une **même** entité, côté `PhysicsPushSystem`.

**Accroche :** `resolveTileShapes` (`packages/tiled/src/tileShapes.ts`) traite déjà le cas des formes refusées ; `ingestColliders` peut s'appuyer dessus.
