import { beforeEach, describe, expect, it } from "vitest";
import { ASSET_MANAGER } from "@atlasjs/assets";
import { NEXUS } from "@atlasjs/nexus";
import type { AssetManager } from "@atlasjs/assets";
import type { Entity, NexusWorld } from "@atlasjs/nexus";

import {
  OccluderStrip,
  SORTING_LAYERS,
  TileMapRenderer,
  Transform2D,
} from "@atlasjs/gameplay";

import { FakeTileSetLoader } from "./helpers/fakeAssets";
import { createPhysicsHarness } from "./helpers/physicsHarness";
import type { PhysicsHarness, SceneNode } from "./helpers/physicsHarness";
import { TiledDocument, instantiateTiledMap } from "../src";
import type { TiledMapInstance, TiledMapOptions } from "../src";
import type {
  TiledLayer,
  TiledMap,
  TiledProperty,
  TiledTile,
} from "../src/tiled.raw.types";

const SCALE: number = 3;
const WIDTH: number = 4;
const HEIGHT: number = 6;
const TOP: number = 1;
const MIDDLE: number = 5;
const BOTTOM: number = 9;
const FENCE: number = 12;
const RUNE_TOP: number = 13;
const RUNE_BOTTOM: number = 15;
const MISSING: number = 17;

type Painted = readonly [cx: number, cy: number, gid: number];

interface StripSummary {
  readonly footY: number;
  readonly tiles: number[][];
  readonly texture: string;
  readonly sortingLayer: string;
  readonly sortingOrder: number;
}

function rowsToFoot(value: number): TiledProperty[] {
  return [{ name: "rows_to_foot", type: "int", value }];
}

function rowsToFootTile(id: number, value: number): TiledTile {
  return { id, properties: rowsToFoot(value) };
}

const Y_SORTED: TiledProperty = { name: "y_sorted", type: "bool", value: true };

function layer(
  name: string,
  cells: readonly Painted[],
  properties?: TiledProperty[],
): TiledLayer {
  const data: number[] = new Array<number>(WIDTH * HEIGHT).fill(0);
  for (const [cx, cy, gid] of cells) {
    data[cy * WIDTH + cx] = gid;
  }
  return { type: "tilelayer", name, data, properties };
}

function mapOf(layers: TiledLayer[]): TiledMap {
  return {
    width: WIDTH,
    height: HEIGHT,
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
        tiles: [rowsToFootTile(0, 2), rowsToFootTile(4, 1)],
      },
      {
        name: "runes",
        firstgid: 13,
        columns: 2,
        tilecount: 4,
        tilewidth: 16,
        tileheight: 24,
        image: "runes.png",
        tiles: [rowsToFootTile(0, 1)],
      },
      {
        name: "missing",
        firstgid: 17,
        columns: 1,
        tilecount: 1,
        tilewidth: 16,
        tileheight: 24,
        image: "missing.png",
      },
    ],
    layers,
  };
}

function wallAt(cx: number, top: number): Painted[] {
  return [
    [cx, top, TOP],
    [cx, top + 1, MIDDLE],
    [cx, top + 2, BOTTOM],
  ];
}

