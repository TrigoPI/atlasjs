import type { AssetManager } from "@atlasjs/assets";
import type { Logger } from "@atlasjs/utils";

import {
  type Sprite,
  type TileSet,
  SpriteAsset,
  TileSetAsset,
} from "@atlasjs/gameplay";

import type { TiledAssetResolver } from "./TiledAssetResolver";
import type { TiledDocument } from "./TiledDocument";
import type { ResolvedTileset, TileObject } from "./resolved.types";
import { tileSpritePivot, tileSpriteRect } from "./tileObjectGeometry";

export interface MapAssets {
  readonly tilesets: ReadonlyMap<ResolvedTileset, TileSet>;
  readonly sprites: ReadonlyMap<TileObject, Sprite>;
}

export async function loadMapAssets(
  assets: AssetManager,
  document: TiledDocument,
  resolver: TiledAssetResolver,
  logger: Logger,
): Promise<MapAssets> {
  const resolveUrl: TiledAssetResolver = memoizeResolver(resolver, logger);
  const tilesets: Map<ResolvedTileset, TileSet> = new Map<
    ResolvedTileset,
    TileSet
  >();
  const sprites: Map<TileObject, Sprite> = new Map<TileObject, Sprite>();
  const loads: Promise<void>[] = [];

  for (const tileset of paintedTilesets(document)) {
    const url: string | undefined = resolveUrl(tileset.image);
    if (url !== undefined) {
      loads.push(
        assets
          .load<TileSet>(tileSetAsset(url, tileset))
          .then((loaded: TileSet): void => {
            tilesets.set(tileset, loaded);
          }),
      );
    }
  }

  for (const obj of document.objects) {
    if (obj.kind !== "tile") {
      continue;
    }
    const url: string | undefined = resolveUrl(obj.tile.image);
    if (url !== undefined) {
      const asset: SpriteAsset = SpriteAsset.fromPath(url, {
        rect: tileSpriteRect(obj.tile),
        pivot: tileSpritePivot(obj.tile),
      });
      loads.push(
        assets.load<Sprite>(asset).then((loaded: Sprite): void => {
          sprites.set(obj, loaded);
        }),
      );
    }
  }

  await Promise.all(loads);

  return { tilesets, sprites };
}

function paintedTilesets(document: TiledDocument): Set<ResolvedTileset> {
  const painted: Set<ResolvedTileset> = new Set<ResolvedTileset>();
  for (const layer of document.tileLayers) {
    for (const cell of layer.cells) {
      painted.add(cell.tileset);
    }
  }
  return painted;
}

function tileSetAsset(url: string, tileset: ResolvedTileset): TileSetAsset {
  return TileSetAsset.fromPath(url, {
    tileWidth: tileset.tileWidth,
    tileHeight: tileset.tileHeight,
    columns: tileset.columns,
    rows: tileset.rows,
    spacing: tileset.spacing,
    margin: tileset.margin,
  });
}

function memoizeResolver(
  resolver: TiledAssetResolver,
  logger: Logger,
): TiledAssetResolver {
  const urls: Map<string, string | undefined> = new Map<
    string,
    string | undefined
  >();

  return (image: string): string | undefined => {
    if (!urls.has(image)) {
      const url: string | undefined = resolver(image);
      urls.set(image, url);
      if (url === undefined) {
        logger.warn(`Image '${image}' is unresolved; its tiles are skipped.`);
      }
    }
    return urls.get(image);
  };
}
