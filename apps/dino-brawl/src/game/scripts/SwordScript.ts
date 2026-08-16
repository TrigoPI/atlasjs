import { Vec2 } from "@atlasjs/math";

import {
  AtlasScript,
  registerScriptMetadata,
  ScriptMetadata,
  Transform,
  type GameEntity,
} from "@atlasjs/gameplay";

import { orbitBase } from "./orbit";

type SwordScriptProps = {
  anchor: GameEntity;
  r: number;
  angle: number;
  angularSpeed: number;
};

export class SwordScript extends AtlasScript<SwordScriptProps> {
  private readonly anchor: GameEntity;
  private readonly r: number;
  private readonly angle: number;
  private readonly angularSpeed: number;

  private transform: Transform;
  private clock: number;
  private offsetAmplitude: number;
  private offsetFrequency: number;

  public onCreate(): void {
    this.transform = this.requireComponent(Transform);
    this.clock = 0;
    this.offsetAmplitude = 8;
    this.offsetFrequency = 0.7;
  }

  public onUpdate(dt: number): void {
    this.clock += dt;

    const anchorWorld: Vec2 =
      this.anchor.requireComponent(Transform).worldPosition;
    const base: Vec2 = orbitBase(
      anchorWorld,
      this.r,
      this.angle,
      this.angularSpeed,
      this.clock,
    );
    base.add(this.getFloatingOffset());

    this.transform.position.copyFrom(base);
  }

  private getFloatingOffset(): Vec2 {
    const w: number = 2 * Math.PI * this.offsetFrequency;
    const offset: number = Math.sin(w * this.clock) * this.offsetAmplitude;
    return new Vec2(0, offset);
  }
}

registerScriptMetadata(SwordScript, {
  exposed: {
    anchor: ScriptMetadata.entity({ required: true }),
    r: ScriptMetadata.field({ required: true }),
    angle: ScriptMetadata.field({ required: true }),
    angularSpeed: ScriptMetadata.field({ required: true }),
  },
});
