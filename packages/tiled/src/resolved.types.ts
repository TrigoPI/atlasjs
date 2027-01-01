export interface ResolvedTileset {
  readonly name: string;
  readonly image: string;
  readonly firstGid: number;
  readonly columns: number;
  readonly rows: number;
  readonly tileCount: number;
  readonly tileWidth: number;
  readonly tileHeight: number;
  readonly spacing: number;
  readonly margin: number;
  readonly rowsToFoot: ReadonlyMap<number, number>;
}

export interface TileRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface TileShape extends TileRect {
  readonly kind: "box" | "circle";
}

export interface ResolvedTile {
  readonly tileset: string;
  readonly id: number;
  readonly image: string;
  readonly imageWidth: number;
  readonly imageHeight: number;
  readonly source: TileRect;
  readonly footY: number;
  readonly shapes: readonly TileShape[];
}

export interface ResolvedCell {
  readonly cx: number;
  readonly cy: number;
  readonly tileset: ResolvedTileset;
  readonly localIndex: number;
  readonly flipX: boolean;
  readonly flipY: boolean;
}

export interface ResolvedTileLayer {
  readonly name: string;
  readonly groupPath: readonly string[];
  readonly order: number;
  readonly ySorted: boolean;
  readonly rowsToFoot: number;
  readonly cells: readonly ResolvedCell[];
}

export interface ObjectBase {
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly groupPath: readonly string[];
  readonly properties: Readonly<Record<string, unknown>>;
}

export interface PointObject extends ObjectBase {
  readonly kind: "point";
}

export interface TileObject extends ObjectBase {
  readonly kind: "tile";
  readonly tile: ResolvedTile;
  readonly flipX: boolean;
  readonly width: number;
  readonly height: number;
}

export interface RectObject extends ObjectBase {
  readonly kind: "rect";
  readonly width: number;
  readonly height: number;
}

export type ResolvedObject = PointObject | TileObject | RectObject;
