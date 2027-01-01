import type { CollisionLayer } from "@atlasjs/inertia";
import type { Entity, NexusWorld } from "@atlasjs/nexus";

import {
  type Sprite,
  type SpriteRender,
  Collider2D,
  SpriteRenderer,
  Transform2D,
  WorldTransform2D,
} from "@atlasjs/gameplay";

import type { TileObject } from "./resolved.types";

import {
  type TileObjectCollider,
  type TileObjectPlacement,
  tileObjectColliders,
  tileObjectPlacement,
} from "./tileObjectGeometry";

export interface TileObjectOptions {
  readonly scale: number;
  readonly sortingLayer: string;
  readonly collisionLayer: CollisionLayer;
}

export function instantiateTileObject(
  nexus: NexusWorld,
  obj: TileObject,
  sprite: Sprite,
  options: TileObjectOptions,
): Entity {
  const placement: TileObjectPlacement = tileObjectPlacement(
    obj,
    options.scale,
  );

  const entity: Entity = nexus.createEntity();
  const transform: Transform2D = nexus.addComponent(entity, Transform2D);
  transform.position.copyFrom(placement.position);
  transform.scale.copyFrom(placement.scale);

  const render: SpriteRender = nexus.addComponent(
    entity,
    SpriteRenderer,
    sprite,
  );
  render.sortingLayer = options.sortingLayer;
  render.flipX = obj.flipX;

  const colliders: TileObjectCollider[] = tileObjectColliders(
    obj,
    options.scale,
  );

  colliders.forEach((collider: TileObjectCollider, index: number): void => {
    const owner: Entity =
      index === 0 ? entity : createColliderChild(nexus, entity, transform);
    addCollider(nexus, owner, collider, options.collisionLayer);
  });

  return entity;
}

function createColliderChild(
  nexus: NexusWorld,
  parent: Entity,
  parentTransform: Transform2D,
): Entity {
  const child: Entity = nexus.createEntity();
  nexus.addComponent(child, Transform2D);
  nexus
    .addComponent(child, WorldTransform2D)
    .matrix.fromTransform2D(parentTransform);
  nexus.setParent(child, parent);
  return child;
}

function addCollider(
  nexus: NexusWorld,
  entity: Entity,
  source: TileObjectCollider,
  layer: CollisionLayer,
): void {
  const collider: Collider2D = nexus.addComponent(
    entity,
    Collider2D,
    source.shape,
  );
  collider.offset.copyFrom(source.offset);
  collider.layer = layer;
}
