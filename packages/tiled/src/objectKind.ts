import type { TiledObject } from "./tiled.raw.types";

export type TiledObjectKind =
  | "tile"
  | "point"
  | "ellipse"
  | "capsule"
  | "polygon"
  | "polyline"
  | "text"
  | "rect";

export function tiledObjectKind(obj: TiledObject): TiledObjectKind {
  if (obj.gid !== undefined) {
    return "tile";
  }
  if (obj.point) {
    return "point";
  }
  if (obj.ellipse) {
    return "ellipse";
  }
  if (obj.capsule) {
    return "capsule";
  }
  if (obj.polygon !== undefined) {
    return "polygon";
  }
  if (obj.polyline !== undefined) {
    return "polyline";
  }
  if (obj.text !== undefined) {
    return "text";
  }
  return "rect";
}
