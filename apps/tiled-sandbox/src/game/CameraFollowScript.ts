import type { Vec2 } from "@atlasjs/math";

import {
  type GameEntity,
  AtlasScript,
  ScriptMetadata,
  Transform,
  registerScriptMetadata,
} from "@atlasjs/gameplay";

const SMOOTHING: number = 0.1;

export class CameraFollowScript extends AtlasScript<{ target: GameEntity }> {
  private readonly target: GameEntity;

  private transform: Transform;
  private targetTransform: Transform;

  public onCreate(): void {
    this.transform = this.requireComponent(Transform);
    this.targetTransform = this.target.requireComponent(Transform);
    this.transform.position.copyFrom(this.targetTransform.worldPosition);
  }

  public onUpdate(): void {
    const offset: Vec2 = this.targetTransform.worldPosition
      .clone()
      .sub(this.transform.position)
      .mult(SMOOTHING);

    this.transform.position.add(offset);
  }
}

registerScriptMetadata(CameraFollowScript, {
  exposed: {
    target: ScriptMetadata.entity({ required: true }),
  },
});
