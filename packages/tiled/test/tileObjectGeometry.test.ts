import { describe, expect, it } from "vitest";
import type { Bound, Vec2 } from "@atlasjs/math";

import {
  tileObjectColliders,
  tileObjectPlacement,
  tileSpritePivot,
  tileSpriteRect,
} from "../src/tileObjectGeometry";
import type {
  TileObjectCollider,
  TileObjectPlacement,
} from "../src/tileObjectGeometry";
import type { ResolvedTile, TileObject } from "../src/resolved.types";

const MAP_SCALE: number = 3;

const tile: ResolvedTile = {
  tileset: "buildings",
  id: 7,
  image: "sheet.png",
  imageWidth: 200,
  imageHeight: 300,
  source: { x: 30, y: 70, width: 40, height: 60 },
  footY: 50,
  shapes: [
    { kind: "box", x: 4, y: 30, width: 10, height: 20 },
    { kind: "circle", x: 22, y: 35, width: 9, height: 12 },
  ],
};

const house: TileObject = {
  kind: "tile",
  name: "house",
  x: 100,
  y: 200,
  width: 80,
  height: 90,
  tile,
  flipX: false,
  groupPath: [],
  properties: {},
};

describe("tile object geometry", () => {
  it("flips the source rect vertically inside its image", () => {
    const rect: Bound = tileSpriteRect(tile);
    expect([rect.x, rect.y, rect.width, rect.height]).toEqual([
      30, 170, 40, 60,
    ]);
  });

  it("puts the pivot on the foot line, even below the image", () => {
    const pivot: Vec2 = tileSpritePivot(tile);
    expect(pivot.x).toBe(0.5);
    expect(pivot.y).toBeCloseTo(0.83333, 4);
    expect(tileSpritePivot({ ...tile, footY: 75 }).y).toBe(1.25);
  });

  it("places the entity on the foot line with both scales combined", () => {
    const placement: TileObjectPlacement = tileObjectPlacement(
      house,
      MAP_SCALE,
    );
    expect([placement.position.x, placement.position.y]).toEqual([420, 555]);
    expect([placement.scale.x, placement.scale.y]).toEqual([6, 4.5]);
  });

  it("expresses box and circle colliders in world units from the foot line", () => {
    const [box, circle]: TileObjectCollider[] = tileObjectColliders(
      house,
      MAP_SCALE,
    );
    expect(box.shape).toEqual({ type: "box", width: 60, height: 90 });
    expect([box.offset.x, box.offset.y]).toEqual([-66, -45]);
    expect(circle.shape).toEqual({ type: "circle", radius: 27 });
    expect([circle.offset.x, circle.offset.y]).toEqual([39, -40.5]);
  });

  it("mirrors only the horizontal offset when flipped", () => {
    const [box, circle]: TileObjectCollider[] = tileObjectColliders(
      { ...house, flipX: true },
      MAP_SCALE,
    );
    expect([box.offset.x, box.offset.y]).toEqual([66, -45]);
    expect([circle.offset.x, circle.offset.y]).toEqual([-39, -40.5]);
  });
});
