import type { TileInstance, Texture2D } from "@atlasjs/nebula";

export class OccluderStrip {
  public footY: number;
  public readonly tiles: TileInstance[];
  public readonly texture: Texture2D;
  public sortingLayer: string;
  public sortingOrder: number;

  public constructor(
    footY: number,
    tiles: TileInstance[],
    texture: Texture2D,
    sortingLayer: string,
    sortingOrder: number = 0,
  ) {
    this.footY = footY;
    this.tiles = tiles;
    this.texture = texture;
    this.sortingLayer = sortingLayer;
    this.sortingOrder = sortingOrder;
  }
}
