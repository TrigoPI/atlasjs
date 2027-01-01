import { describe, expect, it } from "vitest";
import { Bound, Vec2 } from "@atlasjs/math";
import type { Tile, TileInstance, TileSet, Texture2D } from "@atlasjs/nebula";
import { TileMap } from "../src/components/TileMap";
import { bakeOccluderStrips } from "../src/authoring/bake-occluder-strips";
import type { OccluderStripData } from "../src/authoring/bake-occluder-strips";

type Cell = readonly [cx: number, cy: number, tileIndex: number];
type Point = readonly [x: number, y: number];

const CELL_SIZE: Vec2 = new Vec2(32, 48);
const CELL_GAP: Vec2 = new Vec2(4, 6);
const STRIDE_X: number = 36;
const STRIDE_Y: number = 54;

const WALL_TOP: number = 0;
const WALL_MIDDLE: number = 1;
const WALL_FOOT: number = 2;
const FENCE: number = 3;
const UNKNOWN: number = 99;

const ROWS_TO_FOOT: readonly number[] = [2, 1, 0, 0];

const WALL: readonly Cell[] = [
  [0, 0, WALL_TOP],
  [1, 0, WALL_TOP],
  [0, 1, WALL_MIDDLE],
  [1, 1, WALL_MIDDLE],
  [0, 2, WALL_FOOT],
  [1, 2, WALL_FOOT],
];

const WALL_POINTS: readonly Point[] = [
  [0, 0],
  [STRIDE_X, 0],
  [0, STRIDE_Y],
  [STRIDE_X, STRIDE_Y],
  [0, 2 * STRIDE_Y],
  [STRIDE_X, 2 * STRIDE_Y],
];

function makeTileSet(): TileSet {
  const texture: Texture2D = {
    width: 256,
    height: 512,
  } as unknown as Texture2D;
  const tiles: Tile[] = ROWS_TO_FOOT.map(
    (_rows: number, index: number): Tile =>
      ({
        index,
        sprite: { rect: new Bound(index * 32, index * 64, 32, 48) },
      }) as unknown as Tile,
  );
  return {
    texture,
    tryGetTile: (index: number): Tile | undefined => tiles[index],
  } as unknown as TileSet;
}

function makeLayer(cells: readonly Cell[]): TileMap {
  const layer: TileMap = new TileMap(makeTileSet());
  for (const [cx, cy, tileIndex] of cells) {
    layer.setTile(cx, cy, tileIndex);
  }
  return layer;
}

function rowsToFoot(tileIndex: number): number {
  return ROWS_TO_FOOT[tileIndex];
}

function bake(cells: readonly Cell[]): OccluderStripData[] {
  return bakeOccluderStrips(makeLayer(cells), CELL_SIZE, CELL_GAP, rowsToFoot);
}

function footYs(strips: readonly OccluderStripData[]): number[] {
  return strips.map((strip: OccluderStripData): number => strip.footY);
}

function points(strip: OccluderStripData): Point[] {
  return strip.tiles.map((tile: TileInstance): Point => [tile.x, tile.y]);
}

