import { describe, expect, it } from "vitest";
import { Bound, Transform2D, Vec4 } from "@atlasjs/math";
import {
  RenderQueue,
  SceneGraph,
  TileMapNode,
  TileMapNodeRenderer,
} from "@atlasjs/nebula";
import type {
  DrawCommand,
  NebulaRenderer,
  Renderer,
  TileInstance,
  Texture2D,
} from "@atlasjs/nebula";
import { NexusWorld } from "@atlasjs/nexus";
import type { Entity } from "@atlasjs/nexus";
import { WorldTransform2D } from "../src/components/WorldTransform2D";
import { OccluderStrip } from "../src/components/OccluderStrip";
import { SortingLayers } from "../src/rendering/SortingLayers";
import { OccluderRenderSystem } from "../src/systems/OccluderRenderSystem";

function setup(): {
  world: NexusWorld;
  scene: SceneGraph;
  system: OccluderRenderSystem;
} {
  const world: NexusWorld = new NexusWorld();
  world.defineComponent(WorldTransform2D).defineComponent(OccluderStrip);

  const scene: SceneGraph = new SceneGraph();
  const nebula: NebulaRenderer = { scene } as unknown as NebulaRenderer;

  const layers: SortingLayers = new SortingLayers();
  layers.define([{ name: "Entities", mode: "ySorted" }]);

  return { world, scene, system: new OccluderRenderSystem(nebula, layers) };
}

function nodes(scene: SceneGraph): ReadonlyArray<TileMapNode> {
  return scene.root.getChildren() as ReadonlyArray<TileMapNode>;
}

function texture(id: string = "atlas"): Texture2D {
  return { id, width: 128, height: 128 } as unknown as Texture2D;
}

function drawOrder(scene: SceneGraph): string[] {
  const renderer: Renderer = {
    createSampler: (): object => ({ id: "nearest" }),
  } as unknown as Renderer;
  const collector: TileMapNodeRenderer = new TileMapNodeRenderer(renderer);
  const queue: RenderQueue = new RenderQueue();
  const drawn: string[] = [];
  const record = (command: DrawCommand): void => {
    if (command.kind === "tilemap") {
      drawn.push(command.texture.id);
    }
  };

  queue.register("tilemap", {
    begin: (): void => {},
    add: record,
    draw: (): void => {},
  });

  for (const node of nodes(scene)) {
    const command: DrawCommand | null = collector.collect(
      node,
      new Bound(),
      new Bound(),
    );
    if (command !== null) {
      queue.submit(command);
    }
  }

  queue.sort();
  queue.flush(renderer);
  return drawn;
}

function tiles(): TileInstance[] {
  return [
    { x: 0, y: 0, width: 32, height: 32, uvRect: new Vec4(0, 0, 0.25, 0.25) },
  ];
}

