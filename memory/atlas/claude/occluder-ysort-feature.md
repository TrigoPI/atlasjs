---
name: occluder-ysort-feature
description: "Depth-sorting map objects larger than a tile — foot line defined once in the Tiled tileset, imported by @atlasjs/tiled; the occluder_regions rectangles are gone."
type: project
modified: 2027-01-01
---

Large map objects (houses, trees, walls) pass in front of or behind the player because each block of pixels has **one** sort key: the Y of its foot line, on a `ySorted` sorting layer. Split by depth, never by height.

**Since 2027-01-01** (branch `feat/claude/GAMEPLAY-106-tiled-importer`, browser-verified in `apps/tiled-sandbox`) the foot line lives in the **Tiled tileset**, not in the map:
- **Objects** (tree, house): an image-collection tile with its footprint drawn in Tiled's collision editor. That one shape gives the collider and the foot line; the sprite pivot sits on it, so `position.y` is the key. `foot_y` overrides it.
- **Painted walls**: tile layer with `y_sorted` = true, tiles carrying `rows_to_foot` (default 0), plus an additive layer-level `rows_to_foot`. Colliders stay hand-drawn in the `colliders` layer.
- **L-shaped buildings**: several objects, one per wing.

The first version (2026-08-03, in dino-brawl) used `occluders_*` layer names and one `occluder_regions` rectangle per instance. The user judged it the wrong approach: too much work per placed object. It is removed, with no compatibility.

**Why:** authoring cost was the problem, not rendering. Define once in the tileset, then just place.

**How to apply:** design in `memory/atlas/gameplay/depth-sorted-map-objects.md`. Do not reintroduce per-instance rectangles. The map was hand-written: no real Tiled export has been imported yet (GAMEPLAY-122). `apps/dino-brawl` was deleted on 2027-01-01; its last version is at commit `9b0df23`. Related: [[execution-cadence-preference]], [[gameplay-plugin-test-imports]], [[sandbox-browser-verify-gotchas]].
