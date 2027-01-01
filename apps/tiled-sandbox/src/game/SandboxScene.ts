import { Vec2 } from "@atlasjs/math";
import { type SceneContext, Scene } from "@atlasjs/core";
import { type AssetManager, ASSET_MANAGER } from "@atlasjs/assets";
import type { TiledMapInstance, WorldPoint } from "@atlasjs/tiled";

import {
  type GameEntity,
  type Instantiator,
  type SortingLayers,
  INSTANTIATOR,
  SORTING_LAYERS,
} from "@atlasjs/gameplay";

import { SortingLayer } from "./config";
import { type DinoAssets, loadDino } from "./loadDino";
import { PlayerPrefab } from "./PlayerPrefab";
import { spawnCamera } from "./spawnCamera";
import { spawnMap } from "./spawnMap";

const SPAWN_POINT: string = "spawn_point";

export class SandboxScene extends Scene {
  private readonly onFps: (fps: number) => void;

  public constructor(onFps: (fps: number) => void) {
    super("sandbox-scene");
    this.onFps = onFps;
  }

  public override async onCreate(ctx: SceneContext): Promise<void> {
    const assets: AssetManager = ctx.services.get(ASSET_MANAGER);
    const instantiator: Instantiator = ctx.services.get(INSTANTIATOR);
    const sortingLayers: SortingLayers = ctx.services.get(SORTING_LAYERS);

    sortingLayers.define([
      { name: SortingLayer.Ground, mode: "manual" },
      { name: SortingLayer.Entities, mode: "ySorted" },
      { name: SortingLayer.Overhead, mode: "manual" },
    ]);

    const dino: DinoAssets = await loadDino(assets);
    const map: TiledMapInstance = await spawnMap(ctx);
    const spawn: WorldPoint | undefined = map.points[SPAWN_POINT];

    if (spawn === undefined) {
      throw new Error(`The map has no '${SPAWN_POINT}' point.`);
    }

    const player: GameEntity = instantiator.instantiate(PlayerPrefab, {
      position: new Vec2(spawn.x, spawn.y),
      dino,
    });

    spawnCamera(ctx, player.id);
  }

  public override onUpdate(dt: number): void {
    this.onFps(1 / dt);
  }
}
