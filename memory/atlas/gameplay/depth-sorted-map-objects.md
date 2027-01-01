---
status: implemented
shipped: 2027-01-01
summary: "Objets de carte triés par leur ligne de pieds, définie une fois dans le tileset Tiled ; remplace les rectangles occluder_regions."
---
# Objets de carte triés en profondeur — Design

> **Statut : implémenté et vérifié en navigateur le 2027-01-01** (branche `feat/claude/GAMEPLAY-106-tiled-importer`) : package `@atlasjs/tiled`, objets-tuiles, calques `y_sorted`, app `apps/tiled-sandbox`. La carte de test est écrite à la main : aucun export Tiled réel n'a encore été importé ([[GAMEPLAY-122-tiled-real-export-and-format-coverage]]).
>
> Remplace l'authoring par rectangles de [`occluder-ysort.md`](occluder-ysort.md) et conserve son principe de rendu : un bloc de tuiles, une seule clé de tri. S'appuie sur le mode `ySorted` de [`../rendering/sorting-layers.md`](../rendering/sorting-layers.md). Livre l'importeur Tiled (`GAMEPLAY-106`, sorti du backlog).
>
> Hors périmètre, au backlog : [[GAMEPLAY-121-tiled-map-asset-and-object-factories]], [[GAMEPLAY-123-tilemap-per-cell-flip]], [[GAMEPLAY-124-tiled-duplicate-point-names]], [[GAMEPLAY-125-tiled-headless-map-colliders]], [[PHYSICS-02-tiled-collider-ingestion-shapes]], [[GAMEPLAY-44-tilemap-collider-generation]].

## 1. Problème

> Décrit l'état d'avant ce chantier, dans dino-brawl.

Le tri au rendu est bon. C'est la saisie qui coûte trop cher. Pour chaque arbre posé, l'auteur de la carte doit :

1. peindre ses tuiles dans un calque `occluders_*` ;
2. tracer un rectangle dans `occluder_regions` pour donner la ligne de pieds ;
3. tracer un second rectangle dans `colliders` pour la collision.

`dino_brawl.json` compte ainsi 9 régions et 10 colliders pour 63 tuiles d'occluders. Trois défauts en découlent :

- **L'information est portée par l'instance, pas par l'objet.** Dix arbres identiques demandent dix fois le même travail.
- **Le tri et la collision sont deux saisies indépendantes.** Rien ne les empêche de diverger.
- **Un oubli efface l'objet.** Une tuile hors de tout rectangle n'est pas rendue, et l'avertissement ne se déclenche que si *aucune* tuile du calque n'est couverte.

## 2. Principe

> **La ligne de pieds se définit une fois, dans le tileset. Poser l'objet suffit.**

| Cas | Authoring | Runtime |
| --- | --- | --- |
| Arbre, rocher, maison | Un objet-tuile Tiled : une image entière | Une entité `SpriteRender` |
| Mur peint, falaise, clôture | Un calque de tuiles marqué `y_sorted` | Des `OccluderStrip`, un par ligne de pieds |
| Sol, toit toujours au-dessus | Un calque de tuiles ordinaire | `TileMapRenderer`, inchangé |
| Bâtiment en L ou en U, arche | Plusieurs objets-tuiles | Une entité par morceau |

**Règle de choix :** si on le déplace d'un bloc dans l'éditeur, c'est un objet. Si on le peint à la longueur voulue, c'est un calque.

### Pourquoi une seule clé suffit pour une maison

Le collider couvre l'emprise au sol, donc les pieds du joueur ne peuvent pas s'y trouver. Le joueur est soit au-dessus de l'emprise (derrière), soit en dessous (devant), soit à côté. À côté, seul un débord du sprite, comme un toit ou un feuillage, peut le recouvrir, et c'est le résultat attendu tant qu'il n'a pas dépassé la ligne de pieds.

Deux conditions :

- **l'emprise est proche d'un rectangle aligné sur les axes.** Une forme concave laisse le joueur entrer dans un creux, où une seule clé ne peut pas être juste partout : il faut découper ;
- **la position du joueur est à ses pieds**, près du bas de son collider.

## 3. Décisions

| # | Décision | Choix |
| --- | --- | --- |
| 1 | Point de tri d'un objet | Le **pivot du sprite est posé sur la ligne de pieds**. `position.y` est alors la clé de tri, sans nouveau champ sur `SpriteRender` |
| 2 | Source de la ligne de pieds | Propriété `foot_y` de la tuile, sinon bas de sa forme de collision, sinon bas de l'image |
| 3 | Collider d'un objet | La forme dessinée sur la tuile dans l'éditeur de collision de Tiled |
| 4 | Tuiles de mur | Propriété entière `rows_to_foot` sur la tuile, `0` par défaut |
| 5 | Activation sur un calque | Propriété booléenne `y_sorted` du calque, à la place du préfixe de nom `occluders_*` |
| 6 | `OccluderStrip.footY` | Passe de l'espace **monde** à l'espace **local**. Le système applique le transform |
| 7 | Emplacement de l'import | Nouveau package `@atlasjs/tiled`, dépendant de `gameplay` |
| 8 | Compatibilité | **Aucune.** `occluder_regions`, `slice` et `occluders_*` disparaissent |

