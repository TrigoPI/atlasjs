import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ASSET_MANAGER } from "@atlasjs/assets";
import { Logger } from "@atlasjs/utils";
import { NEXUS } from "@atlasjs/nexus";
import type { AssetManager } from "@atlasjs/assets";
import type { ColliderDesc, CollisionLayer } from "@atlasjs/inertia";
import type { Entity, NexusWorld } from "@atlasjs/nexus";

import {
  Collider2D,
  SpriteRenderer,
  Transform2D,
  WorldTransform2D,
} from "@atlasjs/gameplay";
import type { SpriteAsset, SpriteRender } from "@atlasjs/gameplay";

import { FakeTextureLoader, RecordingSpriteLoader } from "./helpers/fakeAssets";
import { createPhysicsHarness } from "./helpers/physicsHarness";
import type { PhysicsHarness } from "./helpers/physicsHarness";
import { TiledDocument, instantiateTiledMap } from "../src";
import type { TiledMapInstance } from "../src";
import type { TiledMap } from "../src/tiled.raw.types";

const WORLD_LAYER: CollisionLayer = 4;
const FLIP_H: number = 0x80000000;

const map: TiledMap = {
  width: 4,
  height: 4,
  tilewidth: 16,
  tileheight: 16,
  tilesets: [
    {
      name: "unpainted",
      firstgid: 1,
      columns: 2,
      tilecount: 4,
      tilewidth: 16,
      tileheight: 16,
      image: "unpainted.png",
      imagewidth: 32,
      imageheight: 32,
    },
    {
      name: "buildings",
      firstgid: 5,
      columns: 0,
      tilecount: 3,
      tilewidth: 64,
      tileheight: 64,
      tiles: [
        {
          id: 7,
          image: "sheet.png",
          imagewidth: 200,
          imageheight: 300,
          x: 30,
          y: 70,
          width: 40,
          height: 60,
          objectgroup: {
            type: "objectgroup",
            name: "",
            objects: [
              { id: 1, name: "", x: 4, y: 30, width: 10, height: 20 },
              {
                id: 2,
                name: "",
                x: 22,
                y: 35,
                width: 9,
                height: 12,
                ellipse: true,
              },
            ],
          },
        },
        { id: 3, image: "missing.png", imagewidth: 8, imageheight: 8 },
        { id: 1, image: "unused.png", imagewidth: 8, imageheight: 8 },
      ],
    },
  ],
  layers: [
    {
      type: "objectgroup",
      name: "props",
      objects: [
        { id: 1, name: "", x: 100, y: 200, width: 80, height: 90, gid: 12 },
        {
          id: 2,
          name: "",
          x: 300,
          y: 400,
          width: 80,
          height: 90,
          gid: FLIP_H + 12,
        },
        { id: 3, name: "", x: 0, y: 0, width: 8, height: 8, gid: 8 },
        { id: 4, name: "", x: 9, y: 0, width: 8, height: 8, gid: 8 },
      ],
    },
  ],
};

describe("instantiateTiledMap tile objects", () => {
  let harness: PhysicsHarness;
  let world: NexusWorld;
  let sprites: RecordingSpriteLoader;
  let warnings: string[];
  let instance: TiledMapInstance;

  beforeEach(async () => {
    harness = await createPhysicsHarness();
    world = harness.ctx.services.get(NEXUS);
    sprites = new RecordingSpriteLoader();

    const assets: AssetManager = harness.ctx.services.get(ASSET_MANAGER);
    assets.register(new FakeTextureLoader());
    assets.register(sprites);

    warnings = [];
    vi.spyOn(Logger.prototype, "warn").mockImplementation(
      (message: string): void => {
        warnings.push(message);
      },
    );

    instance = await instantiateTiledMap(harness.ctx, new TiledDocument(map), {
      scale: 3,
      collisionLayer: WORLD_LAYER,
      resolver: (image: string): string | undefined =>
        image === "missing.png" ? undefined : `/hashed/${image}`,
      resolveSortingLayer: (): string => "Default",
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("loads each placed tile once and nothing else", () => {
    expect(
      sprites.loaded.map((asset: SpriteAsset): string => asset.texture.source),
    ).toEqual(["/hashed/sheet.png"]);
  });

  it("warns once and skips objects whose image is unresolved", () => {
    expect(instance.objectEntities).toHaveLength(2);
    expect(warnings).toEqual([
      "Image 'missing.png' is unresolved; its tiles are skipped.",
    ]);
  });

  it("puts the sprite on its foot line", () => {
    const [house, flipped]: readonly Entity[] = instance.objectEntities;

    const transform: Transform2D = world.requireComponent(house, Transform2D);
    expect([transform.position.x, transform.position.y]).toEqual([420, 555]);
    expect([transform.scale.x, transform.scale.y]).toEqual([6, 4.5]);

    const render: SpriteRender = world.requireComponent(house, SpriteRenderer);
    expect(render.sprite.rect).toMatchObject({
      x: 30,
      y: 170,
      width: 40,
      height: 60,
    });
    expect(render.sprite.pivot.y).toBeCloseTo(0.83333, 4);
    expect(render.flipX).toBe(false);
    expect(world.requireComponent(flipped, SpriteRenderer).flipX).toBe(true);
  });

  it("keeps the first collider on the sprite and the extra one on a child", () => {
    const [house]: readonly Entity[] = instance.objectEntities;
    const children: readonly Entity[] = world.getChildren(house);
    expect(children).toHaveLength(1);

    const own: Collider2D = world.requireComponent(house, Collider2D);
    expect(own.shape).toEqual({ type: "box", width: 60, height: 90 });
    expect(own.layer).toBe(WORLD_LAYER);

    const extra: Collider2D = world.requireComponent(children[0], Collider2D);
    expect(extra.shape).toEqual({ type: "circle", radius: 27 });
    expect(extra.layer).toBe(WORLD_LAYER);
  });

  it("bakes every collider at its world position in the first fixed step", () => {
    harness.tick();

    expect(
      harness.created.map((desc: ColliderDesc): (string | number)[] => [
        desc.shape.type,
        desc.translation?.x ?? NaN,
        desc.translation?.y ?? NaN,
      ]),
    ).toEqual(
      expect.arrayContaining([
        ["box", 354, 510],
        ["circle", 459, 514.5],
        ["box", 1086, 1110],
        ["circle", 981, 1114.5],
      ]),
    );
    expect(harness.created).toHaveLength(4);
  });

  it("seeds the child's world transform with what propagation computes", () => {
    const [house]: readonly Entity[] = instance.objectEntities;
    const [child]: readonly Entity[] = world.getChildren(house);
    const childMatrix = (): number[] =>
      [...world.requireComponent(child, WorldTransform2D).matrix.buffer].map(
        (value: number): number => value + 0,
      );
    const seeded: number[] = childMatrix();
    expect(world.hasComponent(house, WorldTransform2D)).toBe(false);

    harness.tick();

    expect(world.hasComponent(house, WorldTransform2D)).toBe(true);
    expect(childMatrix()).toEqual(seeded);
    expect(seeded.slice(6, 8)).toEqual([420, 555]);
  });
});
