import type { Vec2 } from "@atlasjs/math";

import {
  type EntityBuilder,
  type Prefab,
  Animator,
  CharacterController2D,
  Collider2D,
  PlayerInput,
  RigidBody,
  SpriteRenderer,
  Transform2D,
  definePrefab,
} from "@atlasjs/gameplay";

import {
  CollisionLayers,
  PLAYER_FOOTPRINT,
  PLAYER_SCALE,
  SortingLayer,
} from "./config";
import { playerControls } from "./controls";
import type { DinoAssets } from "./loadDino";
import { PlayerScript } from "./PlayerScript";

export interface PlayerPrefabProps {
  readonly position: Vec2;
  readonly dino: DinoAssets;
}

export const PlayerPrefab: Prefab<PlayerPrefabProps> =
  definePrefab<PlayerPrefabProps>({
    name: "player",
    build: (entity: EntityBuilder, props: PlayerPrefabProps): void => {
      const transform: Transform2D = entity.add(Transform2D);
      transform.position.copyFrom(props.position);
      transform.scale.set(PLAYER_SCALE, PLAYER_SCALE);

      const renderer: SpriteRenderer = entity.add(
        SpriteRenderer,
        props.dino.sprite,
      );
      renderer.sortingLayer = SortingLayer.Entities;

      const body: RigidBody = entity.add(RigidBody);
      body.type = "kinematic";

      const collider: Collider2D = entity.add(Collider2D, {
        type: "box",
        ...PLAYER_FOOTPRINT,
      });
      collider.offset.set(0, -PLAYER_FOOTPRINT.height / 2);
      collider.layer = CollisionLayers.Player;
      collider.collidesWith = CollisionLayers.World;

      entity.add(Animator, props.dino.clips, "idle");
      entity.add(CharacterController2D);
      entity.add(PlayerInput, playerControls);
      entity.attach(PlayerScript);
    },
  });
