import type { SceneContext } from "@atlasjs/core";
import { type Entity, type NexusWorld, NEXUS } from "@atlasjs/nexus";

import {
  type CameraManager,
  type ScriptManager,
  CAMERA_MANAGER,
  Camera,
  SCRIPT_MANAGER,
  Transform2D,
} from "@atlasjs/gameplay";

import { CameraFollowScript } from "./CameraFollowScript";

export function spawnCamera(ctx: SceneContext, target: Entity): void {
  const nexus: NexusWorld = ctx.services.get(NEXUS);
  const scripts: ScriptManager = ctx.services.get(SCRIPT_MANAGER);
  const cameras: CameraManager = ctx.services.get(CAMERA_MANAGER);

  const camera: Entity = nexus.createEntity();
  nexus.addComponent(camera, Camera);
  nexus.addComponent(camera, Transform2D);
  scripts.attach(camera, CameraFollowScript, { target });
  cameras.setActive(camera);
}
