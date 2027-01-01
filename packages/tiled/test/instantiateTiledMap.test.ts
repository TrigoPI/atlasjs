import { beforeEach, describe, expect, it } from "vitest";
import { ASSET_MANAGER, AssetManager } from "@atlasjs/assets";
import { EventBus, ServiceRegistry } from "@atlasjs/core";
import { ComponentRegistry, NEXUS, NexusWorld } from "@atlasjs/nexus";
import type { AssetLoader } from "@atlasjs/assets";
import type { EngineEvents, SceneContext, StepSet } from "@atlasjs/core";
import type { CollisionLayer } from "@atlasjs/inertia";
import type { Entity } from "@atlasjs/nexus";

import {
  Collider2D,
  Grid,
  SpriteRenderer,
  TileMap,
  TileMapRenderer,
  TileSet,
  Transform2D,
} from "@atlasjs/gameplay";

import type { SpriteRender, TileSetAsset } from "@atlasjs/gameplay";

import { TiledDocument, instantiateTiledMap } from "../src";
import type {
  ResolvedTileset,
  SortingLayerInput,
  TiledMapInstance,
  TiledMapOptions,
} from "../src";
import type { TiledMap } from "../src/tiled.raw.types";

type Texture = TileSet["texture"];

const SCALE: number = 3;
const WORLD_LAYER: CollisionLayer = 4;
const FLIP_H: number = 0x80000000;

const fixture: TiledMap = {
  width: 4,
  height: 3,
  tilewidth: 16,
  tileheight: 24,
  tilesets: [
    {
      name: "grass",
      firstgid: 1,
      columns: 4,
      tilecount: 8,
      tilewidth: 16,
      tileheight: 24,
      spacing: 2,
      margin: 1,
      image: "tilesets/grass.png",
    },
    {
      name: "props",
      firstgid: 9,
      columns: 2,
      tilecount: 6,
      tilewidth: 16,
      tileheight: 24,
      image: "tilesets/props.png",
    },
    {
      name: "missing",
      firstgid: 15,
      columns: 1,
      tilecount: 1,
      tilewidth: 16,
      tileheight: 24,
      image: "tilesets/missing.png",
    },
  ],
  layers: [
    {
      type: "group",
      name: "ground",
      layers: [
        {
          type: "tilelayer",
          name: "floor",
          data: [0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 7],
        },
      ],
    },
    {
      type: "group",
      name: "overhead",
      layers: [
        {
          type: "tilelayer",
          name: "roof",
          data: [0, 15, 0, 0, 0, 3, 0, 0, 0, 0, 0, 10],
        },
      ],
    },
    {
      type: "objectgroup",
      name: "props",
      objects: [
        {
          id: 1,
          name: "spawn",
          x: 50,
          y: 35,
          width: 0,
          height: 0,
          point: true,
          properties: [{ name: "facing", type: "string", value: "left" }],
        },
        {
          id: 2,
          name: "tree",
          x: 40,
          y: 70,
          width: 32,
          height: 24,
          gid: FLIP_H + 10,
        },
        {
          id: 3,
          name: "ghost",
          x: 8,
          y: 48,
          width: 16,
          height: 24,
          gid: 15,
        },
      ],
    },
    {
      type: "objectgroup",
      name: "colliders",
      objects: [{ id: 4, name: "", x: 10, y: 20, width: 30, height: 8 }],
    },
  ],
};

class FakeTileSetLoader implements AssetLoader<TileSetAsset, TileSet> {
  public readonly type: string = "tileset";
  public readonly loaded: TileSetAsset[] = [];

  public async load(asset: TileSetAsset): Promise<TileSet> {
    this.loaded.push(asset);

    const texture: Texture = {
      id: asset.texture.source,
      __kind: "texture2D",
      width: 256,
      height: 256,
      destroy: (): void => {},
    };

    return new TileSet(texture, asset);
  }
}

function unusedScheduler(): StepSet {
  return {
    name: "test",
    add: (): never => {
      throw new Error("The importer must not schedule steps.");
    },
    enable: (): void => {},
    disable: (): void => {},
    remove: (): void => {},
  };
}

