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

import {
  type Sprite as SpriteType,
  type SpriteRender,
  type Tile,
  type TileSet as TileSetType,
  Grid,
  Sprite,
  SpriteRenderer,
  TileMap,
  TileMapRenderer,
  TileSetAsset,
  Transform2D,
} from "@atlasjs/gameplay";

import type {
  PointObject,
  ResolvedCell,
  ResolvedTileLayer,
  ResolvedTileset,
  TileObject,
} from "./resolved.types";

import {
  type WorldPoint,
  type TilePlacement,
  groupCellsByTileset,
  tileObjectPlacement,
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

  // prettier-ignore
  const tilesets: Map<ResolvedTileset, TileSetType> = new Map<ResolvedTileset, TileSetType>();

  for (const ts of document.tilesets) {
    const url: string | undefined = options.resolver(ts);

    if (url === undefined) {
      continue;
    }

    const asset: TileSetAsset = TileSetAsset.fromPath(url, {
      tileWidth: ts.tileWidth,
      tileHeight: ts.tileHeight,
      columns: ts.columns,
      rows: ts.rows,
      spacing: ts.spacing,
      margin: ts.margin,
    });

    tilesets.set(ts, await assets.load<TileSetType>(asset));
  }

  const grid: Entity = nexus.createEntity();

  nexus.addComponent(grid, Transform2D).scale.set(options.scale, options.scale);

  nexus.addComponent(
    grid,
    Grid,
    new Vec2(document.tileWidth, document.tileHeight),
  );

  const tileLayers: Entity[] = [];

  for (const layer of document.tileLayers) {
    tileLayers.push(
      ...instantiateTileLayer(nexus, grid, layer, tilesets, options, logger),
    );
  }

  const objectEntities: Entity[] = [];
  const points: Record<string, WorldPoint> = {};

  for (const obj of document.objects) {
    if (obj.kind === "point") {
      const point: PointObject = obj;
      points[point.name] = worldPointFromObject(point, options.scale);
    } else if (obj.kind === "tile") {
      const entity: Entity | undefined = instantiateTileObject(
        nexus,
        obj,
        tilesets,
        objectLayer,
        options.scale,
        logger,
      );

      if (entity !== undefined) {
        objectEntities.push(entity);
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

  return { grid, tileLayers, objectEntities, points };
}

function instantiateTileLayer(
  nexus: NexusWorld,
  grid: Entity,
  layer: ResolvedTileLayer,
  tilesets: Map<ResolvedTileset, TileSetType>,
  options: TiledMapOptions,
  logger: Logger,
): Entity[] {
  const entities: Entity[] = [];
  const sortingLayer: string = options.resolveSortingLayer({
    name: layer.name,
    groupPath: layer.groupPath,
  });

  const buckets: Map<ResolvedTileset, ResolvedCell[]> =
    groupCellsByTileset(layer);

  for (const [resolvedTileset, cells] of buckets) {
    const tileset: TileSetType | undefined = tilesets.get(resolvedTileset);

    if (tileset === undefined) {
      // prettier-ignore
      logger.warn(`Layer '${layer.name}': tileset '${resolvedTileset.name}' unresolved; ${cells.length} cells skipped.`);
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

function instantiateTileObject(
  nexus: NexusWorld,
  obj: TileObject,
  tilesets: Map<ResolvedTileset, TileSetType>,
  sortingLayer: string,
  scale: number,
  logger: Logger,
): Entity | undefined {
  const tileset: TileSetType | undefined = tilesets.get(obj.tileset);
  if (tileset === undefined) {
    logger.warn(
      `Tile-object '${obj.name}': tileset '${obj.tileset.name}' unresolved; skipped.`,
    );
    return undefined;
  }

  const tile: Tile | undefined = tileset.tryGetTile(obj.localIndex);
  if (tile === undefined) {
    logger.warn(
      `Tile-object '${obj.name}': tile index ${obj.localIndex} out of range in tileset '${obj.tileset.name}'; skipped.`,
    );
    return undefined;
  }

  const base: SpriteType = tile.sprite;
  const sprite: SpriteType = new Sprite(tileset.texture, {
    rect: base.rect,
    pivot: new Vec2(0.5, 1),
  });

  const placement: TilePlacement = tileObjectPlacement(obj, scale);
  const entity: Entity = nexus.createEntity();
  const transform: Transform2D = nexus.addComponent(entity, Transform2D);
  transform.position.copyFrom(placement.position);
  transform.scale.copyFrom(placement.scale);

  const render: SpriteRender = nexus.addComponent(
    entity,
    SpriteRenderer,
    sprite,
  );
  render.sortingLayer = sortingLayer;
  render.flipX = obj.flipX;
  render.flipY = obj.flipY;

  return entity;
}
