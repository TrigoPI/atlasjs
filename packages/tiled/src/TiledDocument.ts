import { createLogger, type Logger } from "@atlasjs/utils";

import { atlasLocalIndex } from "./atlasIndex";
import { type ResolvedGid, resolveGid } from "./gid";
import { type TiledObjectKind, tiledObjectKind } from "./objectKind";
import { type LayerSorting, readLayerSorting } from "./sortingProperties";
import { TileResolver } from "./TileResolver";
import { type MapTileset, TilesetRegistry, hasTile } from "./TilesetRegistry";
import type {
  ObjectBase,
  ResolvedCell,
  ResolvedObject,
  ResolvedTile,
  ResolvedTileLayer,
  ResolvedTileset,
} from "./resolved.types";
import type {
  TiledLayer,
  TiledMap,
  TiledObject,
  TiledProperty,
  TiledTileLayer,
} from "./tiled.raw.types";

export class TiledDocument {
  public readonly width: number;
  public readonly height: number;
  public readonly tileWidth: number;
  public readonly tileHeight: number;

  private readonly logger: Logger;
  private readonly registry: TilesetRegistry;
  private readonly tileResolver: TileResolver;
  private readonly atlases: readonly ResolvedTileset[];
  private readonly resolvedLayers: ResolvedTileLayer[];
  private readonly resolvedObjects: ResolvedObject[];

  public constructor(json: unknown) {
    const map: TiledMap = json as TiledMap;
    this.logger = createLogger(TiledDocument.name);
    this.width = map.width;
    this.height = map.height;
    this.tileWidth = map.tilewidth;
    this.tileHeight = map.tileheight;

    this.registry = new TilesetRegistry(map.tilesets, this.logger);
    this.tileResolver = new TileResolver(this.logger);
    this.atlases = this.registry.atlases;
    this.resolvedLayers = [];
    this.resolvedObjects = [];
    this.walk(map.layers, []);
  }

  public get tilesets(): readonly ResolvedTileset[] {
    return this.atlases;
  }

  public get tileLayers(): readonly ResolvedTileLayer[] {
    return this.resolvedLayers;
  }

  public get objects(): readonly ResolvedObject[] {
    return this.resolvedObjects;
  }

  private walk(layers: TiledLayer[], groupPath: string[]): void {
    for (const layer of layers) {
      this.checkOffset(layer);

      if (layer.type === "group") {
        this.walk(layer.layers, [...groupPath, layer.name]);
      } else if (layer.type === "tilelayer") {
        this.resolvedLayers.push(this.resolveTileLayer(layer, groupPath));
      } else if (layer.type === "objectgroup") {
        const objectGroupPath: string[] = [...groupPath, layer.name];
        for (const obj of layer.objects) {
          const resolved: ResolvedObject | undefined = this.resolveObject(
            obj,
            objectGroupPath,
          );
          if (resolved) {
            this.resolvedObjects.push(resolved);
          }
        }
      }
    }
  }

  private checkOffset(layer: TiledLayer): void {
    const x: number = layer.offsetx ?? 0;
    const y: number = layer.offsety ?? 0;

    if (x !== 0 || y !== 0) {
      this.logger.warn(
        `Layer '${layer.name}': layer offset (${x}, ${y}) is not supported; ignored.`,
      );
    }
  }

  private readTileData(layer: TiledTileLayer): readonly number[] {
    if (Array.isArray(layer.data)) {
      return layer.data;
    }

    const reason: string =
      layer.chunks === undefined
        ? "encoded tile data is not supported; set the map's tile layer format to CSV"
        : "infinite maps are not supported; turn off 'Infinite' in the map properties";

    this.logger.warn(
      `Layer '${layer.name}': ${reason}. Its tiles are skipped.`,
    );
    return [];
  }

