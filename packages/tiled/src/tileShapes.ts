import type { TiledObject } from "./tiled.raw.types";
import type { TileShape } from "./resolved.types";
import { type TiledObjectKind, tiledObjectKind } from "./objectKind";

const ROUND_TOLERANCE: number = 1e-3;

export interface ShapeResolution {
  readonly shapes: readonly TileShape[];
  readonly rejected: readonly string[];
}

export function resolveTileShapes(
  objects: readonly TiledObject[],
  scaleX: number,
  scaleY: number,
): ShapeResolution {
  const shapes: TileShape[] = [];
  const rejected: string[] = [];

  for (const obj of objects) {
    const result: TileShape | string = resolveTileShape(obj, scaleX, scaleY);
    if (typeof result === "string") {
      rejected.push(result);
    } else {
      shapes.push(result);
    }
  }

  return { shapes, rejected };
}

function resolveTileShape(
  obj: TiledObject,
  scaleX: number,
  scaleY: number,
): TileShape | string {
  const kind: TiledObjectKind = tiledObjectKind(obj);

  if (kind !== "rect" && kind !== "ellipse") {
    return kind;
  }
  if (obj.rotation) {
    return `rotated ${kind}`;
  }
  if (!(obj.width > 0 && obj.height > 0)) {
    return `zero-size ${kind}`;
  }
  if (kind === "ellipse" && !isRound(obj.width * scaleX, obj.height * scaleY)) {
    return "non-circular ellipse";
  }

  return {
    kind: kind === "rect" ? "box" : "circle",
    x: obj.x,
    y: obj.y,
    width: obj.width,
    height: obj.height,
  };
}

function isRound(width: number, height: number): boolean {
  return Math.abs(width - height) <= ROUND_TOLERANCE * Math.max(width, height);
}
