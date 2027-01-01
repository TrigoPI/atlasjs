import type { Entity, NexusWorld } from "@atlasjs/nexus";

import {
  type OccluderStripData,
  type TileSet,
  Grid,
  OccluderStrip,
  TileMap,
  Transform2D,
  bakeOccluderStrips,
} from "@atlasjs/gameplay";

import { groupCellsByTileset } from "./mapMath";
import type {
  ResolvedCell,
  ResolvedTileLayer,
  ResolvedTileset,
} from "./resolved.types";

export function instantiateStrips(
  nexus: NexusWorld,
  gridEntity: Entity,
  layer: ResolvedTileLayer,
  tilesets: ReadonlyMap<ResolvedTileset, TileSet>,
  sortingLayer: string,
): Entity[] {
  const grid: Grid = nexus.requireComponent(gridEntity, Grid);
  const entities: Entity[] = [];

  for (const [resolvedTileset, cells] of groupCellsByTileset(layer)) {
    const tileset: TileSet | undefined = tilesets.get(resolvedTileset);

    if (tileset === undefined) {
      continue;
    }

    const strips: OccluderStripData[] = bakeOccluderStrips(
      createTileMap(tileset, cells),
      grid.cellSize,
      grid.cellGap,
      (index: number): number =>
        layer.rowsToFoot + (resolvedTileset.rowsToFoot.get(index) ?? 0),
    );

    for (const strip of strips) {
      const entity: Entity = nexus.createEntity();
      nexus.addComponent(entity, Transform2D);
      nexus.addComponent(
        entity,
        OccluderStrip,
        strip.footY,
        strip.tiles,
        strip.texture,
        sortingLayer,
        layer.order,
      );
      nexus.setParent(entity, gridEntity);
      entities.push(entity);
    }
  }

  return entities;
}

function createTileMap(
  tileset: TileSet,
  cells: readonly ResolvedCell[],
): TileMap {
  const tileMap: TileMap = new TileMap(tileset);

  for (const cell of cells) {
    tileMap.setTile(cell.cx, cell.cy, cell.localIndex);
  }

  return tileMap;
}