describe("instantiateTiledMap y_sorted layers", () => {
  let harness: PhysicsHarness;
  let world: NexusWorld;

  beforeEach(async () => {
    harness = await createPhysicsHarness();
    world = harness.ctx.services.get(NEXUS);
    harness.ctx.services
      .get(SORTING_LAYERS)
      .define([{ name: "Entities", mode: "ySorted" }]);

    const assets: AssetManager = harness.ctx.services.get(ASSET_MANAGER);
    assets.register(new FakeTileSetLoader());
  });

  function instantiate(
    layers: TiledLayer[],
    overrides: Partial<TiledMapOptions> = {},
  ): Promise<TiledMapInstance> {
    return instantiateTiledMap(harness.ctx, new TiledDocument(mapOf(layers)), {
      scale: SCALE,
      collisionLayer: 4,
      resolver: (image: string): string | undefined =>
        image === "missing.png" ? undefined : image,
      resolveSortingLayer: (): string => "Ground",
      ...overrides,
    });
  }

  function summaries(map: TiledMapInstance): StripSummary[] {
    return map.stripEntities.map((entity: Entity): StripSummary => {
      const strip: OccluderStrip = world.requireComponent(
        entity,
        OccluderStrip,
      );
      return {
        footY: strip.footY,
        tiles: strip.tiles.map(({ x, y }: { x: number; y: number }) => [x, y]),
        texture: strip.texture.id,
        sortingLayer: strip.sortingLayer,
        sortingOrder: strip.sortingOrder,
      };
    });
  }

  function feet(map: TiledMapInstance): number[] {
    return summaries(map).map((s: StripSummary): number => s.footY);
  }

  it("bakes a three-row wall into one strip on its foot line", async () => {
    const map: TiledMapInstance = await instantiate([
      layer("walls", [...wallAt(0, 1), ...wallAt(2, 1)], [Y_SORTED]),
    ]);

    expect(summaries(map)).toEqual([
      {
        footY: 96,
        tiles: [
          [0, 24],
          [32, 24],
          [0, 48],
          [32, 48],
          [0, 72],
          [32, 72],
        ],
        texture: "stone.png",
        sortingLayer: "Entities",
        sortingOrder: 0,
      },
    ]);
  });

  it("bakes a three-row fence into one strip per row", async () => {
    const map: TiledMapInstance = await instantiate([
      layer(
        "fence",
        [
          [1, 1, FENCE],
          [1, 2, FENCE],
          [1, 3, FENCE],
        ],
        [Y_SORTED],
      ),
    ]);

    expect(feet(map)).toEqual([48, 72, 96]);
  });

  it("adds the layer's rows_to_foot to the tiles'", async () => {
    const map: TiledMapInstance = await instantiate([
      layer("storey", wallAt(0, 0), [Y_SORTED, ...rowsToFoot(2)]),
    ]);

    expect(feet(map)).toEqual([120]);
  });

  it("bakes each tileset of a layer separately and skips unresolved ones", async () => {
    const map: TiledMapInstance = await instantiate([
      layer(
        "walls",
        [
          ...wallAt(0, 1),
          [1, 2, RUNE_TOP],
          [1, 3, RUNE_BOTTOM],
          [3, 3, MISSING],
        ],
        [Y_SORTED],
      ),
    ]);

    expect(
      summaries(map).map((s: StripSummary): [string, number, number] => [
        s.texture,
        s.footY,
        s.tiles.length,
      ]),
    ).toEqual([
      ["stone.png", 96, 3],
      ["runes.png", 96, 2],
    ]);
  });

  it("orders strips by their layer, whatever lies between", async () => {
    const map: TiledMapInstance = await instantiate([
      layer("ground", [[0, 0, FENCE]]),
      layer("walls", wallAt(0, 1), [Y_SORTED]),
      layer("roof", [[0, 0, FENCE]]),
      layer(
        "runes",
        [
          [0, 2, RUNE_TOP],
          [0, 3, RUNE_BOTTOM],
        ],
        [Y_SORTED],
      ),
    ]);

    expect(
      summaries(map).map((s: StripSummary): number => s.sortingOrder),
    ).toEqual([1, 3]);

    harness.tick();

    expect(
      harness.nodes
        .filter((node: SceneNode): boolean => node.sortPrimary === 288)
        .map((node: SceneNode): number => node.sortSecondary),
    ).toEqual([1, 3]);
  });

  it("leaves ordinary layers as tile maps and creates none for strips", async () => {
    const map: TiledMapInstance = await instantiate([
      layer("ground", [[0, 0, FENCE]]),
      layer("walls", wallAt(0, 1), [Y_SORTED]),
    ]);

    expect(map.tileLayers).toHaveLength(1);
    expect(world.query(TileMapRenderer).getEntities()).toEqual(map.tileLayers);
    expect(
      world.requireComponent(map.tileLayers[0], TileMapRenderer).sortingLayer,
    ).toBe("Ground");
  });

  it("sorts strips on the objects' sorting layer", async () => {
    const map: TiledMapInstance = await instantiate(
      [layer("walls", wallAt(0, 1), [Y_SORTED])],
      { objectSortingLayer: "Actors" },
    );

    expect(summaries(map)[0].sortingLayer).toBe("Actors");
  });

  it("sorts on the foot line's world Y, under the scaled grid", async () => {
    const map: TiledMapInstance = await instantiate([
      layer("walls", wallAt(0, 1), [Y_SORTED]),
      layer("storey", wallAt(2, 0), [Y_SORTED, ...rowsToFoot(3)]),
    ]);

    expect(
      map.stripEntities.map((entity: Entity): Entity | undefined =>
        world.getParent(entity),
      ),
    ).toEqual([map.grid, map.grid]);

    harness.tick();

    expect(
      harness.nodes.map((node: SceneNode): number => node.sortPrimary),
    ).toEqual([288, 432]);

    world.requireComponent(map.grid, Transform2D).position.y = 50;
    harness.tick();

    expect(
      harness.nodes.map((node: SceneNode): number => node.sortPrimary),
    ).toEqual([338, 482]);
  });
});
