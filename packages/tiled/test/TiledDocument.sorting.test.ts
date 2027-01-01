import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Logger } from "@atlasjs/utils";

import { TiledDocument } from "../src";
import type { ResolvedCell, ResolvedTileLayer } from "../src";
import type {
  TiledLayer,
  TiledMap,
  TiledProperty,
  TiledTile,
} from "../src/tiled.raw.types";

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

function property(name: string, value: unknown): TiledProperty {
  return { name, type: "", value };
}

function rowsToFoot(id: number, value: unknown): TiledTile {
  return { id, properties: [property("rows_to_foot", value)] };
}

function walls(
  data: number[],
  properties?: TiledProperty[],
  name: string = "walls",
): TiledLayer {
  return { type: "tilelayer", name, data, properties };
}

function documentOf(tiles: TiledTile[], layers: TiledLayer[]): TiledDocument {
  const map: TiledMap = {
    width: 4,
    height: 1,
    tilewidth: 16,
    tileheight: 24,
    tilesets: [
      {
        name: "stone",
        firstgid: 1,
        columns: 4,
        tilecount: 12,
        tilewidth: 16,
        tileheight: 24,
        image: "stone.png",
        tiles,
      },
    ],
    layers,
  };
  return new TiledDocument(map);
}

function layerOf(properties?: TiledProperty[]): ResolvedTileLayer {
  return documentOf([], [walls([1, 0, 0, 0], properties)]).tileLayers[0];
}

describe("TiledDocument rows_to_foot on tiles", () => {
  it("is keyed by the same index as the cells, stored only when non-zero", () => {
    const doc: TiledDocument = documentOf(
      [
        rowsToFoot(1, 2),
        rowsToFoot(6, 1),
        rowsToFoot(8, 0),
        { id: 3, properties: [property("foot_y", 5)] },
        { id: 2 },
      ],
      [walls([2, 7, 9, 0])],
    );

    expect([...doc.tilesets[0].rowsToFoot]).toEqual([
      [9, 2],
      [6, 1],
    ]);
    expect(
      doc.tileLayers[0].cells.map((cell: ResolvedCell): number | undefined =>
        cell.tileset.rowsToFoot.get(cell.localIndex),
      ),
    ).toEqual([2, 1, undefined]);
    expect(warnings).toEqual([]);
  });

  it.each([1.5, -1, "2", true])(
    "warns once and treats %j as 0",
    (value: unknown) => {
      const doc: TiledDocument = documentOf(
        [rowsToFoot(5, value)],
        [walls([6, 6, 6, 6]), walls([6, 0, 0, 0], undefined, "more")],
      );

      expect(doc.tilesets[0].rowsToFoot.size).toBe(0);
      expect(warnings).toEqual([
        "Tileset 'stone' tile 5: 'rows_to_foot' is not a non-negative integer; treated as 0.",
      ]);
    },
  );
});

describe("TiledDocument y_sorted layers", () => {
  it("defaults to an ordinary layer", () => {
    expect(layerOf()).toMatchObject({ ySorted: false, rowsToFoot: 0 });
    expect(warnings).toEqual([]);
  });

  it("reads both layer properties", () => {
    expect(
      layerOf([property("y_sorted", true), property("rows_to_foot", 2)]),
    ).toMatchObject({ ySorted: true, rowsToFoot: 2 });
    expect(warnings).toEqual([]);
  });

  it("accepts an explicit false", () => {
    expect(layerOf([property("y_sorted", false)]).ySorted).toBe(false);
    expect(warnings).toEqual([]);
  });

  it.each(["true", 1])(
    "warns and treats y_sorted = %j as false",
    (value: unknown) => {
      expect(layerOf([property("y_sorted", value)]).ySorted).toBe(false);
      expect(warnings).toEqual([
        "Layer 'walls': 'y_sorted' is not a boolean; treated as false.",
      ]);
    },
  );

  it.each([0.5, -2, "1"])(
    "warns and treats a layer rows_to_foot of %j as 0",
    (value: unknown) => {
      expect(
        layerOf([property("y_sorted", true), property("rows_to_foot", value)]),
      ).toMatchObject({ ySorted: true, rowsToFoot: 0 });
      expect(warnings).toEqual([
        "Layer 'walls': 'rows_to_foot' is not a non-negative integer; treated as 0.",
      ]);
    },
  );

  it("warns that rows_to_foot has no effect on an ordinary layer", () => {
    expect(layerOf([property("rows_to_foot", 2)])).toMatchObject({
      ySorted: false,
      rowsToFoot: 0,
    });
    expect(warnings).toEqual([
      "Layer 'walls': 'rows_to_foot' has no effect without 'y_sorted'.",
    ]);
  });
});