describe("bakeOccluderStrips", () => {
  it("mur de 3 rangées (2/1/0) → un strip, footY au bas de la rangée du pied", () => {
    const strips: OccluderStripData[] = bake(WALL);

    expect(footYs(strips)).toEqual([2 * STRIDE_Y + 48]);
    expect(points(strips[0])).toEqual(WALL_POINTS);
  });

  it("clôture de 3 rangées à 0 → trois strips, par rangée croissante", () => {
    const strips: OccluderStripData[] = bake([
      [0, 0, FENCE],
      [0, 1, FENCE],
      [0, 2, FENCE],
    ]);

    expect(footYs(strips)).toEqual([48, STRIDE_Y + 48, 2 * STRIDE_Y + 48]);
    expect(strips.map(points)).toEqual([
      [[0, 0]],
      [[0, STRIDE_Y]],
      [[0, 2 * STRIDE_Y]],
    ]);
  });

  it("clôture devant le haut d'un mur → strips non mélangés, par rangée de pieds", () => {
    const strips: OccluderStripData[] = bake([
      [0, 0, WALL_TOP],
      [5, 1, FENCE],
      [0, 1, WALL_MIDDLE],
      [0, 2, WALL_FOOT],
    ]);

    expect(footYs(strips)).toEqual([STRIDE_Y + 48, 2 * STRIDE_Y + 48]);
    expect(strips.map(points)).toEqual([
      [[5 * STRIDE_X, STRIDE_Y]],
      [
        [0, 0],
        [0, STRIDE_Y],
        [0, 2 * STRIDE_Y],
      ],
    ]);
  });

  it("deux murs éloignés sur la même rangée de pieds → un strip", () => {
    const strips: OccluderStripData[] = bake([
      [0, 3, WALL_MIDDLE],
      [0, 4, WALL_FOOT],
      [50, 2, WALL_TOP],
      [50, 3, WALL_MIDDLE],
      [50, 4, WALL_FOOT],
    ]);

    expect(footYs(strips)).toEqual([4 * STRIDE_Y + 48]);
    expect(points(strips[0])).toEqual([
      [50 * STRIDE_X, 2 * STRIDE_Y],
      [0, 3 * STRIDE_Y],
      [50 * STRIDE_X, 3 * STRIDE_Y],
      [0, 4 * STRIDE_Y],
      [50 * STRIDE_X, 4 * STRIDE_Y],
    ]);
  });

  it("un décalage de calque ajouté par l'appelant déplace la rangée de pieds", () => {
    const strips: OccluderStripData[] = bakeOccluderStrips(
      makeLayer(WALL),
      CELL_SIZE,
      CELL_GAP,
      (tileIndex: number): number => rowsToFoot(tileIndex) + 1,
    );

    expect(footYs(strips)).toEqual([3 * STRIDE_Y + 48]);
    expect(points(strips[0])).toEqual(WALL_POINTS);
  });

  it("sortie identique quel que soit l'ordre d'insertion (rangées et colonnes)", () => {
    const ordered: readonly Cell[] = [...WALL, [0, 3, FENCE], [1, 3, FENCE]];
    const shuffled: readonly Cell[] = [5, 7, 0, 3, 6, 1, 4, 2].map(
      (index: number): Cell => ordered[index],
    );

    const strips: OccluderStripData[] = bake(shuffled);

    expect(strips).toEqual(bake(ordered));
    expect(footYs(strips)).toEqual([2 * STRIDE_Y + 48, 3 * STRIDE_Y + 48]);
    expect(points(strips[0])).toEqual(WALL_POINTS);
    expect(points(strips[1])).toEqual([
      [0, 3 * STRIDE_Y],
      [STRIDE_X, 3 * STRIDE_Y],
    ]);
  });

  it("coordonnées de cellule négatives", () => {
    const strips: OccluderStripData[] = bake([
      [-2, -3, WALL_MIDDLE],
      [-2, -2, WALL_FOOT],
      [-1, -1, FENCE],
    ]);

    expect(footYs(strips)).toEqual([-2 * STRIDE_Y + 48, -STRIDE_Y + 48]);
    expect(strips.map(points)).toEqual([
      [
        [-2 * STRIDE_X, -3 * STRIDE_Y],
        [-2 * STRIDE_X, -2 * STRIDE_Y],
      ],
      [[-STRIDE_X, -STRIDE_Y]],
    ]);
  });

  it("ignore une tuile inconnue du tileset", () => {
    const strips: OccluderStripData[] = bakeOccluderStrips(
      makeLayer([
        [0, 0, UNKNOWN],
        [0, 1, FENCE],
        [1, 1, UNKNOWN],
      ]),
      CELL_SIZE,
      CELL_GAP,
      (): number => 0,
    );

    expect(footYs(strips)).toEqual([STRIDE_Y + 48]);
    expect(points(strips[0])).toEqual([[0, STRIDE_Y]]);
  });

  it("place la tuile et normalise son rect dans la texture", () => {
    const layer: TileMap = makeLayer([[3, 2, FENCE]]);
    const strips: OccluderStripData[] = bakeOccluderStrips(
      layer,
      CELL_SIZE,
      CELL_GAP,
      rowsToFoot,
    );

    expect(strips[0].texture).toBe(layer.tileset.texture);
    expect(strips[0].tiles).toHaveLength(1);
    expect(strips[0].tiles[0]).toMatchObject({
      x: 3 * STRIDE_X,
      y: 2 * STRIDE_Y,
      width: 32,
      height: 48,
      uvRect: { x: 96 / 256, y: 192 / 512, z: 32 / 256, w: 48 / 512 },
    });
  });

  it("calque vide → aucun strip", () => {
    expect(bake([])).toEqual([]);
  });
});
