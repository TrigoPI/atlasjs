export { TiledDocument } from "./TiledDocument";
export { instantiateTiledMap } from "./instantiateTiledMap";
export { matchAssetByTail } from "./TiledAssetResolver";
export {
  tileObjectColliders,
  tileObjectPlacement,
  tileSpritePivot,
  tileSpriteRect,
} from "./tileObjectGeometry";
export { groupNameSortingResolver } from "./sorting";

export type { TiledMapInstance, TiledMapOptions } from "./instantiateTiledMap";
export type { TiledAssetResolver } from "./TiledAssetResolver";
export type { GroupNameSortingOptions, SortingLayerInput } from "./sorting";
export type { WorldPoint } from "./mapMath";
export type {
  TileObjectCollider,
  TileObjectPlacement,
} from "./tileObjectGeometry";

export type {
  ObjectBase,
  PointObject,
  RectObject,
  ResolvedCell,
  ResolvedObject,
  ResolvedTile,
  ResolvedTileLayer,
  ResolvedTileset,
  TileObject,
  TileRect,
  TileShape,
} from "./resolved.types";