### Décision 1 : pivot plutôt que `sortOffsetY`

Un champ de décalage laisserait deux notions de « position » à garder cohérentes, et obligerait `sortPointEntity` à en tenir compte. Avec le pivot au sol, l'origine de l'entité, sa clé de tri et le repère de son collider sont le même point. `SpriteRenderSystem` ne change pas.

Conséquence : un retournement vertical pivoterait l'image autour de ses pieds. `flipY` et la rotation d'un objet-tuile ne sont pas gérés et déclenchent un avertissement. `flipX` est géré, collider compris.

### Décision 8 : pas de compatibilité

`apps/dino-brawl` est le seul consommateur du format actuel et va être supprimé. Maintenir deux formats n'aurait aucun utilisateur.

## 4. Authoring dans Tiled

### 4.1 Objets

1. Créer un tileset de type **collection d'images**, avec une entrée par objet.
2. Dans l'éditeur de collision, dessiner l'emprise au sol sur la tuile. C'est **la seule saisie** : elle donne le collider et la ligne de pieds.
3. Poser la tuile dans un calque d'objets, autant de fois que voulu.

`foot_y` n'est utile que si la ligne de tri diffère du bas de la collision, ou pour un décor traversable. Elle s'exprime en pixels depuis le **haut** de l'image.

Le format JSON de Tiled prévoit aussi un sous-rectangle par tuile (`x`, `y`, `width`, `height`). L'importeur le lit : plusieurs objets peuvent ainsi partager la même planche, donc la même texture. À confirmer en réenregistrant `apps/tiled-sandbox/maps/sandbox.json` depuis Tiled, de même que l'origine des formes de collision, supposée au coin haut gauche de la tuile : la documentation de Tiled ne la précise pas.

### 4.2 Murs peints

Chaque tuile du tileset indique combien de rangées la séparent du sol :

```text
rangée 0   haut du mur     rows_to_foot = 2  ┐
rangée 1   milieu du mur   rows_to_foot = 1  ├─ même ligne de pieds : bas de la rangée 2
rangée 2   pied du mur     rows_to_foot = 0  ┘
```

Une clôture nord-sud n'a besoin de rien : avec `0` partout, chaque rangée a sa propre ligne de pieds. C'est l'ancien `perRow`, devenu le défaut.

**Même tuile à deux hauteurs.** Un calque peut porter son propre `rows_to_foot`, **ajouté** à celui des tuiles. Un étage se peint donc sur un second calque décalé, sans dupliquer de tuiles.

**Un oubli reste visible.** Une tuile sans propriété est rendue et triée sur sa propre rangée. Au pire le mur se déchire au passage du joueur, mais il ne disparaît pas.

### 4.3 Collisions qui restent à la main

Le calque `colliders` est conservé pour les murs peints et les limites de carte. Générer un collider par tuile créerait des jointures entre boîtes voisines : ce sujet reste dans [[GAMEPLAY-44-tilemap-collider-generation]].

## 5. Runtime

### 5.1 Objets

`h` est la hauteur de l'image, `f` la ligne de pieds depuis le haut, `s` l'échelle de la carte, `k` l'échelle de l'objet (taille posée / taille native). Par défaut, Tiled ancre un objet-tuile en bas à gauche.

```text
pivot      = (0.5, f / h)
position.x = (obj.x + obj.width / 2) * s
position.y = (obj.y - (h - f) * k.y) * s
scale      = k * s
```

Pour une forme de collision de centre `c`, en pixels depuis le coin haut gauche de l'image :

```text
offset.x = (c.x - w / 2) * k.x * s     (signe inversé si flipX)
offset.y = (c.y - f) * k.y * s
```

`PhysicsPushSystem` n'applique pas l'échelle du transform aux colliders : l'importeur écrit donc dimensions et `offset` en unités monde.

- Un seul `Collider2D` par entité. Les formes supplémentaires deviennent des entités enfants.
- **v1 : rectangles et cercles.** Les autres formes déclenchent un avertissement ([[PHYSICS-02-tiled-collider-ingestion-shapes]]).
- La ligne de pieds est le bas de la forme **gérée** la plus basse.
- Un cercle doit être rond **une fois l'objet posé** : étirer un objet dans un seul sens fait ignorer ses cercles, avec un avertissement.
- `TextureLoader` charge les images avec `flipY` : pour un sous-rectangle, `rect.y = imageHeight - (y + height)`.

