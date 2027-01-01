import type { Logger } from "@atlasjs/utils";

import type {
  AtlasTileset,
  CollectionTileset,
  MapTileset,
} from "./TilesetRegistry";
import type {
  ResolvedTile,
  ResolvedTileset,
  TileRect,
  TileShape,
} from "./resolved.types";
import type { TiledProperty, TiledTile } from "./tiled.raw.types";
import { type ShapeResolution, resolveTileShapes } from "./tileShapes";
import { hasTile } from "./TilesetRegistry";

const FOOT_PROPERTY: string = "foot_y";

interface TileImage {
  readonly image: string;
  readonly imageWidth: number;
  readonly imageHeight: number;
  readonly source: TileRect;
}

export class TileResolver {
  private readonly logger: Logger;
  private readonly warned: Set<string>;

  public constructor(logger: Logger) {
    this.logger = logger;
    this.warned = new Set<string>();
  }

  public resolve(
    tileset: MapTileset,
    id: number,
    placedWidth: number,
    placedHeight: number,
  ): ResolvedTile | undefined {
    if (tileset.kind === "unsupported") {
      this.warnOnce(
        `Tileset '${tileset.name}' is not supported; its tile objects are skipped.`,
      );
      return undefined;
    }

    const label: string = `Tileset '${tileset.name}' tile ${id}`;

    if (!hasTile(tileset, id)) {
      this.warnOnce(`${label} does not exist; its objects are skipped.`);
      return undefined;
    }

    const image: TileImage | undefined =
      tileset.kind === "atlas"
        ? atlasTileImage(tileset, id)
        : collectionTileImage(tileset, id);

    if (image === undefined) {
      this.warnOnce(
        `${label} has no usable image path and size; its objects are skipped.`,
      );
      return undefined;
    }

    this.checkAlignment(tileset);

    const definition: TiledTile | undefined = tileset.tiles.get(id);
    const { shapes, rejected }: ShapeResolution = resolveTileShapes(
      definition?.objectgroup?.objects ?? [],
      placedWidth / image.source.width,
      placedHeight / image.source.height,
    );

    for (const reason of rejected) {
      this.warnOnce(
        `${label}: ${reason} collision shape is not supported; skipped.`,
      );
    }

    return {
      tileset: tileset.name,
      id,
      ...image,
      footY:
        this.readFoot(definition, label) ??
        lowestBottom(shapes) ??
        image.source.height,
      shapes,
    };
  }

  private readFoot(
    definition: TiledTile | undefined,
    label: string,
  ): number | undefined {
    const property: TiledProperty | undefined = definition?.properties?.find(
      (p: TiledProperty): boolean => p.name === FOOT_PROPERTY,
    );

    if (property === undefined) {
      return undefined;
    }
    if (
      typeof property.value !== "number" ||
      !Number.isFinite(property.value)
    ) {
      this.warnOnce(`${label}: '${FOOT_PROPERTY}' is not a number; ignored.`);
      return undefined;
    }
    return property.value;
  }

  private checkAlignment(tileset: AtlasTileset | CollectionTileset): void {
    const alignment: string =
      tileset.definition.objectalignment ?? "unspecified";

    if (alignment !== "unspecified" && alignment !== "bottomleft") {
      this.warnOnce(
        `Tileset '${tileset.name}': object alignment '${alignment}' is not supported; its objects are placed as 'bottomleft'.`,
      );
    }
  }

  private warnOnce(message: string): void {
    if (this.warned.has(message)) {
      return;
    }
    this.warned.add(message);
    this.logger.warn(message);
  }
}

function atlasTileImage(
  tileset: AtlasTileset,
  id: number,
): TileImage | undefined {
  const {
    image,
    columns,
    tileWidth,
    tileHeight,
    spacing,
    margin,
  }: ResolvedTileset = tileset.atlas;

  return tileImage(
    image,
    tileset.definition.imagewidth,
    tileset.definition.imageheight,
    {
      x: margin + (id % columns) * (tileWidth + spacing),
      y: margin + Math.floor(id / columns) * (tileHeight + spacing),
      width: tileWidth,
      height: tileHeight,
    },
  );
}

function collectionTileImage(
  tileset: CollectionTileset,
  id: number,
): TileImage | undefined {
  const tile: TiledTile | undefined = tileset.tiles.get(id);

  return tileImage(tile?.image, tile?.imagewidth, tile?.imageheight, {
    x: tile?.x ?? 0,
    y: tile?.y ?? 0,
    width: tile?.width ?? tile?.imagewidth ?? 0,
    height: tile?.height ?? tile?.imageheight ?? 0,
  });
}

function tileImage(
  image: string | undefined,
  imageWidth: number | undefined,
  imageHeight: number | undefined,
  source: TileRect,
): TileImage | undefined {
  if (
    !image ||
    !imageWidth ||
    !imageHeight ||
    !(source.width > 0 && source.height > 0)
  ) {
    return undefined;
  }
  return { image, imageWidth, imageHeight, source };
}

function lowestBottom(shapes: readonly TileShape[]): number | undefined {
  if (shapes.length === 0) {
    return undefined;
  }
  return Math.max(...shapes.map((s: TileShape): number => s.y + s.height));
}
