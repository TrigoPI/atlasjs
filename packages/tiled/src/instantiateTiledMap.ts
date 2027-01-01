import { Vec2 } from "@atlasjs/math";
import type { SceneContext } from "@atlasjs/core";
import type { CollisionLayer } from "@atlasjs/inertia";
import { type Entity, type NexusWorld, NEXUS } from "@atlasjs/nexus";
import { type AssetManager, ASSET_MANAGER } from "@atlasjs/assets";
import { createLogger, type Logger } from "@atlasjs/utils";

import type { TiledDocument } from "./TiledDocument";
import type { TiledAssetResolver } from "./TiledAssetResolver";
import type { SortingLayerInput } from "./sorting";
import { ingestColliders } from "./ingestColliders";
import { instantiateStrips } from "./instantiateStrips";
import { instantiateTileObject } from "./instantiateTileObject";
import { type MapAssets, loadMapAssets } from "./loadMapAssets";

import {
  type Sprite,
  type TileSet,
  Grid,
  TileMap,
  TileMapRenderer,
  Transform2D,
} from "@atlasjs/gameplay";

import type {
  PointObject,
  ResolvedCell,
  ResolvedTileLayer,
  ResolvedTileset,
} from "./resolved.types";

import {
  type WorldPoint,
  groupCellsByTileset,
  worldPointFromObject,
} from "./mapMath";

export interface TiledMapOptions {
  readonly resolver: TiledAssetResolver;
  readonly scale: number;
  readonly resolveSortingLayer: (layer: SortingLayerInput) => string;
  readonly collisionLayer: CollisionLayer;
  readonly objectSortingLayer?: string;
}

export interface TiledMapInstance {
  readonly grid: Entity;
  readonly tileLayers: readonly Entity[];
  readonly stripEntities: readonly Entity[];
  readonly objectEntities: readonly Entity[];
  readonly points: Readonly<Record<string, WorldPoint>>;
}

export async function instantiateTiledMap(
  ctx: SceneContext,
  document: TiledDocument,
  options: TiledMapOptions,
): Promise<TiledMapInstance> {
  const logger: Logger = createLogger(instantiateTiledMap.name);
  const nexus: NexusWorld = ctx.services.get(NEXUS);
  const assets: AssetManager = ctx.services.get(ASSET_MANAGER);
  const objectLayer: string = options.objectSortingLayer ?? "Entities";

  const { tilesets, sprites }: MapAssets = await loadMapAssets(
    assets,
    document,
    options.resolver,
    logger,
  );

  const grid: Entity = nexus.createEntity();

  nexus.addComponent(grid, Transform2D).scale.set(options.scale, options.scale);

  nexus.addComponent(
    grid,
    Grid,
    new Vec2(document.tileWidth, document.tileHeight),
  );

  const tileLayers: Entity[] = [];
  const stripEntities: Entity[] = [];

  for (const layer of document.tileLayers) {
    if (layer.ySorted) {
      stripEntities.push(
        ...instantiateStrips(nexus, grid, layer, tilesets, objectLayer),
      );
    } else {
      tileLayers.push(
        ...instantiateTileLayer(nexus, grid, layer, tilesets, options),
      );
    }
  }

  const objectEntities: Entity[] = [];
  const points: Record<string, WorldPoint> = {};

  for (const obj of document.objects) {
    if (obj.kind === "point") {
      const point: PointObject = obj;
      points[point.name] = worldPointFromObject(point, options.scale);
    } else if (obj.kind === "tile") {
      const sprite: Sprite | undefined = sprites.get(obj);

      if (sprite !== undefined) {
        objectEntities.push(
          instantiateTileObject(nexus, obj, sprite, {
            scale: options.scale,
            sortingLayer: objectLayer,
            collisionLayer: options.collisionLayer,
          }),
        );
      }
    }
  }

  ingestColliders(
    nexus,
    document,
    options.scale,
    options.collisionLayer,
    logger,
  );

  return { grid, tileLayers, stripEntities, objectEntities, points };
}

function instantiateTileLayer(
  nexus: NexusWorld,
  grid: Entity,
  layer: ResolvedTileLayer,
  tilesets: ReadonlyMap<ResolvedTileset, TileSet>,
  options: TiledMapOptions,
): Entity[] {
  const entities: Entity[] = [];
  const sortingLayer: string = options.resolveSortingLayer({
    name: layer.name,
    groupPath: layer.groupPath,
  });

  const buckets: Map<ResolvedTileset, ResolvedCell[]> =
    groupCellsByTileset(layer);

  for (const [resolvedTileset, cells] of buckets) {
    const tileset: TileSet | undefined = tilesets.get(resolvedTileset);

    if (tileset === undefined) {
      continue;
    }

    const entity: Entity = nexus.createEntity();
    nexus.addComponent(entity, Transform2D);
    const tileMap: TileMap = nexus.addComponent(entity, TileMap, tileset);
    const renderer: TileMapRenderer = nexus.addComponent(
      entity,
      TileMapRenderer,
    );

    renderer.sortingOrder = layer.order;
    renderer.sortingLayer = sortingLayer;

    nexus.setParent(entity, grid);

    for (const cell of cells) {
      tileMap.setTile(cell.cx, cell.cy, cell.localIndex);
    }

    entities.push(entity);
  }

  return entities;
}
