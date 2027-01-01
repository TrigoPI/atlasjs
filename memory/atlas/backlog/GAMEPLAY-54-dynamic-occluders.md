---
id: GAMEPLAY-54
status: vision
domain: gameplay
source: "[[occluder-ysort]]"
effort: L
verified: 2027-01-01
---

# Modifier les tuiles d'un strip en cours de partie

Un strip peut désormais **se déplacer** : son `footY` est local et `OccluderRenderSystem` recalcule la clé de tri à chaque frame. Un objet poussable ou une porte se fait d'ailleurs mieux avec un sprite, dont le pivot est posé au sol.

Reste non géré : changer les **tuiles** d'un mur peint (mur détruit, passage qui s'ouvre). Le baking a lieu une fois au chargement, et le `TileMap` qui l'a nourri n'est pas conservé.
