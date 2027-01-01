---
id: GAMEPLAY-124
status: todo
domain: gameplay
source: "[[depth-sorted-map-objects]]"
effort: S
verified: 2027-01-01
---

# Deux points Tiled de même nom s'écrasent en silence

`TiledMapInstance.points` est indexé par nom. Tiled n'impose pas l'unicité : dupliquer un `spawn_point` par copier-coller déplace le point de départ sans le moindre signe, le dernier l'emportant. Avec plusieurs points de patrouille de même nom, c'est une perte de données.

Au minimum, émettre un avertissement ; au mieux, exposer une liste par nom.

**Accroche :** `points[point.name] = …` dans `packages/tiled/src/instantiateTiledMap.ts`.
