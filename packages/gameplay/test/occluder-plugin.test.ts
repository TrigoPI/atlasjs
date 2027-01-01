import { describe, expect, it } from "vitest";
import { Bound, Vec2 } from "@atlasjs/math";
import { NEBULA_RENDERER } from "@atlasjs/nebula";
import type {
  NebulaRenderer,
  Tile,
  TileMapNode,
  TileSet,
  Texture2D,
} from "@atlasjs/nebula";
import type { Entity } from "@atlasjs/nexus";
import {
  Grid,
  OccluderStrip,
  SORTING_LAYERS,
  TileMap,
  Transform2D,
  bakeOccluderStrips,
} from "../src";
import type { OccluderStripData } from "../src";
import { createHarness } from "./helpers/harness";
import type { Harness } from "./helpers/harness";

function makeTileSet(): TileSet {
  const texture: Texture2D = {
    width: 64,
    height: 64,
  } as unknown as Texture2D;
  const tile: Tile = {
    index: 0,
    sprite: { rect: new Bound(0, 0, 32, 32) },
  } as unknown as Tile;
  return {
    texture,
    tryGetTile: (_index: number): Tile => tile,
  } as unknown as TileSet;
}

describe("GameplayPlugin — occluders", () => {
  it("trie un strip baké sous une Grid déplacée et mise à l'échelle", async () => {
    const h: Harness = await createHarness();
    h.services
      .get(SORTING_LAYERS)
      .define([{ name: "Entities", mode: "ySorted" }]);

    const gridEntity: Entity = h.world.createEntity();
    const grid: Grid = h.world.addComponent(
      gridEntity,
      Grid,
      new Vec2(32, 32),
      new Vec2(0, 4),
    );
    const gridTransform: Transform2D = h.world.addComponent(
      gridEntity,
      Transform2D,
    );
    gridTransform.position.set(500, 100);
    gridTransform.scale.set(2, 3);

    const layer: TileMap = new TileMap(makeTileSet());
    layer.setTile(0, 1, 0);
    const [data]: OccluderStripData[] = bakeOccluderStrips(
      layer,
      grid.cellSize,
      grid.cellGap,
      (): number => 0,
    );

    const stripEntity: Entity = h.world.createEntity();
    h.world.addComponent(stripEntity, Transform2D).position.set(7, 10);
    h.world.addComponent(
      stripEntity,
      OccluderStrip,
      data.footY,
      data.tiles,
      data.texture,
      "Entities",
    );
    h.world.setParent(stripEntity, gridEntity);

    h.frame();

    const nebula: NebulaRenderer = h.services.get(NEBULA_RENDERER);
    const nodes: ReadonlyArray<TileMapNode> =
      nebula.scene.root.getChildren() as ReadonlyArray<TileMapNode>;
    expect(nodes).toHaveLength(1);
    expect(nodes[0].sortPrimary).toBe(100 + 3 * 10 + 3 * 68);

    gridTransform.position.set(500, -40);
    h.frame();

    expect(nodes[0].sortPrimary).toBe(-40 + 3 * 10 + 3 * 68);
  });
});
