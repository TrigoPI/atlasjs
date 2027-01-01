import type { Logger } from "@atlasjs/utils";

import type { AtlasGrid } from "./atlasIndex";
import type { ResolvedTileset } from "./resolved.types";
import { readTileRowsToFoot } from "./sortingProperties";
import type {
  TiledEmbeddedTileSet,
  TiledTile,
  TiledTileSet,
} from "./tiled.raw.types";

export interface AtlasTileset {
  readonly kind: "atlas";
  readonly name: string;
  readonly firstGid: number;
  readonly definition: TiledEmbeddedTileSet;
  readonly tiles: ReadonlyMap<number, TiledTile>;
  readonly atlas: ResolvedTileset;
}

export interface CollectionTileset {
  readonly kind: "collection";
  readonly name: string;
  readonly firstGid: number;
  readonly definition: TiledEmbeddedTileSet;
  readonly tiles: ReadonlyMap<number, TiledTile>;
}

export interface UnsupportedTileset {
  readonly kind: "unsupported";
  readonly name: string;
  readonly firstGid: number;
}

export type MapTileset = AtlasTileset | CollectionTileset | UnsupportedTileset;

export class TilesetRegistry {
  private readonly tilesets: MapTileset[];

  public constructor(definitions: readonly TiledTileSet[], logger: Logger) {
    this.tilesets = definitions.map(
      (definition: TiledTileSet): MapTileset =>
        classifyTileset(definition, logger),
    );
  }

  public get atlases(): ResolvedTileset[] {
    const atlases: ResolvedTileset[] = [];
    for (const tileset of this.tilesets) {
      if (tileset.kind === "atlas") {
        atlases.push(tileset.atlas);
      }
    }
    return atlases;
  }

  public ownerOf(gid: number): MapTileset | undefined {
    let owner: MapTileset | undefined;
    for (const tileset of this.tilesets) {
      if (
        tileset.firstGid <= gid &&
        (owner === undefined || tileset.firstGid > owner.firstGid)
      ) {
        owner = tileset;
      }
    }
    return owner;
  }
}

export function hasTile(tileset: MapTileset, id: number): boolean {
  switch (tileset.kind) {
    case "atlas":
      return id < tileset.atlas.tileCount;
    case "collection":
      return tileset.tiles.has(id);
    case "unsupported":
      return false;
  }
}

function classifyTileset(definition: TiledTileSet, logger: Logger): MapTileset {
  const firstGid: number = definition.firstgid;

  if (definition.source !== undefined) {
    logger.warn(
      `Tileset '${definition.source}' is external; embed it in the map to use it. Skipped.`,
    );
    return { kind: "unsupported", name: definition.source, firstGid };
  }

  const name: string = definition.name;
  const tiles: Map<number, TiledTile> = new Map<number, TiledTile>();
  for (const tile of definition.tiles ?? []) {
    tiles.set(tile.id, tile);
  }

  if (definition.image || tiles.size > 0) {
    checkTileOffset(definition, logger);
  }

  if (definition.image) {
    const atlas: ResolvedTileset = resolveAtlas(
      definition,
      definition.image,
      tiles,
      logger,
    );
    return { kind: "atlas", name, firstGid, definition, tiles, atlas };
  }

  if (tiles.size > 0) {
    return { kind: "collection", name, firstGid, definition, tiles };
  }

  logger.warn(`Tileset '${name}' has no image; skipped.`);
  return { kind: "unsupported", name, firstGid };
}

function checkTileOffset(
  definition: TiledEmbeddedTileSet,
  logger: Logger,
): void {
  const x: number = definition.tileoffset?.x ?? 0;
  const y: number = definition.tileoffset?.y ?? 0;

  if (x !== 0 || y !== 0) {
    logger.warn(
      `Tileset '${definition.name}': tile offset (${x}, ${y}) is not supported; ignored.`,
    );
  }
}

function resolveAtlas(
  definition: TiledEmbeddedTileSet,
  image: string,
  tiles: ReadonlyMap<number, TiledTile>,
  logger: Logger,
): ResolvedTileset {
  const grid: AtlasGrid = {
    columns: definition.columns,
    rows: Math.floor(definition.tilecount / definition.columns),
  };

  return {
    name: definition.name,
    image,
    firstGid: definition.firstgid,
    ...grid,
    tileCount: definition.tilecount,
    tileWidth: definition.tilewidth,
    tileHeight: definition.tileheight,
    spacing: definition.spacing ?? 0,
    margin: definition.margin ?? 0,
    rowsToFoot: readTileRowsToFoot(
      tiles.values(),
      grid,
      definition.name,
      logger,
    ),
  };
}
