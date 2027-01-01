---
id: GAMEPLAY-51
status: vision
domain: gameplay
source: "[[occluder-ysort]]"
effort: L
verified: 2027-01-01
---

# Backend « zéro entité » pour les strips

Chaque strip est aujourd'hui une entité `OccluderStrip`. Un backend qui pousserait directement des clés de tri dans le `RenderQueue`, sans entité ECS, n'est à envisager que si le profiler le réclame, avec plusieurs milliers de strips.

La détection automatique par composantes connexes, autrefois dans cette note, est **écartée** : elle ne distingue pas un mur haut d'une clôture qui recule. Voir [[depth-sorted-map-objects]], §9.
