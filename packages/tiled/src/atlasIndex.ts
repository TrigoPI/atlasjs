export interface AtlasGrid {
  readonly columns: number;
  readonly rows: number;
}

export function atlasLocalIndex(tileId: number, grid: AtlasGrid): number {
  const col: number = tileId % grid.columns;
  const tiledRow: number = Math.floor(tileId / grid.columns);
  const atlasRow: number = grid.rows - 1 - tiledRow;
  return atlasRow * grid.columns + col;
}
