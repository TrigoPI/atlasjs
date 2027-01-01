import type { SceneContext } from "@atlasjs/core";

import {
  type TiledMapInstance,
  TiledDocument,
  groupNameSortingResolver,
  instantiateTiledMap,
  matchAssetByTail,
} from "@atlasjs/tiled";

import sandboxMap from "@maps/sandbox.json";

import { CollisionLayers, MAP_SCALE, SortingLayer } from "./config";

const images: Record<string, string> = import.meta.glob<string>(
  "../../assets/**/*.png",
  { eager: true, import: "default" },
);

export function spawnMap(ctx: SceneContext): Promise<TiledMapInstance> {
  return instantiateTiledMap(ctx, new TiledDocument(sandboxMap), {
    scale: MAP_SCALE,
    resolver: (image: string): string | undefined =>
      matchAssetByTail(images, image),
    resolveSortingLayer: groupNameSortingResolver(Object.values(SortingLayer), {
      fallback: SortingLayer.Ground,
    }),
    objectSortingLayer: SortingLayer.Entities,
    collisionLayer: CollisionLayers.World,
  });
}