### 5.2 Calques `y_sorted`

Le baker reste une fonction pure dans `@atlasjs/gameplay` (`src/authoring/`) et ne connaît pas Tiled :

```ts
export type OccluderStripData = {
  footY: number;
  tiles: TileInstance[];
  texture: Texture2D;
};

export function bakeOccluderStrips(
  layer: TileMap,
  cellSize: Vec2,
  cellGap: Vec2,
  rowsToFoot: (tileIndex: number) => number,
): OccluderStripData[];
```

Pour chaque cellule occupée, `footRow = cy + rowsToFoot(index)`. Les tuiles de même `footRow` forment un strip, avec `footY` au bas de cette rangée, en espace local.

Deux murs éloignés sur la même rangée partagent un strip. C'est correct, puisqu'ils ont la même clé, et cela borne le nombre de strips à **une rangée × un tileset**, quel que soit le nombre de murs.

`TileMap.forEachTile` suit l'ordre d'insertion. Le baker trie donc les rangées et les tuiles pour que sa sortie soit déterministe.

### 5.3 `footY` local

`OccluderRenderSystem` calcule `worldY = position.y + footY * scale.y`. L'échelle de la carte n'a plus à traverser l'ingestion, et un strip dont l'entité se déplace garde un tri juste. Une `Grid` pivotée n'est pas gérée.

### 5.4 Égalité entre deux strips

Deux calques `y_sorted` superposés, comme une fenêtre sur un mur, peuvent donner la même clé. Sans autre critère, `RenderQueue` les départagerait par `batchKey`, donc par ordre de première apparition de la texture. `OccluderStrip` porte donc un `sortingOrder`, `0` par défaut, que l'importeur remplit avec l'ordre du calque : le calque le plus haut dans Tiled est dessiné par-dessus.

Limites :

- Deux tilesets **dans un même calque**, sur la même ligne de pieds, restent départagés par leur texture. Cela ne se voit que si leurs images se chevauchent.
- Un sprite a un `sortingOrder` de `0`. Si son `y` est exactement celui d'un strip, le strip passe devant.

Les strips vont dans la sorting layer des objets (`objectSortingLayer`), et non dans celle que donne `resolveSortingLayer` : ils doivent être comparés aux sprites.

## 6. Découpage des packages

```text
@atlasjs/tiled  ──►  @atlasjs/gameplay  ──►  nebula, inertia, nexus…
   parsing Tiled        baker, OccluderStrip
   instanciation        OccluderRenderSystem
```

`gameplay` ignore Tiled. Le package expose trois niveaux séparés :

| Niveau | Rôle | Dépend du GPU |
| --- | --- | --- |
| `TiledDocument` | JSON → calques, objets, tuiles et formes résolus | non |
| Géométrie | pivot, position, colliders (§5.1), fonctions pures | non |
| `instantiateTiledMap` | Création des entités, chargement des textures | oui |

Les dimensions viennent du JSON, jamais de la texture chargée. Un serveur headless comme celui de bump-royal pourra donc créer les colliders sans charger d'image. Cette variante n'est pas livrée en v1, mais le découpage la permet ([[GAMEPLAY-125-tiled-headless-map-colliders]]).

Restent à l'application, par injection : résolution des URLs, choix des sorting layers, collision layer du monde, échelle.

Hors de ce design, dans [[GAMEPLAY-121-tiled-map-asset-and-object-factories]] : `TiledMapAsset` chargeable par l'`AssetManager`, et fabriques associant une classe Tiled à un prefab (porte, coffre).

## 7. Performances

- **Objets :** une entité et un sprite par objet. Des sprites voisins dans l'ordre de tri fusionnent s'ils partagent leur texture. Une image par fichier peut coûter jusqu'à un draw call par objet ; les sous-rectangles d'une planche commune l'évitent.
- **Strips :** baking unique au chargement, rien par frame au-delà du transform et de la clé.
- **Culling :** aucun ajout. Le culling des strips reste dans [[GAMEPLAY-53-occluder-render-perf]].

## 8. Erreurs et cas limites

