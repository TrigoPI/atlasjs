import { Vec4 } from "@atlasjs/math";
import type { Bound, Vec2 } from "@atlasjs/math";
import type { Tile, TileInstance, Texture2D } from "@atlasjs/nebula";
import type { TileMap } from "../components/TileMap";
import { cellOrigin } from "../systems/utils/tilemap-geometry";
import type { CellOrigin } from "../systems/utils/tilemap-geometry";

export type OccluderStripData = {
  footY: number;
  tiles: TileInstance[];
  texture: Texture2D;
};

type OccluderCell = {
  cx: number;
  cy: number;
  footRow: number;
  rect: Bound;
};

function collectCells(
  layer: TileMap,
  rowsToFoot: (tileIndex: number) => number,
): OccluderCell[] {
  const cells: OccluderCell[] = [];

  layer.forEachTile((cx: number, cy: number, tileIndex: number): void => {
    const tile: Tile | undefined = layer.tileset.tryGetTile(tileIndex);

    if (tile === undefined) {
      return;
    }

    cells.push({
      cx,
      cy,
      footRow: cy + rowsToFoot(tileIndex),
      rect: tile.sprite.rect,
    });
  });

  return cells;
}

function compareCells(a: OccluderCell, b: OccluderCell): number {
  return a.footRow - b.footRow || a.cy - b.cy || a.cx - b.cx;
}

function createTileInstance(
  cell: OccluderCell,
  cellSize: Vec2,
  cellGap: Vec2,
  texture: Texture2D,
): TileInstance {
  const origin: CellOrigin = cellOrigin(cellSize, cellGap, cell.cx, cell.cy);
  const rect: Bound = cell.rect;

  return {
    x: origin.x,
    y: origin.y,
    width: rect.width,
    height: rect.height,
    uvRect: new Vec4(
      rect.x / texture.width,
      rect.y / texture.height,
      rect.width / texture.width,
      rect.height / texture.height,
    ),
  };
}

export function bakeOccluderStrips(
  layer: TileMap,
  cellSize: Vec2,
  cellGap: Vec2,
  rowsToFoot: (tileIndex: number) => number,
): OccluderStripData[] {
  const texture: Texture2D = layer.tileset.texture;
  const cells: OccluderCell[] = collectCells(layer, rowsToFoot);
  cells.sort(compareCells);

  const strips: OccluderStripData[] = [];
  let tiles: TileInstance[] = [];
  let footRow: number | undefined = undefined;

  for (const cell of cells) {
    if (cell.footRow !== footRow) {
      footRow = cell.footRow;
      tiles = [];
      strips.push({
        footY: cellOrigin(cellSize, cellGap, 0, footRow).y + cellSize.y,
        tiles,
        texture,
      });
    }

    tiles.push(createTileInstance(cell, cellSize, cellGap, texture));
  }

  return strips;
}
