---
status: implemented
summary: "Principe de rendu des strips : un bloc de tuiles, une seule clé de tri. L'authoring est décrit dans depth-sorted-map-objects."
---
# Strips & Y-sort — Design

> **Statut : implémenté et mergé sur `dev` en v1 ; authoring et format des strips remplacés le 2027-01-01.** Ce document garde le **principe de rendu**. La saisie dans Tiled, le baker et l'import sont décrits dans [`depth-sorted-map-objects.md`](depth-sorted-map-objects.md).
>
> La v1 demandait un rectangle `occluder_regions` par objet posé, avec `slice: "single" | "perRow"`, sur des calques nommés `occluders_*`. Tout cela a disparu, sans compatibilité.

## 1. Problème

Le Y-sort trie par couche : `Ground` (toujours dessous), `Entities` (`ySorted`, trié par `worldY`), `Overhead` (toujours dessus). Ce modèle ne sait pas gérer un objet **plus grand qu'une tuile** qui passe tantôt devant, tantôt derrière le joueur :

- dans `Overhead`, il reste au-dessus même quand le joueur devrait passer devant sa base ;
- découpé en tuiles triées chacune par son `worldY`, il se **déchire**.

> **Un calque de tilemap = 1 nœud = 1 seule clé de tri.** Un objet peint dans un calque ne peut donc pas se trier individuellement contre le joueur.

## 2. Modèle

Un mur peint se décompose en **strips**, des bandes ayant **une seule ligne de pieds** (`footY`). On découpe selon la **profondeur**, jamais selon la hauteur : les tuiles empilées en hauteur restent soudées à leur base.

- mur horizontal de 20×3 → **1 strip**
- clôture nord-sud → **1 strip par rangée**

**Un strip est un `TileMapNode`**, la classe qu'un calque de sol utilise déjà. Il n'y a pas de nouvelle primitive de rendu.

|                  | Calque de sol                | Strip                                     |
| ---------------- | ---------------------------- | ----------------------------------------- |
| nœuds            | 1 par calque et tileset      | 1 par strip                               |
| `node.instances` | les cellules visibles        | les tuiles de même ligne de pieds         |
| clé de tri       | `sortingOrder` (`manual`)    | `position.y + footY * scale.y` (`ySorted`) |
| recalcul         | quand la vue ou la carte change | une fois, au chargement                |

Le nombre de tuiles affichées et le nombre de décisions de tri sont indépendants : beaucoup d'instances, une seule clé par strip.

## 3. Données et rendu

`OccluderStrip` (`packages/gameplay/src/components/`) porte `footY` en espace **local**, les instances, la texture, `sortingLayer` et `sortingOrder`. C'est un composant brut, sans token de script.

`OccluderRenderSystem` (lane `render`, stage `PreRender`) monte un `TileMapNode` par strip, pose ses instances une seule fois, puis synchronise à chaque frame le transform et la clé de tri. `onRemove(OccluderStrip)` démonte le nœud.

`RenderQueue` ordonne par `sortingLayer → sortPrimary → sortSecondary → kindOrder → batchKey`. Le joueur et les strips partagent la couche `Entities`, donc s'intercalent sans traitement particulier. À clé égale, c'est `sortingOrder` qui tranche.

## 4. Batching

`RenderQueue.flush()` fusionne les commandes **contiguës** de même `kind` et `batchKey`. Les strips d'un même tileset qui se suivent fusionnent ; un changement de tileset ou un sprite intercalé casse la série.

> Draw calls ≈ nombre de changements de `(kind, tileset)` le long de l'axe Y, et non nombre de strips.

## 5. Backlog

- Culling des strips et atlas partagé : [[GAMEPLAY-53-occluder-render-perf]]
- Backend sans entité : [[GAMEPLAY-51-occluder-alternative-strategies]]
- Tuiles modifiables en cours de partie : [[GAMEPLAY-54-dynamic-occluders]]
- Colliders générés depuis les cellules : [[GAMEPLAY-44-tilemap-collider-generation]]