| Cas | Comportement |
| --- | --- |
| Objet-tuile sans nom | Accepté. Aujourd'hui `TiledDocument` le supprime en silence |
| Image introuvable | Avertissement, objet ignoré |
| `foot_y` hors de l'image | Accepté : un objet suspendu peut avoir ses pieds plus bas que son image |
| Carte infinie, ou calque encodé (base64) | Avertissement qui nomme le réglage à changer, tuiles du calque ignorées |
| `rows_to_foot` non entier ou négatif | Avertissement, traité comme `0` |
| `rows_to_foot` sur un calque sans `y_sorted` | Avertissement, sans effet |
| `y_sorted` non booléen | Avertissement, traité comme `false` |
| `y_sorted` sur un groupe | Ignoré sans avertissement : seuls les calques de tuiles sont lus |
| Tuile d'une collection d'images peinte dans un calque | Avertissement, cellule ignorée en v1 : un `TileMap` a une seule texture et ancre ses tuiles en haut à gauche |
| Tuile retournée dans un calque | Avertissement. Voir [[GAMEPLAY-123-tilemap-per-cell-flip]] |
| Décalage d'un calque (`offsetx`, `offsety`) ou d'un tileset (`tileoffset`) | Avertissement, décalage ignoré |
| `objectalignment` autre que bas-gauche ou non spécifié | Avertissement |

## 9. Alternatives écartées

- **Garder les rectangles et les générer.** L'auteur devrait toujours dire où sont les pieds, et l'information resterait sur l'instance.
- **Détection par composantes connexes.** Ne distingue pas un mur haut d'une clôture qui recule.
- **Tri topologique sur des lignes de base.** Utile en isométrique. Ici, il ajoute un graphe et des cycles à gérer pour des cas que le découpage règle.
- **Z-buffer avec sprites inclinés.** Gère mal la transparence, et imposerait un tampon de profondeur à tout le pipeline 2D.
- **Une entité par tuile.** Autant de clés que de tuiles, sans résoudre le regroupement en hauteur.

## 10. Tests

- **Géométrie :** ligne de pieds selon les trois sources ; position et pivot avec `f ≠ h`, `k ≠ 1` et `s ≠ 1` **combinés** (des valeurs neutres masqueraient une erreur) ; miroir de l'offset avec une forme **décentrée**.
- **Baker :** mur de 3 rangées → 1 strip ; clôture de 3 rangées → 3 strips ; deux murs sur une même rangée → 1 strip ; décalage de calque additionné ; sortie identique quel que soit l'ordre d'insertion.
- **`OccluderRenderSystem` :** clé juste sous une `Grid` déplacée et mise à l'échelle.
- **`TiledDocument` :** collection d'images, sous-rectangle, forme de collision, objet sans nom, à partir d'un **export Tiled réel** (reste à faire : les fixtures sont écrites à la main).
- **Navigateur, obligatoire :** le joueur fait le tour complet d'un arbre, d'une maison et d'un mur peint ; il longe une clôture nord-sud ; il entre dans le creux d'un bâtiment en L découpé.

Chaque test doit échouer quand on casse volontairement le code visé.

## 11. Étapes

Les six étapes sont terminées.

1. **Créer `@atlasjs/tiled`** en y copiant le code de `apps/dino-brawl/src/game/tiled/` et ses tests, hors occluders. dino-brawl garde sa version et reste fonctionnel jusqu'à sa suppression.
2. **Objets :** collections d'images, formes de collision, ligne de pieds, instanciation.
3. **Créer `apps/tiled-sandbox`** et vérifier dans le navigateur avec un arbre et une maison. **Point d'arrêt :** si la saisie ne convient pas, on revoit le design avant de toucher aux murs.
4. **Strips :** `footY` local, nouveau baker, suppression de `slice` et des régions.
5. **Calques `y_sorted`** dans `@atlasjs/tiled`, puis vérification navigateur des murs.
6. **Clôture :** mise à jour de [`occluder-ysort.md`](occluder-ysort.md) et des notes de backlog concernées.

## 12. Décisions de mise en œuvre

Validées le 2027-01-01 :

1. **Package `@atlasjs/tiled`.** Sans lui, la suppression de dino-brawl retirerait du dépôt le seul import Tiled existant.
2. **App `apps/tiled-sandbox`** pour la vérification navigateur : une carte et un joueur, avec quelques planches reprises de dino-brawl. `apps/bump-royal` n'utilise aucune tuile, et y brancher Tiled mêlerait ce chantier à son mode en ligne.

## Sources

- [Tiled, format JSON](https://doc.mapeditor.org/en/stable/reference/json-map-format/) et [objets](https://doc.mapeditor.org/en/stable/manual/objects/)
- [Godot, TileSets : Y Sort Origin](https://docs.godotengine.org/en/stable/tutorials/2d/using_tilesets.html), modèle de `rows_to_foot`
- [Unity, Sprite Sort Point](https://docs.unity3d.com/2022.3/Documentation/Manual/class-SpriteRenderer.html), modèle du pivot au sol
- [Forum Tiled, objets multi-tuiles](https://discourse.mapeditor.org/t/multi-tile-objects/4524)
- [GameMaker, Z-Tilting](https://gamemaker.io/en/blog/z-tilting-shader-based-2-dot-5d-depth-sorting)
