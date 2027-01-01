import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Logger } from "@atlasjs/utils";

import { TiledDocument } from "../src/TiledDocument";
import type { ResolvedObject, ResolvedTile, TileObject } from "../src";
import type {
  TiledEmbeddedTileSet,
  TiledMap,
  TiledObject,
  TiledProperty,
  TiledTile,
  TiledTileSet,
} from "../src/tiled.raw.types";

const COLLECTION_GID: number = 120;
const HOUSE_GID: number = COLLECTION_GID + 7;

let warnings: string[];

beforeEach(() => {
  warnings = [];
  vi.spyOn(Logger.prototype, "warn").mockImplementation(
    (message: string): void => {
      warnings.push(message);
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

const terrain: TiledEmbeddedTileSet = {
  name: "terrain",
  firstgid: 1,
  columns: 4,
  tilecount: 12,
  tilewidth: 16,
  tileheight: 24,
  spacing: 2,
  margin: 3,
  image: "terrain.png",
  imagewidth: 80,
  imageheight: 90,
  tiles: [
    {
      id: 6,
      objectgroup: {
        type: "objectgroup",
        name: "",
        objects: [shape({ x: 2, y: 9, width: 8, height: 11 })],
      },
    },
  ],
};

function shape(fields: Partial<TiledObject>): TiledObject {
  return { id: 1, name: "", x: 0, y: 0, width: 0, height: 0, ...fields };
}

function houseTile(
  shapes: TiledObject[],
  properties?: TiledProperty[],
): TiledTile {
  return {
    id: 7,
    image: "house.png",
    imagewidth: 200,
    imageheight: 300,
    x: 30,
    y: 70,
    width: 40,
    height: 60,
    objectgroup: { type: "objectgroup", name: "", objects: shapes },
    properties,
  };
}

function collection(
  house: TiledTile,
  fields: Partial<TiledEmbeddedTileSet> = {},
): TiledEmbeddedTileSet {
  return {
    name: "buildings",
    firstgid: COLLECTION_GID,
    columns: 0,
    tilecount: 2,
    tilewidth: 64,
    tileheight: 64,
    tiles: [
      house,
      { id: 2, image: "tree.png", imagewidth: 32, imageheight: 48 },
    ],
    ...fields,
  };
}

function placed(gid: number, fields: Partial<TiledObject> = {}): TiledObject {
  return shape({ x: 100, y: 200, width: 40, height: 60, gid, ...fields });
}

function documentOf(
  tilesets: TiledTileSet[],
  objects: TiledObject[],
  data: number[] = [],
): TiledDocument {
  const map: TiledMap = {
    width: 4,
    height: 4,
    tilewidth: 16,
    tileheight: 24,
    tilesets,
    layers: [
      { type: "tilelayer", name: "walls", data },
      { type: "objectgroup", name: "colliders", objects },
    ],
  };
  return new TiledDocument(map);
}

function tilesOf(doc: TiledDocument): ResolvedTile[] {
  return doc.objects
    .filter((o: ResolvedObject): o is TileObject => o.kind === "tile")
    .map((o: TileObject): ResolvedTile => o.tile);
}

function resolveHouse(
  house: TiledTile,
  fields: Partial<TiledObject> = {},
): ResolvedTile {
  return tilesOf(
    documentOf([collection(house)], [placed(HOUSE_GID, fields)]),
  )[0];
}

const footprint: TiledObject = shape({ x: 4, y: 30, width: 10, height: 20 });

describe("TiledDocument image collections", () => {
  it("resolves sparse unordered ids, sub-rects and whole images", () => {
    const doc: TiledDocument = documentOf(
      [collection(houseTile([footprint]))],
      [placed(HOUSE_GID), placed(COLLECTION_GID + 2)],
    );

    expect(tilesOf(doc)).toEqual([
      {
        tileset: "buildings",
        id: 7,
        image: "house.png",
        imageWidth: 200,
        imageHeight: 300,
        source: { x: 30, y: 70, width: 40, height: 60 },
        footY: 50,
        shapes: [{ kind: "box", x: 4, y: 30, width: 10, height: 20 }],
      },
      {
        tileset: "buildings",
        id: 2,
        image: "tree.png",
        imageWidth: 32,
        imageHeight: 48,
        source: { x: 0, y: 0, width: 32, height: 48 },
        footY: 48,
        shapes: [],
      },
    ]);
    expect(doc.objects[0].name).toBe("");
    expect(warnings).toEqual([]);
  });

  it("warns once about an id missing from the collection", () => {
    const doc: TiledDocument = documentOf(
      [collection(houseTile([]))],
      [placed(COLLECTION_GID + 1), placed(COLLECTION_GID + 1)],
    );

    expect(doc.objects).toEqual([]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("'buildings' tile 1 does not exist");
  });

  it.each(["imagewidth", "imageheight"])(
    "skips a tile whose %s is unknown, even with a sub-rect",
    (field: string) => {
      const doc: TiledDocument = documentOf(
        [collection({ ...houseTile([]), [field]: undefined })],
        [placed(HOUSE_GID)],
      );

      expect(doc.objects).toEqual([]);
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toContain("no usable image path and size");
    },
  );
});

describe("TiledDocument atlas tile objects", () => {
  it("locates the tile with margin and spacing and reads its collision", () => {
    const doc: TiledDocument = documentOf([terrain], [placed(7)]);

    expect(tilesOf(doc)[0]).toMatchObject({
      tileset: "terrain",
      id: 6,
      imageHeight: 90,
      source: { x: 39, y: 29, width: 16, height: 24 },
      footY: 20,
      shapes: [{ kind: "box", x: 2, y: 9, width: 8, height: 11 }],
    });
  });
});

describe("TiledDocument gid ownership", () => {
  const overlapping: TiledEmbeddedTileSet = { ...terrain, tilecount: 400 };

  it("never lets an external tileset's gid leak into the previous tileset", () => {
    const doc: TiledDocument = documentOf(
      [
        overlapping,
        { firstgid: 50, source: "outside.tsx" },
        collection(houseTile([])),
      ],
      [placed(60), placed(HOUSE_GID)],
      [49, 60, 61],
    );

    expect(tilesOf(doc).map((t: ResolvedTile): string => t.image)).toEqual([
      "house.png",
    ]);
    expect(doc.tileLayers[0].cells).toHaveLength(1);
    expect(warnings[0]).toMatch(/'outside\.tsx' is external.*embed/);
    expect(
      warnings.filter((w: string): boolean => w.startsWith("Layer")),
    ).toEqual([
      "Layer 'walls': tileset 'outside.tsx' is not supported; 2 cell(s) skipped.",
    ]);
  });

  it("rejects an atlas gid past the tile count", () => {
    const doc: TiledDocument = documentOf([terrain], [placed(13)], [12, 13]);

    expect(doc.objects).toEqual([]);
    expect(doc.tileLayers[0].cells).toHaveLength(1);
    expect(warnings).toHaveLength(2);
  });
});

describe("TiledDocument foot line", () => {
  const foot = (value: unknown): TiledProperty[] => [
    { name: "foot_y", type: "float", value },
  ];

  it("prefers foot_y, including outside the image", () => {
    expect(resolveHouse(houseTile([footprint], foot(41.5))).footY).toBe(41.5);
    expect(resolveHouse(houseTile([footprint], foot(75))).footY).toBe(75);
    expect(resolveHouse(houseTile([footprint], foot(0))).footY).toBe(0);
    expect(warnings).toEqual([]);
  });

  it("falls back to the lowest supported shape, whatever the order", () => {
    const upper: TiledObject = shape({ x: 20, y: 5, width: 6, height: 12 });
    const polygon: TiledObject = shape({
      y: 58,
      polygon: [
        { x: 0, y: 0 },
        { x: 4, y: 0 },
        { x: 0, y: 2 },
      ],
    });
    const oval: TiledObject = shape({
      y: 40,
      width: 8,
      height: 19,
      ellipse: true,
    });

    expect(
      resolveHouse(houseTile([footprint, upper, polygon, oval])).footY,
    ).toBe(50);
    expect(
      resolveHouse(houseTile([upper, footprint, polygon, oval])).footY,
    ).toBe(50);
  });

  it("falls back to the tile height, not the image height", () => {
    expect(resolveHouse(houseTile([])).footY).toBe(60);
  });

  it("warns about a non-numeric foot_y and ignores it", () => {
    expect(resolveHouse(houseTile([footprint], foot("41"))).footY).toBe(50);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("'buildings' tile 7: 'foot_y'");
  });
});

describe("TiledDocument collision shapes", () => {
  it("accepts an ellipse only when it is round once placed", () => {
    const round: TiledObject = shape({ width: 12, height: 12, ellipse: true });
    const oval: TiledObject = shape({ width: 9, height: 12, ellipse: true });
    const stretched: Partial<TiledObject> = { width: 80, height: 90 };

    expect(resolveHouse(houseTile([round])).shapes).toMatchObject([
      { kind: "circle", width: 12 },
    ]);
    expect(resolveHouse(houseTile([oval])).shapes).toEqual([]);
    expect(resolveHouse(houseTile([oval]), stretched).shapes).toMatchObject([
      { kind: "circle", width: 9, height: 12 },
    ]);
    expect(resolveHouse(houseTile([round]), stretched).shapes).toEqual([]);
    expect(warnings).toHaveLength(2);
  });

  const points: { x: number; y: number }[] = [{ x: 0, y: 0 }];
  const unsupported: [string, Partial<TiledObject>][] = [
    ["polygon", { polygon: points }],
    ["polyline", { polyline: points }],
    ["capsule", { capsule: true, width: 8, height: 8 }],
    ["point", { point: true }],
    ["text", { text: {}, width: 8, height: 8 }],
    ["rotated rect", { rotation: 30, width: 8, height: 8 }],
    ["rotated ellipse", { rotation: 30, ellipse: true, width: 8, height: 8 }],
    ["zero-size rect", { width: 8 }],
    ["zero-size ellipse", { ellipse: true }],
  ];

  it.each(unsupported)(
    "warns once per tile about a %s, however often it is placed",
    (label: string, fields: Partial<TiledObject>) => {
      const doc: TiledDocument = documentOf(
        [collection(houseTile([shape(fields), footprint]))],
        [placed(HOUSE_GID), placed(HOUSE_GID), placed(HOUSE_GID)],
      );

      expect(
        tilesOf(doc).map((t: ResolvedTile): number => t.shapes.length),
      ).toEqual([1, 1, 1]);
      expect(warnings).toEqual([
        `Tileset 'buildings' tile 7: ${label} collision shape is not supported; skipped.`,
      ]);
    },
  );

  it("drops unsupported map-level shapes instead of treating them as rects", () => {
    const doc: TiledDocument = documentOf(
      [],
      [
        shape({ id: 11, ellipse: true, width: 8, height: 8 }),
        shape({ id: 12, polygon: points }),
        shape({ id: 13, polyline: points }),
        shape({ id: 14, capsule: true, width: 8, height: 8 }),
        shape({ id: 15, text: {}, width: 8, height: 8 }),
        shape({ id: 16, width: 8, height: 8 }),
      ],
    );

    expect(doc.objects.map((o: ResolvedObject): string => o.kind)).toEqual([
      "rect",
    ]);
    expect(warnings).toHaveLength(5);
  });
});

describe("TiledDocument unsupported features", () => {
  it("warns about vertical and diagonal flips and rotation, but not flipX", () => {
    const doc: TiledDocument = documentOf(
      [collection(houseTile([]))],
      [
        placed(HOUSE_GID + 0x80000000, { id: 21 }),
        placed(HOUSE_GID + 0x40000000, { id: 22 }),
        placed(HOUSE_GID + 0x20000000, { id: 23 }),
        placed(HOUSE_GID, { id: 24, rotation: 15 }),
      ],
    );

    expect(
      doc.objects.map((o: ResolvedObject): boolean => (o as TileObject).flipX),
    ).toEqual([true, false, false, false]);
    expect(warnings).toHaveLength(3);
    expect(warnings[0]).toContain("id 22");
    expect(warnings[1]).toContain("id 23");
    expect(warnings[2]).toMatch(/id 24.*rotation/);
  });

  it.each([
    ["unspecified", 0],
    ["bottomleft", 0],
    ["center", 1],
  ])(
    "reports object alignment '%s' %i time(s)",
    (objectalignment: string, count: number) => {
      documentOf(
        [collection(houseTile([]), { objectalignment })],
        [placed(HOUSE_GID), placed(COLLECTION_GID + 2)],
      );
      expect(warnings).toHaveLength(count);
    },
  );

  it("warns once per layer about a non-zero offset, groups included", () => {
    const map: TiledMap = {
      width: 2,
      height: 1,
      tilewidth: 16,
      tileheight: 24,
      tilesets: [terrain],
      layers: [
        {
          type: "group",
          name: "world",
          offsetx: 5,
          layers: [
            {
              type: "tilelayer",
              name: "ground",
              offsety: -3,
              data: [1, 2],
            },
            {
              type: "objectgroup",
              name: "props",
              offsetx: 4,
              offsety: 6,
              objects: [placed(1), placed(2)],
            },
          ],
        },
        {
          type: "tilelayer",
          name: "still",
          offsetx: 0,
          offsety: 0,
          data: [1, 2],
        },
      ],
    };
    const doc: TiledDocument = new TiledDocument(map);

    expect(warnings).toEqual([
      "Layer 'world': layer offset (5, 0) is not supported; ignored.",
      "Layer 'ground': layer offset (0, -3) is not supported; ignored.",
      "Layer 'props': layer offset (4, 6) is not supported; ignored.",
    ]);
    expect(doc.tileLayers).toHaveLength(2);
    expect(doc.objects).toHaveLength(2);
  });

  it("warns once per tileset about a non-zero tile offset", () => {
    documentOf(
      [
        { ...terrain, tileoffset: { x: 0, y: 7 } },
        collection(houseTile([]), { tileoffset: { x: -2, y: 0 } }),
      ],
      [placed(HOUSE_GID), placed(HOUSE_GID), placed(1)],
      [1, 2],
    );

    expect(warnings).toEqual([
      "Tileset 'terrain': tile offset (0, 7) is not supported; ignored.",
      "Tileset 'buildings': tile offset (-2, 0) is not supported; ignored.",
    ]);
  });

  it("stays silent about a zero tile offset", () => {
    documentOf([{ ...terrain, tileoffset: { x: 0, y: 0 } }], [placed(1)], [1]);

    expect(warnings).toEqual([]);
  });

  it("skips painted collection tiles with one warning per layer", () => {
    const doc: TiledDocument = documentOf(
      [terrain, collection(houseTile([]))],
      [],
      [HOUSE_GID, 1, HOUSE_GID],
    );

    expect(doc.tileLayers[0].cells).toHaveLength(1);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/'walls'.*'buildings'.*2 cell/);
  });

  it("warns once per layer about flipped cells and keeps them", () => {
    const doc: TiledDocument = documentOf(
      [terrain],
      [],
      [0x80000001, 0x40000001, 0x20000001, 1],
    );

    expect(doc.tileLayers[0].cells).toHaveLength(4);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/'walls'.*3 cell/);
  });
});
