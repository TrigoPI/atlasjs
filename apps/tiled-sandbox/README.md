# tiled-sandbox

One Tiled map and one player, to judge depth sorting and the Tiled authoring
workflow of `@atlasjs/tiled`.

```bash
pnpm --filter tiled-sandbox dev
```

Move with WASD or the arrow keys (physical positions, so ZQSD on AZERTY).
Open the page with `?colliders` to draw every collider.

## The map

`maps/sandbox.json` opens directly in Tiled. Keep these settings when saving:

- orthogonal, fixed size (not infinite);
- tile layer format CSV;
- tilesets embedded in the map, not external `.tsx` files.

Reload the page after saving.

## Adding an object

1. Put the image in `assets/objects/` and add it to the `objects` tileset, an
   image collection (one image per tile).
2. Select the tile, open the Tile Collision Editor, and draw its footprint on
   the ground: a rectangle, or an ellipse kept circular. The shape is the
   collider, and its bottom edge is the line the object is sorted on.
3. Place the tile in the `objects` layer, as many times as needed. Horizontal
   flip and uniform scaling work; rotation and vertical flip do not.

Add a float property `foot_y` to the tile, in pixels from the top of its image,
only when the sorting line is not the bottom of the footprint, or when the
object has no footprint at all, like the bush.

One object has one sorting line, so its footprint must stay close to a
rectangle. Build an L-shaped house from several objects, one per wing, with
footprints that overlap slightly so that no gap is left between them.

## Painting a wall

1. Paint it in a tile layer with the bool property `y_sorted` set to true. Its
   tiles are then depth-sorted with the player instead of drawn as ground.
2. In the tileset, give each tile the int property `rows_to_foot`: how many rows
   it stands above the ground. The foot of a wall is 0, the row above it is 1.
   Without the property a tile sorts on its own row, which is what a
   north-south fence needs.
3. Draw the footprint by hand, as a rectangle in the `colliders` layer.

A layer can carry its own `rows_to_foot`, added to that of its tiles. Use it to
paint an upper storey with the same tiles, like `walls_upper`. When two
`y_sorted` layers share a foot line, the higher one in Tiled is drawn on top.

Map limits are also plain rectangles in the `colliders` layer. The player starts
at the `spawn_point` point object.
