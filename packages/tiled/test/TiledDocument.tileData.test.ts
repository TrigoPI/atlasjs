import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Logger } from "@atlasjs/utils";

import { TiledDocument } from "../src";
import type { ResolvedTileLayer } from "../src";
import type { TiledMap, TiledTileLayer } from "../src/tiled.raw.types";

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

function documentWith(layer: Partial<TiledTileLayer>): TiledDocument {
  const map: TiledMap = {
    width: 2,
    height: 1,
    tilewidth: 16,
    tileheight: 16,
    tilesets: [
      {
        name: "stone",
        firstgid: 1,
        columns: 2,
        tilecount: 2,
        tilewidth: 16,
        tileheight: 16,
        image: "stone.png",
      },
    ],
    layers: [
      { type: "tilelayer", name: "broken", ...layer },
      { type: "tilelayer", name: "ground", data: [1, 2] },
    ],
  };
  return new TiledDocument(map);
}

function cellCounts(doc: TiledDocument): number[] {
  return doc.tileLayers.map(
    (layer: ResolvedTileLayer): number => layer.cells.length,
  );
}

describe("TiledDocument unreadable tile data", () => {
  it("skips the tiles of an infinite map and says which setting to change", () => {
    const doc: TiledDocument = documentWith({ chunks: [{ data: [1, 2] }] });

    expect(cellCounts(doc)).toEqual([0, 2]);
    expect(warnings).toEqual([
      "Layer 'broken': infinite maps are not supported; turn off 'Infinite' in the map properties. Its tiles are skipped.",
    ]);
  });

  it("skips the tiles of an encoded layer and says which format to use", () => {
    const doc: TiledDocument = documentWith({ data: "AQAAAAIAAAA=" });

    expect(cellCounts(doc)).toEqual([0, 2]);
    expect(warnings).toEqual([
      "Layer 'broken': encoded tile data is not supported; set the map's tile layer format to CSV. Its tiles are skipped.",
    ]);
  });
});
