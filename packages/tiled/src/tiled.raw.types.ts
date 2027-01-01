export type TiledLayer = TiledGroupLayer | TiledTileLayer | TiledObjectGroup;

export interface TiledLayerBase {
  name: string;
  offsetx?: number;
  offsety?: number;
  properties?: TiledProperty[];
}

export interface TiledTileLayer extends TiledLayerBase {
  type: "tilelayer";
  data?: number[] | string;
  chunks?: object[];
}

export interface TiledGroupLayer extends TiledLayerBase {
  type: "group";
  layers: TiledLayer[];
}

export interface TiledObjectGroup extends TiledLayerBase {
  type: "objectgroup";
  objects: TiledObject[];
}

export interface TiledObject {
  id: number;
  name: string;
  type?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  point?: boolean;
  ellipse?: boolean;
  capsule?: boolean;
  polygon?: TiledPoint[];
  polyline?: TiledPoint[];
  text?: object;
  gid?: number;
  properties?: TiledProperty[];
}

export interface TiledPoint {
  x: number;
  y: number;
}

export interface TiledProperty {
  name: string;
  type: string;
  value: unknown;
}

export interface TiledTile {
  id: number;
  image?: string;
  imagewidth?: number;
  imageheight?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  objectgroup?: TiledObjectGroup;
  properties?: TiledProperty[];
}

export interface TiledExternalTileSet {
  firstgid: number;
  source: string;
}

export interface TiledEmbeddedTileSet {
  source?: undefined;
  name: string;
  columns: number;
  imagewidth?: number;
  imageheight?: number;
  tilewidth: number;
  tileheight: number;
  tilecount: number;
  firstgid: number;
  spacing?: number;
  margin?: number;
  image?: string | null;
  objectalignment?: string;
  tileoffset?: TiledPoint;
  tiles?: TiledTile[];
}

export type TiledTileSet = TiledEmbeddedTileSet | TiledExternalTileSet;

export interface TiledMap {
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: TiledLayer[];
  tilesets: TiledTileSet[];
}