  private resolveTileLayer(
    layer: TiledTileLayer,
    groupPath: string[],
  ): ResolvedTileLayer {
    const { name }: TiledTileLayer = layer;
    const data: readonly number[] = this.readTileData(layer);
    const { ySorted, rowsToFoot }: LayerSorting = readLayerSorting(
      layer.properties,
      `Layer '${name}'`,
      this.logger,
    );
    const cells: ResolvedCell[] = [];
    const skipped: Map<MapTileset | undefined, number> = new Map<
      MapTileset | undefined,
      number
    >();
    let flipped: number = 0;

    for (let i: number = 0; i < data.length; i++) {
      const raw: number = data[i];
      if (raw === 0) {
        continue;
      }

      const { gid, flipX, flipY, flipDiagonal }: ResolvedGid = resolveGid(raw);
      const owner: MapTileset | undefined = this.registry.ownerOf(gid);

      if (owner?.kind !== "atlas" || !hasTile(owner, gid - owner.firstGid)) {
        skipped.set(owner, (skipped.get(owner) ?? 0) + 1);
        continue;
      }

      if (flipX || flipY || flipDiagonal) {
        flipped++;
      }

      cells.push({
        cx: i % this.width,
        cy: Math.floor(i / this.width),
        tileset: owner.atlas,
        localIndex: atlasLocalIndex(gid - owner.firstGid, owner.atlas),
        flipX,
        flipY,
      });
    }

    for (const [owner, count] of skipped) {
      this.logger.warn(
        `Layer '${name}': ${skipReason(owner)}; ${count} cell(s) skipped.`,
      );
    }

    if (flipped > 0) {
      this.logger.warn(
        `Layer '${name}': flipped tiles are not supported; ${flipped} cell(s) rendered unflipped.`,
      );
    }

    return {
      name,
      groupPath: [...groupPath],
      order: this.resolvedLayers.length,
      ySorted,
      rowsToFoot,
      cells,
    };
  }

  private resolveObject(
    obj: TiledObject,
    groupPath: string[],
  ): ResolvedObject | undefined {
    const kind: TiledObjectKind = tiledObjectKind(obj);

    if (kind === "point" && obj.name.length === 0) {
      return undefined;
    }

    const base: ObjectBase = {
      name: obj.name,
      x: obj.x,
      y: obj.y,
      groupPath: [...groupPath],
      properties: this.readProperties(obj.properties),
    };

    switch (kind) {
      case "point":
        return { ...base, kind };
      case "rect":
        return { ...base, kind, width: obj.width, height: obj.height };
      case "tile":
        return this.resolveTileObject(obj, base);
      default:
        this.logger.warn(
          `Object '${obj.name}' (id ${obj.id}): ${kind} objects are not supported; skipped.`,
        );
        return undefined;
    }
  }

  private resolveTileObject(
    obj: TiledObject,
    base: ObjectBase,
  ): ResolvedObject | undefined {
    const label: string = `Tile object '${obj.name}' (id ${obj.id})`;
    const { gid, flipX, flipY, flipDiagonal }: ResolvedGid = resolveGid(
      obj.gid ?? 0,
    );
    const owner: MapTileset | undefined = this.registry.ownerOf(gid);

    if (owner === undefined) {
      this.logger.warn(`${label}: no tileset for gid ${gid}; skipped.`);
      return undefined;
    }

    const tile: ResolvedTile | undefined = this.tileResolver.resolve(
      owner,
      gid - owner.firstGid,
      obj.width,
      obj.height,
    );

    if (tile === undefined) {
      return undefined;
    }

    if (flipY || flipDiagonal) {
      this.logger.warn(
        `${label}: vertical and diagonal flips are not supported; rendered without them.`,
      );
    }

    if (obj.rotation) {
      this.logger.warn(
        `${label}: rotation is not supported; rendered unrotated.`,
      );
    }

    return {
      ...base,
      kind: "tile",
      tile,
      flipX,
      width: obj.width,
      height: obj.height,
    };
  }

  private readProperties(
    props?: TiledProperty[],
  ): Readonly<Record<string, unknown>> {
    const result: Record<string, unknown> = {};
    if (props) {
      for (const p of props) {
        result[p.name] = p.value;
      }
    }
    return result;
  }
}

function skipReason(tileset: MapTileset | undefined): string {
  if (tileset === undefined) {
    return "no tileset matches the gid";
  }

  switch (tileset.kind) {
    case "atlas":
      return `gid outside tileset '${tileset.name}'`;
    case "collection":
      return `tileset '${tileset.name}' is an image collection, which tile layers do not support`;
    case "unsupported":
      return `tileset '${tileset.name}' is not supported`;
  }
}
