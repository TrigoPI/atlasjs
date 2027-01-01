---
id: GAMEPLAY-123
status: todo
domain: gameplay
source: "[[depth-sorted-map-objects]]"
effort: M
verified: 2027-01-01
---

# Un `TileMap` ne sait pas retourner une cellule

`TileMap` stocke un index de tuile par cellule (`Map<number, number>`), et ni `TileMapRenderSystem` ni `bakeOccluderStrips` n'ont de notion de retournement. Une tuile retournée dans un calque Tiled s'affiche donc non retournée. L'importeur le signale par un avertissement, et `ResolvedCell` porte déjà `flipX` et `flipY`. Le retournement diagonal (rotation de 90°) est décodé par `resolveGid` mais n'est pas porté par la cellule.

Il reste à choisir la représentation dans `TileMap`, puis à l'appliquer aux UV dans les deux chemins de rendu.

**Accroche :** `packages/gameplay/src/components/TileMap.ts` (`setTile`) ; côté import, `createTileMap` dans `packages/tiled/src/instantiateStrips.ts` et la boucle de `instantiateTileLayer`.

**À rapprocher de :** [[GAMEPLAY-43-multi-tileset-rich-tile]], qui enrichit la même cellule.