describe("instantiateTiledMap", () => {
  let world: NexusWorld;
  let loader: FakeTileSetLoader;
  let ctx: SceneContext;

  const options: TiledMapOptions = {
    scale: SCALE,
    collisionLayer: WORLD_LAYER,
    resolver: (tileset: ResolvedTileset): string | undefined =>
      tileset.name === "missing" ? undefined : `/hashed/${tileset.name}.png`,
    resolveSortingLayer: (layer: SortingLayerInput): string =>
      `${layer.groupPath.join("/")}:${layer.name}`,
  };

  function instantiate(
    overrides: Partial<TiledMapOptions> = {},
  ): Promise<TiledMapInstance> {
    return instantiateTiledMap(ctx, new TiledDocument(fixture), {
      ...options,
      ...overrides,
    });
  }

  function tilesOf(entity: Entity): [number, number, number][] {
    const tiles: [number, number, number][] = [];
    world
      .requireComponent(entity, TileMap)
      .forEachTile((cx: number, cy: number, index: number): void => {
        tiles.push([cx, cy, index]);
      });
    return tiles;
  }

  beforeEach(() => {
    world = new NexusWorld(new ComponentRegistry());
    loader = new FakeTileSetLoader();

    const assets: AssetManager = new AssetManager();
    assets.register(loader);

    const services: ServiceRegistry = new ServiceRegistry();
    services.provide(NEXUS, world);
    services.provide(ASSET_MANAGER, assets);

    ctx = {
      services,
      events: new EventBus<EngineEvents>(),
      scheduler: unusedScheduler(),
    };
  });

  it("creates a scaled grid using the map's cell size", async () => {
    const map: TiledMapInstance = await instantiate();

    const transform: Transform2D = world.requireComponent(
      map.grid,
      Transform2D,
    );
    expect([transform.scale.x, transform.scale.y]).toEqual([SCALE, SCALE]);

    const grid: Grid = world.requireComponent(map.grid, Grid);
    expect([grid.cellSize.x, grid.cellSize.y]).toEqual([16, 24]);
  });

  it("writes cells into one tile map per layer and tileset, under the grid", async () => {
    const map: TiledMapInstance = await instantiate();

    expect(map.tileLayers).toHaveLength(3);
    expect(world.getChildren(map.grid)).toEqual(map.tileLayers);

    const [floor, roofGrass, roofProps]: readonly Entity[] = map.tileLayers;
    expect(tilesOf(floor)).toEqual([
      [2, 1, 5],
      [3, 2, 2],
    ]);
    expect(tilesOf(roofGrass)).toEqual([[1, 1, 6]]);
    expect(tilesOf(roofProps)).toEqual([[3, 2, 5]]);

    expect(world.requireComponent(floor, TileMap).tileset.texture.id).toBe(
      "/hashed/grass.png",
    );
    expect(world.requireComponent(roofProps, TileMap).tileset.texture.id).toBe(
      "/hashed/props.png",
    );
  });

  it("applies the resolved sorting layer and the document order", async () => {
    const map: TiledMapInstance = await instantiate();

    const sorting: [string, number][] = map.tileLayers.map(
      (entity: Entity): [string, number] => {
        const renderer: TileMapRenderer = world.requireComponent(
          entity,
          TileMapRenderer,
        );
        return [renderer.sortingLayer, renderer.sortingOrder];
      },
    );

    expect(sorting).toEqual([
      ["ground:floor", 0],
      ["overhead:roof", 1],
      ["overhead:roof", 1],
    ]);
  });

  it("returns named points scaled into world coordinates", async () => {
    const map: TiledMapInstance = await instantiate();

    expect(map.points).toEqual({
      spawn: {
        name: "spawn",
        x: 150,
        y: 105,
        properties: { facing: "left" },
      },
    });
  });

  it("turns a tile object into a base-anchored sprite at its scaled position", async () => {
    const map: TiledMapInstance = await instantiate();

    expect(map.objectEntities).toHaveLength(1);
    const [tree]: readonly Entity[] = map.objectEntities;

    const transform: Transform2D = world.requireComponent(tree, Transform2D);
    expect([transform.position.x, transform.position.y]).toEqual([168, 210]);
    expect([transform.scale.x, transform.scale.y]).toEqual([6, 3]);
    expect(world.getParent(tree)).toBeUndefined();

    const render: SpriteRender = world.requireComponent(tree, SpriteRenderer);
    expect(render.sortingLayer).toBe("Entities");
    expect([render.flipX, render.flipY]).toEqual([true, false]);
    expect(render.sprite.texture.id).toBe("/hashed/props.png");
    expect([render.sprite.pivot.x, render.sprite.pivot.y]).toEqual([0.5, 1]);
    expect(render.sprite.rect).toMatchObject({
      x: 16,
      y: 48,
      width: 16,
      height: 24,
    });
  });

  it("places tile objects on the requested sorting layer", async () => {
    const map: TiledMapInstance = await instantiate({
      objectSortingLayer: "Actors",
    });

    const render: SpriteRender = world.requireComponent(
      map.objectEntities[0],
      SpriteRenderer,
    );
    expect(render.sortingLayer).toBe("Actors");
  });

  it("creates scaled colliders on the injected collision layer", async () => {
    await instantiate();

    const entities: Entity[] = world
      .query(Transform2D, Collider2D)
      .getEntities();
    expect(entities).toHaveLength(1);

    const transform: Transform2D = world.requireComponent(
      entities[0],
      Transform2D,
    );
    expect([transform.position.x, transform.position.y]).toEqual([75, 72]);

    const collider: Collider2D = world.requireComponent(
      entities[0],
      Collider2D,
    );
    expect(collider.shape).toEqual({ type: "box", width: 90, height: 24 });
    expect(collider.layer).toBe(WORLD_LAYER);
  });

  it("loads only resolved tilesets, with their atlas layout", async () => {
    await instantiate();

    expect(loader.loaded).toHaveLength(2);
    expect(loader.loaded[0]).toMatchObject({
      texture: { source: "/hashed/grass.png" },
      tileWidth: 16,
      tileHeight: 24,
      columns: 4,
      rows: 2,
      spacing: 2,
      margin: 1,
    });
    expect(loader.loaded[1].texture.source).toBe("/hashed/props.png");
  });

  it("skips the cells and objects of an unresolved tileset", async () => {
    const map: TiledMapInstance = await instantiate({
      resolver: (): undefined => undefined,
    });

    expect(loader.loaded).toEqual([]);
    expect(map.tileLayers).toEqual([]);
    expect(map.objectEntities).toEqual([]);
    expect(map.points.spawn.x).toBe(150);
    expect(world.query(Transform2D, Collider2D).getEntities()).toHaveLength(1);
  });
});