describe("OccluderRenderSystem", () => {
  it("monte un TileMapNode par strip, trié par footY (couche ySorted)", () => {
    const { world, scene, system } = setup();
    const strip: TileInstance[] = tiles();
    const tex: Texture2D = texture();

    const e: Entity = world.createEntity();
    world
      .addComponent(e, WorldTransform2D)
      .matrix.fromTransform2D(new Transform2D());
    world.addComponent(e, OccluderStrip, 160, strip, tex, "Entities");

    system.update({ world, dt: 0 });

    expect(nodes(scene).length).toBe(1);
    const node: TileMapNode = nodes(scene)[0];
    expect(node.instances).toBe(strip);
    expect(node.texture).toBe(tex);
    expect(node.sortPrimary).toBe(160);
  });

  it("hérite l'échelle du WorldTransform2D", () => {
    const { world, scene, system } = setup();
    const t: Transform2D = new Transform2D();
    t.scale.set(2, 2);

    const e: Entity = world.createEntity();
    world.addComponent(e, WorldTransform2D).matrix.fromTransform2D(t);
    world.addComponent(e, OccluderStrip, 10, tiles(), texture(), "Entities");

    system.update({ world, dt: 0 });

    expect(nodes(scene)[0].transform.scale.x).toBe(2);
  });

  it("clé = position.y + footY * scale.y sous un transform déplacé et mis à l'échelle", () => {
    const { world, scene, system } = setup();
    const t: Transform2D = new Transform2D();
    t.position.set(1000, 300);
    t.scale.set(2, 3);

    const e: Entity = world.createEntity();
    world.addComponent(e, WorldTransform2D).matrix.fromTransform2D(t);
    world.addComponent(e, OccluderStrip, 160, tiles(), texture(), "Entities");

    system.update({ world, dt: 0 });

    expect(nodes(scene)[0].sortPrimary).toBe(780);
  });

  it("réévalue la clé quand le transform change entre deux updates", () => {
    const { world, scene, system } = setup();
    const t: Transform2D = new Transform2D();
    t.position.set(1000, 300);
    t.scale.set(2, 3);

    const e: Entity = world.createEntity();
    const worldTransform: WorldTransform2D = world.addComponent(
      e,
      WorldTransform2D,
    );
    worldTransform.matrix.fromTransform2D(t);
    world.addComponent(e, OccluderStrip, 160, tiles(), texture(), "Entities");

    system.update({ world, dt: 0 });
    expect(nodes(scene)[0].sortPrimary).toBe(780);

    t.position.set(1000, -50);
    t.scale.set(2, 0.5);
    worldTransform.matrix.fromTransform2D(t);

    system.update({ world, dt: 0 });
    expect(nodes(scene)[0].sortPrimary).toBe(30);
  });

  it.each([
    { runesOrder: 2, wallOrder: 1, expected: ["wall", "runes"] },
    { runesOrder: 1, wallOrder: 2, expected: ["runes", "wall"] },
  ])(
    "départage deux strips de même ligne de pieds par sortingOrder ($expected)",
    ({
      runesOrder,
      wallOrder,
      expected,
    }: {
      runesOrder: number;
      wallOrder: number;
      expected: string[];
    }) => {
      const { world, scene, system } = setup();
      const strips: [string, number][] = [
        ["runes", runesOrder],
        ["wall", wallOrder],
      ];

      for (const [id, order] of strips) {
        const e: Entity = world.createEntity();
        world
          .addComponent(e, WorldTransform2D)
          .matrix.fromTransform2D(new Transform2D());
        world.addComponent(
          e,
          OccluderStrip,
          160,
          tiles(),
          texture(id),
          "Entities",
          order,
        );
      }

      system.update({ world, dt: 0 });

      expect(drawOrder(scene)).toEqual(expected);
    },
  );

  it("sortingOrder vaut 0 par défaut", () => {
    const { world, scene, system } = setup();
    const e: Entity = world.createEntity();
    world
      .addComponent(e, WorldTransform2D)
      .matrix.fromTransform2D(new Transform2D());
    const strip: OccluderStrip = world.addComponent(
      e,
      OccluderStrip,
      5,
      tiles(),
      texture(),
      "Entities",
    );

    system.update({ world, dt: 0 });

    expect(strip.sortingOrder).toBe(0);
    expect(nodes(scene)[0].sortSecondary).toBe(0);
  });

  it("ne reconstruit pas les instances entre deux frames (statique)", () => {
    const { world, scene, system } = setup();
    const strip: TileInstance[] = tiles();

    const e: Entity = world.createEntity();
    world
      .addComponent(e, WorldTransform2D)
      .matrix.fromTransform2D(new Transform2D());
    world.addComponent(e, OccluderStrip, 5, strip, texture(), "Entities");

    system.update({ world, dt: 0 });
    system.update({ world, dt: 0 });

    expect(nodes(scene).length).toBe(1);
    expect(nodes(scene)[0].instances).toBe(strip);
  });

  it("unmount retire le node de la scène", () => {
    const { world, scene, system } = setup();
    const e: Entity = world.createEntity();
    world
      .addComponent(e, WorldTransform2D)
      .matrix.fromTransform2D(new Transform2D());
    world.addComponent(e, OccluderStrip, 5, tiles(), texture(), "Entities");

    system.update({ world, dt: 0 });
    expect(nodes(scene).length).toBe(1);

    system.unmount(e);
    expect(nodes(scene).length).toBe(0);
  });
});
