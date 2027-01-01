import {
  type Vector2ActionSpec,
  defineActions,
  vector2,
} from "@atlasjs/gameplay";

export type PlayerControls = {
  wasd: Vector2ActionSpec;
  arrows: Vector2ActionSpec;
};

export const playerControls = defineActions({
  wasd: vector2().wasd(),
  arrows: vector2().arrows(),
});
