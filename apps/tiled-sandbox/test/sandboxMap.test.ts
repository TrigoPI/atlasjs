import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Logger } from "@atlasjs/utils";

import {
  type PointObject,
  type RectObject,
  type ResolvedObject,
  type TileObject,
  type TileObjectCollider,
  type TileObjectPlacement,
  TiledDocument,
  tileObjectColliders,
  tileObjectPlacement,
} from "@atlasjs/tiled";

import { MAP_SCALE, PLAYER_FOOTPRINT } from "../src/game/config";

interface ImageRef {
  readonly path: string;
  readonly width: number;
  readonly height: number;
}

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

interface RawTileset {
  readonly image?: string;
  readonly imagewidth?: number;
  readonly imageheight?: number;
  readonly tiles?: readonly RawTileset[];
}

const MAP_PATH: string = fileURLToPath(
  new URL("../maps/sandbox.json", import.meta.url),
);
const PNG_WIDTH_OFFSET: number = 16;
const PNG_HEIGHT_OFFSET: number = 20;

const json: { readonly tilesets: readonly RawTileset[] } = JSON.parse(
  readFileSync(MAP_PATH, "utf8"),
);

let warnings: string[];
let doc: TiledDocument;

beforeEach((): void => {
  warnings = [];
  vi.spyOn(Logger.prototype, "warn").mockImplementation(
    (message: string): void => {
      warnings.push(message);
    },
  );
  doc = new TiledDocument(json);
});

afterEach((): void => {
  vi.restoreAllMocks();
});

function imageRefs(): ImageRef[] {
  return json.tilesets
    .flatMap((t: RawTileset): readonly RawTileset[] => [t, ...(t.tiles ?? [])])
    .filter((t: RawTileset): boolean => t.image !== undefined)
    .map(
      (t: RawTileset): ImageRef => ({
        path: resolve(dirname(MAP_PATH), t.image ?? ""),
        width: t.imagewidth ?? 0,
        height: t.imageheight ?? 0,
      }),
    );
}

function tileObjects(): TileObject[] {
  return doc.objects.filter(
    (o: ResolvedObject): o is TileObject => o.kind === "tile",
  );
}

function boxAround(x: number, y: number, width: number, height: number): Box {
  return {
    left: x - width / 2,
    right: x + width / 2,
    top: y - height / 2,
    bottom: y + height / 2,
  };
}

function tileColliderBoxes(obj: TileObject): Box[] {
  const { position }: TileObjectPlacement = tileObjectPlacement(obj, MAP_SCALE);

  return tileObjectColliders(obj, MAP_SCALE).map(
    ({ shape, offset }: TileObjectCollider): Box => {
      const x: number = position.x + offset.x;
      const y: number = position.y + offset.y;

      switch (shape.type) {
        case "box":
          return boxAround(x, y, shape.width, shape.height);
        case "circle":
          return boxAround(x, y, shape.radius * 2, shape.radius * 2);
        default:
          throw new Error(`Unexpected collider shape '${shape.type}'.`);
      }
    },
  );
}

function worldColliderBoxes(): Box[] {
  return doc.objects
    .filter(
      (o: ResolvedObject): o is RectObject =>
        o.kind === "rect" && o.groupPath.includes("colliders"),
    )
    .map(
      (o: RectObject): Box =>
        boxAround(
          (o.x + o.width / 2) * MAP_SCALE,
          (o.y + o.height / 2) * MAP_SCALE,
          o.width * MAP_SCALE,
          o.height * MAP_SCALE,
        ),
    );
}

function overlaps(a: Box, b: Box): boolean {
  return (
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  );
}

describe("sandbox map", () => {
  it("parses without a warning", () => {
    expect(warnings).toEqual([]);
  });

  it("references images that exist with the declared size", () => {
    const refs: ImageRef[] = imageRefs();

    expect(refs).not.toEqual([]);
    for (const ref of refs) {
      expect(existsSync(ref.path), ref.path).toBe(true);
      const png: Buffer = readFileSync(ref.path);
      expect(
        [
          png.readUInt32BE(PNG_WIDTH_OFFSET),
          png.readUInt32BE(PNG_HEIGHT_OFFSET),
        ],
        ref.path,
      ).toEqual([ref.width, ref.height]);
    }
  });

  it("spawns the player clear of every collider", () => {
    const spawn: PointObject | undefined = doc.objects.find(
      (o: ResolvedObject): o is PointObject =>
        o.kind === "point" && o.name === "spawn_point",
    );
    if (spawn === undefined) {
      throw new Error("The map has no spawn_point.");
    }

    const { width, height }: { width: number; height: number } =
      PLAYER_FOOTPRINT;
    const player: Box = boxAround(
      spawn.x * MAP_SCALE,
      spawn.y * MAP_SCALE - height / 2,
      width,
      height,
    );
    const colliders: Box[] = [
      ...worldColliderBoxes(),
      ...tileObjects().flatMap(tileColliderBoxes),
    ];

    expect(colliders).not.toEqual([]);
    expect(
      colliders.filter((box: Box): boolean => overlaps(box, player)),
    ).toEqual([]);
  });
});
