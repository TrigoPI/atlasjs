import { Vec2 } from "@atlasjs/math";

import {
  type Vector2Action,
  Animator,
  AtlasScript,
  CharacterController,
  PlayerInput,
  SpriteRenderer,
} from "@atlasjs/gameplay";

import { PLAYER_SPEED } from "./config";
import type { PlayerControls } from "./controls";

export class PlayerScript extends AtlasScript {
  private character: CharacterController;
  private animator: Animator;
  private spriteRenderer: SpriteRenderer;
  private wasd: Vector2Action;
  private arrows: Vector2Action;

  private readonly delta: Vec2 = new Vec2();

  public onCreate(): void {
    const actions: PlayerInput<PlayerControls> =
      this.requireComponent(PlayerInput);

    this.character = this.requireComponent(CharacterController);
    this.animator = this.requireComponent(Animator);
    this.spriteRenderer = this.requireComponent(SpriteRenderer);
    this.wasd = actions.get("wasd");
    this.arrows = actions.get("arrows");
  }

  public onUpdate(dt: number): void {
    this.delta.set(this.wasd.x + this.arrows.x, this.wasd.y + this.arrows.y);

    if (this.delta.x === 0 && this.delta.y === 0) {
      this.animator.play("idle");
      return;
    }

    this.animator.play("run");

    if (this.delta.x !== 0) {
      this.spriteRenderer.flipX = this.delta.x < 0;
    }

    this.delta.normalize().mult(PLAYER_SPEED * dt);
    this.character.move(this.delta);
  }
}
