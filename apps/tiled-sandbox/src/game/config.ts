import {
  type CollisionLayers as CollisionLayerMap,
  defineCollisionLayers,
} from "@atlasjs/gameplay";

export const SortingLayer = {
  Ground: "Ground",
  Entities: "Entities",
  Overhead: "Overhead",
} as const;

export const CollisionLayers: CollisionLayerMap<"Player" | "World"> =
  defineCollisionLayers("Player", "World");

export const MAP_SCALE: number = 2;
export const PLAYER_SCALE: number = 3;
export const PLAYER_SPEED: number = 220;

export const PLAYER_FOOTPRINT: {
  readonly width: number;
  readonly height: number;
} = { width: 32, height: 12 };
