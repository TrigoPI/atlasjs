import type { Logger } from "@atlasjs/utils";

import { type AtlasGrid, atlasLocalIndex } from "./atlasIndex";
import type { TiledProperty, TiledTile } from "./tiled.raw.types";

const Y_SORTED_PROPERTY: string = "y_sorted";
const ROWS_TO_FOOT_PROPERTY: string = "rows_to_foot";

export interface LayerSorting {
  readonly ySorted: boolean;
  readonly rowsToFoot: number;
}

export function readLayerSorting(
  properties: readonly TiledProperty[] | undefined,
  label: string,
  logger: Logger,
): LayerSorting {
  if (readYSorted(properties, label, logger)) {
    return {
      ySorted: true,
      rowsToFoot: readRowsToFoot(properties, label, logger),
    };
  }

  if (findProperty(properties, ROWS_TO_FOOT_PROPERTY) !== undefined) {
    logger.warn(
      `${label}: '${ROWS_TO_FOOT_PROPERTY}' has no effect without '${Y_SORTED_PROPERTY}'.`,
    );
  }

  return { ySorted: false, rowsToFoot: 0 };
}

export function readTileRowsToFoot(
  tiles: Iterable<TiledTile>,
  grid: AtlasGrid,
  tileset: string,
  logger: Logger,
): Map<number, number> {
  const rowsToFoot: Map<number, number> = new Map<number, number>();

  for (const tile of tiles) {
    const rows: number = readRowsToFoot(
      tile.properties,
      `Tileset '${tileset}' tile ${tile.id}`,
      logger,
    );
    if (rows !== 0) {
      rowsToFoot.set(atlasLocalIndex(tile.id, grid), rows);
    }
  }

  return rowsToFoot;
}

function readYSorted(
  properties: readonly TiledProperty[] | undefined,
  label: string,
  logger: Logger,
): boolean {
  const property: TiledProperty | undefined = findProperty(
    properties,
    Y_SORTED_PROPERTY,
  );

  if (property === undefined) {
    return false;
  }
  if (typeof property.value !== "boolean") {
    logger.warn(
      `${label}: '${Y_SORTED_PROPERTY}' is not a boolean; treated as false.`,
    );
    return false;
  }
  return property.value;
}

function readRowsToFoot(
  properties: readonly TiledProperty[] | undefined,
  label: string,
  logger: Logger,
): number {
  const property: TiledProperty | undefined = findProperty(
    properties,
    ROWS_TO_FOOT_PROPERTY,
  );

  if (property === undefined) {
    return 0;
  }

  const value: unknown = property.value;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    logger.warn(
      `${label}: '${ROWS_TO_FOOT_PROPERTY}' is not a non-negative integer; treated as 0.`,
    );
    return 0;
  }
  return value;
}

function findProperty(
  properties: readonly TiledProperty[] | undefined,
  name: string,
): TiledProperty | undefined {
  return properties?.find((p: TiledProperty): boolean => p.name === name);
}
