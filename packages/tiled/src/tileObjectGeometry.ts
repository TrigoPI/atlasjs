import { Bound, Vec2 } from "@atlasjs/math";
import type { ColliderShapeDesc } from "@atlasjs/inertia";

import type {
  ResolvedTile,
  TileObject,
  TileRect,
  TileShape,
} from "./resolved.types";

export interface TileObjectPlacement {
  readonly position: Vec2;
  readonly scale: Vec2;
}

export interface TileObjectCollider {
  readonly shape: ColliderShapeDesc;
  readonly offset: Vec2;
}

export function tileSpriteRect(tile: ResolvedTile): Bound {
  const { x, y, width, height }: TileRect = tile.source;
  return new Bound(x, tile.imageHeight - (y + height), width, height);
}

export function tileSpritePivot(tile: ResolvedTile): Vec2 {
  return new Vec2(0.5, tile.footY / tile.source.height);
}

export function tileObjectPlacement(
  obj: TileObject,
  mapScale: number,
): TileObjectPlacement {
  const objectScale: Vec2 = tileObjectScale(obj);
  const belowFoot: number = obj.tile.source.height - obj.tile.footY;

  return {
    position: new Vec2(
      (obj.x + obj.width / 2) * mapScale,
      (obj.y - belowFoot * objectScale.y) * mapScale,
    ),
    scale: new Vec2(objectScale.x * mapScale, objectScale.y * mapScale),
  };
}

export function tileObjectColliders(
  obj: TileObject,
  mapScale: number,
): TileObjectCollider[] {
  const objectScale: Vec2 = tileObjectScale(obj);
  const scaleX: number = objectScale.x * mapScale;
  const scaleY: number = objectScale.y * mapScale;
  const mirror: number = obj.flipX ? -1 : 1;
  const { source, footY, shapes }: ResolvedTile = obj.tile;

  return shapes.map((shape: TileShape): TileObjectCollider => {
    const fromCenterX: number = shape.x + shape.width / 2 - source.width / 2;
    const fromFootY: number = shape.y + shape.height / 2 - footY;

    return {
      shape: colliderShape(shape, scaleX, scaleY),
      offset: new Vec2(fromCenterX * scaleX * mirror, fromFootY * scaleY),
    };
  });
}

function tileObjectScale(obj: TileObject): Vec2 {
  return new Vec2(
    obj.width / obj.tile.source.width,
    obj.height / obj.tile.source.height,
  );
}

function colliderShape(
  shape: TileShape,
  scaleX: number,
  scaleY: number,
): ColliderShapeDesc {
  if (shape.kind === "circle") {
    return { type: "circle", radius: (shape.width * scaleX) / 2 };
  }
  return {
    type: "box",
    width: shape.width * scaleX,
    height: shape.height * scaleY,
  };
}
