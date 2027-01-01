export { TiledDocument } from "./TiledDocument";
export { instantiateTiledMap } from "./instantiateTiledMap";
export { matchAssetByTail } from "./TiledAssetResolver";
export { groupNameSortingResolver } from "./sorting";

export type { TiledMapInstance, TiledMapOptions } from "./instantiateTiledMap";
export type { TiledAssetResolver } from "./TiledAssetResolver";
export type { GroupNameSortingOptions, SortingLayerInput } from "./sorting";
export type { WorldPoint } from "./mapMath";

export type {
  ObjectBase,
  PointObject,
  RectObject,
  ResolvedCell,
  ResolvedObject,
  ResolvedTileLayer,
  ResolvedTileset,
  TileObject,
} from "./resolved.types";
